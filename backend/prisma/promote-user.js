import 'dotenv/config';
import prisma from '../src/config/prisma.js';

const [email, role = 'ADMIN_SISTEMA'] = process.argv.slice(2);
const validRoles = ['USUARIO_UBB', 'ADMIN_PUNTO', 'ADMIN_SISTEMA'];

if (!email || !validRoles.includes(role)) {
  console.error('Uso: npm run promote:user -- correo@ubiobio.cl [USUARIO_UBB|ADMIN_PUNTO|ADMIN_SISTEMA]');
  process.exitCode = 1;
} else {
  try {
    const user = await prisma.usuario.update({
      where: { correo: email.toLowerCase() },
      data: { rol: role },
      select: { id: true, nombre: true, correo: true, rol: true, habilitado: true }
    });

    console.log(`Rol actualizado: ${user.correo} -> ${user.rol}`);
    if (!user.habilitado) {
      console.warn('Advertencia: la cuenta aún no está verificada.');
    }
  } catch (error) {
    if (error.code === 'P2025') {
      console.error('No existe una cuenta con ese correo.');
    } else {
      console.error('No fue posible actualizar el rol:', error.message);
    }
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
