import { Router } from 'express';
import auth from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { WishlistController } from './wishlist.controller';
import { wishlistToggleSchema, wishlistFilterSchema } from './wishlist.validation';

const router = Router();

router.get('/', auth(), validateRequest(wishlistFilterSchema), WishlistController.getWishlist);
router.post('/toggle', auth(), validateRequest(wishlistToggleSchema), WishlistController.toggleWishlist);
router.delete('/:roomId', auth(), WishlistController.removeFromWishlist);

export const WishlistRoutes = router;