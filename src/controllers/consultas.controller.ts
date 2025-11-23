import { Request, Response } from 'express';
import { PrismaClient, ConsultaStatus, TipoConsulta } from '@prisma/client';

const prisma = new PrismaClient();

interface AuthRequest extends Request {
  usuario?: any;
}

// Criar consulta
export const criarConsulta = async (req: AuthRequest, res: Response) => {
  try {
    const { psicologaId, servicoId, data, duracaoMin, tipo, observacoes } = req.body;
    const pacienteId = req.usuario.perfilId;

    // Verificar se o usuário é paciente
    if (req.usuario.tipo !== 'PACIENTE') {
      return res.status(403).json({ error: 'Apenas pacientes podem marcar consultas' });
    }

    // Verificar se psicóloga existe
    const psicologa = await prisma.psicologa.findUnique({
      where: { id: psicologaId },
      include: {
        usuario: {
          select: {
            nome: true
          }
        }
      }
    });

    if (!psicologa) {
      return res.status(404).json({ error: 'Psicóloga não encontrada' });
    }

    // Verificar se paciente existe
    const paciente = await prisma.paciente.findUnique({
      where: { id: pacienteId },
      include: {
        usuario: {
          select: {
            nome: true
          }
        }
      }
    });

    if (!paciente) {
      return res.status(404).json({ error: 'Paciente não encontrado' });
    }

    // Verificar se o serviço existe e pertence à psicóloga
    const servico = await prisma.servico.findFirst({
      where: {
        id: servicoId,
        psicologaId: psicologaId
      }
    });

    if (!servico) {
      return res.status(404).json({ error: 'Serviço não encontrado ou não pertence a esta psicóloga' });
    }

    // Calcular início e fim da consulta
    const inicioConsulta = new Date(data);
    const fimConsulta = new Date(inicioConsulta.getTime() + duracaoMin * 60000);

    // Verificar se o horário está dentro dos horários de trabalho da psicóloga
    const diaSemanaConsulta = inicioConsulta.getDay(); // 0 = domingo, 1 = segunda, etc.
    const horaMinutoConsulta = inicioConsulta.toTimeString().slice(0, 5); // "HH:MM"

    const horarioTrabalho = await prisma.horario.findFirst({
      where: {
        psicologaId,
        diaSemana: diaSemanaConsulta,
        inicio: { lte: horaMinutoConsulta },
        fim: { gte: horaMinutoConsulta }
      }
    });

    if (!horarioTrabalho) {
      return res.status(400).json({
        error: 'Horário fora do expediente da psicóloga'
      });
    }

    // Verificar se a consulta termina dentro do horário de trabalho
    const horaMinutoFimConsulta = fimConsulta.toTimeString().slice(0, 5);
    const horarioTrabalhoFim = await prisma.horario.findFirst({
      where: {
        psicologaId,
        diaSemana: diaSemanaConsulta,
        inicio: { lte: horaMinutoFimConsulta },
        fim: { gte: horaMinutoFimConsulta }
      }
    });

    if (!horarioTrabalhoFim) {
      return res.status(400).json({
        error: 'A consulta termina fora do expediente da psicóloga'
      });
    }

    // Verificar conflitos de horário para a psicóloga
    const conflitoPsicologa = await prisma.consulta.findFirst({
      where: {
        psicologaId,
        data: {
          gte: inicioConsulta,
          lt: fimConsulta,
        },
        status: {
          in: ['MARCADA', 'CONFIRMADA']
        }
      }
    });

    if (conflitoPsicologa) {
      return res.status(400).json({ error: 'Horário indisponível para a psicóloga' });
    }

    // Verificar conflitos de horário para o paciente
    const conflitoPaciente = await prisma.consulta.findFirst({
      where: {
        pacienteId,
        data: {
          gte: inicioConsulta,
          lt: fimConsulta,
        },
        status: {
          in: ['MARCADA', 'CONFIRMADA']
        }
      }
    });

    if (conflitoPaciente) {
      return res.status(400).json({ error: 'Você já tem uma consulta marcada neste horário' });
    }

    // Verificar bloqueios da psicóloga
    const bloqueio = await prisma.bloqueio.findFirst({
      where: {
        psicologaId,
        inicio: { lte: inicioConsulta },
        fim: { gte: fimConsulta }
      }
    });

    if (bloqueio) {
      return res.status(400).json({ error: 'A psicóloga está com a agenda bloqueada neste período' });
    }

    // Criar consulta
    const consulta = await prisma.consulta.create({
      data: {
        pacienteId,
        psicologaId,
        servicoId,
        data: inicioConsulta,
        tipo: tipo || 'PRESENCIAL',
        observacoes,
        status: 'MARCADA'
      },
      include: {
        paciente: {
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
        servico: true
      }
    });

    // Formatar resposta
    const respostaFormatada = {
      id: consulta.id,
      data: consulta.data,
      duracaoMin: consulta.servico?.duracaoMin,
      tipo: consulta.tipo,
      observacoes: consulta.observacoes,
      status: consulta.status,
      paciente: {
        id: consulta.paciente.id,
        nome: consulta.paciente.usuario.nome,
        email: consulta.paciente.usuario.email,
        telefone: consulta.paciente.usuario.telefone
      },
      psicologa: {
        id: consulta.psicologa.id,
        nome: consulta.psicologa.usuario.nome,
        email: consulta.psicologa.usuario.email,
        crp: consulta.psicologa.crp
      },
      createdAt: consulta.createdAt,
      updatedAt: consulta.updatedAt
    };

    res.status(201).json(respostaFormatada);
  } catch (error) {
    console.error('Erro ao criar consulta:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

// Listar minhas consultas
export const minhasConsultas = async (req: AuthRequest, res: Response) => {
  try {
    const usuarioId = req.usuario.id;
    const perfilId = req.usuario.perfilId;
    const tipo = req.usuario.tipo;

    let consultas;

    if (tipo === 'PACIENTE') {
      // Buscar consultas do paciente
      consultas = await prisma.consulta.findMany({
        where: { pacienteId: perfilId },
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
        orderBy: { data: 'asc' }
      });

      // Formatar resposta para paciente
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
          descicao: consulta.servico?.descricao,
          valor: consulta.servico?.valor,
          duracaoMin: consulta.servico?.duracaoMin
        },
        psicologa: {
          id: consulta.psicologa.id,
          nome: consulta.psicologa.usuario.nome,
          email: consulta.psicologa.usuario.email,
          telefone: consulta.psicologa.usuario.telefone,
          crp: consulta.psicologa.crp,
          especialidades: consulta.psicologa.especialidades ?
            consulta.psicologa.especialidades.split(', ').filter((e: string) => e.trim() !== '') : []
        },
        pagamento: consulta.pagamento,
        createdAt: consulta.createdAt,
        updatedAt: consulta.updatedAt
      }));

      res.json(consultasFormatadas);

    } else if (tipo === 'PSICOLOGA') {
      // Buscar consultas da psicóloga
      consultas = await prisma.consulta.findMany({
        where: { psicologaId: perfilId },
        include: {
          paciente: {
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
        orderBy: { data: 'asc' }
      });

      // Formatar resposta para psicóloga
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
        paciente: {
          id: consulta.paciente.id,
          nome: consulta.paciente.usuario.nome,
          email: consulta.paciente.usuario.email,
          telefone: consulta.paciente.usuario.telefone
        },
        pagamento: consulta.pagamento,
        createdAt: consulta.createdAt,
        updatedAt: consulta.updatedAt
      }));

      res.json(consultasFormatadas);

    } else {
      return res.status(403).json({ error: 'Tipo de usuário não permitido' });
    }

  } catch (error) {
    console.error('Erro ao buscar consultas:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

// Atualizar status da consulta
export const atualizarStatusConsulta = async (req: AuthRequest, res: Response) => {
  try {
    const { consultaId } = req.params;
    const { status } = req.body;
    const psicologaId = req.usuario.perfilId;

    console.log('DEBUG - Parâmetros recebidos:', {
      consultaId,
      tipoConsultaId: typeof consultaId,
      psicologaId,
      tipoPsicologaId: typeof psicologaId,
      status
    });

    const consultaIdNumero = parseInt(consultaId, 10);
    const psicologaIdNumero = parseInt(psicologaId, 10);

    if (isNaN(consultaIdNumero)) {
      return res.status(400).json({ error: 'ID da consulta inválido' });
    }

    if (isNaN(psicologaIdNumero)) {
      return res.status(400).json({ error: 'ID da psicóloga inválido' });
    }

    // Verificar se é psicóloga
    if (req.usuario.tipo !== 'PSICOLOGA') {
      return res.status(403).json({ error: 'Apenas psicólogas podem atualizar o status da consulta' });
    }

    // Validar status
    const statusValidos = ['MARCADA', 'CONFIRMADA', 'REALIZADA', 'CANCELADA'];
    if (!statusValidos.includes(status)) {
      return res.status(400).json({ error: 'Status inválido' });
    }

    // Verificar se a consulta existe e pertence à psicóloga
    const consulta = await prisma.consulta.findFirst({
      where: {
        id: consultaIdNumero,
        psicologaId: psicologaIdNumero
      }
    });

    console.log('DEBUG - Consulta encontrada:', consulta);

    if (!consulta) {
      return res.status(404).json({ error: 'Consulta não encontrada ou não pertence a esta psicóloga' });
    }

    // Atualizar status
    const consultaAtualizada = await prisma.consulta.update({
      where: {
        id: consultaIdNumero
      },
      data: { status },
      include: {
        paciente: {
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
        servico: true
      }
    });

    // Formatar resposta
    const respostaFormatada = {
      id: consultaAtualizada.id,
      data: consultaAtualizada.data,
      duracaoMin: consultaAtualizada.servico?.duracaoMin,
      tipo: consultaAtualizada.tipo,
      observacoes: consultaAtualizada.observacoes,
      status: consultaAtualizada.status,
      servico: {
        id: consultaAtualizada.servico?.id,
        nome: consultaAtualizada.servico?.nome,
        descricao: consultaAtualizada.servico?.descricao,
        valor: consultaAtualizada.servico?.valor,
        duracaoMin: consultaAtualizada.servico?.duracaoMin
      },
      paciente: {
        id: consultaAtualizada.paciente.id,
        nome: consultaAtualizada.paciente.usuario.nome,
        email: consultaAtualizada.paciente.usuario.email,
        telefone: consultaAtualizada.paciente.usuario.telefone
      },
      psicologa: {
        id: consultaAtualizada.psicologa.id,
        nome: consultaAtualizada.psicologa.usuario.nome,
        email: consultaAtualizada.psicologa.usuario.email
      },
      createdAt: consultaAtualizada.createdAt,
      updatedAt: consultaAtualizada.updatedAt
    };

    res.json({
      message: 'Status da consulta atualizado com sucesso',
      consulta: respostaFormatada
    });

  } catch (error: any) {
    console.error('Erro ao atualizar status da consulta:', error);

    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Consulta não encontrada' });
    }

    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error.message
    });
  }
};

// Cancelar consulta
export const cancelarConsulta = async (req: AuthRequest, res: Response) => {
  try {
    const { consultaId } = req.params;
    const perfilId = req.usuario.perfilId;
    const tipo = req.usuario.tipo;

    console.log('Cancelando consulta:', { consultaId, perfilId, tipo });

    const consultaIdNumero = parseInt(consultaId, 10);
    const perfilIdNumero = parseInt(perfilId, 10);

    if (isNaN(consultaIdNumero)) {
      return res.status(400).json({ error: 'ID da consulta inválido' });
    }

    // Verificar se a consulta existe
    const consulta = await prisma.consulta.findUnique({
      where: { id: consultaIdNumero },
      include: {
        paciente: true,
        psicologa: true
      }
    });

    if (!consulta) {
      return res.status(404).json({ error: 'Consulta não encontrada' });
    }

    // Verificar permissão: paciente pode cancelar sua consulta, psicóloga pode cancelar consultas dela
    if (tipo === 'PACIENTE' && consulta.pacienteId !== perfilIdNumero) {
      return res.status(403).json({ error: 'Você não tem permissão para cancelar esta consulta' });
    }

    if (tipo === 'PSICOLOGA' && consulta.psicologaId !== perfilIdNumero) {
      return res.status(403).json({ error: 'Você não tem permissão para cancelar esta consulta' });
    }

    // Verificar se a consulta já não está cancelada
    if (consulta.status === 'CANCELADA') {
      return res.status(400).json({ error: 'A consulta já está cancelada' });
    }

    // Cancelar consulta
    const consultaCancelada = await prisma.consulta.update({
      where: { id: consultaIdNumero },
      data: { status: 'CANCELADA' },
      include: {
        paciente: {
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
        servico: true
      }
    });

    // Formatar resposta
    const respostaFormatada = {
      id: consultaCancelada.id,
      data: consultaCancelada.data,
      duracaoMin: consultaCancelada.servico?.duracaoMin,
      tipo: consultaCancelada.tipo,
      observacoes: consultaCancelada.observacoes,
      status: consultaCancelada.status,
      servico: {
        id: consultaCancelada.servico?.id,
        nome: consultaCancelada.servico?.nome,
        descricao: consultaCancelada.servico?.descricao,
        valor: consultaCancelada.servico?.valor,
        duracaoMin: consultaCancelada.servico?.duracaoMin
      },
      paciente: {
        id: consultaCancelada.paciente.id,
        nome: consultaCancelada.paciente.usuario.nome,
        email: consultaCancelada.paciente.usuario.email,
        telefone: consultaCancelada.paciente.usuario.telefone
      },
      psicologa: {
        id: consultaCancelada.psicologa.id,
        nome: consultaCancelada.psicologa.usuario.nome,
        email: consultaCancelada.psicologa.usuario.email
      },
      createdAt: consultaCancelada.createdAt,
      updatedAt: consultaCancelada.updatedAt
    };

    res.json({
      message: 'Consulta cancelada com sucesso',
      consulta: respostaFormatada
    });

  } catch (error: any) {
    console.error('Erro ao cancelar consulta:', error);

    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Consulta não encontrada' });
    }

    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error.message
    });
  }
};

// Obter detalhes de uma consulta específica
export const verConsultaPorId = async (req: AuthRequest, res: Response) => {
  try {
    const { consultaId } = req.params;
    const perfilId = req.usuario.perfilId;
    const tipo = req.usuario.tipo;

    const consultaIdNumero = parseInt(consultaId, 10);
    const perfilIdNumero = parseInt(perfilId, 10);

    if (isNaN(consultaIdNumero)) {
      return res.status(400).json({ error: 'ID da consulta inválido' });
    }

    const consulta = await prisma.consulta.findUnique({
      where: { id: consultaIdNumero },
      include: {
        paciente: {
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
        pagamento: true,
        servico: true
      }
    });

    if (!consulta) {
      return res.status(404).json({ error: 'Consulta não encontrada' });
    }

    // Verificar permissão
    if (tipo === 'PACIENTE' && consulta.pacienteId !== perfilIdNumero) {
      return res.status(403).json({ error: 'Você não tem permissão para acessar esta consulta' });
    }

    if (tipo === 'PSICOLOGA' && consulta.psicologaId !== perfilIdNumero) {
      return res.status(403).json({ error: 'Você não tem permissão para acessar esta consulta' });
    }

    // Formatar resposta
    const respostaFormatada = {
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
      paciente: {
        id: consulta.paciente.id,
        nome: consulta.paciente.usuario.nome,
        email: consulta.paciente.usuario.email,
        telefone: consulta.paciente.usuario.telefone
      },
      psicologa: {
        id: consulta.psicologa.id,
        nome: consulta.psicologa.usuario.nome,
        email: consulta.psicologa.usuario.email,
        telefone: consulta.psicologa.usuario.telefone,
        crp: consulta.psicologa.crp,
        especialidades: consulta.psicologa.especialidades ?
          consulta.psicologa.especialidades.split(', ').filter((e: string) => e.trim() !== '') : [],
        bio: consulta.psicologa.bio
      },
      pagamento: consulta.pagamento,
      createdAt: consulta.createdAt,
      updatedAt: consulta.updatedAt
    };

    res.json(respostaFormatada);

  } catch (error: any) {
    console.error('Erro ao buscar consulta:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};