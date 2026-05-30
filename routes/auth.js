/**
 * Authentication Routes
 * Handles user, vendor, and admin authentication
 */

const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const Admin = require('../models/Admin');
const Aadhaar = require('../models/Aadhaar');
const { sendTokenResponse } = require('../utils/jwtToken');
const { generateQRCode } = require('../utils/qrCode');
const { hashAadhaar } = require('../utils/aadhaarHash');
const { createAndSendOTP, verifyOTP, hasVerifiedOTP } = require('../utils/otpService');
const {
  validateUserRegistration,
  validateLogin,
  validateVendorRegistration
} = require('../middleware/validators');

/**
 * @route   POST /api/auth/send-otp
 * @desc    Send OTP to mobile number
 * @access  Public
 */
router.post('/send-otp', async (req, res, next) => {
  try {
    const { mobile, email, aadhaar } = req.body;

    // Validate inputs
    if (!mobile || !email || !aadhaar) {
      return res.status(400).json({
        success: false,
        message: 'Mobile number, email, and Aadhaar are required'
      });
    }

    // Validate mobile format
    if (!/^[0-9]{10}$/.test(mobile)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid mobile number format'
      });
    }

    // Verify Aadhaar data first
    const verification = await Aadhaar.verifyAadhaarData(aadhaar, email, mobile);
    
    if (!verification.valid) {
      return res.status(400).json({
        success: false,
        message: verification.message,
        isUnderage: verification.isUnderage || false,
        age: verification.age
      });
    }

    // Check if user already exists
    const aadhaarHash = hashAadhaar(aadhaar);
    const existingUser = await User.findOne({
      $or: [{ email }, { aadhaarHash }]
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email or Aadhaar already exists'
      });
    }

    // Send OTP
    const result = await createAndSendOTP(mobile, email);

    if (!result.success) {
      return res.status(500).json(result);
    }

    res.status(200).json({
      success: true,
      message: 'OTP sent successfully to your mobile number',
      expiresIn: result.expiresIn
    });

  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/auth/verify-otp
 * @desc    Verify OTP
 * @access  Public
 */
router.post('/verify-otp', async (req, res, next) => {
  try {
    const { mobile, email, otp } = req.body;

    // Validate inputs
    if (!mobile || !email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Mobile number, email, and OTP are required'
      });
    }

    // Verify OTP
    const result = await verifyOTP(mobile, email, otp);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.status(200).json({
      success: true,
      message: 'OTP verified successfully! You can now complete registration.',
      verified: true
    });

  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/auth/user/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/user/register', validateUserRegistration, async (req, res, next) => {
  try {
    const { name, email, password, aadhaar, mobile } = req.body;

    // Check if OTP has been verified
    const otpVerified = await hasVerifiedOTP(mobile, email);
    
    if (!otpVerified) {
      return res.status(400).json({
        success: false,
        message: 'Please verify your mobile number with OTP first',
        requiresOTP: true
      });
    }

    // Verify Aadhaar data against database
    const verification = await Aadhaar.verifyAadhaarData(aadhaar, email, mobile);
    
    if (!verification.valid) {
      return res.status(400).json({
        success: false,
        message: verification.message,
        isUnderage: verification.isUnderage || false,
        age: verification.age
      });
    }

    // Hash Aadhaar for secure storage
    const aadhaarHash = hashAadhaar(aadhaar);

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { aadhaarHash }]
    });

    if (existingUser) {
      if (existingUser.email === email) {
        return res.status(400).json({
          success: false,
          message: 'Email already registered'
        });
      }
      if (existingUser.aadhaarHash === aadhaarHash) {
        return res.status(400).json({
          success: false,
          message: 'Aadhaar already registered'
        });
      }
    }

    // Generate unique user ID
    const userId = await User.generateUserId();

    // Generate QR code
    const qrCode = await generateQRCode(userId);

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      aadhaarHash,
      userId,
      qrCode
    });

    sendTokenResponse(user, 201, res);
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/auth/user/login
 * @desc    Login user
 * @access  Public
 */
router.post('/user/login', validateLogin, async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Find user and include password
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isPasswordMatch = await user.comparePassword(password);

    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    sendTokenResponse(user, 200, res);
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/auth/vendor/register
 * @desc    Register a new vendor
 * @access  Public (in production, this should be admin-only)
 */
router.post('/vendor/register', validateVendorRegistration, async (req, res, next) => {
  try {
    const { name, email, password, shopName, licenseNumber, address, phone } = req.body;

    // Check if vendor already exists
    const existingVendor = await Vendor.findOne({
      $or: [{ email }, { licenseNumber }]
    });

    if (existingVendor) {
      if (existingVendor.email === email) {
        return res.status(400).json({
          success: false,
          message: 'Email already registered'
        });
      }
      if (existingVendor.licenseNumber === licenseNumber) {
        return res.status(400).json({
          success: false,
          message: 'License number already registered'
        });
      }
    }

    // Create vendor
    const vendor = await Vendor.create({
      name,
      email,
      password,
      shopName,
      licenseNumber,
      address,
      phone
    });

    sendTokenResponse(vendor, 201, res);
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/auth/vendor/login
 * @desc    Login vendor
 * @access  Public
 */
router.post('/vendor/login', validateLogin, async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Find vendor and include password
    const vendor = await Vendor.findOne({ email }).select('+password');

    if (!vendor) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isPasswordMatch = await vendor.comparePassword(password);

    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check if account is active
    if (!vendor.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    sendTokenResponse(vendor, 200, res);
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/auth/admin/login
 * @desc    Login admin
 * @access  Public
 */
router.post('/admin/login', validateLogin, async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Find admin and include password
    const admin = await Admin.findOne({ email }).select('+password');

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isPasswordMatch = await admin.comparePassword(password);

    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check if account is active
    if (!admin.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    sendTokenResponse(admin, 200, res);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
