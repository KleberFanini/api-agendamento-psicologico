import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient, UserType } from '@prisma/client';

const prisma = new PrismaClient();

export const register = async (req: Request, res: Response) => {
  try {
    const { nome, email, senha, telefone, data_nascimento, tipo, crp, especialidades, valor_consulta, bio } = req.body;

    // Verificar se usuário já existe
    const usuarioExistente = await prisma.usuario.findUnique({
      where: { email }
    });

    if (usuarioExistente) {
      return res.status(400).json({ error: 'Email já cadastrado' });
    }

    const senhaCriptografada = await bcrypt.hash(senha, 10);

    // Criar usuário base
    const usuario = await prisma.usuario.create({
      data: {
        nome,
        email,
        telefone,
        senhaHash: senhaCriptografada,
        data_nascimento: data_nascimento ? new Date(data_nascimento) : null,
        tipo: tipo as UserType,
        // Criar perfil específico baseado no tipo
        ...(tipo === 'PACIENTE' && {
          paciente: {
            create: {}
          }
        }),
        ...(tipo === 'PSICOLOGA' && {
          psicologa: {
            create: {
              crp,
              especialidades,
              valor_consulta: valor_consulta ? parseFloat(valor_consulta) : null,
              bio
            }
          }
        })
      },
      include: {
        paciente: true,
        psicologa: true
      }
    });

    const perfilId = usuario.tipo === 'PACIENTE' ? usuario.paciente?.id : usuario.psicologa?.id;

    const token = jwt.sign(
      { 
        id: usuario.id, 
        email: usuario.email, 
        tipo: usuario.tipo,
        perfilId
      },
      process.env.JWT_SECRET!,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      message: 'Usuário criado com sucesso',
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        telefone: usuario.telefone,
        tipo: usuario.tipo,
        perfil: usuario.tipo === 'PACIENTE' ? usuario.paciente : usuario.psicologa
      }
    });
  } catch (error) {
    console.error('Erro no registro:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, senha } = req.body;

    // Buscar usuário com ambos os perfis
    const usuario = await prisma.usuario.findUnique({
      where: { email },
      include: {
        paciente: true,
        psicologa: true
      }
    });

    if (!usuario) {
      return res.status(400).json({ error: 'Credenciais inválidas' });
    }

    // Verificar se a senhaHash existe
    if (!usuario.senhaHash) {
      console.log('DEBUG - ERRO: senhaHash está vazia/nula no banco');
      return res.status(400).json({ error: 'Credenciais inválidas' });
    }

    // Verificar se a senha foi fornecida
    if (!senha) {
      console.log('DEBUG - ERRO: senha não foi fornecida');
      return res.status(400).json({ error: 'Senha é obrigatória' });
    }
   
    const senhaValida = await bcrypt.compare(senha, usuario.senhaHash);

    if (!senhaValida) {
      return res.status(400).json({ error: 'Credenciais inválidas' });
    }

    const perfilId = usuario.tipo === 'PACIENTE' ? usuario.paciente?.id : usuario.psicologa?.id;

    const token = jwt.sign(
      { 
        id: usuario.id, 
        email: usuario.email, 
        tipo: usuario.tipo,
        perfilId
      },
      process.env.JWT_SECRET!,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Login realizado com sucesso',
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        telefone: usuario.telefone,
        tipo: usuario.tipo,
        perfil: usuario.tipo === 'PACIENTE' ? usuario.paciente : usuario.psicologa
      }
    });
  } catch (error) {
    console.error('Erro no login:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

// Método opcional: registrar apenas paciente (backward compatibility)
export const registerPaciente = async (req: Request, res: Response) => {
  try {
    const { nome, email, senha, telefone, data_nascimento } = req.body;

    const usuarioExistente = await prisma.usuario.findUnique({
      where: { email }
    });

    if (usuarioExistente) {
      return res.status(400).json({ error: 'Email já cadastrado' });
    }

    const senhaCriptografada = await bcrypt.hash(senha, 10);

    const usuario = await prisma.usuario.create({
      data: {
        nome,
        email,
        telefone,
        senhaHash: senhaCriptografada,
        data_nascimento: data_nascimento ? new Date(data_nascimento) : null,
        tipo: UserType.PACIENTE,
        paciente: {
          create: {}
        }
      },
      include: {
        paciente: true
      }
    });

    const token = jwt.sign(
      { 
        id: usuario.id, 
        email: usuario.email, 
        tipo: usuario.tipo,
        perfilId: usuario.paciente?.id
      },
      process.env.JWT_SECRET!,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      message: 'Paciente criado com sucesso',
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        telefone: usuario.telefone,
        tipo: usuario.tipo,
        perfil: usuario.paciente
      }
    });
  } catch (error) {
    console.error('Erro no registro do paciente:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

// Método opcional: registrar apenas psicóloga (backward compatibility)
export const registerPsicologa = async (req: Request, res: Response) => {
  try {
    const { nome, email, senha, crp, especialidades, valor_consulta, bio } = req.body;

    const usuarioExistente = await prisma.usuario.findUnique({
      where: { email }
    });

    if (usuarioExistente) {
      return res.status(400).json({ error: 'Email já cadastrado' });
    }

    const senhaCriptografada = await bcrypt.hash(senha, 10);

    const usuario = await prisma.usuario.create({
      data: {
        nome,
        email,
        senhaHash: senhaCriptografada,
        tipo: UserType.PSICOLOGA,
        psicologa: {
          create: {
            crp,
            especialidades,
            valor_consulta: valor_consulta ? parseFloat(valor_consulta) : null,
            bio
          }
        }
      },
      include: {
        psicologa: true
      }
    });

    const token = jwt.sign(
      { 
        id: usuario.id, 
        email: usuario.email, 
        tipo: usuario.tipo,
        perfilId: usuario.psicologa?.id
      },
      process.env.JWT_SECRET!,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      message: 'Psicóloga criada com sucesso',
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        tipo: usuario.tipo,
        perfil: usuario.psicologa
      }
    });
  } catch (error) {
    console.error('Erro no registro da psicóloga:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};