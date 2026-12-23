import { Router } from 'express';
import auth from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { ReviewController } from './review.controller';
import {
  adminReplyReviewSchema,
  createReviewSchema,
  reviewFilterSchema,
  updateReviewSchema,
} from './review.validation';

const router = Router();

router.post('/', auth(), validateRequest(createReviewSchema), ReviewController.createReview);
router.get('/', auth('ADMIN', 'MANAGER'), validateRequest(reviewFilterSchema), ReviewController.getAllReviews);
router.get('/room/:roomId', validateRequest(reviewFilterSchema), ReviewController.getReviewsByRoom);
router.patch('/:id', auth(), validateRequest(updateReviewSchema), ReviewController.updateOwnReview);
router.patch(
  '/:id/reply',
  auth('ADMIN', 'MANAGER'),
  validateRequest(adminReplyReviewSchema),
  ReviewController.replyToReview,
);
router.delete('/:id', auth(), ReviewController.deleteReview);

export const ReviewRoutes = router;
