import type Stripe from 'stripe';

export type StripeEventRecord = {
  id: string;
  type: string;
  objectId: string | null;
  createdAt: string;
  livemode: boolean;
};

type Dependencies = {
  stripe: Stripe;
  webhookSecret: string;
  /** Saves the event once. It throws if the database did not answer. */
  save: (record: StripeEventRecord) => Promise<void>;
};

/** Checks that Stripe really sent the message, saves it, and answers. All work happens later. */
export async function handleStripeWebhook(
  request: Request,
  { stripe, webhookSecret, save }: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return new Response('Use POST.', { status: 405 });

  // The signature covers the exact text, so read it before any JSON parsing.
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');
  if (!signature) return new Response('Signature is missing.', { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
  } catch {
    return new Response('Signature is not valid.', { status: 400 });
  }

  const { object } = event.data;
  try {
    await save({
      id: event.id,
      type: event.type,
      objectId: 'id' in object && typeof object.id === 'string' ? object.id : null,
      createdAt: new Date(event.created * 1000).toISOString(),
      livemode: event.livemode,
    });
  } catch {
    // Any answer that is not 2xx makes Stripe send the event again later.
    return new Response('Could not save the event.', { status: 500 });
  }
  return Response.json({ received: true });
}
