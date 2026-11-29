import jwt from 'jsonwebtoken';
import prisma from '../config/prisma.js';

const ADMINISTRATIVE_ROLES = ['ADMIN_SISTEMA'];

const extractToken = (req) => {
  const authorization = req.header('authorization');
  if (!authorization?.startsWith('Bearer ')) return null;
  return authorization.slice(7).trim();
};

const verifyToken = (token) => {
  const secret = process.env.JWT_SECRET || process.env.SESSION_SECRET;
  if (!secret || !token) return null;
  try {
    return jwt.verify(token, secret);
  } catch {
    return null;
  }
};

// VERIFICA LA SESION Y CARGA EL USUARIO ACTUAL EN req.user
export const authenticateSession = async (req, res, next) => {
  const payload = verifyToken(extractToken(req));
  if (!payload) {
    return res.status(401).json({
      status: 'fail',
      message: 'La sesión no es válida o ha expirado.'
    });
  }

  const userId = Number(payload.sub ?? payload.id);
  if (!Number.isInteger(userId)) {
    return res.status(401).json({
      status: 'fail',
      message: 'La sesión no es válida o ha expirado.'
    });
  }

  const user = await prisma.usuario.findUnique({
    where: { id: userId },
    select: {
      id: true,
      nombre: true,
      correo: true,
      rol: true,
      habilitado: true,
      versionSesion: true
    }
  });

  if (!user || !user.habilitado) {
    return res.status(401).json({
      status: 'fail',
      message: 'La sesión no es válida o ha expirado.'
    });
  }

  if (
    typeof payload.versionSesion !== 'number' ||
    payload.versionSesion !== user.versionSesion
  ) {
    return res.status(401).json({
      status: 'fail',
      message: 'La sesión no es válida o ha expirado.'
    });
  }

  const { versionSesion, ...publicUser } = user;
  req.user = publicUser;
  next();
};

// COMPRUEBA QUE EL USUARIO TENGA UNO DE LOS ROLES PERMITIDOS
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.rol)) {
    return res.status(403).json({
      status: 'fail',
      message: 'No tienes permiso para realizar esta acción'
    });
  }
  next();
};

export const ADMIN_ROLES = ADMINISTRATIVE_ROLES;
