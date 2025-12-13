import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import { getMessages,markAsRead } from '../controllers/messageController.js';

const router = express.Router();

router.use(authMiddleware);
router.get('/:conversationId', getMessages);
router.put('/read/:conversationId', markAsRead);

export default router;