import { connectDb, disconnectDb } from '../lib/db.js';
import { bankCoverage, seedQuestions } from './seedQuestions.js';

// CLI entry point: `npm run seed`
try {
  await connectDb();
  const { upserted, total, kept } = await seedQuestions();
  const left = kept > 0 ? `, ${kept} changed in the admin panel left as they are` : '';
  console.log(`Seeded ${total} questions (${upserted} new${left}). ${bankCoverage()}.`);
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
