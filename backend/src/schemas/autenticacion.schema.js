import { z } from 'zod';

const rutRegex = /^(\d{1,2}\.?\d{3}\.?\d{3}-[\dkK])$/;

const tieneDigitoVerificadorValido = (rut) => {
  const [numero, digitoIngresado] = rut
    .replace(/\./g, '')
    .toUpperCase()
    .split('-');

  if (!numero || !/^\d+$/.test(numero) || !/^(?:\d|K)$/.test(digitoIngresado ?? '')) {
    return false;
  }

  let suma = 0;
  let factor = 2;

  for (let indice = numero.length - 1; indice >= 0; indice -= 1) {
    suma += Number(numero[indice]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }

  const resultado = 11 - (suma % 11);
  const digitoCalculado =
    resultado === 11 ? '0' : resultado === 10 ? 'K' : String(resultado);

  return digitoIngresado === digitoCalculado;
};

// Lista de dominios institucionales autorizados
const DOMINIOS_PERMITIDOS = ['@ubiobio.cl', '@alumnos.ubiobio.cl'];

export const registroSchema = z.object({
  body: z.object({
    nombre: z
      .string({ required_error: 'El nombre es obligatorio' })
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres'),

    rut: z
      .string({ required_error: 'El RUT es obligatorio' })
      .trim()
      .regex(rutRegex, 'Formato de RUT inválido. Ejemplo: 12345678-5')
      .refine(tieneDigitoVerificadorValido, {
        message: 'El dígito verificador del RUT no es válido'
      }),

    correo: z
      .string({ required_error: 'El correo es obligatorio' })
      .trim()
      .email('Debe ser un correo electrónico válido')
      .refine(
        (email) => DOMINIOS_PERMITIDOS.some((dominio) => email.toLowerCase().endsWith(dominio)),
        { message: 'El correo debe pertenecer al dominio institucional (@ubiobio.cl o @alumnos.ubiobio.cl)' }
      ),

    password: z
      .string({ required_error: 'La contraseña es obligatoria' })
      .min(8, 'La contraseña debe tener al menos 8 caracteres')
  })
});

// VALIDA EL TOKEN RECIBIDO EN EL ENLACE DE VERIFICACION
export const verificarCorreoSchema = z.object({
  query: z.object({
    token: z
      .string({ required_error: 'El token de verificación es obligatorio' })
      .trim()
      .min(1, 'El token no puede estar vacío')
  })
});

// Validación para el reenvío de correo (POST /api/auth/reenviar-verificacion)
export const reenviarVerificacionSchema = z.object({
  body: z.object({
    correo: z
      .string({ required_error: 'El correo es obligatorio' })
      .trim()
      .email('Debe ser un correo electrónico válido')
      .toLowerCase()
  })
});

export const solicitarRecuperacionSchema = z.object({
  body: z.object({
    correo: z
      .string({ required_error: 'El correo es obligatorio' })
      .trim()
      .email('Debe ser un correo electrónico válido')
      .toLowerCase()
  })
});

export const restablecerPasswordSchema = z.object({
  body: z.object({
    token: z
      .string({ required_error: 'El token es obligatorio' })
      .trim()
      .min(1, 'El token no puede estar vacío'),
    password: z
      .string({ required_error: 'La contraseña es obligatoria' })
      .min(8, 'La contraseña debe tener al menos 8 caracteres')
  })
});

// VALIDA LAS CREDENCIALES DEL INICIO DE SESION
export const inicioSesionSchema = z.object({
  body: z.object({
    correo: z
      .string({ required_error: 'El correo es obligatorio' })
      .trim()
      .email('Debe ser un correo electrónico válido')
      .toLowerCase(),
    password: z
      .string({ required_error: 'La contraseña es obligatoria' })
      .min(1, 'La contraseña es obligatoria')
  })
});

// VALIDA LOS ROLES QUE PUEDE ASIGNAR EL ADMINISTRADOR DEL SISTEMA
export const actualizarRolSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive('El ID debe ser mayor a 0')
  }),
  body: z.object({
    rol: z.enum(['USUARIO_UBB', 'ADMIN_PUNTO', 'ADMIN_SISTEMA'], {
      errorMap: () => ({ message: 'El rol indicado no es válido' })
    })
  })
});