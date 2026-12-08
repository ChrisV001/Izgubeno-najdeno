// Sends email through any SMTP provider (Brevo, Resend, Gmail, the school's server...).
// Without SMTP_URL the emails are printed to the console instead, so development needs no setup.
import nodemailer from 'nodemailer';

const transport = process.env.SMTP_URL ? nodemailer.createTransport(process.env.SMTP_URL) : null;
const FROM = process.env.MAIL_FROM || 'Изгубено-Најдено <no-reply@localhost>';

/** Where the site is reachable, for links in emails, e.g. https://izgubeno.example.mk */
export const PUBLIC_URL = (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, '');

export async function sendMail({ to, subject, text, html, headers }) {
  if (!transport) {
    console.log(`[mail] SMTP_URL is not set, so this email was only logged:\n  To: ${to}\n  Subject: ${subject}\n${text.replace(/^/gm, '  | ')}`);
    return;
  }
  await transport.sendMail({ from: FROM, to, subject, text, html, headers });
}
