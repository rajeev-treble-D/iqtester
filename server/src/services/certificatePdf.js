import PDFDocument from 'pdfkit';

import { env } from '../config/env.js';

/**
 * The certificate itself: one landscape A4 page, drawn with PDFKit's built-in
 * fonts (Helvetica, Times), so there are no font files to ship. Those fonts
 * cover English letters with accents, which is why names are limited to them
 * (schemas/api.js).
 */

const PAGE = { width: 841.89, height: 595.28 };
const COLORS = {
  paper: '#fbfaf7',
  ink: '#1b1d22',
  muted: '#626873',
  accent: '#0f766e',
  soft: '#9cc9c3',
};

const longDate = (date) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(
    date,
  );

export function ordinal(n) {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
}

/** For a sentence: "General quiz" stays, "Logic & Reasoning" -> "Logic & Reasoning quiz". */
export const quizName = (title) => (/\bquiz$/i.test(title) ? title : `${title} quiz`);

/** "Your estimated IQ" -> "Estimated IQ". */
export const scoreTitle = (label) => {
  const bare = label.replace(/^your\s+/i, '');
  return bare.charAt(0).toUpperCase() + bare.slice(1);
};

/** The app's mark: four squares, the last one dashed (client/src/components/Brand.jsx). */
function drawMark(doc, x, y, size) {
  const u = size / 32;
  doc.roundedRect(x, y, size, size, 8 * u).fill(COLORS.accent);
  doc.fillColor('#ffffff');
  doc.roundedRect(x + 8 * u, y + 8 * u, 7 * u, 7 * u, 1.5 * u).fill();
  doc.fillOpacity(0.55);
  doc.roundedRect(x + 17 * u, y + 8 * u, 7 * u, 7 * u, 1.5 * u).fill();
  doc.roundedRect(x + 8 * u, y + 17 * u, 7 * u, 7 * u, 1.5 * u).fill();
  doc.fillOpacity(1);
  doc
    .roundedRect(x + 17.75 * u, y + 17.75 * u, 5.5 * u, 5.5 * u, 1.2 * u)
    .lineWidth(1.5 * u)
    .dash(2 * u, { space: 2 * u })
    .stroke('#ffffff')
    .undash();
}

/** One line of text centred across the page. */
function centred(doc, text, y, { font, size, color, spacing = 0 }) {
  doc
    .font(font)
    .fontSize(size)
    .fillColor(color)
    .text(text, 0, y, { width: PAGE.width, align: 'center', characterSpacing: spacing, lineBreak: false });
}

/** The largest size, up to `max`, at which `text` fits in `width`. */
function fitSize(doc, text, font, max, width) {
  doc.font(font);
  let size = max;
  while (size > 18 && doc.fontSize(size).widthOfString(text) > width) size -= 1;
  return size;
}

/**
 * @param {object} certificate a paid Certificate (models/Certificate.js)
 * @returns {Promise<Buffer>} the PDF
 */
export function renderCertificate(certificate) {
  const issuer = env.CERTIFICATE_ISSUER;
  const doc = new PDFDocument({
    size: 'A4',
    layout: 'landscape',
    margin: 0,
    info: {
      Title: `Certificate ${certificate.number}`,
      Author: issuer,
      Subject: `${certificate.quizTitle} - ${certificate.name}`,
    },
  });

  const chunks = [];
  doc.on('data', (chunk) => chunks.push(chunk));
  const done = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  // Paper and frame.
  doc.rect(0, 0, PAGE.width, PAGE.height).fill(COLORS.paper);
  doc
    .rect(22, 22, PAGE.width - 44, PAGE.height - 44)
    .lineWidth(2)
    .stroke(COLORS.accent);
  doc
    .rect(30, 30, PAGE.width - 60, PAGE.height - 60)
    .lineWidth(0.6)
    .stroke(COLORS.soft);

  // Who issues it.
  drawMark(doc, PAGE.width / 2 - 17, 62, 34);
  centred(doc, issuer, 104, { font: 'Helvetica-Bold', size: 13, color: COLORS.ink });

  centred(doc, 'CERTIFICATE OF ACHIEVEMENT', 146, {
    font: 'Helvetica-Bold',
    size: 12,
    color: COLORS.accent,
    spacing: 4,
  });
  centred(doc, 'This certifies that', 180, { font: 'Times-Italic', size: 16, color: COLORS.muted });

  // The name, as large as fits, over a rule.
  const nameSize = fitSize(doc, certificate.name, 'Times-Bold', 40, 620);
  centred(doc, certificate.name, 236 - nameSize * 0.8, { font: 'Times-Bold', size: nameSize, color: COLORS.ink });
  doc
    .moveTo(PAGE.width / 2 - 220, 252)
    .lineTo(PAGE.width / 2 + 220, 252)
    .lineWidth(0.8)
    .stroke(COLORS.soft);

  centred(doc, `completed the ${quizName(certificate.quizTitle)} on ${longDate(certificate.completedAt)}`, 268, {
    font: 'Helvetica',
    size: 13,
    color: COLORS.muted,
  });

  // The score.
  centred(doc, String(certificate.score), 302, { font: 'Helvetica-Bold', size: 60, color: COLORS.accent });
  centred(doc, scoreTitle(certificate.scoreLabel).toUpperCase(), 370, {
    font: 'Helvetica-Bold',
    size: 10,
    color: COLORS.ink,
    spacing: 2.5,
  });
  centred(doc, `${ordinal(certificate.percentile)} percentile: a higher score than about ${certificate.percentile}% of people`, 390, {
    font: 'Helvetica',
    size: 12,
    color: COLORS.muted,
  });

  // Footer: number, date, issuer.
  const columns = [
    { label: 'CERTIFICATE NO.', value: certificate.number },
    { label: 'DATE OF ISSUE', value: longDate(certificate.paidAt ?? new Date()) },
    { label: 'ISSUED BY', value: issuer },
  ];
  const columnWidth = 220;
  const left = (PAGE.width - columnWidth * columns.length) / 2;
  columns.forEach((column, i) => {
    const x = left + i * columnWidth;
    doc
      .moveTo(x + 30, 462)
      .lineTo(x + columnWidth - 30, 462)
      .lineWidth(0.6)
      .stroke(COLORS.soft);
    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text(column.label, x, 472, { width: columnWidth, align: 'center', characterSpacing: 1.5, lineBreak: false });
    doc
      .font('Helvetica')
      .fontSize(12)
      .fillColor(COLORS.ink)
      .text(column.value, x, 486, { width: columnWidth, align: 'center', lineBreak: false });
  });

  centred(
    doc,
    'The score is an estimate from an online quiz. It is not a clinical or professional assessment.',
    530,
    { font: 'Helvetica', size: 8, color: COLORS.muted },
  );

  doc.end();
  return done;
}
