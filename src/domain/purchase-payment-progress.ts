import { moneyToCents } from './supply-calculations';
import { activeOrders, lineTotalCents } from './purchase-v2-calculations';
import type { PurchaseV2 } from './purchase-v2-types';

export type PurchasePaymentFilter = '' | 'unpaid' | 'partial' | 'complete';
export type PurchasePaymentProgress = Exclude<PurchasePaymentFilter, ''> | 'no_purchase';

/**
 * Classifies payments of the actually executed, active purchase orders.
 *
 * The purchase's approved budget is NOT a payable amount. Planned/cancelled
 * payments do not count as paid; payment.amount is already net of refunds in
 * the V2 read model. Legacy payments with no purchaseOrderId still count once
 * at purchase level.
 */
export function purchasePaymentProgress(purchase: Pick<PurchaseV2, 'orders' | 'payments'>): {
  status: PurchasePaymentProgress;
  purchasedCents: bigint;
  paidCents: bigint;
  outstandingCents: bigint | null;
} {
  const lines = activeOrders(purchase).flatMap((order) => order.lines);
  const paidCents = purchase.payments
    .filter((payment) => payment.status === 'paid')
    .reduce((sum, payment) => sum + moneyToCents(payment.amount), 0n);

  if (lines.length === 0) {
    return { status: 'no_purchase', purchasedCents: 0n, paidCents, outstandingCents: null };
  }

  const pendingTotal = lines.some((line) => lineTotalCents(line) === null);
  const purchasedCents = lines.reduce((sum, line) => sum + (lineTotalCents(line) ?? 0n), 0n);

  // Free/zero-value orders do not create a payable balance.
  if (!pendingTotal && purchasedCents <= 0n) {
    return { status: 'no_purchase', purchasedCents, paidCents, outstandingCents: 0n };
  }

  const outstandingCents = pendingTotal
    ? null
    : purchasedCents > paidCents ? purchasedCents - paidCents : 0n;
  const status: PurchasePaymentProgress = paidCents <= 0n
    ? 'unpaid'
    : !pendingTotal && paidCents >= purchasedCents ? 'complete' : 'partial';

  return { status, purchasedCents, paidCents, outstandingCents };
}
