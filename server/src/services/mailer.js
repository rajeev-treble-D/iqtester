import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';

import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';

/**
 * Sends email through the SMTP server in SMTP_URL. While that is not set,
 * nothing leaves the machine: each email is written to MAIL_OUTBOX_DIR
 * (server/outbox by default) as an .eml file, which Outlook, Thunderbird or
 * the Windows Mail app open, with its attachments saved beside it.
 */

let transport = null;
const transporter = () => {
  transport ??= env.SMTP_URL
    ? nodemailer.createTransport(env.SMTP_URL)
    : nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' });
  return transport;
};

const fileSafe = (text) => text.replace(/[^a-z0-9.@-]+/gi, '_').slice(0, 80);

async function writeToOutbox(message, raw) {
  const dir = env.mailOutboxDir;
  await mkdir(dir, { recursive: true });
  const stem = `${new Date().toISOString().replace(/[:.]/g, '-')}-${fileSafe(String(message.to))}`;
  const file = path.join(dir, `${stem}.eml`);
  await writeFile(file, raw);
  for (const attachment of message.attachments ?? []) {
    await writeFile(path.join(dir, `${stem}-${fileSafe(attachment.filename)}`), attachment.content);
  }
  logger.info({ to: message.to, file }, 'email written to the outbox (SMTP_URL is not set, so nothing was sent)');
}

/** @param {{ to: string, subject: string, text: string, html?: string, attachments?: object[] }} message */
export async function sendMail(message) {
  const info = await transporter().sendMail({ from: env.MAIL_FROM, ...message });
  if (!env.SMTP_URL) await writeToOutbox(message, info.message);
  return info;
}
