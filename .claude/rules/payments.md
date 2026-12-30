---
paths:
  - 'supabase/functions/**'
  - 'tools/stripe/**'
---

# Backend functions and payments

Plan and reasons: `docs/engineering/payments.md`. Load the skill `stripe:stripe-best-practices` first.

- Keep the logic in `handler.ts` with its outside services passed in, so Node can test it. `index.ts` only connects them.
- Use separate charges and transfers. Never destination charges, `application_fee_amount` or old account types.
- Every Stripe call that creates or changes something sends an idempotency key made from our own row id.
- Verify the webhook signature on the exact text. Save the event, answer, and work later.
- A webhook is only a hint. Ask Stripe for the object again before changing a deal.
- Only the exchanges code changes a deal. Only the money code writes the ledger.
- Never log a key, a card detail, an email address or a full Stripe object.
- Test these every time: sent twice, wrong order, wrong person, stopped half way.
- Test mode only. Going live is a person's decision.
