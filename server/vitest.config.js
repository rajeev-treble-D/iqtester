import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Placeholder payment keys and no SMTP server: whatever server/.env says,
    // the tests never reach Razorpay or send an email.
    env: {
      NODE_ENV: 'test',
      RAZORPAY_KEY_ID: 'rzp_test_vitest000',
      RAZORPAY_KEY_SECRET: 'vitest-key-secret',
      RAZORPAY_WEBHOOK_SECRET: 'vitest-webhook-secret',
      CERTIFICATE_PRICE_INR: '99',
      SMTP_URL: '',
    },
    include: ['test/**/*.test.js'],
    // Integration tests share one database, so run files one at a time.
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
