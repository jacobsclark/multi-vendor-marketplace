import { randomUUID } from 'node:crypto';
import { TEST_CARDS, type PaymentStatus } from '@marketplace/shared';

export interface AuthorizeInput {
  amountCents: number;
  card: { number: string; expiry: string; cvc: string };
}

export interface AuthorizeResult {
  status: PaymentStatus;
  providerRef: string;
}

/**
 * Fake payment processor: only the approve test card is authorized, everything else is declined.
 * No network calls. A realistic processor integration replaces this in a later milestone.
 */
export function authorize({ card }: AuthorizeInput): AuthorizeResult {
  const status: PaymentStatus = card.number === TEST_CARDS.approve ? 'authorized' : 'declined';
  return { status, providerRef: `stub_${randomUUID()}` };
}
