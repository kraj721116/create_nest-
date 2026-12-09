// SERVER ONLY — never import from a client component.
// Razorpay client helper. Keys come only from process.env; nothing is
// hardcoded and no key is ever sent to the client (only the public Key ID
// is returned by the create-order API route, which is safe to expose).
import Razorpay from 'razorpay';

let instance: Razorpay | null = null;

export function getRazorpay(): Razorpay {
  if (instance) return instance;
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error(
      'Razorpay is not configured: set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the server environment (Vercel → Environment Variables).'
    );
  }
  instance = new Razorpay({ key_id: keyId, key_secret: keySecret });
  return instance;
}

export function getRazorpayKeyId(): string {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  if (!keyId) {
    throw new Error(
      'Razorpay is not configured: set NEXT_PUBLIC_RAZORPAY_KEY_ID in the environment (Vercel → Environment Variables).'
    );
  }
  return keyId;
}
