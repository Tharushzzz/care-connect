import express from 'express';
import dotenv from 'dotenv';
import dns from 'dns';
import cors from 'cors';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import caregiverRoutes from './routes/caregiverRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import { syncCaregiversFromUsers } from './controllers/caregiverController.js';
import paymentRoutes from "./routes/paymentRoutes.js";

if (!process.env.VERCEL) {
  dns.setServers(['1.1.1.1', '8.8.8.8']);
}

dotenv.config();

const port = process.env.PORT || 5000;
const app = express();

let initPromise = null;
const ensureInitialized = async () => {
  if (!initPromise) {
    initPromise = connectDB()
      .then(() => syncCaregiversFromUsers())
      .catch((error) => {
        initPromise = null;
        throw error;
      });
  }
  return initPromise;
};

// CORS middleware
app.use(cors());

// Body parser middleware with 25mb limit for avatar/photo uploads
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ limit: '25mb', extended: true }));

// PayHere sends URL-encoded notification data
app.use(express.urlencoded({ extended: false }));

// Ensure MongoDB is connected before handling API requests (important for Vercel serverless cold starts)
app.use('/api', async (req, res, next) => {
  try {
    await ensureInitialized();
    next();
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    res.status(500).json({ message: 'Database connection failed' });
  }
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/caregivers', caregiverRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/notifications', notificationRoutes);
app.use("/api/payments", paymentRoutes);

app.get('/', (req, res) => {
  res.send('CareConnect API is running...');
});

app.get('/api', (req, res) => {
  res.send('CareConnect API is running...');
});

if (!process.env.VERCEL) {
  ensureInitialized()
    .then(() => {
      app.listen(port, () => {
        console.log(`Server is running on http://localhost:${port}`);
      });
    })
    .catch((error) => {
      console.error(`Error connecting to MongoDB: ${error.message}`);
      process.exit(1);
    });
}

export default app;
