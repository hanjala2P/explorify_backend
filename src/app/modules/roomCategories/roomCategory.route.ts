import { Router } from 'express';
import auth from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { RoomCategoryController } from './roomCategory.controller';
import {
  createRoomCategorySchema,
  updateRoomCategorySchema,
  roomCategoryFilterSchema,
} from './roomCategory.validation';

const router = Router();

// Public routes
router.get('/', validateRequest(roomCategoryFilterSchema), RoomCategoryController.getAllRoomCategories);
router.get('/:id', RoomCategoryController.getSingleRoomCategory);

// Staff/Admin routes
router.post('/', auth('ADMIN', 'MANAGER'), validateRequest(createRoomCategorySchema), RoomCategoryController.createRoomCategory);
router.patch('/:id', auth('ADMIN', 'MANAGER'), validateRequest(updateRoomCategorySchema), RoomCategoryController.updateRoomCategory);
router.delete('/:id', auth('ADMIN'), RoomCategoryController.deleteRoomCategory);

export const RoomCategoryRoutes = router;