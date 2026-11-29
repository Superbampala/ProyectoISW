import { Router } from "express";
import {
  createTimeConfiguration,
  getCurrentTimeConfiguration,
  getTimeConfigurationHistory,
} from "../controllers/timeConfiguration.controller.js";
import { authenticateSession } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  listTimeConfigurationsQuerySchema,
  createTimeConfigurationSchema,
} from "../schemas/timeConfiguration.schema.js";

const router = Router();

router.get("/", authenticateSession, getCurrentTimeConfiguration);
router.get(
  "/historial",
  authenticateSession,
  validate(listTimeConfigurationsQuerySchema),
  getTimeConfigurationHistory,
);
router.post(
  "/",
  authenticateSession,
  validate(createTimeConfigurationSchema),
  createTimeConfiguration,
);

export default router;