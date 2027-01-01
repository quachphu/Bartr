// npm run dev:backend                  like the first version in the stores: no money, no borrowing
// npm run dev:backend -- --everything  every switch is on, with made-up prices
import { startBackend } from './backend.mjs';

const { url } = await startBackend({
  everything: process.argv.includes('--everything'),
  onCode: (email, code) => console.log(`Code for ${email}: ${code}`),
});
console.log(`The practice backend runs at ${url}. Stop it with Control + C.`);
console.log(
  'In apps/mobile/.env.local: EXPO_PUBLIC_SUPABASE_URL is this address, the key can be any word.',
);
