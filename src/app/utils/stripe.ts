import Stripe from 'stripe';
import { config } from '../config';

function getConfigString(keys: string[], envKeys: string[]): string {
  const cfg = config as Record<string, unknown>;

  for (const key of keys) {
    const val = cfg[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }

  const stripeObj = cfg.stripe;
  if (typeof stripeObj === 'object' && stripeObj !== null) {
    const stripeRecord = stripeObj as Record<string, unknown>;
    for (const key of ['secretKey', 'secret_key', 'webhookSecret', 'webhook_secret']) {
      const val = stripeRecord[key];
      if (typeof val === 'string' && val.trim()) {
        return val.trim();
      }
    }
  }

  for (const envKey of envKeys) {
    const val = process.env[envKey];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }

  return '';
}

function getStripeSecretKey(): string {
  const secretKey = getConfigString(
    ['stripe_secret_key', 'stripeSecretKey'],
    ['STRIPE_SECRET_KEY'],
  );
  if (!secretKey) {
    throw new Error('Stripe secret key is not configured');
  }
  return secretKey;
}

function getStripeWebhookSecret(): string {
  const webhookSecret = getConfigString(
    ['stripe_webhook_secret', 'stripeWebhookSecret'],
    ['STRIPE_WEBHOOK_SECRET'],
  );
  if (!webhookSecret) {
    throw new Error('Stripe webhook secret is not configured');
  }
  return webhookSecret;
}

let stripeClient: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!stripeClient) {
    const StripeConstructor = Stripe as unknown as new (
      key: string,
      stripeConfig?: Record<string, unknown>,
    ) => Stripe;

    stripeClient = new StripeConstructor(getStripeSecretKey(), {
      apiVersion: '2024-06-20',
    });
  }
  return stripeClient;
}

export interface ICreateStripeIntentPayload {
  bookingId: string;
  amount: number;
  currency?: string;
}

export interface IStripeIntentResponse {
  clientSecret: string;
  paymentIntentId: string;
}

export interface ICreateStripeCheckoutSessionPayload {
  bookingId: string;
  amount: number;
  currency?: string;
  title?: string;
  description?: string;
  customerEmail?: string;
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
}

export interface IStripeCheckoutSessionResponse {
  sessionId: string;
  checkoutUrl: string;
}

export async function createStripePaymentIntent(
  payload: ICreateStripeIntentPayload,
): Promise<IStripeIntentResponse> {
  const { bookingId, amount, currency = 'usd' } = payload;

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Payment amount must be greater than zero');
  }

  const client = getStripeClient();
  const paymentIntent = await client.paymentIntents.create({
    amount: Math.round(amount * 100),
    currency: currency.trim().toLowerCase(),
    metadata: { bookingId },
  });

  return {
    clientSecret: paymentIntent.client_secret ?? '',
    paymentIntentId: paymentIntent.id,
  };
}

export async function createStripeCheckoutSession(
  payload: ICreateStripeCheckoutSessionPayload,
): Promise<IStripeCheckoutSessionResponse> {
  const {
    bookingId,
    amount,
    currency = 'usd',
    title = 'Room Reservation',
    description,
    customerEmail,
    successUrl,
    cancelUrl,
    metadata = {},
  } = payload;

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Payment amount must be greater than zero');
  }

  const client = getStripeClient();
  const session = await client.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    ...(customerEmail ? { customer_email: customerEmail } : {}),
    line_items: [
      {
        price_data: {
          currency: currency.trim().toLowerCase(),
          product_data: {
            name: title,
            ...(description ? { description } : {}),
          },
          unit_amount: Math.round(amount * 100),
        },
        quantity: 1,
      },
    ],
    metadata: {
      bookingId,
      ...metadata,
    },
    success_url: successUrl,
    cancel_url: cancelUrl,
  });

  if (!session.url) {
    throw new Error('Stripe did not return a checkout URL');
  }

  return {
    sessionId: session.id,
    checkoutUrl: session.url,
  };
}

export async function handleStripeWebhook(
  rawBody: Buffer,
  signature: string,
): Promise<Stripe.Event> {
  const client = getStripeClient();
  const webhookSecret = getStripeWebhookSecret();

  try {
    return client.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown webhook error';
    throw new Error(`Webhook signature verification failed: ${message}`, { cause: err });
  }
}
