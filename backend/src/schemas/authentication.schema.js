import { z } from 'zod';

const rutRegex = /^(\d{1,2}\.?\d{3}\.?\d{3}-[\dkK])$/;

const hasValidCheckDigit = (rut) => {
  const [numberPart, inputCheckDigit] = rut
    .replace(/\./g, '')
    .toUpperCase()
    .split('-');

  if (!numberPart || !/^\d+$/.test(numberPart) || !/^(?:\d|K)$/.test(inputCheckDigit ?? '')) {
    return false;
  }

  let sum = 0;
  let factor = 2;

  for (let index = numberPart.length - 1; index >= 0; index -= 1) {
    sum += Number(numberPart[index]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }

  const result = 11 - (sum % 11);
  const calculatedCheckDigit =
    result === 11 ? '0' : result === 10 ? 'K' : String(result);

  return inputCheckDigit === calculatedCheckDigit;
};

// Lista de dominios institucionales autorizados
const ALLOWED_DOMAINS = ['@ubiobio.cl', '@alumnos.ubiobio.cl'];

export const registrationSchema = z.object({
  body: z.object({
    nombre: z
      .string({ required_error: 'El nombre es obligatorio' })
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres'),

    rut: z
      .string({ required_error: 'El RUT es obligatorio' })
      .trim()
      .regex(rutRegex, 'Formato de RUT inválido. Ejemplo: 12345678-5')
      .refine(hasValidCheckDigit, {
        message: 'El dígito verificador del RUT no es válido'
      }),

    correo: z
      .string({ required_error: 'El correo es obligatorio' })
      .trim()
      .email('Debe ser un correo electrónico válido')
      .refine(
        (email) => ALLOWED_DOMAINS.some((dominio) => email.toLowerCase().endsWith(dominio)),
        { message: 'El correo debe pertenecer al dominio institucional (@ubiobio.cl o @alumnos.ubiobio.cl)' }
      ),

    password: z
      .string({ required_error: 'La contraseña es obligatoria' })
      .min(8, 'La contraseña debe tener al menos 8 caracteres')
  })
});

// VALIDA EL TOKEN RECIBIDO EN EL ENLACE DE VERIFICACION
export const verifyEmailSchema = z.object({
  query: z.object({
    token: z
      .string({ required_error: 'El token de verificación es obligatorio' })
      .trim()
      .min(1, 'El token no puede estar vacío')
  })
});

// Validación para el reenvío de correo (POST /api/auth/reenviar-verificacion)
export const resendVerificationSchema = z.object({
  body: z.object({
    correo: z
      .string({ required_error: 'El correo es obligatorio' })
      .trim()
      .email('Debe ser un correo electrónico válido')
      .toLowerCase()
  })
});

export const requestPasswordResetSchema = z.object({
  body: z.object({
    correo: z
      .string({ required_error: 'El correo es obligatorio' })
      .trim()
      .email('Debe ser un correo electrónico válido')
      .toLowerCase()
  })
});

export const resetPasswordSchema = z.object({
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
export const loginSchema = z.object({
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
export const updateRoleSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive('El ID debe ser mayor a 0')
  }),
  body: z.object({
    rol: z.enum(['USUARIO_UBB', 'ADMIN_PUNTO', 'ADMIN_SISTEMA'], {
      errorMap: () => ({ message: 'El rol indicado no es válido' })
    })
  })
});