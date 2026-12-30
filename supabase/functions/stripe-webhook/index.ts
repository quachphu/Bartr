import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

import { handleStripeWebhook } from './handler.ts';

function required(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not set. See supabase/functions/.env.example.`);
  return value;
}

const secretKeys = JSON.parse(required('SUPABASE_SECRET_KEYS')) as { default: string };
const database = createClient(required('SUPABASE_URL'), secretKeys.default, {
  db: { schema: 'api' },
  auth: { persistSession: false, autoRefreshToken: false },
});
const stripe = new Stripe(required('STRIPE_SECRET_KEY'));
const webhookSecret = required('STRIPE_WEBHOOK_SECRET');

Deno.serve((request) =>
  handleStripeWebhook(request, {
    stripe,
    webhookSecret,
    save: async (event) => {
      const { error } = await database.rpc('record_stripe_event_v1', {
        p_id: event.id,
        p_type: event.type,
        p_object_id: event.objectId,
        p_created_at: event.createdAt,
        p_livemode: event.livemode,
      });
      if (error) throw new Error(`Stripe event was not saved: ${error.code}`);
    },
  }),
);
