import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

interface AuthRequest extends Request {
  usuario?: {
    id: number;
    email: string;
    tipo: string;
    perfilId?: number;
  };
}

export const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ error: 'Acesso negado. Token não fornecido.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
    req.usuario = {
      id: decoded.id,
      email: decoded.email,
      tipo: decoded.tipo,
      perfilId: decoded.perfilId
    };
    next();
  } catch (error) {
    res.status(401).json({ error: 'Token inválido.' });
  }
};