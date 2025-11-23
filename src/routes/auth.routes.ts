import { Router } from 'express';
import { 
  register, 
  login, 
  registerPaciente, 
  registerPsicologa 
} from '../controllers/auth.controller';

const router = Router();

// Novo endpoint unificado
router.post('/register', register);

// Endpoints específicos (opcionais - para backward compatibility)
router.post('/register/paciente', registerPaciente);
router.post('/register/psicologa', registerPsicologa);

router.post('/login', login);

export default router;