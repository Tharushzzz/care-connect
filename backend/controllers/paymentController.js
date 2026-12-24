import crypto from "crypto";
import Payment from "../models/Payment.js";
import Booking from "../models/Booking.js";

import {
  generatePayHereHash,
  verifyPayHereSignature,
} from "../utils/payhere.js";

const merchantId = process.env.PAYHERE_MERCHANT_ID;
const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET;

// ======================================
// CREATE PAYMENT
// ======================================

export const createPayment = async (req, res) => {
  try {
    const { bookingId, customer } = req.body;

    // User ID from authentication middleware
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    if (!bookingId || !customer) {
      return res.status(400).json({
        message: "Booking ID and customer details are required",
      });
    }

    // Find booking belonging to logged-in customer
    const booking = await Booking.findOne({
      _id: bookingId,
      clientId: userId,
    });

    if (!booking) {
      return res.status(404).json({
        message: "Booking not found",
      });
    }

    // Get amount from database, never from frontend
    const amount = Number(booking.totalAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        message: "Invalid booking amount",
      });
    }

    const formattedAmount = amount.toFixed(2);
    const currency = "LKR";

    const orderId = `CC-${crypto.randomUUID()}`;

    // Save payment in MongoDB
    await Payment.create({
      orderId,
      bookingId: booking._id,
      userId,
      amount,
      currency,
      status: "PENDING",
    });

    // Generate PayHere hash
    const hash = generatePayHereHash(
      merchantId,
      orderId,
      formattedAmount,
      currency,
      merchantSecret
    );

    // Checkout details
    const checkoutData = {
      merchant_id: merchantId,

      return_url:
        `${process.env.FRONTEND_URL}/payment/success`,

      cancel_url:
        `${process.env.FRONTEND_URL}/payment/cancel`,

      notify_url:
        `${process.env.BACKEND_URL}/api/payments/notify`,

      first_name: customer.firstName,
      last_name: customer.lastName,
      email: customer.email,
      phone: customer.phone,
      address: customer.address,
      city: customer.city,
      country: customer.country || "Sri Lanka",

      order_id: orderId,
      items: `CareConnect Booking ${bookingId}`,

      currency,
      amount: formattedAmount,
      hash,
    };

    return res.status(200).json({
      message: "Payment initialized successfully",
      checkoutUrl: process.env.PAYHERE_CHECKOUT_URL,
      payment: checkoutData,
    });

  } catch (error) {
    console.error("Create payment error:", error);

    return res.status(500).json({
      message: "Payment initialization failed",
    });
  }
};


// ======================================
// PAYHERE NOTIFICATION
// ======================================

export const paymentNotification = async (req, res) => {
  try {
    const {
      merchant_id,
      order_id,
      payment_id,
      payhere_amount,
      payhere_currency,
      status_code,
      md5sig,
      method,
      status_message,
    } = req.body;

    // Verify merchant
    if (merchant_id !== merchantId) {
      return res.status(400).send("Invalid merchant");
    }

    // Verify signature
    const isValid = verifyPayHereSignature({
      merchantId: merchant_id,
      orderId: order_id,
      amount: payhere_amount,
      currency: payhere_currency,
      statusCode: status_code,
      receivedSignature: md5sig,
      merchantSecret,
    });

    if (!isValid) {
      return res.status(400).send("Invalid signature");
    }

    // Find payment
    const payment = await Payment.findOne({
      orderId: order_id,
    });

    if (!payment) {
      return res.status(404).send("Payment not found");
    }

    // Verify amount and currency
    if (
      Number(payhere_amount).toFixed(2) !==
        payment.amount.toFixed(2) ||
      payhere_currency !== payment.currency
    ) {
      return res.status(400).send("Payment amount mismatch");
    }

    // Ignore duplicate successful notifications
    if (payment.status === "PAID") {
      return res.status(200).send("Already processed");
    }

    let paymentStatus;

    switch (String(status_code)) {
      case "2":
        paymentStatus = "PAID";
        break;

      case "0":
        paymentStatus = "PENDING";
        break;

      case "-1":
        paymentStatus = "CANCELLED";
        break;

      case "-2":
      case "-3":
        paymentStatus = "FAILED";
        break;

      default:
        return res.status(400).send("Unknown status");
    }

    // Update payment
    payment.status = paymentStatus;
    payment.paymentId = payment_id;
    payment.paymentMethod = method;
    payment.statusMessage = status_message;

    await payment.save();

    // Update booking after successful payment
    if (paymentStatus === "PAID") {
      await Booking.findByIdAndUpdate(payment.bookingId, {
        paymentStatus: "PAID",
      });
    }

    console.log(
      `PayHere payment ${order_id}: ${paymentStatus}`
    );

    return res.status(200).send("Payment notification processed");

  } catch (error) {
    console.error("PayHere notification error:", error);

    return res.status(500).send("Notification processing failed");
  }
};


// ======================================
// GET PAYMENT STATUS
// ======================================

export const getPaymentStatus = async (req, res) => {
  try {
    const userId = req.user?._id;

    const payment = await Payment.findOne({
      orderId: req.params.orderId,
      userId,
    }).select(
      "orderId amount currency status paymentId"
    );

    if (!payment) {
      return res.status(404).json({
        message: "Payment not found",
      });
    }

    return res.status(200).json({
      payment,
    });

  } catch (error) {
    console.error("Payment status error:", error);

    return res.status(500).json({
      message: "Unable to retrieve payment status",
    });
  }
};