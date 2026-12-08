const crypto = require('crypto');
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
  if (process.env.NODE_ENV === 'production') {
    if (String(process.env.OTP_MODE || '').toLowerCase() !== 'random') {
      throw new Error('OTP_MODE must be random in production');
    }
    return crypto.randomInt(100000, 1000000).toString();
  }
  if (String(process.env.OTP_MODE || '').toLowerCase() === 'random') {
    return crypto.randomInt(100000, 1000000).toString();
  }
  return '123456';
};

const sendOtpSms = async (phone, otp) => {
  const twilioClient = getTwilioClient();

  if (!twilioClient) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SMS is not configured');
    }
    console.log(`\n========================================`);
    console.log(`  DEV MODE - OTP for ${phone}: ${otp}`);
    console.log(`========================================\n`);
    return true;
  }

  try {
    await twilioClient.messages.create({
      body: `Your verification code is: ${otp}. Valid for 5 minutes.`,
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
