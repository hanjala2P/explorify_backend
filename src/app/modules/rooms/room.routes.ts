import { Router } from 'express';
import auth from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { createRoomSchema, updateRoomSchema } from './room.validation';
import { upload } from '../../middlewares/upload';
import { RoomController } from './room.controller';

const router = Router();

// Public routes for listing and getting single room
router.get('/', RoomController.getAllRooms);
router.get('/:id', RoomController.getSingleRoom);

// Create room - ADMIN/MANAGER only
router.post(
  '/',
  auth('ADMIN', 'MANAGER'),
  upload.array('images', 10),
  validateRequest(createRoomSchema),
  RoomController.createRoom
);

// Update room - ADMIN/MANAGER can update all fields; HOUSEKEEPING can only update status
router.patch(
  '/:id',
  auth('ADMIN', 'MANAGER', 'HOUSEKEEPING'),
  upload.array('images', 10),
  validateRequest(updateRoomSchema),
  RoomController.updateRoom
);

// Delete room - ADMIN only
router.delete(
  '/:id',
  auth('ADMIN'),
  RoomController.deleteRoom
);

export const RoomRoutes = router;