const twilio = require('twilio');

let client = null;

const getTwilioClient = () => {
  if (client) return client;
  const sid = process.env.TWILIO_ACCOUNT_SID;
  if (!sid || !sid.startsWith('AC')) return null;
  client = twilio(sid, process.env.TWILIO_AUTH_TOKEN);
  return client;
};

const sendSms = async (phone, message) => {
  const twilioClient = getTwilioClient();

  if (!twilioClient) {
    console.log(`\n========================================`);
    console.log(`  DEV SMS to ${phone}:`);
    console.log(`  ${message}`);
    console.log(`========================================\n`);
    return true;
  }

  try {
    await twilioClient.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone,
    });
    return true;
  } catch (error) {
    console.error('SMS Error:', error.message);
    return false;
  }
};

// Vendor notifications
const notifyVendorApproved = (phone, name) =>
  sendSms(phone, `Hi ${name}! Your StudyWithPathShala vendor account has been approved. Login at studywithpathshala.com/vendor/login to start uploading books and earning!`);

const notifyVendorRejected = (phone, name, reason) =>
  sendSms(phone, `Hi ${name}, your StudyWithPathShala vendor application was not approved. Reason: ${reason}. You can contact support for more details.`);

const notifyVendorSuspended = (phone, name) =>
  sendSms(phone, `Hi ${name}, your StudyWithPathShala vendor account has been suspended. All your books have been unpublished. Contact support for assistance.`);

const notifyVendorBookApproved = (phone, bookTitle) =>
  sendSms(phone, `Your book "${bookTitle}" has been approved and is now live on StudyWithPathShala! Students can start reading it now.`);

const notifyVendorBookRejected = (phone, bookTitle) =>
  sendSms(phone, `Your book "${bookTitle}" was not approved on StudyWithPathShala. Please check the requirements and try again.`);

module.exports = {
  sendSms,
  notifyVendorApproved,
  notifyVendorRejected,
  notifyVendorSuspended,
  notifyVendorBookApproved,
  notifyVendorBookRejected,
};
