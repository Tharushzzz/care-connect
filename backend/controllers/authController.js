import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { isEmailConfigured, sendOtpEmail } from '../utils/sendEmail.js';
import Caregiver from '../models/Caregiver.js';
import Notification from '../models/Notification.js';

const STEP_IDS = ['identity', 'background', 'rn', 'cpr'];
const STEP_LABELS = {
  identity: 'Identity Check',
  background: 'Criminal Background Check',
  rn: 'RN/LPN Professional License',
  cpr: 'CPR / First Aid Certification',
};

const buildVerificationSteps = (user) => {
  const raw = user?.verificationSteps || {};
  const result = {};
  for (const key of STEP_IDS) {
    const step = raw[key] || {};
    result[key] = {
      status: step.status || 'required',
      documentUrl: step.documentUrl || '',
      documentName: step.documentName || '',
      referenceNumber: step.referenceNumber || '',
      submittedAt: step.submittedAt || null,
      reviewedAt: step.reviewedAt || null,
      reviewNotes: step.reviewNotes || '',
      reviewedBy: step.reviewedBy || '',
    };
  }
  return result;
};

const formatUserPayload = (user) => ({
  id: user._id.toString(),
  _id: user._id.toString(),
  name: `${user.firstName} ${user.lastName}`,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  phone: user.phone || '',
  role: user.role,
  status: user.status,
  avatar: user.avatar || '',
  title: user.title || '',
  experience: user.experience || 0,
  hourlyRate: user.hourlyRate || 0,
  bio: user.bio || '',
  verificationSteps: buildVerificationSteps(user),
});

const syncCaregiverVerifiedFlag = async (user, isVerified) => {
  const fullName = `${user.firstName} ${user.lastName}`.trim();
  const caregiver = await Caregiver.findOne({
    $or: [
      { userId: user._id },
      { email: user.email },
      ...(fullName ? [{ name: fullName }] : []),
    ],
  });

  if (caregiver) {
    caregiver.verified = isVerified;
    await caregiver.save();
  }
};

// Helper to generate JWT Token
const generateToken = (id) => {
  return jwt.sign(
    { id },
    process.env.JWT_SECRET || 'careconnect_super_secret_jwt_key_2026_production',
    {
      expiresIn: '30d',
    }
  );
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      email,
      phone,
      password,
      role = 'family',
      title,
      experience,
      hourlyRate,
      bio,
    } = req.body;

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ message: 'Please fill in all required fields' });
    }

    // Only allow public registration as family or caregiver
    const safeRole = role === 'caregiver' ? 'caregiver' : 'family';
    const normalizedEmail = email.toLowerCase().trim();

    // Check if user already exists
    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    // Create user - new caregivers require all 4 verification steps + admin/staff approval
    const userData = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalizedEmail,
      phone: phone ? phone.trim() : '',
      password,
      role: safeRole,
      status: safeRole === 'caregiver' ? 'Pending Verification' : 'Active',
    };

    if (safeRole === 'caregiver') {
      if (title) userData.title = title;
      if (experience) userData.experience = Number(experience);
      if (hourlyRate) userData.hourlyRate = Number(hourlyRate);
      if (bio) userData.bio = bio;
      userData.verificationSteps = {
        identity: { status: 'required' },
        background: { status: 'required' },
        rn: { status: 'required' },
        cpr: { status: 'required' },
      };
    }

    const user = await User.create(userData);

    if (user) {
      // If new user is a caregiver, create their profile in the Caregiver collection
      if (user.role === 'caregiver') {
        try {
          const lastCaregiver = await Caregiver.findOne().sort({ id: -1 });
          const nextId = (lastCaregiver && lastCaregiver.id ? lastCaregiver.id : 0) + 1;
          await Caregiver.create({
            id: nextId,
            userId: user._id,
            email: user.email,
            name: `${user.firstName} ${user.lastName}`,
            role: user.title || 'Professional Caregiver',
            profileImage: user.avatar || '',
            location: req.body.location || 'Colombo, Sri Lanka',
            experience: user.experience ? `${user.experience} years experience` : '1 year experience',
            rate: user.hourlyRate ? `LKR ${Number(user.hourlyRate).toLocaleString()}/hr` : 'LKR 2,500/hr',
            rating: 5.0,
            reviews: 0,
            availability: 'Available today',
            verified: false,
            description: user.bio || `${user.firstName} is a certified, compassionate caregiver dedicated to delivering dignified, high-quality care.`,
            specialties: req.body.specialties || ['Senior Care', 'Mobility Support'],
            credentials: ['SLNC Registered', 'Background checked'],
            about: user.bio || `${user.firstName} is committed to providing patient-centered care.`,
            freetime: 'Enjoys reading and community volunteering.',
            reviewText: 'Newly registered verified care applicant.',
            reviewsData: [],
          });
        } catch (cgErr) {
          console.error('Error creating caregiver profile on register:', cgErr);
        }
      }

      return res.status(201).json({
        ...formatUserPayload(user),
        token: generateToken(user._id),
      });
    } else {
      return res.status(400).json({ message: 'Invalid user data received' });
    }
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({ message: error.message || 'Server error during registration' });
  }
};

// @desc    Authenticate user & get token (Login via Email OR Phone)
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide both email/phone and password' });
    }

    const rawInput = email.trim();
    const normalizedInput = rawInput.toLowerCase();
    const searchIdentifier = normalizedInput === 'admin' ? 'admin@admin.com' : normalizedInput;

    // Find user by email OR phone number
    const user = await User.findOne({
      $or: [
        { email: searchIdentifier },
        { phone: rawInput },
        { phone: rawInput.replace(/\s+/g, '') },
      ],
    });

    if (user && (await user.matchPassword(password))) {
      return res.json({
        ...formatUserPayload(user),
        token: generateToken(user._id),
      });
    } else {
      return res.status(401).json({ message: 'Invalid email/phone or password' });
    }
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: error.message || 'Server error during login' });
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/profile
// @access  Private
export const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (user) {
      return res.json(formatUserPayload(user));
    } else {
      return res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    console.error('Get profile error:', error);
    return res.status(500).json({ message: 'Server error retrieving profile' });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      if (req.body.firstName) user.firstName = req.body.firstName.trim();
      if (req.body.lastName) user.lastName = req.body.lastName.trim();
      if (req.body.email) user.email = req.body.email.toLowerCase().trim();
      if (req.body.phone !== undefined) user.phone = req.body.phone;
      if (req.body.avatar !== undefined) user.avatar = req.body.avatar;
      if (req.body.title !== undefined) user.title = req.body.title;
      if (req.body.experience !== undefined) user.experience = Number(req.body.experience);
      if (req.body.hourlyRate !== undefined) user.hourlyRate = Number(req.body.hourlyRate);
      if (req.body.bio !== undefined) user.bio = req.body.bio;

      if (req.body.password) {
        const currentPassword = req.body.currentPassword;
        if (!currentPassword || !(await user.matchPassword(currentPassword))) {
          return res.status(400).json({ message: 'Current password is incorrect' });
        }
        if (String(req.body.password).length < 4) {
          return res.status(400).json({ message: 'Password must be at least 4 characters long' });
        }
        user.password = req.body.password;
      }

      const updatedUser = await user.save();

      // If user is a caregiver, update their corresponding Caregiver card
      if (updatedUser.role === 'caregiver') {
        try {
          const fullName = `${updatedUser.firstName} ${updatedUser.lastName}`.trim();
          let caregiver = await Caregiver.findOne({
            $or: [
              { userId: updatedUser._id },
              { email: updatedUser.email },
              { name: fullName },
            ],
          });

          if (caregiver) {
            caregiver.name = fullName;
            if (updatedUser.title) caregiver.role = updatedUser.title;
            if (updatedUser.avatar !== undefined) caregiver.profileImage = updatedUser.avatar;
            if (updatedUser.experience) caregiver.experience = `${updatedUser.experience} years experience`;
            if (updatedUser.hourlyRate) caregiver.rate = `LKR ${Number(updatedUser.hourlyRate).toLocaleString()}/hr`;
            if (updatedUser.bio) {
              caregiver.description = updatedUser.bio;
              caregiver.about = updatedUser.bio;
            }
            if (req.body.location) caregiver.location = req.body.location;
            if (req.body.specialties && Array.isArray(req.body.specialties)) caregiver.specialties = req.body.specialties;
            await caregiver.save();
          } else {
            const lastCg = await Caregiver.findOne().sort({ id: -1 });
            const nextId = (lastCg && lastCg.id ? lastCg.id : 0) + 1;
            await Caregiver.create({
              id: nextId,
              userId: updatedUser._id,
              email: updatedUser.email,
              name: fullName,
              role: updatedUser.title || 'Professional Caregiver',
              profileImage: updatedUser.avatar || '',
              location: req.body.location || 'Colombo, Sri Lanka',
              experience: updatedUser.experience ? `${updatedUser.experience} years experience` : '1 year experience',
              rate: updatedUser.hourlyRate ? `LKR ${Number(updatedUser.hourlyRate).toLocaleString()}/hr` : 'LKR 2,500/hr',
              rating: 5.0,
              reviews: 0,
              availability: 'Available today',
              verified: updatedUser.status === 'Verified',
              description: updatedUser.bio || `${fullName} is a dedicated caregiver.`,
              specialties: req.body.specialties || ['Senior Care', 'Mobility Support'],
              credentials: ['SLNC Registered', 'Background checked'],
              about: updatedUser.bio || '',
              reviewsData: [],
            });
          }
        } catch (cgUpdateErr) {
          console.error('Error updating Caregiver document:', cgUpdateErr);
        }
      }

      return res.json(formatUserPayload(updatedUser));
    } else {
      return res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    console.error('Update profile error:', error);
    return res.status(500).json({ message: error.message || 'Server error updating profile' });
  }
};

// @desc    Submit a caregiver verification step for Admin/Staff review
// @route   PUT /api/auth/verification/submit
// @access  Private (Caregiver)
export const submitVerificationStep = async (req, res) => {
  try {
    const { stepId, documentUrl, documentName, referenceNumber } = req.body;

    if (!STEP_IDS.includes(stepId)) {
      return res.status(400).json({ message: 'Invalid verification step ID' });
    }

    const cleanDocUrl = typeof documentUrl === 'string' ? documentUrl.trim() : '';
    const cleanDocName = typeof documentName === 'string' ? documentName.trim() : '';
    const cleanRef = typeof referenceNumber === 'string' ? referenceNumber.trim() : '';

    if (!cleanDocUrl && !cleanRef) {
      return res.status(400).json({
        message: 'Please provide a reference number or upload a verification document.',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.role !== 'caregiver') {
      return res.status(403).json({ message: 'Only caregiver accounts can submit verification steps' });
    }

    if (!user.verificationSteps) {
      user.verificationSteps = {};
    }

    user.verificationSteps[stepId] = {
      status: 'pending',
      documentUrl: cleanDocUrl,
      documentName: cleanDocName || (cleanDocUrl ? 'Uploaded Document' : ''),
      referenceNumber: cleanRef,
      submittedAt: new Date(),
      reviewedAt: null,
      reviewNotes: '',
      reviewedBy: '',
    };

    if (user.status === 'Rejected') {
      user.status = 'Pending Verification';
    }

    user.markModified('verificationSteps');
    const updatedUser = await user.save();

    return res.json({
      message: `${STEP_LABELS[stepId]} submitted for review.`,
      status: updatedUser.status,
      verificationSteps: buildVerificationSteps(updatedUser),
    });
  } catch (error) {
    console.error('Submit verification step error:', error);
    return res.status(500).json({ message: 'Server error submitting verification step' });
  }
};

// @desc    Admin/Staff accepts or declines an individual caregiver verification step
// @route   PATCH /api/auth/users/:id/verification/:stepId
// @access  Private (Staff or Admin)
export const reviewVerificationStep = async (req, res) => {
  try {
    const { id, stepId } = req.params;
    const { status, reviewNotes = '' } = req.body;

    if (!STEP_IDS.includes(stepId)) {
      return res.status(400).json({ message: 'Invalid verification step ID' });
    }

    if (!['completed', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ message: 'Invalid step status. Must be completed, rejected, or pending.' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.role !== 'caregiver') {
      return res.status(400).json({ message: 'Verification steps apply only to caregiver accounts' });
    }

    const existingSteps = buildVerificationSteps(user);
    const currentStep = existingSteps[stepId];

    if (status === 'completed' && currentStep.status === 'required') {
      return res.status(400).json({
        message: `Cannot approve ${STEP_LABELS[stepId]} before the caregiver submits their details/document.`,
      });
    }

    const reviewerName = `${req.user.firstName} ${req.user.lastName}`.trim();

    user.verificationSteps = {
      ...existingSteps,
      [stepId]: {
        ...currentStep,
        status,
        reviewedAt: new Date(),
        reviewNotes: typeof reviewNotes === 'string' ? reviewNotes.trim() : '',
        reviewedBy: reviewerName,
      },
    };

    const allCompleted = STEP_IDS.every((k) => user.verificationSteps[k]?.status === 'completed');

    if (allCompleted) {
      user.status = 'Verified';
    } else if (user.status === 'Verified') {
      user.status = 'Pending Verification';
    }

    user.markModified('verificationSteps');
    await user.save();

    await syncCaregiverVerifiedFlag(user, allCompleted);

    // Notify caregiver of step decision
    try {
      let notifTitle = `${STEP_LABELS[stepId]} Updated`;
      let notifDesc = `Your ${STEP_LABELS[stepId]} status is now ${status}.`;

      if (allCompleted) {
        notifTitle = 'All 4 Steps Verified — Profile Live!';
        notifDesc = `Congratulations! ${reviewerName} approved all verification steps. Your caregiver profile is now live for family bookings.`;
      } else if (status === 'completed') {
        notifTitle = `${STEP_LABELS[stepId]} Verified`;
        notifDesc = `Your ${STEP_LABELS[stepId]} was approved by ${reviewerName}. Complete any remaining steps to publish your profile.`;
      } else if (status === 'rejected') {
        notifTitle = `${STEP_LABELS[stepId]} Needs Attention`;
        notifDesc = reviewNotes
          ? `Your ${STEP_LABELS[stepId]} was declined: "${reviewNotes}". Please re-submit updated documentation.`
          : `Your ${STEP_LABELS[stepId]} was declined by ${reviewerName}. Please upload clearer details and re-submit.`;
      }

      await Notification.create({
        user: user._id,
        title: notifTitle,
        description: notifDesc,
        type: 'system',
        time: 'Just now',
      });
    } catch (notifErr) {
      console.error('Error creating step review notification:', notifErr);
    }

    return res.json(formatUserPayload(user));
  } catch (error) {
    console.error('Review verification step error:', error);
    return res.status(500).json({ message: 'Server error reviewing verification step' });
  }
};

// @desc    Create a Staff Member account (Admin only)
// @route   POST /api/auth/staff
// @access  Private (Admin)
export const createStaffMember = async (req, res) => {
  try {
    const { firstName, lastName, email, phone, password, title } = req.body;

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ message: 'Please fill in first name, last name, email, and password' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    const staffUser = await User.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalizedEmail,
      phone: phone ? phone.trim() : '',
      password,
      role: 'staff',
      title: title ? title.trim() : 'Verification Staff',
      status: 'Active',
    });

    return res.status(201).json({
      ...formatUserPayload(staffUser),
      joined: staffUser.createdAt ? new Date(staffUser.createdAt).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    });
  } catch (error) {
    console.error('Create staff error:', error);
    return res.status(500).json({ message: error.message || 'Server error creating staff member' });
  }
};

// @desc    Get all registered users (for Admin & Staff Portal)
// @route   GET /api/auth/users
// @access  Private (Staff or Admin)
export const getAllUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });

    const formattedUsers = users.map((u) => ({
      ...formatUserPayload(u),
      status: u.status || 'Active',
      joined: u.createdAt ? new Date(u.createdAt).toISOString().split('T')[0] : '2026-08-14',
    }));

    res.json(formattedUsers);
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({ message: 'Server error retrieving users' });
  }
};

// @desc    Update user status (e.g. approve caregiver verification, suspend, or reject)
// @route   PATCH /api/auth/users/:id/status
// @access  Private (Staff or Admin)
export const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, approveSubmittedSteps } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.role === 'caregiver' && status === 'Verified') {
      const steps = buildVerificationSteps(user);
      const hasUnstartedOrRejected = STEP_IDS.some(
        (k) => steps[k].status === 'required' || steps[k].status === 'rejected'
      );

      if (hasUnstartedOrRejected) {
        return res.status(400).json({
          message: 'All 4 verification steps must be submitted by the caregiver before final approval.',
        });
      }

      const hasPending = STEP_IDS.some((k) => steps[k].status === 'pending');
      if (hasPending && !approveSubmittedSteps) {
        return res.status(400).json({
          message: 'Please accept all 4 verification steps before marking this caregiver as Verified.',
        });
      }

      const reviewerName = `${req.user.firstName} ${req.user.lastName}`.trim();
      for (const k of STEP_IDS) {
        if (steps[k].status !== 'completed') {
          steps[k] = {
            ...steps[k],
            status: 'completed',
            reviewedAt: new Date(),
            reviewedBy: reviewerName,
          };
        }
      }
      user.verificationSteps = steps;
      user.markModified('verificationSteps');
    }

    if (status) {
      user.status = status;
    }

    await user.save();

    // If this user is a caregiver, synchronize Caregiver.verified
    if (user.role === 'caregiver') {
      const isApproved = user.status === 'Verified';
      await syncCaregiverVerifiedFlag(user, isApproved);

      // Create a system notification for the caregiver
      try {
        let notifTitle = 'Account Status Update';
        let notifDesc = `Your account status was changed to: ${user.status}.`;

        if (user.status === 'Verified') {
          notifTitle = 'Profile Approved & Verified!';
          notifDesc = 'Congratulations! Your verification application has been approved. Your profile is now live for family bookings.';
        } else if (user.status === 'Rejected') {
          notifTitle = 'Verification Request Declined';
          notifDesc = 'Your caregiver verification request was declined. Please check your verification steps or contact support.';
        }

        await Notification.create({
          user: user._id,
          title: notifTitle,
          description: notifDesc,
          type: 'system',
          time: 'Just now',
        });
      } catch (notifErr) {
        console.error('Error creating status update notification:', notifErr);
      }
    }

    res.json(formatUserPayload(user));
  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({ message: 'Server error updating user status' });
  }
};

// @desc    Delete user and associated caregiver profile
// @route   DELETE /api/auth/users/:id
// @access  Private (Staff or Admin; only Admin can delete Staff)
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.role === 'admin') {
      return res.status(403).json({ message: 'Admin accounts cannot be deleted.' });
    }

    if (user.role === 'staff' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only an Administrator can remove staff accounts.' });
    }

    // If caregiver, remove their profile from Caregiver collection too
    if (user.role === 'caregiver') {
      const fullName = `${user.firstName} ${user.lastName}`.trim();
      await Caregiver.deleteMany({
        $or: [
          { userId: user._id },
          { email: user.email },
          ...(fullName ? [{ name: fullName }] : []),
        ],
      });
    }

    await User.findByIdAndDelete(id);

    res.json({ message: 'User deleted successfully', id });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ message: 'Server error deleting user' });
  }
};

const hashOtp = (otp) => crypto.createHash('sha256').update(String(otp)).digest('hex');

const otpMatches = (otp, storedHash) => {
  const nextHash = hashOtp(otp);
  const left = Buffer.from(nextHash);
  const right = Buffer.from(String(storedHash || ''));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

const clearResetOtp = (user) => {
  user.resetOtpHash = '';
  user.resetOtpExpires = null;
  user.resetOtpSentAt = null;
  user.resetOtpAttempts = 0;
};

// @desc    Change password for the logged-in user
// @route   PUT /api/auth/password
// @access  Private
export const changePassword = async (req, res) => {
  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({ message: 'New password must be different from the current password' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const matches = await user.matchPassword(currentPassword);
    if (!matches) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    user.password = newPassword;
    await user.save();

    return res.json({ message: 'Password successfully changed.' });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ message: 'Server error changing password' });
  }
};

// @desc    Email a one-time password reset code
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    if (!isEmailConfigured()) {
      return res.status(500).json({
        message: 'Email is not configured. Add SMTP_USER and SMTP_PASS on the server.',
      });
    }

    const user = await User.findOne({ email }).select(
      '+resetOtpHash +resetOtpExpires +resetOtpSentAt +resetOtpAttempts'
    );

    if (!user) {
      return res.status(404).json({ message: 'No account found with that email' });
    }

    if (user.resetOtpSentAt && Date.now() - new Date(user.resetOtpSentAt).getTime() < 60 * 1000) {
      return res.status(429).json({ message: 'Please wait a minute before requesting another code' });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    user.resetOtpHash = hashOtp(otp);
    user.resetOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
    user.resetOtpSentAt = new Date();
    user.resetOtpAttempts = 0;
    await user.save();

    try {
      await sendOtpEmail({ to: user.email, otp, name: user.firstName });
    } catch (mailError) {
      console.error('OTP email error:', mailError);
      clearResetOtp(user);
      await user.save();
      return res.status(500).json({
        message: 'Could not send the reset code. Check the email settings and try again.',
      });
    }

    return res.json({ message: 'A reset code was sent to your email' });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.status(500).json({ message: 'Server error sending reset code' });
  }
};

// @desc    Reset password with the emailed OTP
// @route   POST /api/auth/reset-password
// @access  Public
export const resetPassword = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();
    const password = String(req.body.password || '');

    if (!email || !otp || !password) {
      return res.status(400).json({ message: 'Email, code, and new password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const user = await User.findOne({ email }).select(
      '+resetOtpHash +resetOtpExpires +resetOtpAttempts'
    );

    if (!user || !user.resetOtpHash || !user.resetOtpExpires) {
      return res.status(400).json({ message: 'Invalid or expired code' });
    }

    if (new Date(user.resetOtpExpires).getTime() < Date.now()) {
      clearResetOtp(user);
      await user.save();
      return res.status(400).json({ message: 'That code has expired. Request a new one.' });
    }

    if ((user.resetOtpAttempts || 0) >= 5) {
      clearResetOtp(user);
      await user.save();
      return res.status(400).json({ message: 'Too many attempts. Request a new code.' });
    }

    if (!otpMatches(otp, user.resetOtpHash)) {
      user.resetOtpAttempts = (user.resetOtpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ message: 'Invalid code' });
    }

    user.password = password;
    clearResetOtp(user);
    await user.save();

    return res.json({ message: 'Password updated. You can log in now.' });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ message: 'Server error resetting password' });
  }
};
