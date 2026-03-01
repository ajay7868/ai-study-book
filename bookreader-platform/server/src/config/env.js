const requiredEnvVars = ['MONGODB_URI', 'JWT_SECRET'];

const optionalEnvVars = [
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN',
  'TWILIO_PHONE_NUMBER',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
];

const validateEnv = () => {
  const missing = requiredEnvVars.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }

  const missingOptional = optionalEnvVars.filter(
    (key) => !process.env[key] || process.env[key].startsWith('your_')
  );
  if (missingOptional.length > 0) {
    console.warn(
      `Optional services not configured (will use dev mode): ${missingOptional.join(', ')}`
    );
  }
};

module.exports = validateEnv;
