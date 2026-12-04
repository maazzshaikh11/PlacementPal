import { timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).end();
  }

  const { SMTP_RELAY_TOKEN, EMAIL_USER, EMAIL_PASS } = process.env;
  const provided = Buffer.from(request.headers.authorization || '');
  const expected = Buffer.from(`Bearer ${SMTP_RELAY_TOKEN || ''}`);
  if (!SMTP_RELAY_TOKEN || provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return response.status(401).end();
  }
  if (!EMAIL_USER || !EMAIL_PASS) return response.status(503).end();

  const { to, subject, html } = request.body || {};
  if (typeof to !== 'string' || !/^[^\s@,<>;]+@[^\s@,<>;]+\.[^\s@,<>;]+$/.test(to)
      || typeof subject !== 'string' || !subject || typeof html !== 'string' || !html) {
    return response.status(400).end();
  }

  const smtp = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: EMAIL_USER, pass: EMAIL_PASS },
    connectionTimeout: 7000,
    greetingTimeout: 7000,
    socketTimeout: 12000,
  });
  try {
    await smtp.sendMail({ from: `"Placement Team" <${EMAIL_USER}>`, to, subject, html });
    return response.status(204).end();
  } catch (error) {
    console.error('Placement SMTP delivery failed', error.code, error.responseCode);
    return response.status(502).end();
  } finally {
    smtp.close();
  }
}
