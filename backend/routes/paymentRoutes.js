import express from "express";

import {
  createPayment,
  paymentNotification,
  getPaymentStatus,
} from "../controllers/paymentController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Create payment
router.post("/create", protect, createPayment);

// PayHere server notification
router.post("/notify", paymentNotification);

// Get payment status
router.get("/status/:orderId", protect, getPaymentStatus);

export default router;