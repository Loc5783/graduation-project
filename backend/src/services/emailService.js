import nodemailer from 'nodemailer';

export function isEmailConfigured(env = process.env) {
  return Boolean(env.SMTP_USER && (env.SMTP_PASSWORD || env.SMTP_APP_PASSWORD) && env.SMTP_FROM &&
    !env.SMTP_USER.startsWith('your-') && !(env.SMTP_PASSWORD || env.SMTP_APP_PASSWORD).startsWith('your-'));
}

export function createEmailAdapter({
  transportFactory = (...args) => nodemailer.createTransport(...args),
  env = process.env
} = {}) {
  return {
    isConfigured: () => isEmailConfigured(env),
    sendEmail: async ({ to, subject, text, html }) => {
      if (!isEmailConfigured(env)) throw new Error('EMAIL_NOT_CONFIGURED');
      const transport = transportFactory({
        host: env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(env.SMTP_PORT || 465),
        secure: Number(env.SMTP_PORT || 465) === 465,
        requireTLS: Number(env.SMTP_PORT || 465) !== 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD || env.SMTP_APP_PASSWORD },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 10000
      });
      const fromAddress = env.SMTP_FROM || `${env.MAIL_FROM_NAME || 'Smart Home Privacy'} <${env.SMTP_USER}>`;
      return transport.sendMail({
        from: fromAddress,
        to,
        subject,
        text,
        ...(html ? { html } : {})
      });
    }
  };
}

const defaultEmailAdapter = createEmailAdapter();

export async function sendEmail({ to, subject, text, html }) {
  return defaultEmailAdapter.sendEmail({ to, subject, text, html });
}
