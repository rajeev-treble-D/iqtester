import { Schema, model } from 'mongoose';

/**
 * A certificate someone asked for at the end of a scored quiz: at most one per
 * attempt. It starts `pending` with a Razorpay order; once the payment is
 * confirmed it becomes `paid` and the PDF is emailed (services/certificates.js).
 *
 * The quiz and score are copied in when it is created, so the certificate
 * reads the same however the attempt or the quiz catalogue changes later.
 */
const certificateSchema = new Schema(
  {
    attemptId: { type: Schema.Types.ObjectId, ref: 'Attempt', required: true, unique: true },
    /** Printed on the certificate, e.g. IQT-7K3M-Q9PX. */
    number: { type: String, required: true, unique: true },

    quizId: { type: String, required: true },
    quizTitle: { type: String, required: true },
    scoreLabel: { type: String, required: true },
    score: { type: Number, required: true },
    percentile: { type: Number, required: true },
    /** When the quiz was finished. */
    completedAt: { type: Date, required: true },

    /** As typed before paying; can be changed until the payment goes through. */
    name: { type: String, required: true, maxlength: 60 },
    email: { type: String, required: true, maxlength: 200 },

    /** In the smallest unit (paise), as Razorpay counts it. */
    amount: { type: Number, required: true },
    currency: { type: String, required: true },
    /** The Razorpay order this certificate is paid with, and whether it is sandbox ('test') or real ('live'). */
    orderId: { type: String, required: true, unique: true },
    mode: { type: String, enum: ['test', 'live'], required: true },

    status: { type: String, enum: ['pending', 'paid'], default: 'pending' },
    paymentId: { type: String, default: null },
    paidAt: { type: Date, default: null },

    /** The email with the PDF: not yet, went out, or the last try failed (the admin panel can send it again). */
    emailStatus: { type: String, enum: ['none', 'sent', 'failed'], default: 'none' },
    emailedAt: { type: Date, default: null },
    emailCount: { type: Number, default: 0 },
    emailError: { type: String, default: null },
  },
  { timestamps: true },
);

// The admin panel's list: newest first, optionally only paid or only pending.
certificateSchema.index({ status: 1, createdAt: -1 });
certificateSchema.index({ createdAt: -1 });

export const Certificate = model('Certificate', certificateSchema);
