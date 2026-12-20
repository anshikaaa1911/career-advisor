import "server-only";

import nodemailer from "nodemailer";

function transport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  if (!host || !user || !pass || !process.env.EMAIL_FROM) throw new Error("Email delivery is not configured");
  return nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
}

export async function sendAccountEmail(to: string, subject: string, text: string) {
  await transport().sendMail({ from: process.env.EMAIL_FROM, to, subject, text });
}
