import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;
const sentEmailsLog = [];

function getTransporter() {
  if (transporter) return transporter;

  if (env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER
        ? {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          }
        : undefined,
    });
  } else {
    transporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  }
  return transporter;
}

/**
 * Dispatches an email using configured SMTP or a console/JSON mock transport in dev/test.
 */
export async function sendEmail({ to, subject, text, html }) {
  const mailOptions = {
    from: env.SMTP_FROM,
    to,
    subject,
    text,
    html: html || `<p>${text}</p>`,
  };

  const info = await getTransporter().sendMail(mailOptions);

  if (!env.SMTP_HOST && !env.isTest) {
    console.log(`[Email Mock] To: ${to} | Subject: ${subject}`);
  }

  sentEmailsLog.push({ to, subject, text, sentAt: new Date().toISOString() });
  if (sentEmailsLog.length > 200) {
    sentEmailsLog.shift();
  }

  return info;
}

export function getSentEmailsLog() {
  return [...sentEmailsLog];
}

export function clearSentEmailsLog() {
  sentEmailsLog.length = 0;
}
