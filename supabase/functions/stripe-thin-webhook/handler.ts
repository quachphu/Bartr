import type Stripe from 'stripe';

import { factsOf, type SellerAtStripe, type SellerFacts } from '../_shared/stripe.ts';

type Dependencies = {
  /** Checks the signature on the exact text. It throws when it is wrong. */
  parse: (body: string, signature: string) => Promise<Stripe.V2.Core.EventNotification>;
  readAccount: (account: string) => Promise<SellerAtStripe>;
  saveFacts: (account: string, facts: SellerFacts, seenAt: Date) => Promise<string | null>;
};

/**
 * Stripe's short events about seller accounts. An event only says "look again": we read the account and
 * save what is true now. So events that come twice, late or in the wrong order do no harm.
 */
export async function handleAccountEvent(
  request: Request,
  { parse, readAccount, saveFacts }: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return new Response('Use POST.', { status: 405 });
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');
  if (!signature) return new Response('Signature is missing.', { status: 400 });

  let event: Stripe.V2.Core.EventNotification;
  try {
    event = await parse(body, signature);
  } catch {
    return new Response('Signature is not valid.', { status: 400 });
  }
  const about = 'related_object' in event ? event.related_object : null;
  const account = about && 'id' in about ? String(about.id) : '';
  if (!/^v2\.core\.account[.[]/.test(event.type) || !account.startsWith('acct_')) {
    return Response.json({ received: true });
  }
  try {
    const seenAt = new Date();
    await saveFacts(account, factsOf(await readAccount(account)), seenAt);
  } catch {
    // Any answer that is not 2xx makes Stripe send the event again later.
    return new Response('Could not save the account.', { status: 500 });
  }
  return Response.json({ received: true });
}
