import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.routes';
import consultasRoutes from './routes/consultas.routes';
import psicologaRoutes from './routes/psicologa.routes';
import pacienteRoutes from './routes/paciente.routes'

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/auth', authRoutes);
app.use('/consultas', consultasRoutes);
app.use('/psicologa', psicologaRoutes);
app.use('/paciente', pacienteRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'API de Agendamento Psicológico funcionando!' });
});

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});