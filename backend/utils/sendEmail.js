import nodemailer from 'nodemailer';

export const isEmailConfigured = () =>
  Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

const createTransport = () =>
  nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_PORT || '587') === '465',
    auth: {
      user: (process.env.SMTP_USER || '').trim(),
      pass: (process.env.SMTP_PASS || '').replace(/\s+/g, ''),
    },
  });

export const sendOtpEmail = async ({ to, otp, name }) => {
  const from = process.env.MAIL_FROM || `CareConnect <${process.env.SMTP_USER}>`;
  const greeting = name ? `Hi ${name},` : 'Hi,';

  await createTransport().sendMail({
    from,
    to,
    subject: 'Your CareConnect password reset code',
    text: `${greeting}\n\nYour password reset code is ${otp}.\nIt expires in 10 minutes.\n\nIf you did not request this, you can ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #0D182B; line-height: 1.5;">
        <p>${greeting}</p>
        <p>Use this code to reset your CareConnect password:</p>
        <p style="font-size: 28px; font-weight: 700; letter-spacing: 6px; margin: 16px 0;">${otp}</p>
        <p>This code expires in 10 minutes.</p>
        <p>If you did not request a reset, you can ignore this email.</p>
      </div>
    `,
  });
};
