import { Router } from 'express';
import { criarBloqueio, configurarHorarios, listarPsicologas, atualizarPsicologa, perfilPsicologa, listarPacientes, criarServico, listarServicos, atualizarServico, excluirServico } from '../controllers/psicologa.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', listarPsicologas);
router.use(authMiddleware);
router.post('/bloqueios', criarBloqueio);
router.post('/horarios', configurarHorarios);
router.put('/:id', atualizarPsicologa);
router.get('/perfil', perfilPsicologa);
router.get('/pacientes', listarPacientes);

// Serviços
router.post('/servicos', authMiddleware, criarServico);
router.get('/servicos', authMiddleware, listarServicos);
router.put('/servicos/:id', authMiddleware, atualizarServico);
router.delete('/servicos/:id', authMiddleware, excluirServico);

export default router;