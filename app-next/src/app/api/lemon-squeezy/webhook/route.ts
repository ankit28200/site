import { NextRequest } from 'next/server';
import crypto from 'crypto';
import { updateUserSubscription, getUserSubscription } from 'shared/lib/userStore';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-signature') || '';
    const secret = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET || 'mock_signing_secret_dev_only';

    // 1. HMAC Verification (timing-safe check)
    const hmac = crypto.createHmac('sha256', secret);
    const digest = hmac.update(rawBody).digest('hex');

    const digestBuffer = Buffer.from(digest, 'hex');
    const signatureBuffer = Buffer.from(signature, 'hex');

    if (
      digestBuffer.length !== signatureBuffer.length || 
      !crypto.timingSafeEqual(digestBuffer, signatureBuffer)
    ) {
      console.warn('Unauthorized signature matching block triggered.');
      return new Response('Invalid Signature signature comparison failed.', { status: 403 });
    }

    const payload = JSON.parse(rawBody);
    const eventName = payload.meta?.event_name;
    const data = payload.data;

    if (!data || !data.attributes) {
      return new Response('Empty payload attributes.', { status: 400 });
    }

    const userEmail = data.attributes.user_email;
    if (!userEmail) {
      return new Response('No user email present in payload.', { status: 400 });
    }

    const subscriptionId = String(data.id);
    const customerId = String(data.attributes.customer_id);
    const variantId = String(data.attributes.variant_id); // Growth vs Scale identifiers
    // data.attributes.status: 'active' | 'on_trial' | 'cancelled' | 'past_due' | 'unpaid' | 'expired'

    console.log(`Processing Lemon Squeezy Event: ${eventName} for ${userEmail}`);

    const existingSub = await getUserSubscription(userEmail);

    // Map Variant IDs to Roles (e.g. Growth plan variant '3001' or Scale variant '7001')
    // Support dynamic checks based on product / variant name as well
    const variantName = String(data.attributes.variant_name || '').toLowerCase();
    const isScale = variantName.includes('scale') || variantId === '7001' || variantId === 'scale_variant_id';
    const roleMapped = isScale ? ('scale_tier' as const) : ('growth_tier' as const);
    const tierMapped = isScale ? ('Scale' as const) : ('Growth' as const);

    if (eventName === 'subscription_created' || eventName === 'subscription_payment_success') {
      await updateUserSubscription(userEmail, {
        region: existingSub.region,
        tier: tierMapped,
        active: true,
        expiresAt: new Date(Date.now() + 30 * 24 * 3600000).toISOString(),
        subscriptionId,
        customerId,
        status: 'active',
        role: roleMapped
      });
    } else if (eventName === 'subscription_cancelled' || eventName === 'subscription_expired') {
      await updateUserSubscription(userEmail, {
        region: existingSub.region,
        tier: 'Free',
        active: false,
        expiresAt: new Date().toISOString(),
        subscriptionId,
        customerId,
        status: 'expired',
        role: 'free_tier'
      });
    } else if (eventName === 'subscription_payment_failed') {
      // 3-Day Grace Period for failing cards
      const gracePeriodEnd = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();
      await updateUserSubscription(userEmail, {
        region: existingSub.region,
        tier: tierMapped,
        active: true,
        expiresAt: existingSub.expiresAt,
        subscriptionId,
        customerId,
        status: 'past_due',
        gracePeriodEnd,
        role: roleMapped
      });
    }

    return new Response('Webhook processed successfully.', { status: 200 });
  } catch (err: unknown) {
    console.error('Lemon Squeezy webhook error:', err);
    return new Response('Internal Server Error', { status: 500 });
  }
}
