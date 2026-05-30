/**
 * OTP Model
 * Stores temporary OTPs for mobile verification
 */

const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema({
  mobile: {
    type: String,
    required: [true, 'Mobile number is required'],
    match: [/^[0-9]{10}$/, 'Mobile number must be exactly 10 digits']
  },
  otp: {
    type: String,
    required: [true, 'OTP is required'],
    length: [6, 'OTP must be 6 digits']
  },
  email: {
    type: String,
    required: true,
    lowercase: true
  },
  expiresAt: {
    type: Date,
    required: true,
    default: () => new Date(Date.now() + 5 * 60 * 1000) // 5 minutes from now
  },
  verified: {
    type: Boolean,
    default: false
  },
  attempts: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Index to automatically delete expired OTPs
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Method to verify OTP
otpSchema.methods.verifyOTP = function(inputOTP) {
  // Check if OTP has expired
  if (new Date() > this.expiresAt) {
    return {
      success: false,
      message: 'OTP has expired. Please request a new one.'
    };
  }

  // Check if already verified
  if (this.verified) {
    return {
      success: false,
      message: 'OTP has already been used.'
    };
  }

  // Check max attempts (3)
  if (this.attempts >= 3) {
    return {
      success: false,
      message: 'Maximum verification attempts exceeded. Please request a new OTP.'
    };
  }

  // Increment attempts
  this.attempts += 1;

  // Verify OTP
  if (this.otp === inputOTP) {
    this.verified = true;
    return {
      success: true,
      message: 'OTP verified successfully!'
    };
  }

  return {
    success: false,
    message: `Invalid OTP. ${3 - this.attempts} attempts remaining.`
  };
};

// Static method to find valid OTP
otpSchema.statics.findValidOTP = async function(mobile, email) {
  const otp = await this.findOne({
    mobile,
    email,
    verified: false,
    expiresAt: { $gt: new Date() }
  }).sort({ createdAt: -1 });

  return otp;
};

module.exports = mongoose.model('OTP', otpSchema);
