import { Router } from 'express';
import { criarConsulta, minhasConsultas, atualizarStatusConsulta, cancelarConsulta, verConsultaPorId } from '../controllers/consultas.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware);
router.post('/criarConsulta', criarConsulta);
router.get('/', minhasConsultas);
router.put('/:consultaId/status', atualizarStatusConsulta);
router.delete('/:consultaId', cancelarConsulta);
router.get('/:consultaId', verConsultaPorId);


export default router;