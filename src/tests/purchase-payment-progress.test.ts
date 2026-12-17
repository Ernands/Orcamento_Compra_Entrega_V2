import { describe, expect, it } from 'vitest';
import { purchasePaymentProgress } from '../domain/purchase-payment-progress';
import type { PurchaseOrderLineV2, PurchaseOrderV2, PurchasePaymentV2, PurchaseV2 } from '../domain/purchase-v2-types';

function order(id: string, value: string | null, status: 'active' | 'cancelled' = 'active'): PurchaseOrderV2 {
  const lines = [{ id: `line-${id}`, orderId: id, lineTotal: value }] as PurchaseOrderLineV2[];
  return {
    id, status, lines, purchaseId: 'purchase-1', purchasedOn: '2026-12-01',
    supplierOrderRef: null, expectedDeliveryDate: null, source: 'manual', notes: null,
    createdBy: null, createdByName: null, createdAt: '2026-12-01T12:00:00Z',
    cancelledBy: null, cancelledByName: null, cancelledAt: null, cancellationReason: null,
  };
}

function payment(id: string, amount: string, status: 'paid' | 'planned' | 'cancelled'): PurchasePaymentV2 {
  return {
    id, purchaseId: 'purchase-1', purchaseOrderId: null, paymentMethod: 'pix',
    sourceLabel: null, amount, entryAmount: null, installmentCount: null,
    firstDueDate: null, status, paidAt: status === 'paid' ? '2026-12-01T12:00:00Z' : null,
    notes: null, createdAt: '2026-12-01T12:00:00Z',
  };
}

function purchase(orders: PurchaseOrderV2[], payments: PurchasePaymentV2[]):
Pick<PurchaseV2, 'orders' | 'payments'> {
  return { orders, payments };
}

describe('purchasePaymentProgress', () => {
  it('nao classifica cotacao aprovada sem compra realizada como inadimplente', () => {
    expect(purchasePaymentProgress(purchase([], []))).toEqual({
      status: 'no_purchase', purchasedCents: 0n, paidCents: 0n, outstandingCents: null,
    });
  });

  it('marca como nao realizado quando ha compras, mas somente pagamentos previstos ou cancelados', () => {
    const summary = purchasePaymentProgress(purchase(
      [order('ord-a', '400.00')],
      [payment('p1', '300.00', 'planned'), payment('p2', '400.00', 'cancelled')],
    ));
    expect(summary).toEqual({
      status: 'unpaid', purchasedCents: 40000n, paidCents: 0n, outstandingCents: 40000n,
    });
  });

  it('marca como parcial quando o que foi efetivamente pago nao cobre todas as compras ativas', () => {
    const summary = purchasePaymentProgress(purchase(
      [order('ord-a', '400.00'), order('ord-b', '100.00'), order('ord-c', '500.00', 'cancelled')],
      [payment('p1', '120.00', 'paid'), payment('p2', '380.00', 'planned')],
    ));
    expect(summary).toEqual({
      status: 'partial', purchasedCents: 50000n, paidCents: 12000n, outstandingCents: 38000n,
    });
  });

  it('marca como completo quando pagamento liquidado cobre a compra, incluindo pagamentos legados sem pedido', () => {
    const summary = purchasePaymentProgress(purchase(
      [order('ord-a', '500.00')],
      [payment('p1', '500.00', 'paid')],
    ));
    expect(summary).toEqual({
      status: 'complete', purchasedCents: 50000n, paidCents: 50000n, outstandingCents: 0n,
    });
  });

  it('usa o valor liquido ja ajustado por reembolso e nao o bruto historico', () => {
    const adjusted = { ...payment('p1', '250.00', 'paid'), grossAmount: '300.00', refundedAmount: '50.00' };
    expect(purchasePaymentProgress(purchase(
      [order('ord-a', '300.00')], [adjusted],
    )).status).toBe('partial');
  });

  it('nao considera completo se o total de uma linha ainda nao esta definido (frete pendente)', () => {
    const summary = purchasePaymentProgress(purchase(
      [order('ord-a', '400.00'), order('ord-b', null)],
      [payment('p1', '600.00', 'paid')],
    ));
    expect(summary.status).toBe('partial');
    expect(summary.outstandingCents).toBeNull();
  });

  it('nao exige pagamento para pedido sem valor a pagar', () => {
    expect(purchasePaymentProgress(purchase([order('ord-a', '0.00')], []))
      .status).toBe('no_purchase');
  });
});
