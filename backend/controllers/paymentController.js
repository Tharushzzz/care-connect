import crypto from "crypto";
import Payment from "../models/Payment.js";
import Booking from "../models/Booking.js";

import {
  generatePayHereHash,
  verifyPayHereSignature,
} from "../utils/payhere.js";

const payhereConfig = () => ({
  merchantId: (process.env.PAYHERE_MERCHANT_ID || "").trim(),
  merchantSecret: (process.env.PAYHERE_MERCHANT_SECRET || "").trim(),
  checkoutUrl: (
    process.env.PAYHERE_CHECKOUT_URL ||
    "https://sandbox.payhere.lk/pay/checkout"
  ).trim(),
  frontendUrl: (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, ""),
  backendUrl: (process.env.BACKEND_URL || "http://localhost:5000").replace(/\/$/, ""),
});

const splitName = (user, customer = {}) => {
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim()
    || user?.name
    || [customer.firstName, customer.lastName].filter(Boolean).join(" ").trim()
    || "Family Member";
  const parts = fullName.split(/\s+/);
  return {
    firstName: (customer.firstName || parts[0] || "Family").slice(0, 50),
    lastName: (customer.lastName || parts.slice(1).join(" ") || "Member").slice(0, 50),
  };
};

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

    const { merchantId, merchantSecret, checkoutUrl, frontendUrl, backendUrl } = payhereConfig();

    if (!merchantId || !merchantSecret) {
      return res.status(500).json({
        message: "PayHere merchant settings are missing on the server",
      });
    }

    if (!bookingId) {
      return res.status(400).json({
        message: "Booking ID is required",
      });
    }

    // Find booking belonging to logged-in customer
    const booking = await Booking.findOne({
      _id: bookingId,
      user: userId,
    });

    if (!booking) {
      return res.status(404).json({
        message: "Booking not found",
      });
    }

    // Get amount from database, never from frontend
    const amount = Number(booking.totalPrice);

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        message: "Invalid booking amount",
      });
    }

    const formattedAmount = amount.toFixed(2);
    const currency = "LKR";
    const orderId = `CC${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`.toUpperCase();
    const { firstName, lastName } = splitName(req.user, customer || {});
    const email = (customer?.email || req.user?.email || "").trim();
    const phone = String(customer?.phone || req.user?.phone || "").replace(/[^\d+]/g, "");
    const address = (customer?.address || booking.location || "Colombo").trim();
    const city = (customer?.city || "Colombo").trim();

    if (!email || !phone) {
      return res.status(400).json({
        message: "A phone number and email are required before PayHere checkout",
      });
    }

    // Save payment in MongoDB
    await Payment.create({
      orderId,
      bookingId: booking._id,
      userId,
      amount,
      currency,
      status: "PENDING",
    });

    booking.paymentStatus = "PENDING";
    await booking.save();

    // Generate PayHere hash from the same amount string sent to checkout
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
      return_url: `${frontendUrl}/payment/success?order_id=${encodeURIComponent(orderId)}`,
      cancel_url: `${frontendUrl}/payment/cancel?order_id=${encodeURIComponent(orderId)}`,
      notify_url: `${backendUrl}/api/payments/notify`,
      first_name: firstName,
      last_name: lastName,
      email,
      phone,
      address,
      city,
      country: customer?.country || "Sri Lanka",
      order_id: orderId,
      items: "CareConnect care booking",
      currency,
      amount: formattedAmount,
      hash,
    };

    return res.status(200).json({
      message: "Payment initialized successfully",
      checkoutUrl,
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

    const { merchantId, merchantSecret } = payhereConfig();

    // Verify merchant
    if (!merchantId || merchant_id !== merchantId) {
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
    await Booking.findByIdAndUpdate(payment.bookingId, {
      paymentStatus,
    });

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