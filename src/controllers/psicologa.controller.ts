import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface AuthRequest extends Request {
  usuario?: any;
}

export const criarBloqueio = async (req: AuthRequest, res: Response) => {
  try {
    const { inicio, fim, motivo } = req.body;
    const psicologaId = req.usuario.id;

    if (req.usuario.tipo !== 'PSICOLOGA') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    const psicologaExistente = await prisma.psicologa.findUnique({
      where: { id: psicologaId }
    });

    if (!psicologaExistente) {
      return res.status(404).json({ error: 'Psicóloga não encontrada' });
    }

    const bloqueio = await prisma.bloqueio.create({
      data: {
        inicio: new Date(inicio),
        fim: new Date(fim),
        motivo,
        psicologaId
      }
    });

    res.status(201).json(bloqueio);
  } catch (error) {
    console.error('Erro ao criar bloqueio:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const configurarHorarios = async (req: AuthRequest, res: Response) => {
  try {
    const { horarios } = req.body;
    const psicologaId = req.usuario.id;

    if (req.usuario.tipo !== 'PSICOLOGA') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    const psicologaExistente = await prisma.psicologa.findUnique({
      where: { id: psicologaId }
    });

    if (!psicologaExistente) {
      return res.status(404).json({ error: 'Psicóloga não encontrada' });
    }

    // Limpar horários existentes
    await prisma.horario.deleteMany({
      where: { psicologaId }
    });

    // Criar novos horários
    const horariosCriados = await prisma.horario.createMany({
      data: horarios.map((h: any) => ({
        ...h,
        psicologaId
      }))
    });

    res.status(201).json({
      message: 'Horários configurados com sucesso',
      count: horariosCriados.count
    });
  } catch (error) {
    console.error('Erro ao configurar horários:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const listarPsicologas = async (req: Request, res: Response) => {
  try {
    const psicologas = await prisma.psicologa.findMany({
      include: {
        usuario: {
          select: {
            nome: true,
            email: true,
            telefone: true,
            data_nascimento: true
          }
        },
        horarios: true,
        bloqueios: true,
        servicos: true
      }
    });

    const psicologasFormatadas = psicologas.map(psicologa => ({
      id: psicologa.id,
      nome: psicologa.usuario.nome,
      email: psicologa.usuario.email,
      telefone: psicologa.usuario.telefone,
      data_nascimento: psicologa.usuario.data_nascimento,
      crp: psicologa.crp,
      especialidades: psicologa.especialidades ?
        psicologa.especialidades.split(', ').filter((e: string) => e.trim() !== '') : [],
      formacaoAcademica: psicologa.formacaoAcademica,
      abordagemTerapeutica: psicologa.abordagemTerapeutica,
      bio: psicologa.bio,
      servicos: psicologa.servicos,
      horarios: psicologa.horarios,
      bloqueios: psicologa.bloqueios,
      createdAt: psicologa.createdAt,
      updatedAt: psicologa.updatedAt
    }));

    res.json(psicologasFormatadas);
  } catch (error) {
    console.error('Erro ao listar psicólogas:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const atualizarPsicologa = async (req: AuthRequest, res: Response) => {
  try {
    const psicologaId = req.usuario.perfilId;
    const {
      nome,
      email,
      telefone,
      data_nascimento,
      crp,
      especialidades,
      formacaoAcademica,
      abordagemTerapeutica,
      bio
    } = req.body;

    console.log('Dados recebidos:', { especialidades, tipo: typeof especialidades }); // Debug

    // Verificar se o usuário é realmente uma psicóloga
    if (req.usuario.tipo !== 'PSICOLOGA') {
      return res.status(403).json({ error: 'Acesso negado. Apenas psicólogas podem atualizar o perfil.' });
    }

    // Verificar se a psicóloga existe
    const psicologaExistente = await prisma.psicologa.findUnique({
      where: { id: psicologaId },
      include: { usuario: true }
    });

    if (!psicologaExistente) {
      return res.status(404).json({ error: 'Psicóloga não encontrada' });
    }

    // Atualizar dados do USUÁRIO (tabela usuario)
    if (nome !== undefined || email !== undefined || telefone !== undefined || data_nascimento !== undefined) {
      const dadosUsuarioAtualizacao: any = {};

      if (nome !== undefined) dadosUsuarioAtualizacao.nome = nome;
      if (email !== undefined) dadosUsuarioAtualizacao.email = email;
      if (telefone !== undefined) dadosUsuarioAtualizacao.telefone = telefone;
      if (data_nascimento !== undefined) dadosUsuarioAtualizacao.data_nascimento = new Date(data_nascimento);

      await prisma.usuario.update({
        where: { id: req.usuario.id },
        data: dadosUsuarioAtualizacao
      });
    }

    // Atualizar dados da PSICÓLOGA (tabela psicologa)
    const dadosPsicologaAtualizacao: any = {};

    if (crp !== undefined) dadosPsicologaAtualizacao.crp = crp;

    // ✅ CORREÇÃO: Converter array para string SEMPRE
    if (especialidades !== undefined) {
      if (Array.isArray(especialidades)) {
        // Se é array, converter para string separada por vírgulas
        dadosPsicologaAtualizacao.especialidades = especialidades.join(', ');
      } else if (typeof especialidades === 'string') {
        // Se já é string, usar diretamente
        dadosPsicologaAtualizacao.especialidades = especialidades;
      } else {
        // Se for qualquer outra coisa, converter para string vazia
        dadosPsicologaAtualizacao.especialidades = '';
      }
    }

    if (formacaoAcademica !== undefined) dadosPsicologaAtualizacao.formacaoAcademica = formacaoAcademica;
    if (abordagemTerapeutica !== undefined) dadosPsicologaAtualizacao.abordagemTerapeutica = abordagemTerapeutica;

    if (bio !== undefined) dadosPsicologaAtualizacao.bio = bio;

    console.log('Dados para atualização psicóloga:', dadosPsicologaAtualizacao); // Debug

    const psicologaAtualizada = await prisma.psicologa.update({
      where: { id: psicologaId },
      data: dadosPsicologaAtualizacao,
      include: {
        usuario: {
          select: {
            nome: true,
            email: true,
            telefone: true,
            data_nascimento: true
          }
        },
        horarios: true,
        servicos: true
      }
    });

    // Formatar resposta - converter string de especialidades de volta para array
    const respostaFormatada = {
      id: psicologaAtualizada.id,
      nome: psicologaAtualizada.usuario.nome,
      email: psicologaAtualizada.usuario.email,
      telefone: psicologaAtualizada.usuario.telefone,
      data_nascimento: psicologaAtualizada.usuario.data_nascimento,
      crp: psicologaAtualizada.crp,
      especialidades: psicologaAtualizada.especialidades ?
        psicologaAtualizada.especialidades.split(', ').filter((e: string) => e.trim() !== '') : [],
      formacaoAcademica: psicologaAtualizada.formacaoAcademica,
      abordagemTerapeutica: psicologaAtualizada.abordagemTerapeutica,
      bio: psicologaAtualizada.bio,
      servicos: psicologaAtualizada.servicos,
      horarios: psicologaAtualizada.horarios,
      createdAt: psicologaAtualizada.createdAt,
      updatedAt: psicologaAtualizada.updatedAt
    };

    res.json({
      message: 'Perfil atualizado com sucesso',
      psicologa: respostaFormatada
    });

  } catch (error: any) {
    console.error('Erro ao atualizar psicóloga:', error);

    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Psicóloga não encontrada' });
    }

    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Email já está em uso' });
    }

    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error.message
    });
  }
};

export const perfilPsicologa = async (req: AuthRequest, res: Response) => {
  try {
    const psicologaId = req.usuario.perfilId;

    if (req.usuario.tipo !== 'PSICOLOGA') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    const psicologa = await prisma.psicologa.findUnique({
      where: { id: psicologaId },
      include: {
        usuario: {
          select: {
            nome: true,
            email: true,
            telefone: true,
            data_nascimento: true
          }
        },
        horarios: true,
        bloqueios: true,
        servicos: true
      }
    });

    if (!psicologa) {
      return res.status(404).json({ error: 'Psicóloga não encontrada' });
    }

    const perfilFormatado = {
      id: psicologa.id,
      nome: psicologa.usuario.nome,
      email: psicologa.usuario.email,
      telefone: psicologa.usuario.telefone,
      data_nascimento: psicologa.usuario.data_nascimento,
      crp: psicologa.crp,
      especialidades: psicologa.especialidades ?
        psicologa.especialidades.split(', ').filter((e: string) => e.trim() !== '') : [],
      formacaoAcademica: psicologa.formacaoAcademica, 
      abordagemTerapeutica: psicologa.abordagemTerapeutica, 
      bio: psicologa.bio,
      servicos: psicologa.servicos,
      horarios: psicologa.horarios,
      bloqueios: psicologa.bloqueios,
      createdAt: psicologa.createdAt,
      updatedAt: psicologa.updatedAt
    };

    res.json(perfilFormatado);
  } catch (error) {
    console.error('Erro ao obter perfil:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const listarPacientes = async (req: AuthRequest, res: Response) => {
  try {
    const psicologaId = req.usuario.perfilId;

    // Verificar se o usuário é psicóloga
    if (req.usuario.tipo !== 'PSICOLOGA') {
      return res.status(403).json({ error: 'Acesso negado. Apenas psicólogas podem listar pacientes.' });
    }

    // Verificar se a psicóloga existe
    const psicologaExistente = await prisma.psicologa.findUnique({
      where: { id: psicologaId }
    });

    if (!psicologaExistente) {
      return res.status(404).json({ error: 'Psicóloga não encontrada' });
    }

    // Buscar pacientes que têm consultas com esta psicóloga
    const pacientes = await prisma.paciente.findMany({
      where: {
        consultas: {
          some: {
            psicologaId: psicologaId
          }
        }
      },
      include: {
        usuario: {
          select: {
            nome: true,
            email: true,
            telefone: true,
            data_nascimento: true,
            createdAt: true
          }
        },
        consultas: {
          where: {
            psicologaId: psicologaId
          },
          select: {
            id: true,
            data: true,
            status: true,
            tipo: true,
            createdAt: true
          },
          orderBy: {
            data: 'desc'
          },
          take: 5 // Últimas 5 consultas
        }
      },
      orderBy: {
        usuario: {
          nome: 'asc'
        }
      }
    });

    // Formatar resposta
    const pacientesFormatados = pacientes.map(paciente => ({
      id: paciente.id,
      nome: paciente.usuario.nome,
      email: paciente.usuario.email,
      telefone: paciente.usuario.telefone,
      data_nascimento: paciente.usuario.data_nascimento,
      totalConsultas: paciente.consultas.length,
      ultimaConsulta: paciente.consultas.length > 0 ? paciente.consultas[0].data : null,
      consultasRecentes: paciente.consultas.map(consulta => ({
        id: consulta.id,
        data: consulta.data,
        status: consulta.status,
        tipo: consulta.tipo
      })),
      usuarioDesde: paciente.usuario.createdAt
    }));

    res.json({
      total: pacientesFormatados.length,
      pacientes: pacientesFormatados
    });

  } catch (error: any) {
    console.error('Erro ao listar pacientes:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error.message
    });
  }
};


// Serviços
export const criarServico = async (req: AuthRequest, res: Response) => {
  try {
    const { nome, descricao, valor, duracaoMin } = req.body;
    const psicologaId = req.usuario.perfilId;

    if (req.usuario.tipo !== 'PSICOLOGA') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    const servico = await prisma.servico.create({
      data: {
        nome,
        descricao,
        valor: parseFloat(valor),
        duracaoMin: duracaoMin ? parseInt(duracaoMin) : null,
        psicologaId
      }
    });

    res.status(201).json(servico);
  } catch (error) {
    console.error('Erro ao criar serviço:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const listarServicos = async (req: AuthRequest, res: Response) => {
  try {
    const psicologaId = req.usuario.perfilId;

    if (req.usuario.tipo !== 'PSICOLOGA') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    const servicos = await prisma.servico.findMany({
      where: { psicologaId },
      orderBy: { nome: 'asc' }
    });

    res.json(servicos);
  } catch (error) {
    console.error('Erro ao listar serviços:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const atualizarServico = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { nome, descricao, valor, duracaoMin } = req.body;
    const psicologaId = req.usuario.perfilId;

    if (req.usuario.tipo !== 'PSICOLOGA') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    // Verificar se o serviço pertence à psicóloga
    const servicoExistente = await prisma.servico.findFirst({
      where: { 
        id: parseInt(id),
        psicologaId 
      }
    });

    if (!servicoExistente) {
      return res.status(404).json({ error: 'Serviço não encontrado' });
    }

    const servicoAtualizado = await prisma.servico.update({
      where: { id: parseInt(id) },
      data: {
        nome,
        descricao,
        valor: valor ? parseFloat(valor) : servicoExistente.valor,
        duracaoMin: duracaoMin ? parseInt(duracaoMin) : servicoExistente.duracaoMin
      }
    });

    res.json(servicoAtualizado);
  } catch (error) {
    console.error('Erro ao atualizar serviço:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const excluirServico = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const psicologaId = req.usuario.perfilId;

    if (req.usuario.tipo !== 'PSICOLOGA') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    // Verificar se o serviço pertence à psicóloga
    const servicoExistente = await prisma.servico.findFirst({
      where: { 
        id: parseInt(id),
        psicologaId 
      }
    });

    if (!servicoExistente) {
      return res.status(404).json({ error: 'Serviço não encontrado' });
    }

    await prisma.servico.delete({
      where: { id: parseInt(id) }
    });

    res.json({ message: 'Serviço excluído com sucesso' });
  } catch (error: any) {
    console.error('Erro ao excluir serviço:', error);
    
    if (error.code === 'P2003') {
      return res.status(400).json({ error: 'Não é possível excluir serviço com consultas vinculadas' });
    }

    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};