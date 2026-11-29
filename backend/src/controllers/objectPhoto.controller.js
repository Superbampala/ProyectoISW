import * as objectService from "../services/object.service.js";
import path from "node:path";
import fs from "node:fs/promises";
import { uploadDirectory } from "../middlewares/photo-upload.middleware.js";

const NO_PERMISSION_MESSAGE = "No tienes permiso para realizar esta acción";

const deleteUploadedFiles = (files) =>
  Promise.all(files.map((file) => fs.unlink(file.path).catch(() => undefined)));

export const getObjectPhoto = async (req, res) => {
  try {
    if (
      !["USUARIO_UBB", "ADMIN_PUNTO", "ADMIN_SISTEMA"].includes(req.user?.rol)
    ) {
      return res.status(403).json({
        error: "No tienes permiso para ver fotografías",
      });
    }

    const photo = await objectService.getObjectPhoto(req.params.photoId);
    if (!photo)
      return res.status(404).json({ error: "Fotografía no encontrada" });
    if (photo.objetoId !== Number(req.params.objectId)) {
      return res.status(404).json({ error: "Fotografía no encontrada" });
    }

    const isSystemAdmin = req.user?.rol === "ADMIN_SISTEMA";
    const isPointAdmin = req.user?.rol === "ADMIN_PUNTO";
    const isOwner = req.user?.id === photo.objeto.usuarioHalladorId;
    if (!isSystemAdmin && !isPointAdmin && !isOwner) {
      return res.status(403).json({ error: NO_PERMISSION_MESSAGE });
    }

    return res.sendFile(path.join(uploadDirectory, photo.urlArchivo));
  } catch (error) {
    console.error("Error al obtener la fotografía:", error);
    return res.status(500).json({ error: "Error al obtener la fotografía" });
  }
};

export const uploadObjectPhotos = async (req, res) => {
  try {
    const objectId = req.params.objectId;
    const uploadedFiles = req.files || [];

    const object = await objectService.getObjectById(objectId);

    if (!object) {
      await deleteUploadedFiles(uploadedFiles);
      return res.status(404).json({
        error: "Pre-inscripción no encontrada",
      });
    }

    const isSystemAdmin = req.user?.rol === "ADMIN_SISTEMA";
    const isPointAdmin = req.user?.rol === "ADMIN_PUNTO";
    const isOwner =
      req.user?.id === object.usuarioHalladorId &&
      object.estado === "PENDIENTE";
    const userCanEditPhotos = isSystemAdmin || isPointAdmin || isOwner;

    if (!userCanEditPhotos) {
      await deleteUploadedFiles(uploadedFiles);
      return res.status(403).json({
        error: NO_PERMISSION_MESSAGE,
      });
    }

    const photos = await objectService.addObjectPhotos(objectId, uploadedFiles);

    return res.status(201).json({
      message: "Fotografías agregadas correctamente",
      cantidad: photos.length,
    });
  } catch (error) {
    console.error("Error al agregar fotografías:", error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        error: error.message,
      });
    }

    return res.status(500).json({
      error: "Error al agregar fotografías",
    });
  }
};

export const deleteObjectPhoto = async (req, res) => {
  try {
    const object = await objectService.getObjectById(req.params.objectId);
    const isSystemAdmin = req.user?.rol === "ADMIN_SISTEMA";
    const isPointAdmin = req.user?.rol === "ADMIN_PUNTO";
    const isOwner =
      req.user?.id === object?.usuarioHalladorId &&
      object?.estado === "PENDIENTE";

    if (!isSystemAdmin && !isPointAdmin && !isOwner) {
      return res.status(403).json({ error: NO_PERMISSION_MESSAGE });
    }
    await objectService.removeObjectPhoto(
      req.params.objectId,
      req.params.photoId,
    );
    return res.status(204).send();
  } catch (error) {
    console.error("Error al eliminar la fotografía:", error);
    if (error.statusCode)
      return res.status(error.statusCode).json({ error: error.message });
    return res.status(500).json({ error: "Error al eliminar la fotografía" });
  }
};
