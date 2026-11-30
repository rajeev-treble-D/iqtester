import { useEffect, useId, useState } from 'react';

import { ApiError, api } from '../api/client';
import { APP_NAME } from '../lib/brand';
import { CheckoutClosed, pay } from '../lib/razorpay';

const price = (amount, currency) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
  }).format(amount / 100);

// Checkout's buttons in the site's own teal (--accent in light mode).
const ACCENT = '#0f766e';

const BUSY_LABEL = {
  ordering: 'Getting ready...',
  paying: 'Waiting for payment...',
  verifying: 'Confirming payment...',
};

/**
 * Below a score: buy a PDF certificate. Name and email, then Razorpay
 * Checkout, then the server checks the payment and emails the certificate.
 * Shows nothing when certificates are switched off or the quiz has no score.
 */
export function CertificateOffer({ session }) {
  const ids = useId();
  const [offer, setOffer] = useState(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [stage, setStage] = useState('idle');
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api
      .certificate(session)
      .then((value) => {
        if (cancelled) return;
        setOffer(value);
        // Asked for before and not paid: start from what they typed then.
        if (value.certificate) {
          setName(value.certificate.name);
          setEmail(value.certificate.email);
        }
      })
      .catch(() => {
        // The result matters more than the offer: say nothing, show nothing.
        if (!cancelled) setOffer({ available: false });
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  if (!offer?.available) return null;

  const cert = offer.certificate;
  const cost = price(offer.amount, offer.currency);
  const busy = stage !== 'idle';
  const showCertificate = (certificate) => setOffer((current) => ({ ...current, certificate }));

  if (cert?.status === 'paid') {
    return (
      <section className="panel certificate certificate--done" aria-labelledby={`${ids}-title`}>
        <h2 id={`${ids}-title`}>Your certificate</h2>
        {cert.emailStatus === 'failed' ? (
          <p>
            Your payment went through, but the email to <strong>{cert.email}</strong> could not be sent just now. We
            will send it again; if it has not arrived within a day, contact us with certificate number{' '}
            <strong>{cert.number}</strong>.
          </p>
        ) : (
          <p>
            Paid. Your certificate has been sent to <strong>{cert.email}</strong>. If it is not in your inbox in a few
            minutes, look in the spam folder.
          </p>
        )}
        <p className="panel__note">Certificate no. {cert.number}</p>
      </section>
    );
  }

  async function submit(event) {
    event.preventDefault();
    setMessage(null);
    setFieldErrors({});

    // Hand over to the server, which says what is wrong per field.
    let checkout;
    setStage('ordering');
    try {
      const res = await api.orderCertificate(session, { name, email });
      showCertificate(res.certificate);
      // Already paid (an earlier try went through): the panel now says so.
      if (res.certificate.status === 'paid') {
        setStage('idle');
        return;
      }
      checkout = res.checkout;
    } catch (err) {
      const fields = err instanceof ApiError ? err.details?.fieldErrors : null;
      if (fields && Object.keys(fields).length > 0) setFieldErrors(fields);
      else setMessage(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      setStage('idle');
      return;
    }

    let reply;
    setStage('paying');
    try {
      reply = await pay(checkout, { shopName: APP_NAME, color: ACCENT });
    } catch (err) {
      if (err instanceof CheckoutClosed) {
        if (err.failure) setMessage(`The payment did not go through: ${err.failure} You can try again.`);
      } else setMessage(err.message);
      setStage('idle');
      return;
    }

    setStage('verifying');
    try {
      showCertificate((await api.verifyCertificate(session, reply)).certificate);
    } catch (err) {
      setMessage(
        err instanceof ApiError && err.status < 500 && err.status !== 0
          ? err.message
          : `Your payment was made, but we could not confirm it just now. Refresh this page in a minute: the certificate is sent as soon as the payment is confirmed. Your payment ID is ${reply.razorpay_payment_id}.`,
      );
    } finally {
      setStage('idle');
    }
  }

  const fieldError = (field) =>
    fieldErrors[field]?.[0] ? (
      <span className="field__error" id={`${ids}-${field}-error`}>
        {fieldErrors[field][0]}
      </span>
    ) : null;

  return (
    <section className="panel certificate" aria-labelledby={`${ids}-title`}>
      <div className="certificate__head">
        <div>
          <h2 id={`${ids}-title`}>Get your certificate</h2>
          <p className="certificate__lede">
            A PDF certificate with your name, score and percentile, emailed to you to keep, print or share.
          </p>
        </div>
        <p className="certificate__price">{cost}</p>
      </div>

      {open ? (
        <form className="certificate__form" onSubmit={submit} noValidate>
          <label className="field">
            <span className="field__label">Name on the certificate</span>
            <input
              className="field__input"
              name="name"
              autoComplete="name"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={busy}
              required
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? `${ids}-name-error` : undefined}
            />
            {fieldError('name')}
          </label>
          <label className="field">
            <span className="field__label">Email</span>
            <input
              className="field__input"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              maxLength={200}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
              required
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? `${ids}-email-error` : `${ids}-email-hint`}
            />
            {fieldError('email') ?? (
              <span className="field__hint" id={`${ids}-email-hint`}>
                The certificate is sent here. Check it: it can&apos;t be changed after paying.
              </span>
            )}
          </label>
          <div className="certificate__actions">
            <button className="button button--primary" type="submit" disabled={busy}>
              {BUSY_LABEL[stage] ?? `Pay ${cost}`}
            </button>
            <button className="button" type="button" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="certificate__actions">
          <button className="button button--primary" type="button" onClick={() => setOpen(true)}>
            Get the certificate
          </button>
        </div>
      )}

      {message && (
        <p className="notice notice--error" role="alert">
          {message}
        </p>
      )}
      {offer.testMode && (
        <p className="panel__note">
          Test mode: no real money is charged. Pay with one of Razorpay&apos;s test cards or the UPI ID{' '}
          <code>success@razorpay</code>.
        </p>
      )}
    </section>
  );
}
