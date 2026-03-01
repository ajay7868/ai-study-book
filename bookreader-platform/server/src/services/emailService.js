const nodemailer = require('nodemailer');

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;

  if (!host || !user || host === 'smtp.gmail.com' && !process.env.SMTP_PASS) {
    return null; // Email not configured
  }

  transporter = nodemailer.createTransport({
    host,
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_PORT === '465',
    auth: {
      user,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
};

const sendPurchaseReceipt = async (order, user, book) => {
  const mailer = getTransporter();

  if (!mailer) {
    console.log(`[DEV] Purchase receipt for ${user.phone}: Order #${order._id}, Book: ${book.title}, Amount: ${order.amount / 100} INR`);
    return;
  }

  if (!user.email) return; // No email to send to

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #4F46E5; margin: 0;">StudyWithPathShala</h1>
        <p style="color: #6B7280; margin-top: 5px;">Purchase Receipt</p>
      </div>

      <div style="background: #F9FAFB; border-radius: 12px; padding: 24px; margin-bottom: 20px;">
        <h2 style="color: #111827; margin-top: 0;">Thank you for your purchase!</h2>

        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0; color: #6B7280;">Book</td>
            <td style="padding: 8px 0; color: #111827; font-weight: 600; text-align: right;">${book.title}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6B7280;">Author</td>
            <td style="padding: 8px 0; color: #111827; text-align: right;">${book.author}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6B7280;">Order ID</td>
            <td style="padding: 8px 0; color: #111827; text-align: right; font-size: 12px;">${order._id}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6B7280;">Payment ID</td>
            <td style="padding: 8px 0; color: #111827; text-align: right; font-size: 12px;">${order.razorpayPaymentId}</td>
          </tr>
          <tr style="border-top: 2px solid #E5E7EB;">
            <td style="padding: 12px 0; color: #111827; font-weight: 700; font-size: 18px;">Total</td>
            <td style="padding: 12px 0; color: #4F46E5; font-weight: 700; font-size: 18px; text-align: right;">&#8377;${(order.amount / 100).toFixed(2)}</td>
          </tr>
        </table>
      </div>

      <p style="color: #6B7280; font-size: 14px; text-align: center;">
        You can now read the full book on StudyWithPathShala.
      </p>

      <div style="text-align: center; margin-top: 20px; padding-top: 20px; border-top: 1px solid #E5E7EB;">
        <p style="color: #9CA3AF; font-size: 12px;">&copy; ${new Date().getFullYear()} StudyWithPathShala. All rights reserved.</p>
      </div>
    </div>
  `;

  await mailer.sendMail({
    from: process.env.SMTP_FROM || '"StudyWithPathShala" <noreply@studywithpathshala.com>',
    to: user.email,
    subject: `Purchase Receipt - ${book.title}`,
    html,
  });
};

module.exports = { sendPurchaseReceipt };
