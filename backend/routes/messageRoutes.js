import express from 'express';
import {
  getThreads,
  sendMessage,
  markThreadRead,
} from '../controllers/messageController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getThreads);
router.post('/:threadId', sendMessage);
router.patch('/:threadId/read', markThreadRead);

export default router;
