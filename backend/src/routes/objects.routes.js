import { Router } from 'express';
import {
  createObject,
  updateObject,
  approveObject,
  deletePendingObject,
} from '../controllers/object.controller.js';
import {
  getApprovedObjects,
  getAllPendingObjects,
  getPendingObjectsByUser,
  getApprovedObjectsForPointAdmin,
  getObjectOptions,
} from '../controllers/objectList.controller.js';
import {
  getObjectPhoto,
  uploadObjectPhotos,
  deleteObjectPhoto,
} from '../controllers/objectPhoto.controller.js';
import { getDeliveryPoints } from '../controllers/objectPoint.controller.js';
import { authenticateSession, requireRole } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  updateObjectSchema,
  listObjectsQuerySchema,
  objectIdParamSchema,
  createObjectSchema,
} from '../schemas/object.schema.js';
import {
  objectPhotoParamsSchema,
  objectPhotoParamSchema,
} from '../schemas/photo.schema.js';
import { uploadObjectPhotos as uploadObjectPhotosMiddleware } from '../middlewares/photo-upload.middleware.js';

const router = Router();

router.post(
  '/',
  authenticateSession,
  requireRole('USUARIO_UBB', 'ADMIN_PUNTO', 'ADMIN_SISTEMA'),
  uploadObjectPhotosMiddleware,
  validate(createObjectSchema),
  createObject
);
router.get(
  '/',
  authenticateSession,
  requireRole('USUARIO_UBB', 'ADMIN_PUNTO', 'ADMIN_SISTEMA'),
  validate(listObjectsQuerySchema),
  getApprovedObjects
);
router.get(
  '/admin/approved',
  authenticateSession,
  validate(listObjectsQuerySchema),
  getApprovedObjectsForPointAdmin,
);
//router.get('/pending', authenticateSession, validate(listObjectsQuerySchema), getAllPendingObjects);
//router.get('/pending/user', authenticateSession, validate(listObjectsQuerySchema), getPendingObjectsByUser);
router.get('/pending', authenticateSession, requireRole('ADMIN_PUNTO', 'ADMIN_SISTEMA'), validate(listObjectsQuerySchema), getAllPendingObjects);
router.get('/pending/user', authenticateSession, requireRole('USUARIO_UBB'), validate(listObjectsQuerySchema), getPendingObjectsByUser);
router.get('/options', getObjectOptions);
router.get('/puntos-entrega', getDeliveryPoints);
router.patch('/:id', authenticateSession, validate(updateObjectSchema), updateObject);
router.patch('/:id/approve', authenticateSession, requireRole('ADMIN_PUNTO', 'ADMIN_SISTEMA'), validate(objectIdParamSchema), approveObject);
router.delete('/:id', authenticateSession, requireRole('ADMIN_PUNTO', 'ADMIN_SISTEMA'), validate(objectIdParamSchema), deletePendingObject);
router.post(
  '/:objectId/photos',
  authenticateSession,
  validate(objectPhotoParamSchema),
  uploadObjectPhotosMiddleware,
  uploadObjectPhotos
);
router.get(
  '/:objectId/photos/:photoId',
  authenticateSession,
  validate(objectPhotoParamsSchema),
  getObjectPhoto
);
router.delete(
  '/:objectId/photos/:photoId',
  authenticateSession,
  validate(objectPhotoParamsSchema),
  deleteObjectPhoto
);

export default router;