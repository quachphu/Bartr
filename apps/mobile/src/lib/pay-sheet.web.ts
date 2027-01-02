/**
 * Only for our checks in Chrome, where Stripe's sheet does not exist. The practice backend lets the card answer
 * when the app asks how the payment is. Never a part of the phone app: `.web.ts` files are not in its bundle.
 */
export async function openPaySheet(): Promise<void> {
  await Promise.resolve();
}
