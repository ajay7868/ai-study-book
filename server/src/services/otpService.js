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
  // Temporary: fixed OTP in all environments (including production). Remove or set
  // OTP_MODE=random when you want real SMS codes only.
  if (process.env.OTP_MODE === 'random') {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }
  return '123456';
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
