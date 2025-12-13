import express from 'express';
import { getOrCreateConversation, getAllConversations} from '../controllers/conversationController.js';

import authMiddleware from '../middleware/authMiddleware.js';

const router = express.Router();

// Protect all routes
router.use(authMiddleware);

// Routes
router.post('/create', getOrCreateConversation);
router.get('/', getAllConversations);

export default router;