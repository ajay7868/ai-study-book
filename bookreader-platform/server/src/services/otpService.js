const twilio = require('twilio');

let client = null;

const getTwilioClient = () => {
  if (!client) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    if (!sid || !sid.startsWith('AC')) {
      return null; // Twilio not configured
    }
    client = twilio(sid, process.env.TWILIO_AUTH_TOKEN);
  }
  return client;
};

const generateOtp = () => {
  // Fixed OTP in development for easy testing
  if (process.env.NODE_ENV === 'development') {
    return '123456';
  }
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const sendOtpSms = async (phone, otp) => {
  const twilioClient = getTwilioClient();

  // Dev mode: log OTP to console if Twilio is not configured
  if (!twilioClient) {
    console.log(`\n========================================`);
    console.log(`  DEV MODE - OTP for ${phone}: ${otp}`);
    console.log(`========================================\n`);
    return true;
  }

  try {
    await twilioClient.messages.create({
      body: `Your StudyWithPathShala verification code is: ${otp}. Valid for 5 minutes.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone,
    });
    return true;
  } catch (error) {
    console.error('Twilio SMS Error:', error.message);
    throw new Error('Failed to send OTP. Please try again.');
  }
};

module.exports = { generateOtp, sendOtpSms };
