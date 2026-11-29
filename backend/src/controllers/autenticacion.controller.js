import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import prisma from '../config/prisma.js';
import {
  enviarCorreoVerificacion,
  enviarCorreoRecuperacion
} from '../utils/mailer.js';

// Construye el enlace de un solo uso que permite verificar el correo.
const crearLinkVerificacion = (token) => {
  const frontendUrl = process.env.FRONTEND_URL?.replace(/\/$/, '');

  if (!frontendUrl) {
    throw new Error('La variable FRONTEND_URL no está configurada');
  }

  return `${frontendUrl}/verificar-correo?token=${encodeURIComponent(token)}`;
};

// Construye el enlace temporal para cambiar la contraseña.
const crearLinkRecuperacion = (token) => {
  const frontendUrl = process.env.FRONTEND_URL?.replace(/\/$/, '');

  if (!frontendUrl) {
    throw new Error('La variable FRONTEND_URL no está configurada');
  }

  return `${frontendUrl}/?resetToken=${encodeURIComponent(token)}`;
};

const DURACION_TOKEN_MS = 24 * 60 * 60 * 1000;
const DURACION_RECUPERACION_MS = 60 * 60 * 1000;
const MENSAJE_CREDENCIALES_INVALIDAS = 'correo o contraseña incorrectos';
const MENSAJE_REENVIO_VERIFICACION =
  'Si existe una cuenta pendiente de verificar con ese correo, te enviaremos un nuevo enlace.';
const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const DOMINIOS_INSTITUCIONALES = ['@ubiobio.cl', '@alumnos.ubiobio.cl'];

// Acepta únicamente las direcciones de los dominios institucionales habilitados.
const esCorreoInstitucional = (correo) =>
  DOMINIOS_INSTITUCIONALES.some((dominio) => correo.endsWith(dominio));

// Envía el enlace de verificación en segundo plano y registra errores SMTP sin bloquear el registro.
const enviarCorreoSinBloquear = (correo, enlace) => {
  setImmediate(async () => {
    try {
      await enviarCorreoVerificacion(correo, enlace);
    } catch (error) {
      console.error('ERROR_ENVIO_CORREO_VERIFICACION', {
        correo,
        mensaje: error.message,
        fecha: new Date().toISOString()
      });
    }
  });
};

// Firma una sesión JWT con identidad, rol, versión de sesión y vencimiento.
const crearTokenSesion = (usuario) => {
  if (!JWT_SECRET) {
    throw new Error('La variable JWT_SECRET no está configurada');
  }

  return jwt.sign({
    sub: usuario.id,
    id: usuario.id,
    email: usuario.correo,
    rol: usuario.rol,
    versionSesion: usuario.versionSesion,
  }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

// Valida el registro, guarda la contraseña con bcrypt y crea una cuenta inhabilitada hasta verificar el correo.
export const registrarCuenta = async (req, res, next) => {
  try {
    if (!process.env.FRONTEND_URL?.trim()) {
      return res.status(500).json({
        status: 'error',
        message: 'Error de configuración del servidor. Intente más tarde.'
      });
    }

    const { nombre, rut, correo, password } = req.body;
    const nombreNormalizado = nombre.trim();
    const rutNormalizado = rut.trim().replace(/\./g, '').toUpperCase();
    const correoNormalizado = correo.trim().toLowerCase();

    if (!esCorreoInstitucional(correoNormalizado)) {
      return res.status(400).json({
        status: 'fail',
        message: 'El correo debe pertenecer al dominio institucional (@ubiobio.cl o @alumnos.ubiobio.cl)'
      });
    }

    // Verificar si el correo ya existe en la base de datos
    const usuarioExistente = await prisma.usuario.findUnique({
      where: { correo: correoNormalizado }
    });

    if (usuarioExistente) {
      return res.status(400).json({
        status: 'fail',
        message: 'El correo ya se encuentra registrado en el sistema.'
      });
    }

    const rutExistente = await prisma.usuario.findUnique({
      where: { rut: rutNormalizado }
    });

    if (rutExistente) {
      return res.status(400).json({
        status: 'fail',
        message: 'El RUT ya se encuentra registrado en el sistema.'
      });
    }

    // Hashear la contraseña antes de guardarla
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Generar un token de verificación único y establecer su expiración (24 horas)
    const tokenVerificacion = crypto.randomBytes(32).toString('hex');
    const expiracionToken = new Date();
    expiracionToken.setTime(expiracionToken.getTime() + DURACION_TOKEN_MS);

    // Crear el usuario en estado deshabilitado
    const nuevoUsuario = await prisma.usuario.create({
      data: {
        nombre: nombreNormalizado,
        rut: rutNormalizado,
        correo: correoNormalizado,
        passwordHash: passwordHash,
        habilitado: false, // Permanece inactivo hasta verificar correo
        tokenVerificacion,
        expiracionToken,
        rol: 'USUARIO_UBB' // Asignar rol por defecto
      }
    });

    // Construir el enlace de verificación que se enviará al correo del usuario
    const enlaceVerificacion = crearLinkVerificacion(tokenVerificacion);

    enviarCorreoSinBloquear(correoNormalizado, enlaceVerificacion);
    
    // Respuesta según el requerimiento
    return res.status(201).json({
      status: 'success',
      message: `Te enviamos un correo de verificación a ${nuevoUsuario.correo}`
    });

  } catch (error) {
    // Pasa el error al error.middleware 
    next(error);
  }
};

// Comprueba vigencia y uso único del token, luego habilita la cuenta y lo invalida.
export const verificarCorreo = async (req, res, next) => {
  try {
    const { token } = req.query;

    // Buscar al usuario que posea este token
    const usuario = await prisma.usuario.findUnique({
      where: { tokenVerificacion: token }
    });

    // Caso 1: El enlace ya se usó o el token no existe
    if (!usuario) {
      return res.status(400).json({
        status: 'fail',
        message: 'El enlace de verificación es inválido o ya ha sido utilizado. Si aún no activas tu cuenta, solicita un nuevo correo.'
      });
    }

    // Caso 2: El enlace venció
    const ahora = new Date();
    if (usuario.expiracionToken && usuario.expiracionToken < ahora) {
      return res.status(400).json({
        status: 'fail',
        code: 'TOKEN_EXPIRED',
        message: 'El enlace de verificación ha caducado. Por favor, solicita el reenvío del correo.'
      });
    }

    // La condición del token hace que dos solicitudes concurrentes no puedan
    // habilitar la cuenta usando el mismo enlace.
    const actualizacion = await prisma.usuario.updateMany({
      where: {
        id: usuario.id,
        tokenVerificacion: token,
        habilitado: false
      },
      data: {
        habilitado: true,
        tokenVerificacion: null,
        expiracionToken: null
      }
    });

    if (actualizacion.count !== 1) {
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
export const iniciarSesion = async (req, res, next) => {
  try {
    const { correo, password } = req.body;
    const correoNormalizado = correo.trim().toLowerCase();
    const usuario = await prisma.usuario.findUnique({
      where: { correo: correoNormalizado }
    });

    if (!usuario || !(await bcrypt.compare(password, usuario.passwordHash))) {
      return res.status(401).json({
        status: 'fail',
        message: MENSAJE_CREDENCIALES_INVALIDAS
      });
    }

    if (!usuario.habilitado) {
      return res.status(403).json({
        status: 'fail',
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Debes verificar tu correo antes de iniciar sesión.'
      });
    }

    const token = crearTokenSesion(usuario);
    return res.status(200).json({
      status: 'success',
      message: 'Inicio de sesión exitoso.',
      token,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        correo: usuario.correo,
        rol: usuario.rol
      }
    });
  } catch (error) {
    next(error);
  }
};

// Devuelve el perfil ya autenticado por el middleware de sesión.
export const obtenerPerfil = (req, res) => {
  return res.status(200).json({
    status: 'success',
    usuario: req.user
  });
};

// Incrementa la versión de sesión para revocar los JWT existentes del usuario.
export const cerrarSesion = async (req, res, next) => {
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
export const solicitarRecuperacionPassword = async (req, res, next) => {
  try {
    const correoNormalizado = req.body.correo.trim().toLowerCase();
    const usuario = await prisma.usuario.findUnique({
      where: { correo: correoNormalizado }
    });

    if (usuario?.habilitado) {
      const tokenRecuperacion = crypto.randomBytes(32).toString('hex');
      const expiracionRecuperacion = new Date(Date.now() + DURACION_RECUPERACION_MS);

      await prisma.usuario.update({
        where: { id: usuario.id },
        data: {
          tokenRecuperacion,
          expiracionRecuperacion
        }
      });

      const enlace = crearLinkRecuperacion(tokenRecuperacion);
      setImmediate(async () => {
        try {
          await enviarCorreoRecuperacion(correoNormalizado, enlace);
        } catch (error) {
          console.error('ERROR_ENVIO_CORREO_RECUPERACION', {
            correo: correoNormalizado,
            mensaje: error.message,
            fecha: new Date().toISOString()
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
export const restablecerPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const usuario = await prisma.usuario.findUnique({
      where: { tokenRecuperacion: token }
    });

    if (!usuario) {
      return res.status(400).json({
        status: 'fail',
        code: 'RESET_TOKEN_INVALID',
        message: 'El enlace de recuperación es inválido o ya fue utilizado.'
      });
    }

    if (
      !usuario.expiracionRecuperacion ||
      usuario.expiracionRecuperacion <= new Date()
    ) {
      return res.status(400).json({
        status: 'fail',
        code: 'RESET_TOKEN_EXPIRED',
        message: 'El enlace de recuperación ha vencido.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const actualizacion = await prisma.usuario.updateMany({
      where: {
        id: usuario.id,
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

    if (actualizacion.count !== 1) {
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
export const listarUsuarios = async (req, res, next) => {
  try {
    const usuarios = await prisma.usuario.findMany({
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
    return res.status(200).json({ status: 'success', usuarios });
  } catch (error) {
    next(error);
  }
};

// Actualiza el rol de una cuenta desde la función de administración del sistema.
export const actualizarRol = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { rol } = req.body;

    if (id === req.user.id && rol !== 'ADMIN_SISTEMA') {
      return res.status(400).json({
        status: 'fail',
        message: 'No puedes quitarte el rol de ADMIN_SISTEMA a ti mismo.'
      });
    }

    const usuario = await prisma.usuario.update({
      where: { id },
      data: { rol },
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
      message: `El usuario ahora tiene el rol ${usuario.rol}.`,
      usuario
    });
  } catch (error) {
    next(error);
  }
};

// Renueva el token de una cuenta pendiente y solicita el envío de un nuevo enlace.
export const reenviarCorreoVerificacion = async (req, res, next) => {
  try {
    const { correo } = req.body;
    const correoNormalizado = correo.trim().toLowerCase();

    const usuario = await prisma.usuario.findUnique({
      where: { correo: correoNormalizado }
    });

    // Respuesta uniforme: no revelar si existe una cuenta ni si ya fue habilitada.
    if (!usuario || usuario.habilitado) {
      return res.status(200).json({
        status: 'success',
        message: MENSAJE_REENVIO_VERIFICACION
      });
    }

    // Generar nuevo token y nueva expiración (ejemplo: 24 horas)
    const nuevoToken = crypto.randomBytes(32).toString('hex');
    const nuevaExpiracion = new Date();
    nuevaExpiracion.setTime(nuevaExpiracion.getTime() + DURACION_TOKEN_MS);

    await prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        tokenVerificacion: nuevoToken,
        expiracionToken: nuevaExpiracion
      }
    });

    // Construir nuevo enlace
    const enlaceVerificacion = crearLinkVerificacion(nuevoToken);
    enviarCorreoSinBloquear(correoNormalizado, enlaceVerificacion);

    return res.status(200).json({
      status: 'success',
      message: MENSAJE_REENVIO_VERIFICACION
    });

  } catch (error) {
    next(error);
  }
};