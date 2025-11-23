import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface AuthRequest extends Request {
  usuario?: any;
}

export const perfilPaciente = async (req: AuthRequest, res: Response) => {
  try {
    const pacienteId = req.usuario.perfilId;

    if (req.usuario.tipo !== 'PACIENTE') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    const paciente = await prisma.paciente.findUnique({
      where: { id: pacienteId },
      include: {
        usuario: {
          select: {
            nome: true,
            email: true,
            telefone: true,
            data_nascimento: true,
            createdAt: true
          }
        }
      }
    });

    if (!paciente) {
      return res.status(404).json({ error: 'Paciente não encontrado' });
    }

    const perfilFormatado = {
      id: paciente.id,
      nome: paciente.usuario.nome,
      email: paciente.usuario.email,
      telefone: paciente.usuario.telefone,
      data_nascimento: paciente.usuario.data_nascimento,
      cpf: paciente.cpf,
      endereco: paciente.endereco,
      usuarioDesde: paciente.usuario.createdAt,
      createdAt: paciente.createdAt,
      updatedAt: paciente.updatedAt
    };

    res.json(perfilFormatado);
  } catch (error) {
    console.error('Erro ao obter perfil do paciente:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const atualizarPerfilPaciente = async (req: AuthRequest, res: Response) => {
  try {
    const pacienteId = req.usuario.perfilId;
    const { 
      nome, 
      email, 
      telefone, 
      data_nascimento, 
      cpf, 
      endereco 
    } = req.body;

    if (req.usuario.tipo !== 'PACIENTE') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    // Atualizar dados do usuário
    const dadosUsuarioAtualizacao: any = {};
    if (nome !== undefined) dadosUsuarioAtualizacao.nome = nome;
    if (email !== undefined) dadosUsuarioAtualizacao.email = email;
    if (telefone !== undefined) dadosUsuarioAtualizacao.telefone = telefone;
    if (data_nascimento !== undefined) dadosUsuarioAtualizacao.data_nascimento = new Date(data_nascimento);

    if (Object.keys(dadosUsuarioAtualizacao).length > 0) {
      await prisma.usuario.update({
        where: { id: req.usuario.id },
        data: dadosUsuarioAtualizacao
      });
    }

    // Atualizar dados do paciente
    const dadosPacienteAtualizacao: any = {};
    if (cpf !== undefined) dadosPacienteAtualizacao.cpf = cpf;
    if (endereco !== undefined) dadosPacienteAtualizacao.endereco = endereco;

    const pacienteAtualizado = await prisma.paciente.update({
      where: { id: pacienteId },
      data: dadosPacienteAtualizacao,
      include: {
        usuario: {
          select: {
            nome: true,
            email: true,
            telefone: true,
            data_nascimento: true
          }
        }
      }
    });

    const respostaFormatada = {
      id: pacienteAtualizado.id,
      nome: pacienteAtualizado.usuario.nome,
      email: pacienteAtualizado.usuario.email,
      telefone: pacienteAtualizado.usuario.telefone,
      data_nascimento: pacienteAtualizado.usuario.data_nascimento,
      cpf: pacienteAtualizado.cpf,
      endereco: pacienteAtualizado.endereco,
      createdAt: pacienteAtualizado.createdAt,
      updatedAt: pacienteAtualizado.updatedAt
    };

    res.json({
      message: 'Perfil atualizado com sucesso',
      paciente: respostaFormatada
    });

  } catch (error: any) {
    console.error('Erro ao atualizar perfil do paciente:', error);
    
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Email já está em uso' });
    }

    res.status(500).json({ 
      error: 'Erro interno do servidor',
      details: error.message 
    });
  }
};

export const consultasPaciente = async (req: AuthRequest, res: Response) => {
  try {
    const pacienteId = req.usuario.perfilId;

    if (req.usuario.tipo !== 'PACIENTE') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    const consultas = await prisma.consulta.findMany({
      where: { 
        pacienteId: pacienteId 
      },
      include: {
        psicologa: {
          include: {
            usuario: {
              select: {
                nome: true,
                email: true,
                telefone: true
              }
            }
          }
        },
        servico: true,
        pagamento: true
      },
      orderBy: { 
        data: 'desc' 
      }
    });

    const consultasFormatadas = consultas.map(consulta => ({
      id: consulta.id,
      data: consulta.data,
      duracaoMin: consulta.servico?.duracaoMin,
      tipo: consulta.tipo,
      observacoes: consulta.observacoes,
      status: consulta.status,
      servico: {
        id: consulta.servico?.id,
        nome: consulta.servico?.nome,
        descricao: consulta.servico?.descricao,
        valor: consulta.servico?.valor,
        duracaoMin: consulta.servico?.duracaoMin
      },
      psicologa: {
        id: consulta.psicologa.id,
        nome: consulta.psicologa.usuario.nome,
        email: consulta.psicologa.usuario.email,
        telefone: consulta.psicologa.usuario.telefone,
        crp: consulta.psicologa.crp
      },
      pagamento: consulta.pagamento,
      createdAt: consulta.createdAt,
      updatedAt: consulta.updatedAt
    }));

    res.json({
      total: consultasFormatadas.length,
      consultas: consultasFormatadas
    });

  } catch (error) {
    console.error('Erro ao buscar consultas do paciente:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const historicoPaciente = async (req: AuthRequest, res: Response) => {
  try {
    const pacienteId = req.usuario.perfilId;

    if (req.usuario.tipo !== 'PACIENTE') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    const consultas = await prisma.consulta.findMany({
      where: { 
        pacienteId: pacienteId,
        status: {
          in: ['CONCLUIDA', 'CANCELADA']
        }
      },
      include: {
        psicologa: {
          include: {
            usuario: {
              select: {
                nome: true,
                email: true
              }
            }
          }
        },
        servico: true,
        pagamento: true
      },
      orderBy: { 
        data: 'desc' 
      }
    });

    const historicoFormatado = consultas.map(consulta => ({
      id: consulta.id,
      data: consulta.data,
      duracaoMin: consulta.servico?.duracaoMin,
      tipo: consulta.tipo,
      status: consulta.status,
      servico: {
        nome: consulta.servico?.nome,
        valor: consulta.servico?.valor
      },
      psicologa: {
        nome: consulta.psicologa.usuario.nome
      },
      pagamento: consulta.pagamento,
      createdAt: consulta.createdAt
    }));

    res.json({
      total: historicoFormatado.length,
      historico: historicoFormatado
    });

  } catch (error) {
    console.error('Erro ao buscar histórico do paciente:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};