import nodemailer from 'nodemailer';
import { env } from './env.js';

let singletonTransporter = null;
let testTransporterOverride = null;

export function setMailTransporterForTesting(mockTransporter) {
  testTransporterOverride = mockTransporter;
}

export function isMailServiceReady() {
  if (testTransporterOverride) return true;
  return Boolean(env.IS_SMTP_CONFIGURED);
}

export function getVerifiedFromHeader() {
  const fromEmail =
    testTransporterOverride?.fromEmail ||
    env.SMTP_FROM_EMAIL ||
    env.SMTP_USER ||
    '';
  const fromName = (env.SMTP_FROM_NAME || 'Virat Palace').replace(/"/g, '');
  if (!fromEmail) return null;
  return `"${fromName}" <${fromEmail}>`;
}

export function getMailTransporter() {
  if (testTransporterOverride) {
    return testTransporterOverride;
  }

  if (!env.IS_SMTP_CONFIGURED) {
    return null;
  }

  if (!singletonTransporter) {
    const transportConfig = {
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: Boolean(env.SMTP_SECURE),
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    };

    if (env.SMTP_USER && env.SMTP_PASSWORD) {
      transportConfig.auth = {
        user: env.SMTP_USER,
        pass: env.SMTP_PASSWORD,
      };
    }

    singletonTransporter = nodemailer.createTransport(transportConfig);
  }

  return singletonTransporter;
}
