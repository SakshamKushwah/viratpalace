import { Router } from 'express';
import {
  deleteAdminImage,
  getUploadServiceStatus,
  uploadAdminImage,
} from '../controllers/uploadController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { requireOwner } from '../middleware/authMiddleware.js';
import { uploadSingleVerifiedImage } from '../middleware/uploadMiddleware.js';

const router = Router();

router.use(requireDbConnection);
router.use(...requireOwner);

router.get('/status', getUploadServiceStatus);
router.post('/image', uploadSingleVerifiedImage, uploadAdminImage);
router.delete('/image', deleteAdminImage);

export default router;
