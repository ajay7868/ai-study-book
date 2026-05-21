#!/usr/bin/env node
require('dotenv').config();

const checks = [
  {
    label: 'OTP_MODE is random',
    ok: String(process.env.OTP_MODE || '').toLowerCase() === 'random',
    fix: 'Set OTP_MODE=random in server/.env',
  },
  {
    label: 'CLIENT_URL configured',
    ok: !!process.env.CLIENT_URL,
    fix: 'Set CLIENT_URL=https://your-domain',
  },
  {
    label: 'CLIENT_URL uses https',
    ok: !process.env.CLIENT_URL || /^https:\/\//i.test(process.env.CLIENT_URL),
    fix: 'Use an https CLIENT_URL in production',
  },
  {
    label: 'HEALTH_SECRET configured',
    ok: !!process.env.HEALTH_SECRET,
    fix: 'Set HEALTH_SECRET to a random value',
  },
  {
    label: 'Razorpay keys configured',
    ok: !!process.env.RAZORPAY_KEY_ID && !!process.env.RAZORPAY_KEY_SECRET,
    fix: 'Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET',
  },
  {
    label: 'Twilio credentials configured',
    ok: !!process.env.TWILIO_ACCOUNT_SID && !!process.env.TWILIO_AUTH_TOKEN && !!process.env.TWILIO_PHONE_NUMBER,
    fix: 'Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER',
  },
  {
    label: 'JWT_SECRET looks strong',
    ok: !!process.env.JWT_SECRET && String(process.env.JWT_SECRET).length >= 32,
    fix: 'Use openssl rand -hex 64 for JWT_SECRET',
  },
];

const failed = checks.filter((item) => !item.ok);

console.log('\nProduction readiness env audit\n');
checks.forEach((item) => {
  console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.label}`);
});

if (failed.length > 0) {
  console.log('\nMissing / risky settings:');
  failed.forEach((item) => console.log(`- ${item.fix}`));
  process.exit(1);
}

console.log('\nAll critical env checks passed.');
