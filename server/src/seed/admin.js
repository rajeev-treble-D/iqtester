import readline from 'node:readline';

import { env } from '../config/env.js';
import { connectDb, disconnectDb } from '../lib/db.js';
import { Admin } from '../models/Admin.js';
import { createAdmin, setPassword } from '../services/adminAccounts.js';

/**
 * Creates an admin panel account, or sets a new password for one that exists.
 * This is the only way to get the first admin in: the panel has no sign-up.
 *
 *   npm run seed:admin -- --email you@example.com --name "Your Name"
 *
 * It asks for the password (nothing is shown while you type) and then to
 * confirm. To keep it out of the way in a script, set ADMIN_SEED_PASSWORD and
 * add --confirm. The password is never printed or logged.
 *
 * It writes to the database in server/.env, which may be the live one, so it
 * shows where it is about to write and stops unless you say yes.
 */

const argv = process.argv.slice(2);
const flag = (name) => {
  const at = argv.indexOf(`--${name}`);
  return at === -1 ? undefined : argv[at + 1];
};
const has = (name) => argv.includes(`--${name}`);

const fail = (message) => {
  console.error(`\n  x ${message}\n`);
  process.exit(1);
};

/**
 * Where this is about to write, without the credentials in the address.
 * Parsed by hand: a replica set is a comma-separated host list, which `new
 * URL()` rejects.
 */
function describeTarget(uri) {
  const withoutCredentials = uri.replace(/^mongodb(\+srv)?:\/\//, '').replace(/^[^@/]*@/, '');
  const [hostPart = '', rest = ''] = withoutCredentials.split(/\/(.*)/, 2);
  const hosts = hostPart.split(',').map((h) => h.trim()).filter(Boolean);
  if (hosts.length === 0) return '(could not read the host from MONGODB_URI)';
  const shown = hosts.length === 1 ? hosts[0] : `${hosts[0]} (+${hosts.length - 1} more)`;
  const live = /mongodb\.net/i.test(hostPart) ? '   <-- MongoDB Atlas' : '';
  return `${shown} / ${rest.split('?')[0] || '(default)'}${live}`;
}

/** Ask a question on the terminal; with `hidden`, what is typed is not shown. */
function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    rl._writeToOutput = (text) => {
      if (!muted) rl.output.write(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
    muted = hidden;
  });
}

async function run() {
  const email = (flag('email') ?? '').toLowerCase().trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Pass the email to sign in with:  --email you@example.com');

  console.log('\n  Admin panel account');
  console.log(`  database : ${describeTarget(env.MONGODB_URI)}`);
  console.log(`  account  : ${email}`);

  await connectDb();
  try {
    // "One account per email" is an index; make sure it is there before writing.
    await Admin.syncIndexes();
    const existing = await Admin.findOne({ email });
    console.log(`  action   : ${existing ? 'SET A NEW PASSWORD for this account (it is signed out everywhere)' : 'CREATE this account'}\n`);

    let password = process.env.ADMIN_SEED_PASSWORD;
    if (!password) {
      if (!process.stdin.isTTY) fail('Set ADMIN_SEED_PASSWORD, or run this in a terminal to type the password.');
      password = await ask('  Password (at least 8 characters, not shown): ', { hidden: true });
      if (password !== (await ask('  The same password again: ', { hidden: true }))) fail('The two passwords differ. Nothing was written.');
    }
    if (password.length < 8) fail('The password needs at least 8 characters. Nothing was written.');

    if (!has('confirm') && (await ask('  Type "yes" to continue: ')).trim().toLowerCase() !== 'yes') {
      fail('Cancelled. Nothing was written.');
    }

    if (existing) {
      existing.isActive = true;
      await setPassword(existing, password);
      console.log(`\n  Done. ${email} has a new password.\n`);
    } else {
      await createAdmin({ name: flag('name'), email, password });
      console.log(`\n  Done. ${email} can now sign in to the admin panel.\n`);
    }
    if (!env.JWT_SECRET) {
      console.log('  JWT_SECRET is not set in server/.env yet: until it is, the admin panel stays switched off.\n');
    }
  } finally {
    await disconnectDb();
  }
}

run().catch((err) => fail(err.message));
