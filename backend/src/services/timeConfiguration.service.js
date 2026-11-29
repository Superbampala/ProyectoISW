import prisma from "../config/prisma.js";

const DEFAULT_DEADLINE_HOURS = 2;

export const getCurrentTimeConfiguration = async () => {
  const configuration = await prisma.configuracionHora.findFirst({
    orderBy: { fechaCambio: "desc" },
    include: {
      actualizadoPor: {
        select: { id: true, nombre: true },
      },
    },
  });

  if (!configuration) {
    return {
      horasLimite: DEFAULT_DEADLINE_HOURS,
      fechaCambio: null,
      actualizadoPor: null,
    };
  }

  return configuration;
};

export const createTimeConfiguration = (hoursLimit, updatedByUserId) =>
  prisma.configuracionHora.create({
    data: {
      horasLimite: Number(hoursLimit),
      actualizadoPorId: Number(updatedByUserId),
    },
    include: {
      actualizadoPor: {
        select: { id: true, nombre: true },
      },
    },
  });

export const getTimeConfigurationHistory = async ({
  page,
  limit,
  actualizadoPorId: updatedByUserId,
}) => {
  const where = updatedByUserId
    ? { actualizadoPorId: Number(updatedByUserId) }
    : {};
  const [records, total] = await prisma.$transaction([
    prisma.configuracionHora.findMany({
      where,
      orderBy: { fechaCambio: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        actualizadoPor: {
          select: { id: true, nombre: true },
        },
      },
    }),
    prisma.configuracionHora.count({ where }),
  ]);

  return { registros: records, total, pagina: page, limite: limit };
};