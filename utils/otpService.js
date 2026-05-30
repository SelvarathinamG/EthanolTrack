/**
 * OTP Service
 * Handles OTP generation and SMS sending
 */

const OTP = require('../models/OTP');

/**
 * Generate a 6-digit OTP
 */
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

/**
 * Send OTP via SMS
 * Note: This is a mock implementation. In production, integrate with:
 * - Twilio: https://www.twilio.com/
 * - AWS SNS: https://aws.amazon.com/sns/
 * - MSG91: https://msg91.com/
 * - Fast2SMS: https://www.fast2sms.com/
 */
const sendSMS = async (mobile, otp) => {
  try {
    // Mock SMS sending - log to console
    console.log('\n📱 SMS SERVICE (Development Mode)');
    console.log('─'.repeat(50));
    console.log(`To: +91 ${mobile}`);
    console.log(`Message: Your AlcoSecure verification OTP is: ${otp}`);
    console.log(`Valid for: 5 minutes`);
    console.log('─'.repeat(50) + '\n');

    // In production, replace with actual SMS service:
    /*
    // Example with Twilio:
    const twilio = require('twilio');
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    
    await client.messages.create({
      body: `Your AlcoSecure verification OTP is: ${otp}. Valid for 5 minutes.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: `+91${mobile}`
    });
    */

    return {
      success: true,
      message: 'OTP sent successfully'
    };
  } catch (error) {
    console.error('SMS sending error:', error);
    return {
      success: false,
      message: 'Failed to send OTP'
    };
  }
};

/**
 * Create and send OTP
 */
const createAndSendOTP = async (mobile, email) => {
  try {
    // Delete any existing unverified OTPs for this mobile/email
    await OTP.deleteMany({ 
      mobile, 
      email,
      verified: false 
    });

    // Generate new OTP
    const otpCode = generateOTP();

    // Save OTP to database
    const otpRecord = await OTP.create({
      mobile,
      email,
      otp: otpCode,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000) // 5 minutes
    });

    // Send SMS
    const smsResult = await sendSMS(mobile, otpCode);

    if (!smsResult.success) {
      // If SMS fails, delete the OTP record
      await OTP.deleteOne({ _id: otpRecord._id });
      return {
        success: false,
        message: 'Failed to send OTP. Please try again.'
      };
    }

    return {
      success: true,
      message: 'OTP sent to your mobile number',
      expiresIn: 300 // 5 minutes in seconds
    };
  } catch (error) {
    console.error('Error creating OTP:', error);
    return {
      success: false,
      message: 'Failed to generate OTP. Please try again.'
    };
  }
};

/**
 * Verify OTP
 */
const verifyOTP = async (mobile, email, inputOTP) => {
  try {
    // Find the most recent valid OTP
    const otpRecord = await OTP.findValidOTP(mobile, email);

    if (!otpRecord) {
      return {
        success: false,
        message: 'OTP not found or expired. Please request a new one.'
      };
    }

    // Verify the OTP
    const result = otpRecord.verifyOTP(inputOTP);

    // Save the updated record (attempts/verified status)
    await otpRecord.save();

    return result;
  } catch (error) {
    console.error('Error verifying OTP:', error);
    return {
      success: false,
      message: 'Verification failed. Please try again.'
    };
  }
};

/**
 * Check if mobile/email has verified OTP
 */
const hasVerifiedOTP = async (mobile, email) => {
  const verifiedOTP = await OTP.findOne({
    mobile,
    email,
    verified: true,
    expiresAt: { $gt: new Date() }
  });

  return verifiedOTP !== null;
};

module.exports = {
  generateOTP,
  sendSMS,
  createAndSendOTP,
  verifyOTP,
  hasVerifiedOTP
};
