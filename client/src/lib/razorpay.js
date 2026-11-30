/**
 * Razorpay Checkout: Razorpay's own payment window. Its script is loaded the
 * first time someone pays, not with the page, so nobody else downloads it.
 */

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

let loading = null;

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('no Razorpay')));
    script.onerror = () => {
      // Let the next click try again.
      loading = null;
      script.remove();
      reject(new Error('script failed'));
    };
    document.head.appendChild(script);
  }).catch(() => {
    throw new Error('The payment window could not be opened. Check your connection and try again.');
  });
  return loading;
}

/** The person closed the payment window without paying. `failure` says why the last try failed, if one did. */
export class CheckoutClosed extends Error {
  constructor(failure) {
    super(failure ?? 'Payment cancelled.');
    this.name = 'CheckoutClosed';
    this.failure = failure;
  }
}

/**
 * Open Checkout for an order from the server. Resolves with what Checkout
 * hands back after a successful payment (order id, payment id, signature),
 * for the server to check; rejects with CheckoutClosed if the window is closed.
 */
export async function pay(checkout, { shopName, color }) {
  const Razorpay = await loadCheckout();
  return new Promise((resolve, reject) => {
    let failure = null;
    const paymentWindow = new Razorpay({
      key: checkout.keyId,
      order_id: checkout.orderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: shopName,
      description: checkout.description,
      prefill: { name: checkout.name, email: checkout.email },
      theme: { color },
      handler: (response) =>
        resolve({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        }),
      modal: { ondismiss: () => reject(new CheckoutClosed(failure)) },
    });
    // A failed try leaves the window open for another; remember why, in case they give up.
    paymentWindow.on('payment.failed', (response) => {
      failure = response?.error?.description ?? 'The payment did not go through.';
    });
    paymentWindow.open();
  });
}
