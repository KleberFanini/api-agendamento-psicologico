import { Router } from 'express';
import { perfilPaciente, atualizarPerfilPaciente, consultasPaciente, historicoPaciente } from '../controllers/paciente.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware);

router.get('/perfil', perfilPaciente);
router.put('/perfil', atualizarPerfilPaciente);
router.get('/consultas', consultasPaciente);
router.get('/historico', historicoPaciente);

export default router;