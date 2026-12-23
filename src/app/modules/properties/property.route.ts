import { Router } from 'express';
import auth from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { PropertyController } from './property.controller';
import {
  createPropertySchema,
  updatePropertySchema,
  propertyFilterSchema,
} from './property.validation';

const router = Router();

// Public routes
router.get('/', validateRequest(propertyFilterSchema), PropertyController.getAllProperties);
router.get('/:id', PropertyController.getSingleProperty);

// Staff/Admin routes
router.post('/', auth('ADMIN', 'MANAGER'), validateRequest(createPropertySchema), PropertyController.createProperty);
router.patch('/:id', auth('ADMIN', 'MANAGER'), validateRequest(updatePropertySchema), PropertyController.updateProperty);
router.delete('/:id', auth('ADMIN'), PropertyController.deleteProperty);

export const PropertyRoutes = router;