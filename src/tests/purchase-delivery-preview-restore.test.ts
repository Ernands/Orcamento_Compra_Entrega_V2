import { describe, expect, it } from 'vitest';
import app from '../app/app.tsx?raw';
import shell from '../app/app-shell.tsx?raw';
import delivery from '../pages/supply-purchase-delivery-page.tsx?raw';
import repository from '../data/purchase-delivery/purchase-delivery-repository.ts?raw';
import types from '../domain/types.ts?raw';
import guard from '../lib/preview-env-guard.ts?raw';

describe('Homologação — recuperar Gerenciamento compra/entrega sem alterar produção', () => {
  it('restaura a rota existente com permissão independente', () => {
    expect(app).toContain('path="suprimentos/gerenciamento-compra-entrega"');
    expect(app).toContain('capability="purchase_delivery.view"');
    expect(app).toContain('SupplyPurchaseDeliveryPage');
    expect(shell).toContain('to="/suprimentos/gerenciamento-compra-entrega"');
    expect(shell).toContain("can('purchase_delivery.view')");
    expect(types).toContain("'purchase_delivery.view'");
    expect(types).toContain("'purchase_delivery.manage'");
  });

  it('restitui os controles operacionais e não muda os dashboards gerenciais', () => {
    expect(delivery).toContain('<h1>Gerenciamento compra/entrega</h1>');
    expect(delivery).toContain('Compra Total');
    expect(delivery).toContain('Qt. Adquirida');
    expect(delivery).toContain('Lojas / Prospectores');
    expect(delivery).toContain('Mostrar previsão entrega');
    expect(delivery).toContain('Pendências e observações');
    expect(delivery).toContain('purchaseDeliveryPending(item)');
    expect(delivery).toContain("can('purchase_delivery.manage')");
    expect(app).toContain('path="dashboard/previsao-orcamentaria"');
    expect(app).toContain('path="dashboard/composicao-financeira"');
    expect(app).toContain('path="dashboard/reembolso"');
  });

  it('consulta as tabelas próprias da matriz no Supabase DEV, sem tocar nas compras', () => {
    expect(repository).toContain("purchase_delivery_destinations?select=*");
    expect(repository).toContain("purchase_delivery_items?select=*");
    expect(repository).toContain("purchase_delivery_cells?select=*");
    expect(repository).not.toContain('from(\'supply_purchases\')');
    expect(guard).toContain('assertNetlifyPreviewUsesDev');
    expect(guard).toContain('wiynrfblfigngkvleyqg.supabase.co');
  });
});