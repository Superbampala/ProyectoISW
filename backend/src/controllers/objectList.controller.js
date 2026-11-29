import * as objectService from "../services/object.services.js";

export const getObjectOptions = async (req, res) => {
  try {
    const options = await objectService.getObjectOptions();
    res.status(200).json(options);
  } catch (error) {
    console.error("Error al obtener las opciones de objetos:", error);
    res.status(500).json({ error: "Error al obtener las opciones de objetos" });
  }
};

export const getAllPendingObjects = async (req, res) => {
  try {
    const pendingObjects = await objectService.getAllPendingObjects(
      req.query.page,
      req.query.limit,
      req.user,
      {
        categoria: req.query.categoria,
        puntoId: req.query.puntoId,
        desde: req.query.desde,
        hasta: req.query.hasta,
      },
    );
    res.status(200).json(pendingObjects);
  } catch (error) {
    console.error("Error al obtener los objetos pendientes:", error);
    res.status(500).json({ error: "Error al obtener los objetos pendientes" });
  }
};

export const getPendingObjectsByUser = async (req, res) => {
  try {
    const pendingObjects = await objectService.getPendingObjectsByUser(
      req.user.id,
      req.query.page,
      req.query.limit,
      {
        categoria: req.query.categoria,
        puntoId: req.query.puntoId,
        desde: req.query.desde,
        hasta: req.query.hasta,
      },
    );
    res.status(200).json(pendingObjects);
  } catch (error) {
    console.error(
      "Error al obtener los objetos pendientes del usuario:",
      error,
    );
    res
      .status(500)
      .json({ error: "Error al obtener los objetos pendientes del usuario" });
  }
};

export const getApprovedObjects = async (req, res) => {
  try {
    const approvedObjects = await objectService.getApprovedObjects(
      req.query.page,
      req.query.limit,
      {
        categoria: req.query.categoria,
        puntoId: req.query.puntoId,
        desde: req.query.desde,
        hasta: req.query.hasta,
      },
      ["ADMIN_PUNTO", "ADMIN_SISTEMA"].includes(req.user?.rol),
    );
    res.status(200).json(approvedObjects);
  } catch (error) {
    console.error("Error al obtener los objetos aprobados:", error);
    res.status(500).json({ error: "Error al obtener los objetos aprobados" });
  }
};

export const getApprovedObjectsForPointAdmin = async (req, res) => {
  if (req.user?.rol !== "ADMIN_PUNTO") {
    return res.status(403).json({
      error: "Solo un administrador de punto puede ver fotografías",
    });
  }

  try {
    const approvedObjects = await objectService.getApprovedObjectsForPointAdmin(
      req.query.page,
      req.query.limit,
      {
        categoria: req.query.categoria,
        puntoId: req.query.puntoId,
        desde: req.query.desde,
        hasta: req.query.hasta,
      },
    );
    return res.status(200).json(approvedObjects);
  } catch (error) {
    console.error("Error al obtener los objetos aprobados:", error);
    return res
      .status(500)
      .json({ error: "Error al obtener los objetos aprobados" });
  }
};
