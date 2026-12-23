import { Router } from 'express';
import { validateRequest } from '../../middlewares/validateRequest';
import { HealthController } from './health.controller';
import { healthCheckSchema } from './health.validation';

const router = Router();

router.get('/', validateRequest(healthCheckSchema), HealthController.checkHealth);

export const healthRoutes = router;
