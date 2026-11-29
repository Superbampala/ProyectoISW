import { Router } from 'express';
import { validate } from '../middlewares/validate.middleware.js';
import {
  registrationSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  loginSchema,
  updateRoleSchema,
  requestPasswordResetSchema,
  resetPasswordSchema
} from '../schemas/authentication.schema.js';
import {
  registerAccount,
  verifyEmail,
  resendVerificationEmail,
  login,
  getProfile,
  logout,
  requestPasswordReset,
  resetPassword
} from '../controllers/authentication.controller.js';
import { authenticateSession, requireRole } from '../middlewares/auth.middleware.js';
import { listUsers, updateRole } from '../controllers/authentication.controller.js';

const router = Router();

// REGISTRO  DE UNA CUENTA
// POST /api/autenticacion/registro
router.post('/registro', validate(registrationSchema), registerAccount);

// VERIFICACION DEL ENLACE RECIBIDO POR CORREO
// GET /api/autenticacion/verificar?token=...
router.get('/verificar', validate(verifyEmailSchema), verifyEmail);

// REENVIO DEL ENLACE DE VERIFICACION
// POST /api/autenticacion/reenviar-verificacion
router.post('/reenviar-verificacion', validate(resendVerificationSchema), resendVerificationEmail);

// INICIO DE SESION
router.post('/login', validate(loginSchema), login);

// SOLICITUD DE RECUPERACION DE CONTRASENA
router.post(
  '/recuperar-password',
  validate(requestPasswordResetSchema),
  requestPasswordReset
);

// RESTABLECIMIENTO CON TOKEN DE UN SOLO USO
router.post(
  '/restablecer-password',
  validate(resetPasswordSchema),
  resetPassword
);

// PERFIL DEL USUARIO AUTENTICADO
router.get('/perfil', authenticateSession, getProfile);

// CIERRE DE SESION QUE REVOCARA TODOS LOS TOKENS DEL USUARIO
router.post('/logout', authenticateSession, logout);

// PERMITE A ADMIN SISTEMA VER LA LISTA DE USUARIOS 
router.get(
  '/usuarios',
  authenticateSession,
  requireRole('ADMIN_SISTEMA'),
  listUsers
);
// PERMITE A ADMIN SISTEMA ACTUALIZAR ROLES
router.patch(
  '/usuarios/:id/rol',
  authenticateSession,
  requireRole('ADMIN_SISTEMA'),
  validate(updateRoleSchema),
  updateRole
);

export default router;