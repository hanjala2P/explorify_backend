import { Router } from 'express';
import auth from '../../middlewares/auth';
import { DashboardController } from './dashboard.controller';

const router = Router();

// Dashboard routes (ADMIN and MANAGER only)
router.get('/overview', auth('ADMIN', 'MANAGER'), DashboardController.getOverviewStats);
router.get('/operations', auth('ADMIN', 'MANAGER'), DashboardController.getTodayOperations);
router.get('/revenue', auth('ADMIN', 'MANAGER'), DashboardController.getRevenueReport);

export const DashboardRoutes = router;
