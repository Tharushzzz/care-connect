import express from 'express';
import {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
  getAllUsers,
  updateUserStatus,
  deleteUser,
  submitVerificationStep,
  reviewVerificationStep,
  createStaffMember,
} from '../controllers/authController.js';
import { protect, admin, staffOrAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.get('/users', protect, staffOrAdmin, getAllUsers);
router.post('/staff', protect, admin, createStaffMember);
router.patch('/users/:id/status', protect, staffOrAdmin, updateUserStatus);
router.patch('/users/:id/verification/:stepId', protect, staffOrAdmin, reviewVerificationStep);
router.delete('/users/:id', protect, staffOrAdmin, deleteUser);
router.put('/verification/submit', protect, submitVerificationStep);
router
  .route('/profile')
  .get(protect, getUserProfile)
  .put(protect, updateUserProfile);

export default router;
