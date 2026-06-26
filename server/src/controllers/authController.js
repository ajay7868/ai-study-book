const User = require('../models/User');
const Admin = require('../models/Admin');
const Otp = require('../models/Otp');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { generateOtp, sendOtpSms } = require('../services/otpService');
const { generateToken } = require('../services/tokenService');
const { verifyFirebaseIdToken } = require('../config/firebaseAdmin');

// @desc    Send OTP to phone number
// @route   POST /api/auth/send-otp
const sendOtp = asyncHandler(async (req, res) => {
  const { phone } = req.body;

  if (!phone || !/^\+\d{10,15}$/.test(phone)) {
    throw new ApiError(400, 'Valid phone number in E.164 format is required (e.g., +919876543210)');
  }

  // Invalidate existing OTPs for this phone
  await Otp.deleteMany({ phone });

  const otp = generateOtp();

  // Store hashed OTP
  const otpDoc = new Otp({
    phone,
    otp, // Will be hashed by pre-save hook
    expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
  });
  await otpDoc.save();

  // Send via Twilio
  await sendOtpSms(phone, otp);

  res.status(200).json(new ApiResponse(200, { phone }, 'OTP sent successfully'));
});

// @desc    Verify OTP and login/register
// @route   POST /api/auth/verify-otp
const verifyOtp = asyncHandler(async (req, res) => {
  const { phone, otp } = req.body;

  if (!phone || !otp) {
    throw new ApiError(400, 'Phone and OTP are required');
  }

  const otpDoc = await Otp.findOne({
    phone,
    isVerified: false,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  if (!otpDoc) {
    throw new ApiError(400, 'OTP expired or not found. Please request a new one.');
  }

  if (otpDoc.attempts >= 3) {
    await Otp.deleteOne({ _id: otpDoc._id });
    throw new ApiError(400, 'Maximum OTP attempts exceeded. Please request a new one.');
  }

  const isValid = await otpDoc.compareOtp(otp);

  if (!isValid) {
    otpDoc.attempts += 1;
    await otpDoc.save();
    throw new ApiError(400, `Invalid OTP. ${3 - otpDoc.attempts} attempts remaining.`);
  }

  // Mark OTP as verified
  otpDoc.isVerified = true;
  await otpDoc.save();

  // Find or create user
  let user = await User.findOne({ phone });
  let isNewUser = false;

  if (!user) {
    user = await User.create({ phone });
    isNewUser = true;
  }

  const token = generateToken({ id: user._id, role: 'user' });

  res.status(200).json(
    new ApiResponse(200, {
      token,
      user: {
        id: user._id,
        phone: user.phone,
        name: user.name,
        isNewUser,
      },
    }, 'Login successful')
  );
});

// @desc    Get current user profile
// @route   GET /api/auth/me
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('-__v');

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  res.status(200).json(new ApiResponse(200, { user }));
});

// @desc    Update user profile
// @route   PUT /api/auth/me
const updateMe = asyncHandler(async (req, res) => {
  const { name, email } = req.body;

  const updateData = {};
  if (name !== undefined) updateData.name = name;
  if (email !== undefined) updateData.email = email;

  const user = await User.findByIdAndUpdate(
    req.user.id,
    updateData,
    { returnDocument: 'after', runValidators: true }
  ).select('-__v');

  res.status(200).json(new ApiResponse(200, { user }, 'Profile updated'));
});

// @desc    Admin login with email/password
// @route   POST /api/auth/admin/login
const adminLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required');
  }

  const admin = await Admin.findOne({ email }).select('+password');

  if (!admin) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isMatch = await admin.comparePassword(password);

  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const token = generateToken({ id: admin._id, role: admin.role });

  res.status(200).json(
    new ApiResponse(200, {
      token,
      admin: {
        id: admin._id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
      },
    }, 'Admin login successful')
  );
});

// @desc    Verify Firebase ID Token and login/register
// @route   POST /api/auth/firebase-verify
const firebaseVerify = asyncHandler(async (req, res) => {
  const { idToken } = req.body;

  if (!idToken) {
    throw new ApiError(400, 'Firebase ID Token is required');
  }

  let decodedToken;
  try {
    decodedToken = await verifyFirebaseIdToken(idToken);
  } catch (error) {
    throw new ApiError(401, `Invalid Firebase ID Token: ${error.message}`);
  }

  const phone = decodedToken.phone_number;
  if (!phone) {
    throw new ApiError(400, 'Phone number not found in Firebase token');
  }

  // Find or create user
  let user = await User.findOne({ phone });
  let isNewUser = false;

  if (!user) {
    user = await User.create({ phone });
    isNewUser = true;
  }

  const token = generateToken({ id: user._id, role: 'user' });

  res.status(200).json(
    new ApiResponse(200, {
      token,
      user: {
        id: user._id,
        phone: user.phone,
        name: user.name,
        isNewUser,
      },
    }, 'Login successful via Firebase')
  );
});

module.exports = { sendOtp, verifyOtp, getMe, updateMe, adminLogin, firebaseVerify };
