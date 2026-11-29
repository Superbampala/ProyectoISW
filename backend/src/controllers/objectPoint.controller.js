import * as objectService from "../services/object.services.js";

export const getDeliveryPoints = async (req, res) => {
  try {
    const deliveryPoints = await objectService.getDeliveryPoints();
    res.status(200).json(deliveryPoints);
  } catch (error) {
    console.error("Error al listar los puntos de entrega:", error);
    res.status(500).json({ error: "Error al listar los puntos de entrega" });
  }
};
