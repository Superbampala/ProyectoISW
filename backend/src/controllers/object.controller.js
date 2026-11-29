import * as objectService from "../services/object.service.js";
import prisma from "../config/prisma.js";
import { sendDocumentAvailableEmail } from "../utils/mailer.js";

const NO_PERMISSION_MESSAGE = "No tienes permiso para realizar esta acción";

export const createObject = async (req, res) => {
  try {
    const newObject = await objectService.createObject(
      {
        ...req.body,
        usuarioHalladorId: req.user.id,
        usuarioRol: req.user.rol,
      },
      req.files,
    );

    const deadline = new Date(newObject.horaLimite).toLocaleTimeString(
      "es-CL",
      {
        timeZone: "America/Santiago",
        hour: "2-digit",
        minute: "2-digit",
      },
    );

    res.status(201).json({
      message: `Objeto pre-inscrito. Entrégalo en ${newObject.punto.nombre} antes de las ${deadline}`,
      preInscripcion: newObject,
    });
  } catch (error) {
    if (error.statusCode === 429) {
      return res.status(429).json({ error: error.message });
    }
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        error: "Cada fotografía debe pesar como máximo 10 MB",
      });
    }
    if (error.code === "LIMIT_UNEXPECTED_FILE") {
      return res.status(400).json({
        error: "Solo se permiten hasta 5 fotografías JPEG o PNG",
      });
    }
    console.error("Error al crear el objeto:", error);
    res.status(500).json({ error: "Error al crear el objeto" });
  }
};

export const updateObject = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: "Se requiere autenticación para editar un objeto",
      });
    }

    const pre = await objectService.getObjectById(req.params.id);
    if (!pre) {
      return res.status(404).json({ error: "Pre-inscripción no encontrada" });
    }

    const isPointAdmin = req.user.rol === "ADMIN_PUNTO";
    const isSystemAdmin = req.user.rol === "ADMIN_SISTEMA";
    const isAuthor = req.user.id === pre.usuarioHalladorId;

    if (!(isSystemAdmin || isPointAdmin || isAuthor)) {
      return res.status(403).json({ error: NO_PERMISSION_MESSAGE });
    }

    if (pre.estado !== "PENDIENTE") {
      return res.status(403).json({ error: NO_PERMISSION_MESSAGE });
    }

    const allowedFields = [
      "categoria",
      "titularRut",
      "titularNombre",
      "descripcion",
      "lugarHallazgo",
      "puntoId",
    ];

    const data = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) data[field] = req.body[field];
    }

    if (Object.keys(data).length === 0) {
      return res
        .status(400)
        .json({ error: "No se enviaron campos para editar" });
    }

    if (data.puntoId !== undefined) {
      const deliveryPoint = await prisma.puntoEntrega.findUnique({
        where: { id: Number(data.puntoId) },
        select: { id: true },
      });
      if (!deliveryPoint) {
        return res.status(404).json({ error: "El punto de entrega no existe" });
      }
    }

    const finalCategory = data.categoria ?? pre.categoria;
    const isDocument = finalCategory === "DOCUMENTOS_Y_TARJETAS";

    if (!isDocument) {
      if (req.body.titularRut != null || req.body.titularNombre != null) {
        return res.status(400).json({
          error:
            "Solo los objetos de categoría 'documentos' pueden tener titular",
        });
      }
      if (data.categoria !== undefined) {
        data.titularRut = null;
        data.titularNombre = null;
      }
    }

    const updated = await objectService.updateObject(req.params.id, data);
    return res.status(200).json(updated);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Error interno del servidor" });
  }
};

export const approveObject = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: "Se requiere autenticación para aprobar un objeto",
      });
    }

    const pre = await objectService.getObjectById(req.params.id);
    if (!pre)
      return res.status(404).json({ error: "Pre-inscripción no encontrada" });

    const isPointAdmin = req.user.rol === "ADMIN_PUNTO";
    const isSystemAdmin = req.user.rol === "ADMIN_SISTEMA";
    const isAuthor = req.user.id === pre.usuarioHalladorId;
    const isApproved = pre.estado === "APROBADO";

    const canApprove =
      (isSystemAdmin || isPointAdmin || isAuthor) && !isApproved;

    if (!canApprove) {
      return res.status(403).json({ error: NO_PERMISSION_MESSAGE });
    }

    const updated = await objectService.approveObject(
      req.params.id,
      req.user.id,
    );

    let notification = { status: "NOT_APPLICABLE", message: "" };
    if (
      updated.objeto.categoria === "DOCUMENTOS_Y_TARJETAS" &&
      updated.objeto.titularRut?.trim()
    ) {
      try {
        const match = await objectService.findVerifiedOwnerByRut(
          updated.objeto.titularRut,
        );

        if (match.status === "MATCH") {
          const deliveryPoint = await prisma.puntoEntrega.findUnique({
            where: { id: updated.objeto.puntoId },
            select: { nombre: true },
          });
          await sendDocumentAvailableEmail(
            match.user.correo,
            match.user.nombre,
            updated.objeto.descripcion,
            deliveryPoint?.nombre,
          );
          notification = {
            status: "SENT",
            message: "Se notificó por correo al titular registrado.",
          };
        } else if (match.status === "AMBIGUOUS") {
          notification = {
            status: "AMBIGUOUS",
            message:
              "Hay varias cuentas habilitadas con ese RUT; no se envió el correo.",
          };
        } else {
          notification = {
            status: "NO_MATCH",
            message:
              "No se encontró una cuenta habilitada con ese RUT; no se envió el correo.",
          };
        }
      } catch (notificationError) {
        console.error(
          "El objeto fue aprobado, pero no se pudo enviar el correo:",
          notificationError,
        );
        notification = {
          status: "ERROR",
          message: "El objeto fue aprobado, pero no se pudo enviar el correo.",
        };
      }
    }

    return res.status(200).json({ ...updated, notification });
  } catch (err) {
    console.error(err);
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    return res.status(500).json({ error: "Error interno del servidor" });
  }
};

export const deletePendingObject = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: "Se requiere autenticación para eliminar un objeto",
      });
    }
    const isPointAdmin = req.user.rol === "ADMIN_PUNTO";
    const isSystemAdmin = req.user.rol === "ADMIN_SISTEMA";
    const pre = await objectService.getObjectById(req.params.id);
    if (!pre)
      return res.status(404).json({ error: "Pre-inscripción no encontrada" });

    const isAuthor = req.user.id === pre.usuarioHalladorId;

    if (!isSystemAdmin && !isPointAdmin && !isAuthor) {
      return res.status(403).json({ error: NO_PERMISSION_MESSAGE });
    }
    if (pre.estado !== "PENDIENTE") {
      return res.status(403).json({
        error: "Solo se pueden eliminar objetos pendientes",
      });
    }

    await objectService.deleteObject(req.params.id, req.user.id);

    return res
      .status(200)
      .json({ message: "Pre-inscripción eliminada correctamente" });
  } catch (err) {
    console.error(err);
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    return res.status(500).json({ error: "Error interno del servidor" });
  }
};
