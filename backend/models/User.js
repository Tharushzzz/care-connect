import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const verificationStepSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['required', 'pending', 'completed', 'rejected'],
      default: 'required',
    },
    documentUrl: { type: String, default: '' },
    documentName: { type: String, default: '' },
    referenceNumber: { type: String, default: '' },
    submittedAt: { type: Date },
    reviewedAt: { type: Date },
    reviewNotes: { type: String, default: '' },
    reviewedBy: { type: String, default: '' },
  },
  { _id: false }
);

const createDefaultVerificationSteps = () => ({
  identity: { status: 'required' },
  background: { status: 'required' },
  rn: { status: 'required' },
  cpr: { status: 'required' },
});

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, 'Please enter your first name'],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, 'Please enter your last name'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Please enter your email'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        'Please enter a valid email address',
      ],
    },
    password: {
      type: String,
      required: [true, 'Please enter a password'],
      minlength: [4, 'Password must be at least 4 characters long'],
    },
    role: {
      type: String,
      enum: ['family', 'caregiver', 'staff', 'admin'],
      default: 'family',
    },
    avatar: {
      type: String,
      default: '',
    },
    phone: {
      type: String,
      default: '',
    },
    // Caregiver & Staff details
    title: {
      type: String,
      default: '',
    },
    experience: {
      type: Number,
      default: 0,
    },
    hourlyRate: {
      type: Number,
      default: 0,
    },
    bio: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['Active', 'Pending Verification', 'Verified', 'Rejected', 'Suspended'],
      default: 'Active',
    },
    verificationSteps: {
      identity: { type: verificationStepSchema, default: () => ({ status: 'required' }) },
      background: { type: verificationStepSchema, default: () => ({ status: 'required' }) },
      rn: { type: verificationStepSchema, default: () => ({ status: 'required' }) },
      cpr: { type: verificationStepSchema, default: () => ({ status: 'required' }) },
    },
    savedCaregivers: {
      type: [String],
      default: [],
    },
    resetOtpHash: {
      type: String,
      select: false,
      default: '',
    },
    resetOtpExpires: {
      type: Date,
      select: false,
    },
    resetOtpSentAt: {
      type: Date,
      select: false,
    },
    resetOtpAttempts: {
      type: Number,
      select: false,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('save', function () {
  if (this.role === 'caregiver' && !this.verificationSteps) {
    this.verificationSteps = createDefaultVerificationSteps();
  }
});

// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Encrypt password using bcrypt before saving
userSchema.pre('save', async function () {
  if (!this.isModified('password')) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

const User = mongoose.model('User', userSchema);

export default User;
