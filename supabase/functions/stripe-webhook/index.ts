import { ask, required } from '../_shared/connect.ts';
import { stripeFor } from '../_shared/stripe.ts';
import { handleStripeWebhook } from './handler.ts';

const stripe = stripeFor(required('STRIPE_SECRET_KEY'), required('APP_ENV'));
const webhookSecret = required('STRIPE_WEBHOOK_SECRET');

Deno.serve((request) =>
  handleStripeWebhook(request, {
    stripe,
    webhookSecret,
    save: (event) =>
      ask('record_stripe_event_v1', {
        p_id: event.id,
        p_type: event.type,
        p_object_id: event.objectId,
        p_created_at: event.createdAt,
        p_livemode: event.livemode,
      }),
  }),
);
