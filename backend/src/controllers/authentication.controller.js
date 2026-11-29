import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import prisma from '../config/prisma.js';
import {
  sendVerificationEmail,
  sendPasswordResetEmail
} from '../utils/mailer.js';

// Construye el enlace de un solo uso que permite verificar el correo.
const createVerificationLink = (token) => {
  const frontendUrl = process.env.FRONTEND_URL?.replace(/\/$/, '');

  if (!frontendUrl) {
    throw new Error('La variable FRONTEND_URL no está configurada');
  }

  return `${frontendUrl}/verificar-correo?token=${encodeURIComponent(token)}`;
};

// Construye el enlace temporal para cambiar la contraseña.
const createPasswordResetLink = (token) => {
  const frontendUrl = process.env.FRONTEND_URL?.replace(/\/$/, '');

  if (!frontendUrl) {
    throw new Error('La variable FRONTEND_URL no está configurada');
  }

  return `${frontendUrl}/?resetToken=${encodeURIComponent(token)}`;
};

const VERIFICATION_TOKEN_DURATION_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_DURATION_MS = 60 * 60 * 1000;
const INVALID_CREDENTIALS_MESSAGE = 'correo o contraseña incorrectos';
const VERIFICATION_RESEND_MESSAGE =
  'Si existe una cuenta pendiente de verificar con ese correo, te enviaremos un nuevo enlace.';
const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const INSTITUTIONAL_DOMAINS = ['@ubiobio.cl', '@alumnos.ubiobio.cl'];

// Acepta únicamente las direcciones de los dominios institucionales habilitados.
const isInstitutionalEmail = (email) =>
  INSTITUTIONAL_DOMAINS.some((domain) => email.endsWith(domain));

// Envía el enlace de verificación en segundo plano y registra errores SMTP sin bloquear el registro.
const sendEmailWithoutBlocking = (email, link) => {
  setImmediate(async () => {
    try {
      await sendVerificationEmail(email, link);
    } catch (error) {
      console.error('ERROR_ENVIO_CORREO_VERIFICACION', {
        email,
        message: error.message,
        date: new Date().toISOString()
      });
    }
  });
};

// Firma una sesión JWT con identidad, rol, versión de sesión y vencimiento.
const createSessionToken = (user) => {
  if (!JWT_SECRET) {
    throw new Error('La variable JWT_SECRET no está configurada');
  }

  return jwt.sign({
    sub: user.id,
    id: user.id,
    email: user.correo,
    rol: user.rol,
    versionSesion: user.versionSesion,
  }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

// Valida el registro, guarda la contraseña con bcrypt y crea una cuenta inhabilitada hasta verificar el correo.
export const registerAccount = async (req, res, next) => {
  try {
    if (!process.env.FRONTEND_URL?.trim()) {
      return res.status(500).json({
        status: 'error',
        message: 'Error de configuración del servidor. Intente más tarde.'
      });
    }

    const { nombre: name, rut, correo: email, password } = req.body;
    const normalizedName = name.trim();
    const normalizedRut = rut.trim().replace(/\./g, '').toUpperCase();
    const normalizedEmail = email.trim().toLowerCase();

    if (!isInstitutionalEmail(normalizedEmail)) {
      return res.status(400).json({
        status: 'fail',
        message: 'El correo debe pertenecer al dominio institucional (@ubiobio.cl o @alumnos.ubiobio.cl)'
      });
    }

    // Verificar si el correo ya existe en la base de datos
    const existingUser = await prisma.usuario.findUnique({
      where: { correo: normalizedEmail }
    });

    if (existingUser) {
      return res.status(400).json({
        status: 'fail',
        message: 'El correo ya se encuentra registrado en el sistema.'
      });
    }

    const existingRut = await prisma.usuario.findUnique({
      where: { rut: normalizedRut }
    });

    if (existingRut) {
      return res.status(400).json({
        status: 'fail',
        message: 'El RUT ya se encuentra registrado en el sistema.'
      });
    }

    // Hashear la contraseña antes de guardarla
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Generar un token de verificación único y establecer su expiración (24 horas)
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const tokenExpiration = new Date();
    tokenExpiration.setTime(tokenExpiration.getTime() + VERIFICATION_TOKEN_DURATION_MS);

    // Crear el usuario en estado deshabilitado
    const newUser = await prisma.usuario.create({
      data: {
        nombre: normalizedName,
        rut: normalizedRut,
        correo: normalizedEmail,
        passwordHash: passwordHash,
        habilitado: false, // Permanece inactivo hasta verificar correo
        tokenVerificacion: verificationToken,
        expiracionToken: tokenExpiration,
        rol: 'USUARIO_UBB' // Asignar rol por defecto
      }
    });

    // Construir el enlace de verificación que se enviará al correo del usuario
    const verificationLink = createVerificationLink(verificationToken);

    sendEmailWithoutBlocking(normalizedEmail, verificationLink);
    
    // Respuesta según el requerimiento
    return res.status(201).json({
      status: 'success',
      message: `Te enviamos un correo de verificación a ${newUser.correo}`
    });

  } catch (error) {
    // Pasa el error al error.middleware 
    next(error);
  }
};

// Comprueba vigencia y uso único del token, luego habilita la cuenta y lo invalida.
export const verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.query;

    // Buscar al usuario que posea este token
    const user = await prisma.usuario.findUnique({
      where: { tokenVerificacion: token }
    });

    // Caso 1: El enlace ya se usó o el token no existe
    if (!user) {
      return res.status(400).json({
        status: 'fail',
        message: 'El enlace de verificación es inválido o ya ha sido utilizado. Si aún no activas tu cuenta, solicita un nuevo correo.'
      });
    }

    // Caso 2: El enlace venció
    const now = new Date();
    if (user.expiracionToken && user.expiracionToken < now) {
      return res.status(400).json({
        status: 'fail',
        code: 'TOKEN_EXPIRED',
        message: 'El enlace de verificación ha caducado. Por favor, solicita el reenvío del correo.'
      });
    }

    // La condición del token hace que dos solicitudes concurrentes no puedan
    // habilitar la cuenta usando el mismo enlace.
    const updateResult = await prisma.usuario.updateMany({
      where: {
        id: user.id,
        tokenVerificacion: token,
        habilitado: false
      },
      data: {
        habilitado: true,
        tokenVerificacion: null,
        expiracionToken: null
      }
    });

    if (updateResult.count !== 1) {
      return res.status(400).json({
        status: 'fail',
        message: 'El enlace de verificación es inválido o ya ha sido utilizado. Si aún no activas tu cuenta, solicita un nuevo correo.'
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Correo verificado, ya puedes iniciar sesión.'
    });

  } catch (error) {
    next(error);
  }
};

// Compara las credenciales, exige una cuenta verificada y entrega su sesión JWT.
export const login = async (req, res, next) => {
  try {
    const { correo: email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.usuario.findUnique({
      where: { correo: normalizedEmail }
    });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        status: 'fail',
        message: INVALID_CREDENTIALS_MESSAGE
      });
    }

    if (!user.habilitado) {
      return res.status(403).json({
        status: 'fail',
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Debes verificar tu correo antes de iniciar sesión.'
      });
    }

    const token = createSessionToken(user);
    return res.status(200).json({
      status: 'success',
      message: 'Inicio de sesión exitoso.',
      token,
      usuario: {
        id: user.id,
        nombre: user.nombre,
        correo: user.correo,
        rol: user.rol
      }
    });
  } catch (error) {
    next(error);
  }
};

// Devuelve el perfil ya autenticado por el middleware de sesión.
export const getProfile = (req, res) => {
  return res.status(200).json({
    status: 'success',
    usuario: req.user
  });
};

// Incrementa la versión de sesión para revocar los JWT existentes del usuario.
export const logout = async (req, res, next) => {
  try {
    await prisma.usuario.update({
      where: { id: req.user.id },
      data: {
        versionSesion: { increment: 1 }
      }
    });

    return res.status(200).json({
      status: 'success',
      message: 'Sesión cerrada'
    });
  } catch (error) {
    next(error);
  }
};

// Solicita recuperación con respuesta uniforme y envía el enlace temporal sin bloquear la respuesta.
export const requestPasswordReset = async (req, res, next) => {
  try {
    const normalizedEmail = req.body.correo.trim().toLowerCase();
    const user = await prisma.usuario.findUnique({
      where: { correo: normalizedEmail }
    });

    if (user?.habilitado) {
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetTokenExpiration = new Date(Date.now() + PASSWORD_RESET_DURATION_MS);

      await prisma.usuario.update({
        where: { id: user.id },
        data: {
          tokenRecuperacion: resetToken,
          expiracionRecuperacion: resetTokenExpiration
        }
      });

      const resetLink = createPasswordResetLink(resetToken);
      setImmediate(async () => {
        try {
          await sendPasswordResetEmail(normalizedEmail, resetLink);
        } catch (error) {
          console.error('ERROR_ENVIO_CORREO_RECUPERACION', {
            email: normalizedEmail,
            message: error.message,
            date: new Date().toISOString()
          });
        }
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Si el correo está registrado, recibirás un enlace.'
    });
  } catch (error) {
    next(error);
  }
};

// Valida y consume una sola vez el token, guarda la nueva contraseña con bcrypt y revoca sesiones previas.
export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const user = await prisma.usuario.findUnique({
      where: { tokenRecuperacion: token }
    });

    if (!user) {
      return res.status(400).json({
        status: 'fail',
        code: 'RESET_TOKEN_INVALID',
        message: 'El enlace de recuperación es inválido o ya fue utilizado.'
      });
    }

    if (
      !user.expiracionRecuperacion ||
      user.expiracionRecuperacion <= new Date()
    ) {
      return res.status(400).json({
        status: 'fail',
        code: 'RESET_TOKEN_EXPIRED',
        message: 'El enlace de recuperación ha vencido.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const updateResult = await prisma.usuario.updateMany({
      where: {
        id: user.id,
        tokenRecuperacion: token,
        expiracionRecuperacion: { gt: new Date() }
      },
      data: {
        passwordHash,
        tokenRecuperacion: null,
        expiracionRecuperacion: null,
        versionSesion: { increment: 1 }
      }
    });

    if (updateResult.count !== 1) {
      return res.status(400).json({
        status: 'fail',
        code: 'RESET_TOKEN_INVALID',
        message: 'El enlace de recuperación es inválido o ya fue utilizado.'
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Contraseña actualizada'
    });
  } catch (error) {
    next(error);
  }
};

// Lista los datos de las cuentas para la ruta administrativa protegida por rol.
export const listUsers = async (req, res, next) => {
  try {
    const users = await prisma.usuario.findMany({
      select: {
        id: true,
        nombre: true,
        rut: true,
        correo: true,
        rol: true,
        habilitado: true
      },
      orderBy: { nombre: 'asc' }
    });
    return res.status(200).json({ status: 'success', usuarios: users });
  } catch (error) {
    next(error);
  }
};

// Actualiza el rol de una cuenta desde la función de administración del sistema.
export const updateRole = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { rol: role } = req.body;

    if (id === req.user.id && role !== 'ADMIN_SISTEMA') {
      return res.status(400).json({
        status: 'fail',
        message: 'No puedes quitarte el rol de ADMIN_SISTEMA a ti mismo.'
      });
    }

    const user = await prisma.usuario.update({
      where: { id },
      data: { rol: role },
      select: {
        id: true,
        nombre: true,
        correo: true,
        rol: true,
        habilitado: true
      }
    });

    return res.status(200).json({
      status: 'success',
      message: `El usuario ahora tiene el rol ${user.rol}.`,
      usuario: user
    });
  } catch (error) {
    next(error);
  }
};

// Renueva el token de una cuenta pendiente y solicita el envío de un nuevo enlace.
export const resendVerificationEmail = async (req, res, next) => {
  try {
    const email = req.body.correo;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.usuario.findUnique({
      where: { correo: normalizedEmail }
    });

    // Respuesta uniforme: no revelar si existe una cuenta ni si ya fue habilitada.
    if (!user || user.habilitado) {
      return res.status(200).json({
        status: 'success',
        message: VERIFICATION_RESEND_MESSAGE
      });
    }

    // Generar nuevo token y nueva expiración (ejemplo: 24 horas)
    const newToken = crypto.randomBytes(32).toString('hex');
    const newExpiration = new Date();
    newExpiration.setTime(newExpiration.getTime() + VERIFICATION_TOKEN_DURATION_MS);

    await prisma.usuario.update({
      where: { id: user.id },
      data: {
        tokenVerificacion: newToken,
        expiracionToken: newExpiration
      }
    });

    // Construir nuevo enlace
    const verificationLink = createVerificationLink(newToken);
    sendEmailWithoutBlocking(normalizedEmail, verificationLink);

    return res.status(200).json({
      status: 'success',
      message: VERIFICATION_RESEND_MESSAGE
    });

  } catch (error) {
    next(error);
  }
};