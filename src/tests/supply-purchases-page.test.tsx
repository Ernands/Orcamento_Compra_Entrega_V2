import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '../app/session-provider';
import {
  cancelPurchasePaymentV2,
  cancelSupplyPurchaseOrderV2,
  createSupplyPurchaseBatchOperationV2,
  createSupplyPurchaseOperationV2,
  listSupplyPurchasesV2,
  savePurchaseDestinationDistributionV2,
  savePurchaseOrderLineDistributionV2,
  savePurchasePaymentV2,
} from '../data/purchases/purchases-v2-repository';
import type { PurchaseItemV2, PurchaseOrderLineV2, PurchaseV2 } from '../domain/purchase-v2-types';
import { SupplyPurchasesPage } from '../pages/supply-purchases-page';

vi.mock('../app/session-provider', () => ({ useSession: vi.fn() }));
vi.mock('../data/stores/store-financial-closure-repository', () => ({
  listStoreFinancialClosures: vi.fn((ids: string[]) =>
    Promise.resolve(new Map(ids.map((id) => [id, { storeId: id, state: 'open' }]))),
  ),
}));

vi.mock('../data/purchases/purchases-v2-repository', async () => {
  const actual = await vi.importActual('../data/purchases/purchases-v2-repository');
  return {
    ...actual,
    listSupplyPurchasesV2: vi.fn(),
    createSupplyPurchaseBatchOperationV2: vi.fn(),
    createSupplyPurchaseOperationV2: vi.fn(),
    cancelPurchasePaymentV2: vi.fn(),
    cancelSupplyPurchaseOrderV2: vi.fn(),
    savePurchaseDestinationDistributionV2: vi.fn(),
    savePurchaseOrderLineDistributionV2: vi.fn(),
    savePurchasePaymentV2: vi.fn(),
    uploadPurchaseAttachmentV3: vi.fn(),
    createPurchaseAttachmentSignedUrlV2: vi.fn(),
    createQuoteAttachmentSignedUrlReadOnlyV2: vi.fn(),
    deletePurchaseAttachmentV2: vi.fn(),
    returnPurchaseToQuoteV2: vi.fn(),
    validatePurchaseAttachmentV2: vi.fn(),
  };
});

const baseItem: PurchaseItemV2 = {
  id: 'item-1', purchaseId: 'purchase-1', sourceQuoteItemId: 'quote-item-1', supplyItemId: 'supply-item-1',
  itemCode: 'ITM-0001', itemName: 'Cadeira operacional', itemDescription: null, itemCategory: 'Mobiliario', itemArea: 'Transacional',
  brandReference: null, technicalSpecification: null, offeredBrandModel: 'Modelo A', productUrl: null,
  storeId: null, storeCode: null, quantityApproved: '10', purchasedQuantity: '4', unit: 'un', quotedUnitPrice: '100',
  quotedDiscountAmount: '0', quotedShippingType: 'free', quotedShippingAmount: '0', quotedOtherCosts: '0', quotedDeliveryDays: 5,
  approvedLineTotal: '1000', actualTotal: '400', itemContextSnapshotSource: 'approval', quoteItemNotes: 'Conferir cor', destinations: [],
};

const partialLine: PurchaseOrderLineV2 = {
  id: 'line-1', orderId: 'order-1', purchaseItemId: 'item-1', purchaseDestinationId: null,
  itemCode: 'ITM-0001', itemName: 'Cadeira operacional', destinationLabel: null, destinationState: null,
  quantity: '4', unit: 'un', unitPrice: '100', discountAmount: '0', shippingType: 'free', actualShippingType: 'free',
  shippingAmount: '0', otherCosts: '0', lineTotal: '400', expectedDeliveryDate: '2026-09-06', notes: null,
  storeDistributionStatus: 'pending', stores: [],
};

const purchase: PurchaseV2 = {
  id: 'purchase-1', code: 'CMP-00001', quoteId: 'quote-1', quoteCode: 'COT-00170', supplierId: 'supplier-1', supplierName: 'Fornecedor Teste',
  quoteDate: '2026-08-31', approvedTotal: '1000', hasPendingShipping: false, status: 'partially_purchased', notes: null,
  paymentMethodSnapshot: 'pix', entryAmountSnapshot: null, installmentCountSnapshot: null, paymentNotesSnapshot: null,
  approvedAt: '2026-09-01T10:00:00Z', returnedAt: null, supplierChannelId: 'channel-1', channelType: 'ecommerce',
  originCity: 'Fortaleza', originState: 'CE', contact: 'Compras', quoteContextSnapshotSource: 'approval',
  stores: [
    { id: 'ps-1', storeId: 'store-1', code: 'LOJ-001', name: 'Loja Um', city: 'Fortaleza', state: 'CE', address: 'Rua A', addressSnapshotSource: 'approval' },
    { id: 'ps-2', storeId: 'store-2', code: 'LOJ-002', name: 'Loja Dois', city: 'Sobral', state: 'CE', address: 'Rua B', addressSnapshotSource: 'approval' },
  ],
  items: [baseItem],
  orders: [{
    id: 'order-1', purchaseId: 'purchase-1', purchasedOn: '2026-09-01', supplierOrderRef: 'PED-1', expectedDeliveryDate: '2026-09-06',
    status: 'active', source: 'manual', notes: null, createdBy: 'user-1', createdByName: 'Comprador', createdAt: '2026-09-01T11:00:00Z',
    cancelledBy: null, cancelledByName: null, cancelledAt: null, cancellationReason: null, lines: [partialLine],
  }],
  payments: [{
    id: 'payment-1', purchaseId: 'purchase-1', purchaseOrderId: 'order-1', paymentMethod: 'pix', sourceLabel: 'Conta operacional', amount: '400',
    entryAmount: null, installmentCount: null, firstDueDate: '2026-09-01', status: 'paid', paidAt: '2026-09-01T12:00:00Z',
    notes: null, createdAt: '2026-09-01T12:00:00Z',
  }],
  attachments: [],
  quoteAttachments: [{ id: 'qa-1', quoteId: 'quote-1', originalName: 'proposta.pdf', storagePath: 'cotacoes/quote-1/proposta.pdf', mimeType: 'application/pdf', sizeBytes: 1000, description: null, documentType: 'quote', createdAt: '2026-08-31T12:00:00Z' }],
};

function multiDestinationPurchase(): PurchaseV2 {
  const multiItem: PurchaseItemV2 = {
    ...baseItem,
    quantityApproved: '3',
    purchasedQuantity: '0',
    approvedLineTotal: '300',
    actualTotal: '0',
    destinations: [
      {
        id: 'destination-1', purchaseItemId: 'item-1', sourceQuoteDestinationId: 'qd-1', destinationType: 'store',
        profileId: null, storeId: 'store-1', label: 'LOJ-001', state: 'CE', destinationCount: 1,
        quantity: '1', unit: 'un', quotedShippingType: 'free', quotedShippingAmount: '0', quotedDeliveryDays: 5,
        notes: null, position: 0, distributionStatus: 'confirmed', snapshotSource: 'approval',
        stores: [{ id: 'ds-1', purchaseDestinationId: 'destination-1', storeId: 'store-1', code: 'LOJ-001', name: 'Loja Um', city: 'Fortaleza', state: 'CE', allocatedQuantity: '1', allocationSource: 'direct' }],
      },
      {
        id: 'destination-2', purchaseItemId: 'item-1', sourceQuoteDestinationId: 'qd-2', destinationType: 'store',
        profileId: null, storeId: 'store-2', label: 'LOJ-002', state: 'RN', destinationCount: 1,
        quantity: '1', unit: 'un', quotedShippingType: 'free', quotedShippingAmount: '0', quotedDeliveryDays: 6,
        notes: null, position: 1, distributionStatus: 'confirmed', snapshotSource: 'approval',
        stores: [{ id: 'ds-2', purchaseDestinationId: 'destination-2', storeId: 'store-2', code: 'LOJ-002', name: 'Loja Dois', city: 'Natal', state: 'RN', allocatedQuantity: '1', allocationSource: 'direct' }],
      },
      {
        id: 'destination-3', purchaseItemId: 'item-1', sourceQuoteDestinationId: 'qd-3', destinationType: 'store',
        profileId: null, storeId: 'store-3', label: 'LOJ-003', state: 'PB', destinationCount: 1,
        quantity: '1', unit: 'un', quotedShippingType: 'free', quotedShippingAmount: '0', quotedDeliveryDays: 7,
        notes: null, position: 2, distributionStatus: 'confirmed', snapshotSource: 'approval',
        stores: [{ id: 'ds-3', purchaseDestinationId: 'destination-3', storeId: 'store-3', code: 'LOJ-003', name: 'Loja Tres', city: 'Joao Pessoa', state: 'PB', allocatedQuantity: '1', allocationSource: 'direct' }],
      },
    ],
  };
  return {
    ...purchase,
    status: 'approved',
    approvedTotal: '300',
    items: [multiItem],
    stores: [
      { id: 'ps-1', storeId: 'store-1', code: 'LOJ-001', name: 'Loja Um', city: 'Fortaleza', state: 'CE', address: 'Rua A', addressSnapshotSource: 'approval' },
      { id: 'ps-2', storeId: 'store-2', code: 'LOJ-002', name: 'Loja Dois', city: 'Natal', state: 'RN', address: 'Rua B', addressSnapshotSource: 'approval' },
      { id: 'ps-3', storeId: 'store-3', code: 'LOJ-003', name: 'Loja Tres', city: 'Joao Pessoa', state: 'PB', address: 'Rua C', addressSnapshotSource: 'approval' },
    ],
    orders: [],
    payments: [],
  };
}


function bulkItemsPurchase(): PurchaseV2 {
  const first: PurchaseItemV2 = {
    ...baseItem,
    id: 'item-1',
    supplyItemId: 'supply-item-1',
    itemCode: 'ITM-0001',
    itemName: 'Notebook',
    storeId: 'store-1',
    storeCode: 'LOJ-001',
    quantityApproved: '2',
    purchasedQuantity: '0',
    quotedUnitPrice: '100',
    approvedLineTotal: '200',
    actualTotal: '0',
  };
  const second: PurchaseItemV2 = {
    ...baseItem,
    id: 'item-2',
    sourceQuoteItemId: 'quote-item-2',
    supplyItemId: 'supply-item-2',
    itemCode: 'ITM-0002',
    itemName: 'Webcam',
    storeId: 'store-1',
    storeCode: 'LOJ-001',
    quantityApproved: '3',
    purchasedQuantity: '0',
    quotedUnitPrice: '50',
    approvedLineTotal: '150',
    actualTotal: '0',
  };
  return {
    ...purchase,
    status: 'approved',
    approvedTotal: '350',
    items: [first, second],
    orders: [],
    payments: [],
  };
}

function portfolioBatchPurchases(): PurchaseV2[] {
  const first: PurchaseV2 = {
    ...purchase,
    status: 'approved',
    stores: [purchase.stores[0]],
    items: [{
      ...baseItem,
      id: 'item-batch-1',
      purchaseId: 'purchase-1',
      supplyItemId: 'supply-batch-1',
      itemCode: 'ITM-0101',
      itemName: 'Notebook',
      storeId: 'store-1',
      storeCode: 'LOJ-001',
      quantityApproved: '2',
      purchasedQuantity: '0',
      quotedUnitPrice: '100',
      approvedLineTotal: '200',
      actualTotal: '0',
      destinations: [],
    }],
    approvedTotal: '200',
    orders: [],
    payments: [],
    attachments: [],
    quoteAttachments: [],
  };
  const second: PurchaseV2 = {
    ...purchase,
    id: 'purchase-2',
    code: 'CMP-00002',
    quoteId: 'quote-2',
    quoteCode: 'COT-00171',
    supplierId: 'supplier-2',
    supplierName: 'Marketplace Teste',
    status: 'approved',
    stores: [{
      id: 'ps-2b', storeId: 'store-2', code: 'LOJ-002', name: 'Loja Dois', city: 'Natal', state: 'RN',
      address: 'Rua B', addressSnapshotSource: 'approval',
    }],
    items: [{
      ...baseItem,
      id: 'item-batch-2',
      purchaseId: 'purchase-2',
      sourceQuoteItemId: 'quote-item-2',
      supplyItemId: 'supply-batch-2',
      itemCode: 'ITM-0102',
      itemName: 'Webcam',
      storeId: 'store-2',
      storeCode: 'LOJ-002',
      quantityApproved: '3',
      purchasedQuantity: '0',
      quotedUnitPrice: '50',
      approvedLineTotal: '150',
      actualTotal: '0',
      destinations: [],
    }],
    approvedTotal: '150',
    orders: [],
    payments: [],
    attachments: [],
    quoteAttachments: [],
  };
  return [first, second];
}

function renderPage(current: PurchaseV2 | PurchaseV2[] = purchase) {
  vi.mocked(listSupplyPurchasesV2).mockResolvedValue(Array.isArray(current) ? current : [current]);
  return render(<MemoryRouter><SupplyPurchasesPage /></MemoryRouter>);
}

describe('SupplyPurchasesPage V2', () => {
  it('filtra pagamentos nao realizados, parciais e completos sem confundir com status da compra', async () => {
    const user = userEvent.setup();
    const complete = {
      ...purchase, id: 'purchase-complete', code: 'CMP-10001', status: 'purchased' as const,
    };
    const unpaid = {
      ...purchase, id: 'purchase-unpaid', code: 'CMP-10002',
      payments: [{ ...purchase.payments[0], id: 'payment-planned', status: 'planned' as const }],
    };
    const partial = {
      ...purchase, id: 'purchase-partial', code: 'CMP-10003', status: 'in_progress' as const,
      payments: [{ ...purchase.payments[0], id: 'payment-partial', amount: '100' }],
    };
    const approved = {
      ...purchase, id: 'purchase-not-ordered', code: 'CMP-10004', status: 'approved' as const,
      orders: [], payments: [],
    };
    renderPage([complete, unpaid, partial, approved]);

    expect(await screen.findByText('CMP-10001')).toBeInTheDocument();
    const filter = screen.getByRole('combobox', { name: 'Situação do pagamento' });
    expect(filter).toHaveValue('');
    await user.selectOptions(filter, 'unpaid');
    expect(screen.getByText('CMP-10002')).toBeInTheDocument();
    expect(screen.queryByText('CMP-10001')).not.toBeInTheDocument();
    expect(screen.queryByText('CMP-10003')).not.toBeInTheDocument();
    // An approved quote with no active purchase orders has no payable balance.
    expect(screen.queryByText('CMP-10004')).not.toBeInTheDocument();

    await user.selectOptions(filter, 'partial');
    expect(screen.getByText('CMP-10003')).toBeInTheDocument();
    expect(screen.queryByText('CMP-10002')).not.toBeInTheDocument();

    await user.selectOptions(filter, 'complete');
    expect(screen.getByText('CMP-10001')).toBeInTheDocument();
    expect(screen.queryByText('CMP-10003')).not.toBeInTheDocument();

    await user.selectOptions(filter, '');
    expect(screen.getByText('CMP-10004')).toBeInTheDocument();

    // Filters remain composable, not an alternative to purchase status.
    await user.selectOptions(filter, 'partial');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Status da compra' }), 'purchased');
    expect(screen.queryByText('CMP-10003')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Status da compra' }), 'in_progress');
    expect(screen.getByText('CMP-10003')).toBeInTheDocument();
  });

  beforeEach(() => {
    vi.mocked(useSession).mockReturnValue({ can: () => true } as never);
    vi.mocked(createSupplyPurchaseBatchOperationV2).mockResolvedValue([
      { purchaseId: 'purchase-1', orderId: 'order-batch-1', paymentIds: ['payment-batch-1'] },
      { purchaseId: 'purchase-2', orderId: 'order-batch-2', paymentIds: ['payment-batch-2'] },
    ]);
    vi.mocked(createSupplyPurchaseOperationV2).mockResolvedValue({ orderId: 'order-new', paymentIds: ['payment-new'] });
    vi.mocked(cancelPurchasePaymentV2).mockResolvedValue();
    vi.mocked(cancelSupplyPurchaseOrderV2).mockResolvedValue();
    vi.mocked(savePurchaseDestinationDistributionV2).mockResolvedValue('confirmed');
    vi.mocked(savePurchaseOrderLineDistributionV2).mockResolvedValue('confirmed');
    vi.mocked(savePurchasePaymentV2).mockResolvedValue('payment-new');
  });

  it('exibe compra em lote no topo e registra CMPs diferentes em uma unica acao', async () => {
    const user = userEvent.setup();
    renderPage(portfolioBatchPurchases());

    await screen.findByText('CMP-00001');
    expect(screen.getByText('CMP-00002')).toBeInTheDocument();

    const batchButton = screen.getByRole('button', { name: 'Compra em lote' });
    expect(batchButton).toBeEnabled();
    await user.click(batchButton);

    const dialog = screen.getByRole('dialog', { name: 'Compra em lote' });
    await user.click(within(dialog).getByRole('button', { name: 'Selecionar todos disponiveis' }));
    expect(within(dialog).getByText('2 linhas selecionadas · 2 CMPs')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Pedido / referencia do lote'), 'ML-12345');

    await user.type(within(dialog).getByLabelText('Entrada paga'), '70');
    await user.type(within(dialog).getByLabelText('Quantidade de parcelas'), '2');
    fireEvent.change(within(dialog).getByLabelText('Primeiro vencimento'), { target: { value: '2026-10-10' } });
    await user.click(within(dialog).getByRole('button', { name: 'Gerar entrada + parcelas' }));

    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra em lote · 2 CMPs' }));

    expect(createSupplyPurchaseBatchOperationV2).toHaveBeenCalledWith([
      expect.objectContaining({
        purchaseId: 'purchase-1',
        supplierOrderRef: 'ML-12345',
        lines: [expect.objectContaining({
          purchaseItemId: 'item-batch-1',
          quantity: '2',
          unitPrice: '100',
          shippingAmount: '0',
          storeAllocations: [{ storeId: 'store-1', quantity: '2' }],
        })],
        payments: [
          expect.objectContaining({ amount: '40', status: 'paid', sourceLabel: 'Entrada' }),
          expect.objectContaining({ amount: '80', status: 'planned', sourceLabel: 'Parcela 1/2', firstDueDate: '2026-10-10' }),
          expect.objectContaining({ amount: '80', status: 'planned', sourceLabel: 'Parcela 2/2', firstDueDate: '2026-11-10' }),
        ],
      }),
      expect.objectContaining({
        purchaseId: 'purchase-2',
        supplierOrderRef: 'ML-12345',
        lines: [expect.objectContaining({
          purchaseItemId: 'item-batch-2',
          quantity: '3',
          unitPrice: '50',
          shippingAmount: '0',
          storeAllocations: [{ storeId: 'store-2', quantity: '3' }],
        })],
        payments: [
          expect.objectContaining({ amount: '30', status: 'paid', sourceLabel: 'Entrada' }),
          expect.objectContaining({ amount: '60', status: 'planned', sourceLabel: 'Parcela 1/2', firstDueDate: '2026-10-10' }),
          expect.objectContaining({ amount: '60', status: 'planned', sourceLabel: 'Parcela 2/2', firstDueDate: '2026-11-10' }),
        ],
      }),
    ]);
  });

  it('exibe total pago e separa itens sem frete no cabecalho', async () => {
    renderPage({
      ...purchase,
      status: 'purchased',
      stores: [{ ...purchase.stores[0], city: 'Santa Maria de Itabira', state: 'MG' }],
      orders: [{
        ...purchase.orders[0],
        lines: [{
          ...partialLine,
          shippingType: 'informed',
          actualShippingType: 'informed',
          shippingAmount: '25',
          lineTotal: '425',
        }],
      }],
      payments: [{ ...purchase.payments[0], amount: '425' }],
    });

    await screen.findByText('CMP-00001');
    const card = screen.getByText('CMP-00001').closest('article');
    expect(card).not.toBeNull();
    expect(within(card!).getByText('Total pago')).toBeInTheDocument();
    expect(within(card!).getAllByText('R$ 425,00').length).toBeGreaterThan(0);
    expect(within(card!).getByText('Itens sem frete R$ 400,00 · frete R$ 25,00')).toBeInTheDocument();
    expect(within(card!).getByText(/SANTA MARIA DE ITABIRA/)).toBeInTheDocument();
  });

  it('mantem a compra recolhida compacta e mostra os itens sob demanda', async () => {
    const user = userEvent.setup();
    renderPage({
      ...purchase,
      items: [{ ...baseItem, productUrl: 'https://example.com/cadeira' }],
    });

    await screen.findByText('CMP-00001');
    const collapsedItems = screen.getByLabelText('Resumo dos itens da compra CMP-00001');
    expect(within(collapsedItems).getByText('1 itens · 10 un')).toBeInTheDocument();

    await user.click(within(collapsedItems).getByRole('button', { name: 'Ver itens (1)' }));
    expect(within(collapsedItems).getByText('Cadeira operacional')).toBeInTheDocument();
    expect(within(collapsedItems).getByRole('link', { name: 'Ver produto' })).toHaveAttribute('href', 'https://example.com/cadeira');
  });

  it('mantem o reembolso fora da operacao e exibe os pagamentos', async () => {
    const user = userEvent.setup();
    renderPage();
    const purchaseCode = await screen.findByText('CMP-00001');
    expect(screen.getByText(/Execucao do aprovado/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    expect(screen.getByText('1 compras realizadas')).toBeInTheDocument();
    expect(screen.getByText('Total pago')).toBeInTheDocument();
    expect(screen.getAllByText('R$ 400,00').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Gerenciar compra CMP-00001' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar lojas CMP-00001 (1)' })).toBeInTheDocument();
    expect(purchaseCode.closest('article')).toHaveClass('purchase-v2-card--partially_purchased');
    expect(screen.queryByText(/Reembolso solicitado/)).not.toBeInTheDocument();
  });

  it('lista pagamento existente e permite registrar um novo', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Gerenciar compra CMP-00001' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });
    expect(within(dialog).getByText(/Conta operacional/)).toBeInTheDocument();
    expect(within(dialog).getAllByText('R$ 400,00').length).toBeGreaterThan(0);
    await user.click(within(dialog).getByRole('button', { name: 'Pagamento' }));
    const paymentEditor = within(dialog).getByText('Novo pagamento desta compra').closest('section');
    expect(paymentEditor).not.toBeNull();
    expect(within(paymentEditor as HTMLElement).getAllByText('01/09/2026 · PED-1 · ativo').length).toBeGreaterThan(0);
    await user.clear(within(paymentEditor as HTMLElement).getByLabelText('Valor'));
    await user.type(within(paymentEditor as HTMLElement).getByLabelText('Valor'), '250');
    await user.selectOptions(within(paymentEditor as HTMLElement).getByLabelText('Situacao'), 'paid');
    await user.click(within(paymentEditor as HTMLElement).getByRole('button', { name: 'Registrar pagamento' }));
    expect(savePurchasePaymentV2).toHaveBeenCalledWith(expect.objectContaining({
      purchaseId: 'purchase-1', purchaseOrderId: 'order-1', paymentMethod: 'pix', amount: '250', status: 'paid',
    }));
  });

  it('registra item sem destino sem inventar purchase_destination_id', async () => {
    const user = userEvent.setup();
    renderPage({ ...purchase, orders: [], status: 'approved' });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Registrar compra' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });
    expect(within(dialog).queryByLabelText('Destino')).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Frete realizado'), '0');
    await user.clear(within(dialog).getByLabelText('Quantidade da loja LOJ-001'));
    await user.type(within(dialog).getByLabelText('Quantidade da loja LOJ-001'), '5');
    await user.clear(within(dialog).getByLabelText('Quantidade da loja LOJ-002'));
    await user.type(within(dialog).getByLabelText('Quantidade da loja LOJ-002'), '5');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra completa' }));
    expect(createSupplyPurchaseOperationV2).toHaveBeenCalledWith(expect.objectContaining({
      lines: [expect.objectContaining({
        purchaseDestinationId: null,
        shippingAmount: '0',
        storeAllocations: [{ storeId: 'store-1', quantity: '5' }, { storeId: 'store-2', quantity: '5' }],
      })],
      payments: [expect.objectContaining({ amount: '1000', paymentMethod: 'pix', status: 'planned' })],
    }));
    expect(within(dialog).getByText('Compra registrada com pagamento e lojas vinculadas.')).toBeInTheDocument();
  });

  it('gera entrada paga e parcelas futuras separadas na nova compra', async () => {
    const user = userEvent.setup();
    renderPage({ ...purchase, orders: [], payments: [], status: 'approved', items: [{ ...baseItem, purchasedQuantity: '0' }] });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Registrar compra' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });

    await user.type(within(dialog).getByLabelText('Frete realizado'), '0');
    await user.clear(within(dialog).getByLabelText('Quantidade da loja LOJ-001'));
    await user.type(within(dialog).getByLabelText('Quantidade da loja LOJ-001'), '5');
    await user.clear(within(dialog).getByLabelText('Quantidade da loja LOJ-002'));
    await user.type(within(dialog).getByLabelText('Quantidade da loja LOJ-002'), '5');

    const builder = within(dialog).getByText('Entrada + parcelas').closest('.purchase-v2-installment-builder');
    expect(builder).not.toBeNull();
    await user.type(within(builder as HTMLElement).getByLabelText('Entrada paga'), '200');
    await user.type(within(builder as HTMLElement).getByLabelText('Quantidade de parcelas'), '4');
    fireEvent.change(within(builder as HTMLElement).getByLabelText('Primeiro vencimento'), { target: { value: '2026-10-10' } });
    await user.click(within(builder as HTMLElement).getByRole('button', { name: 'Gerar entrada + parcelas' }));

    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra completa' }));
    expect(createSupplyPurchaseOperationV2).toHaveBeenCalledWith(expect.objectContaining({
      payments: [
        expect.objectContaining({ amount: '200', status: 'paid', sourceLabel: 'Entrada' }),
        expect.objectContaining({ amount: '200', status: 'planned', sourceLabel: 'Parcela 1/4', firstDueDate: '2026-10-10' }),
        expect.objectContaining({ amount: '200', status: 'planned', sourceLabel: 'Parcela 2/4', firstDueDate: '2026-11-10' }),
        expect.objectContaining({ amount: '200', status: 'planned', sourceLabel: 'Parcela 3/4', firstDueDate: '2026-12-10' }),
        expect.objectContaining({ amount: '200', status: 'planned', sourceLabel: 'Parcela 4/4', firstDueDate: '2027-01-10' }),
      ],
    }));
  });

  it('transfere outros custos aprovados para a compra individual e o pagamento sem perder centavos', async () => {
    const user = userEvent.setup();
    const item: PurchaseItemV2 = {
      ...baseItem, storeId: 'store-1', storeCode: 'LOJ-001',
      quantityApproved: '10', purchasedQuantity: '0', actualTotal: '0',
      quotedOtherCosts: '31.99', quotedDiscountAmount: '10',
      approvedLineTotal: '1021.99', quotedShippingType: 'free',
    };
    renderPage({
      ...purchase, status: 'approved', stores: [purchase.stores[0]],
      approvedTotal: '1021.99', items: [item], orders: [], payments: [],
    });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Registrar compra' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });
    expect(within(dialog).getByLabelText('Outros custos')).toHaveValue('31,99');
    await user.type(within(dialog).getByLabelText('Frete realizado'), '0');
    await waitFor(() => expect(within(dialog).getByLabelText('Valor total')).toHaveValue('1021,99'));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra completa' }));
    expect(createSupplyPurchaseOperationV2).toHaveBeenCalledWith(expect.objectContaining({
      lines: [expect.objectContaining({
        purchaseItemId: item.id, otherCosts: '31,99', discountAmount: '10',
      })],
      payments: [expect.objectContaining({ amount: '1021,99' })],
    }));
  });

  it('preserva outros custos da COT no lote da CMP, inclusive no total de pagamento', async () => {
    const user = userEvent.setup();
    const current = bulkItemsPurchase();
    const item = { ...current.items[0], quotedOtherCosts: '31.99', approvedLineTotal: '231.99' };
    renderPage({ ...current, approvedTotal: '381.99', items: [item, current.items[1]] });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Gerenciar compra CMP-00001' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });
    await user.click(within(dialog).getByText('Compra em lote'));
    await user.click(within(dialog).getByRole('button', { name: 'Selecionar todos disponiveis' }));
    expect(within(dialog).getByLabelText('Outros custos de ITM-0001')).toHaveValue('31,99');
    expect(within(dialog).getAllByText('R$ 381,99').length).toBeGreaterThan(0);
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra em lote (2 itens/destinos)' }));
    expect(createSupplyPurchaseOperationV2).toHaveBeenCalledWith(expect.objectContaining({
      lines: [
        expect.objectContaining({ purchaseItemId: 'item-1', otherCosts: '31,99' }),
        expect.objectContaining({ purchaseItemId: 'item-2', otherCosts: '0' }),
      ],
      payments: [expect.objectContaining({ amount: '381,99' })],
    }));
  });

  it('preserva os outros custos no lote entre CMPs distintas', async () => {
    const user = userEvent.setup();
    const current = portfolioBatchPurchases();
    const item = { ...current[0].items[0], quotedOtherCosts: '31.99', approvedLineTotal: '231.99' };
    const first = { ...current[0], approvedTotal: '231.99', items: [item] };
    renderPage([first, current[1]]);
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Compra em lote' }));
    const dialog = screen.getByRole('dialog', { name: 'Compra em lote' });
    await user.click(within(dialog).getByRole('button', { name: 'Selecionar todos disponiveis' }));
    expect(within(dialog).getByLabelText('Outros custos de CMP-00001 ITM-0101')).toHaveValue('31,99');
    expect(within(dialog).getAllByText('R$ 381,99').length).toBeGreaterThan(0);
    await user.type(within(dialog).getByLabelText('Pedido / referencia do lote'), 'ML-CMP90');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra em lote · 2 CMPs' }));
    expect(createSupplyPurchaseBatchOperationV2).toHaveBeenCalledWith([
      expect.objectContaining({
        purchaseId: 'purchase-1',
        lines: [expect.objectContaining({ purchaseItemId: 'item-batch-1', otherCosts: '31,99' })],
        payments: [expect.objectContaining({ amount: '231,99' })],
      }),
      expect.objectContaining({
        purchaseId: 'purchase-2',
        lines: [expect.objectContaining({ purchaseItemId: 'item-batch-2', otherCosts: '0' })],
        payments: [expect.objectContaining({ amount: '150' })],
      }),
    ]);
  });

  it('ao selecionar todos os destinos, herda o custo extra cotado uma unica vez', async () => {
    const user = userEvent.setup();
    const current = multiDestinationPurchase();
    const item = { ...current.items[0], quotedOtherCosts: '1.01', approvedLineTotal: '301.01' };
    renderPage({ ...current, approvedTotal: '301.01', items: [item] });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Registrar compra' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });
    await user.click(within(dialog).getByRole('button', { name: 'Selecionar todos os destinos com saldo' }));
    await user.type(within(dialog).getByLabelText('Frete total realizado'), '0');
    expect(within(dialog).getByLabelText('Outros custos totais')).toHaveValue('1,01');
    await waitFor(() => expect(within(dialog).getByLabelText('Valor total')).toHaveValue('301,01'));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra completa' }));
    const call = vi.mocked(createSupplyPurchaseOperationV2).mock.calls.at(-1)?.[0];
    expect(call?.lines).toHaveLength(3);
    expect(call?.lines.map((x) => x.otherCosts)).toEqual(['0,34', '0,34', '0,33']);
  });

  it('registra varios itens em uma unica operacao de compra', async () => {
    const user = userEvent.setup();
    renderPage(bulkItemsPurchase());
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Gerenciar compra CMP-00001' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });

    await user.click(within(dialog).getByText('Compra em lote'));
    await user.click(within(dialog).getByRole('button', { name: 'Selecionar todos disponiveis' }));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Salvar compra em lote (2 itens/destinos)' })).toBeEnabled());
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra em lote (2 itens/destinos)' }));

    expect(createSupplyPurchaseOperationV2).toHaveBeenCalledWith(expect.objectContaining({
      lines: [
        expect.objectContaining({ purchaseItemId: 'item-1', quantity: '2', unitPrice: '100', shippingAmount: '0', storeAllocations: [{ storeId: 'store-1', quantity: '2' }] }),
        expect.objectContaining({ purchaseItemId: 'item-2', quantity: '3', unitPrice: '50', shippingAmount: '0', storeAllocations: [{ storeId: 'store-1', quantity: '3' }] }),
      ],
      payments: [expect.objectContaining({ amount: '350', status: 'planned' })],
    }));
  });

  it('exige que o frete seja informado explicitamente', async () => {
    const user = userEvent.setup();
    renderPage({ ...purchase, orders: [], status: 'approved' });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Registrar compra' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });
    expect(within(dialog).getByText(/Pendente · revise quantidades e frete/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra completa' }));
    expect(within(dialog).getByText('Informe o frete realizado. Use 0 quando o frete for gratis.')).toBeInTheDocument();
    expect(createSupplyPurchaseOperationV2).not.toHaveBeenCalled();
  });

  it('preserva a previsao de entrega alterada manualmente', async () => {
    const user = userEvent.setup();
    renderPage({ ...purchase, orders: [], status: 'approved' });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Registrar compra' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });
    fireEvent.input(within(dialog).getByLabelText('Previsao de entrega'), { target: { value: '2099-10-10' } });
    await user.type(within(dialog).getByLabelText('Frete realizado'), '0');
    await user.clear(within(dialog).getByLabelText('Quantidade da loja LOJ-001'));
    await user.type(within(dialog).getByLabelText('Quantidade da loja LOJ-001'), '5');
    await user.clear(within(dialog).getByLabelText('Quantidade da loja LOJ-002'));
    await user.type(within(dialog).getByLabelText('Quantidade da loja LOJ-002'), '5');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra completa' }));
    expect(createSupplyPurchaseOperationV2).toHaveBeenCalledWith(expect.objectContaining({
      expectedDeliveryDate: '2099-10-10',
      lines: [expect.objectContaining({ expectedDeliveryDate: '2099-10-10' })],
    }));
  });

  it('seleciona automaticamente destino direto unico e envia o id correto', async () => {
    const user = userEvent.setup();
    const directItem: PurchaseItemV2 = { ...baseItem, destinations: [{
      id: 'destination-1', purchaseItemId: 'item-1', sourceQuoteDestinationId: 'qd-1', destinationType: 'store', profileId: null, storeId: 'store-1', label: 'LOJ-001', state: 'CE', destinationCount: 1,
      quantity: '10', unit: 'un', quotedShippingType: 'free', quotedShippingAmount: '0', quotedDeliveryDays: 5, notes: null, position: 0, distributionStatus: 'confirmed', snapshotSource: 'approval',
      stores: [{ id: 'ds-1', purchaseDestinationId: 'destination-1', storeId: 'store-1', code: 'LOJ-001', name: 'Loja Um', city: 'Fortaleza', state: 'CE', allocatedQuantity: '10', allocationSource: 'direct' }],
    }] };
    renderPage({ ...purchase, items: [directItem], orders: [], status: 'approved' });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Registrar compra' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });
    expect(within(dialog).getByLabelText('Destino')).toHaveValue('destination-1');
    await user.type(within(dialog).getByLabelText('Frete realizado'), '0');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra completa' }));
    expect(createSupplyPurchaseOperationV2).toHaveBeenCalledWith(expect.objectContaining({
      lines: [expect.objectContaining({
        purchaseDestinationId: 'destination-1',
        storeAllocations: [{ storeId: 'store-1', quantity: '10' }],
      })],
    }));
  });

  it('registra dois destinos em uma unica compra e rateia o frete total sem perder centavos', async () => {
    const user = userEvent.setup();
    renderPage(multiDestinationPurchase());

    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Registrar compra' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });

    await user.click(within(dialog).getByLabelText('Selecionar destino LOJ-001'));
    await user.click(within(dialog).getByLabelText('Selecionar destino LOJ-002'));
    fireEvent.change(within(dialog).getByLabelText('Frete total realizado'), { target: { value: '1,01' } });

    await waitFor(() => expect(within(dialog).getByLabelText('Valor total')).toHaveValue('201,01'));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra completa' }));

    expect(createSupplyPurchaseOperationV2).toHaveBeenCalledWith(expect.objectContaining({
      lines: [
        expect.objectContaining({
          purchaseDestinationId: 'destination-1',
          quantity: '1',
          shippingAmount: '0,51',
          storeAllocations: [{ storeId: 'store-1', quantity: '1' }],
        }),
        expect.objectContaining({
          purchaseDestinationId: 'destination-2',
          quantity: '1',
          shippingAmount: '0,50',
          storeAllocations: [{ storeId: 'store-2', quantity: '1' }],
        }),
      ],
      payments: [expect.objectContaining({ amount: '201,01' })],
    }));
  });

  it('permite selecionar todos os destinos com saldo em uma unica operacao', async () => {
    const user = userEvent.setup();
    renderPage(multiDestinationPurchase());

    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Registrar compra' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });

    await user.click(within(dialog).getByRole('button', { name: 'Selecionar todos os destinos com saldo' }));
    expect(within(dialog).getByLabelText('Selecionar destino LOJ-001')).toBeChecked();
    expect(within(dialog).getByLabelText('Selecionar destino LOJ-002')).toBeChecked();
    expect(within(dialog).getByLabelText('Selecionar destino LOJ-003')).toBeChecked();
    await user.type(within(dialog).getByLabelText('Frete total realizado'), '0');

    await waitFor(() => expect(within(dialog).getByLabelText('Valor total')).toHaveValue('300'));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra completa' }));

    const call = vi.mocked(createSupplyPurchaseOperationV2).mock.calls.at(-1)?.[0];
    expect(call?.lines).toHaveLength(3);
    expect(call?.lines.map((line) => line.purchaseDestinationId)).toEqual([
      'destination-1', 'destination-2', 'destination-3',
    ]);
  });

  it('permite informar frete individual para cada destino selecionado', async () => {
    const user = userEvent.setup();
    renderPage(multiDestinationPurchase());

    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Registrar compra' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });

    await user.click(within(dialog).getByLabelText('Selecionar destino LOJ-001'));
    await user.click(within(dialog).getByLabelText('Selecionar destino LOJ-003'));
    await user.click(within(dialog).getByRole('button', { name: 'Frete individual por destino' }));
    await user.type(within(dialog).getByLabelText('Frete do destino LOJ-001'), '2');
    await user.type(within(dialog).getByLabelText('Frete do destino LOJ-003'), '3');

    await waitFor(() => expect(within(dialog).getByLabelText('Valor total')).toHaveValue('205'));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar compra completa' }));

    expect(createSupplyPurchaseOperationV2).toHaveBeenCalledWith(expect.objectContaining({
      lines: [
        expect.objectContaining({ purchaseDestinationId: 'destination-1', shippingAmount: '2' }),
        expect.objectContaining({ purchaseDestinationId: 'destination-3', shippingAmount: '3' }),
      ],
      payments: [expect.objectContaining({ amount: '205' })],
    }));
  });

  it('expande e recolhe uma compra e oferece controle para todas', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('CMP-00001');
    expect(screen.queryByText('Registros realizados')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expandir todas as compras' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Detalhar CMP-00001' }));
    expect(screen.getByText('Registros realizados')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recolher CMP-00001' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Recolher todas as compras' }));
    expect(screen.queryByText('Registros realizados')).not.toBeInTheDocument();
  });

  it('marca compra em andamento em azul e compra concluida em verde', async () => {
    const first = renderPage();
    await screen.findByText('CMP-00001');
    expect(first.container.querySelector('.purchase-v2-card.is-pending')).not.toBeNull();
    first.unmount();

    const completedItem: PurchaseItemV2 = { ...baseItem, quantityApproved: '4' };
    const completedPurchase: PurchaseV2 = {
      ...purchase,
      status: 'purchased',
      items: [completedItem],
      orders: [{ ...purchase.orders[0], lines: [{
        ...partialLine,
        quantity: '4',
        storeDistributionStatus: 'confirmed',
        stores: [{ id: 'ls-1', orderLineId: 'line-1', purchaseDestinationStoreId: null, storeId: 'store-1', code: 'LOJ-001', name: 'Loja Um', city: 'Fortaleza', state: 'CE', quantity: '4', allocationSource: 'manual' }],
      }] }],
    };
    const second = renderPage(completedPurchase);
    await screen.findByText('CMP-00001');
    expect(second.container.querySelector('.purchase-v2-card.is-realized')).not.toBeNull();
  });

  it('usa confirmar loja quando o destino possui somente uma loja', async () => {
    const user = userEvent.setup();
    const singleStoreItem: PurchaseItemV2 = { ...baseItem, destinations: [{
      id: 'single-profile', purchaseItemId: 'item-1', sourceQuoteDestinationId: 'qd-single', destinationType: 'profile', profileId: 'fp-single', storeId: null, label: 'Charles Pitter', state: 'MG', destinationCount: 1,
      quantity: '10', unit: 'un', quotedShippingType: 'informed', quotedShippingAmount: '5', quotedDeliveryDays: 1, notes: null, position: 0, distributionStatus: 'pending', snapshotSource: 'approval',
      stores: [
        { id: 'ds-single', purchaseDestinationId: 'single-profile', storeId: 'store-1', code: 'LOJ-001', name: 'Loja Um', city: 'Fortaleza', state: 'CE', allocatedQuantity: null, allocationSource: 'snapshot' },
      ],
    }] };
    renderPage({ ...purchase, items: [singleStoreItem], orders: [], status: 'approved' });

    await user.click(await screen.findByRole('button', { name: 'Detalhar CMP-00001' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar loja' }));
    const dialog = screen.getByRole('dialog', { name: 'Confirmar loja · Charles Pitter' });
    expect(within(dialog).getByDisplayValue('10')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Confirmar loja' }));
    expect(savePurchaseDestinationDistributionV2).toHaveBeenCalledWith('single-profile', [
      { storeId: 'store-1', quantity: '10' },
    ]);
  });

  it('mantem variacao como Em andamento na compra parcial', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Resumo CMP-00001' }));
    const dialog = screen.getByRole('dialog', { name: 'Resumo · CMP-00001' });
    expect(within(dialog).getByText('Em andamento')).toBeInTheDocument();
  });

  it('deixa fallback legado explicito no resumo e rateia o aprovado por loja', async () => {
    const user = userEvent.setup();
    const legacyItem: PurchaseItemV2 = { ...baseItem, sourceQuoteItemId: null, destinations: [] };
    renderPage({ ...purchase, items: [legacyItem] });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Resumo CMP-00001' }));
    const dialog = screen.getByRole('dialog', { name: 'Resumo · CMP-00001' });

    await user.click(within(dialog).getByRole('button', { name: 'Prospector/UF' }));
    expect(within(dialog).getByText('Fallback legado')).toBeInTheDocument();
    expect(within(dialog).getByText('Rateio igualitario legado')).toBeInTheDocument();
    expect(within(dialog).getByText('Rateio igual no aprovado')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Loja' }));
    expect(within(dialog).getAllByText('R$ 500,00')).toHaveLength(2);
    const approvedUnallocated = within(dialog).getByText('Aprovado nao alocado').parentElement;
    expect(approvedUnallocated).not.toBeNull();
    expect(within(approvedUnallocated as HTMLElement).getByText('R$ 0,00')).toBeInTheDocument();
  });

  it('nao chama frete legado incerto de gratis no historico', async () => {
    const user = userEvent.setup();
    const legacyLine = { ...partialLine, shippingType: 'free' as const, actualShippingType: 'pending' as const, shippingAmount: '0' };
    const legacyOrder = { ...purchase.orders[0], source: 'legacy_backfill' as const, lines: [legacyLine] };
    renderPage({ ...purchase, orders: [legacyOrder] });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Historico CMP-00001' }));
    const dialog = screen.getByRole('dialog', { name: 'Historico · CMP-00001' });
    expect(within(dialog).getByText('Nao informado')).toBeInTheDocument();
    expect(within(dialog).queryByText('Gratis')).not.toBeInTheDocument();
  });

  it('exibe historico cancelado sem apagar o registro', async () => {
    const user = userEvent.setup();
    const cancelled = { ...purchase.orders[0], id: 'order-cancelled', status: 'cancelled' as const, cancelledByName: 'Comprador', cancelledAt: '2026-09-01T13:00:00Z', cancellationReason: 'Pedido duplicado' };
    renderPage({ ...purchase, orders: [cancelled] });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Historico CMP-00001' }));
    const dialog = screen.getByRole('dialog', { name: 'Historico · CMP-00001' });
    expect(within(dialog).getByText('Pedido duplicado')).toBeInTheDocument();
    expect(within(dialog).getByText(/Cancelado por Comprador/)).toBeInTheDocument();
  });

  it('distribui destino Prospector/UF pelas lojas elegiveis', async () => {
    const user = userEvent.setup();
    const profileItem: PurchaseItemV2 = { ...baseItem, destinations: [{
      id: 'profile-1', purchaseItemId: 'item-1', sourceQuoteDestinationId: 'qd-1', destinationType: 'profile', profileId: 'fp-1', storeId: null, label: 'Valter Leandro', state: 'CE', destinationCount: 2,
      quantity: '10', unit: 'un', quotedShippingType: 'informed', quotedShippingAmount: '50', quotedDeliveryDays: 5, notes: null, position: 0, distributionStatus: 'pending', snapshotSource: 'approval',
      stores: [
        { id: 'ds-1', purchaseDestinationId: 'profile-1', storeId: 'store-1', code: 'LOJ-001', name: 'Loja Um', city: 'Fortaleza', state: 'CE', allocatedQuantity: null, allocationSource: 'snapshot' },
        { id: 'ds-2', purchaseDestinationId: 'profile-1', storeId: 'store-2', code: 'LOJ-002', name: 'Loja Dois', city: 'Sobral', state: 'CE', allocatedQuantity: null, allocationSource: 'snapshot' },
      ],
    }] };
    renderPage({ ...purchase, items: [profileItem], orders: [], status: 'approved' });
    await user.click(await screen.findByRole('button', { name: 'Detalhar CMP-00001' }));
    const distributeButton = screen.getByRole('button', { name: 'Distribuir entre lojas' });
    await user.click(distributeButton);
    const dialog = screen.getByRole('dialog', { name: 'Distribuir destino · Valter Leandro' });
    const inputs = within(dialog).getAllByPlaceholderText('Quantidade');
    await user.type(inputs[0], '4');
    await user.type(inputs[1], '6');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar distribuicao' }));
    expect(savePurchaseDestinationDistributionV2).toHaveBeenCalledWith('profile-1', [
      { storeId: 'store-1', quantity: '4' }, { storeId: 'store-2', quantity: '6' },
    ]);
  });

  it('permite distribuir fisicamente um registro sem destino', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Detalhar CMP-00001' }));
    await screen.findByText('Lojas pendentes');
    await user.click(screen.getByRole('button', { name: 'Distribuir registro' }));
    const dialog = screen.getByRole('dialog', { name: /Distribuir registro · Cadeira operacional/ });
    const inputs = within(dialog).getAllByRole('textbox');
    await user.type(inputs[0], '2');
    await user.type(inputs[1], '2');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar distribuicao' }));
    expect(savePurchaseOrderLineDistributionV2).toHaveBeenCalledWith('line-1', [
      { storeId: 'store-1', quantity: '2' }, { storeId: 'store-2', quantity: '2' },
    ]);
  });

  it('exibe documentos da cotacao em modo somente leitura', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Gerenciar compra CMP-00001' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });
    await user.click(within(dialog).getByText('Documentos da cotacao · somente leitura (1)'));
    expect(within(dialog).getByText('proposta.pdf')).toBeInTheDocument();
  });

  it('mostra a compra ou pedido relacionado em cada arquivo', async () => {
    const user = userEvent.setup();
    renderPage({
      ...purchase,
      attachments: [{
        id: 'attachment-1', purchaseId: 'purchase-1', purchaseOrderId: 'order-1', originalName: 'nota-fiscal.pdf',
        storagePath: 'compras/purchase-1/attachment-1/nota-fiscal.pdf', mimeType: 'application/pdf', sizeBytes: 1000,
        description: null, documentType: 'invoice', documentNumber: 'NF-1', documentDate: '2026-09-01',
        documentAmount: '400', createdAt: '2026-09-01T12:30:00Z', stores: [],
      }],
    });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Gerenciar compra CMP-00001' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });
    expect(within(dialog).getByText('nota-fiscal.pdf')).toBeInTheDocument();
    expect(within(dialog).getByText('Nota fiscal · NF-1')).toBeInTheDocument();
  });

  it('nao oferece documento de reembolso no cadastro operacional de Compras', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Gerenciar compra CMP-00001' }));
    const dialog = screen.getByRole('dialog', { name: 'Gerenciar compra · CMP-00001' });
    expect(within(dialog).queryByRole('option', { name: 'Documento de reembolso' })).not.toBeInTheDocument();
  });

  it('confirma de uma vez todas as lojas pendentes da compra', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Confirmar lojas CMP-00001 (1)' }));
    const dialog = screen.getByRole('dialog', { name: 'Confirmar lojas · CMP-00001' });
    await user.type(within(dialog).getByLabelText('Quantidade realizada Cadeira operacional LOJ-001'), '2');
    await user.type(within(dialog).getByLabelText('Quantidade realizada Cadeira operacional LOJ-002'), '2');
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar todas as lojas' }));
    expect(savePurchaseOrderLineDistributionV2).toHaveBeenCalledWith('line-1', [
      { storeId: 'store-1', quantity: '2' }, { storeId: 'store-2', quantity: '2' },
    ]);
  });

  it('resume compras por indicadores, lojas e prospectores/UF', async () => {
    const user = userEvent.setup();
    const profileItem: PurchaseItemV2 = { ...baseItem, destinations: [{
      id: 'profile-summary', purchaseItemId: 'item-1', sourceQuoteDestinationId: 'qd-summary', destinationType: 'profile', profileId: 'fp-summary', storeId: null, label: 'Valter Leandro', state: 'CE', destinationCount: 2,
      quantity: '10', unit: 'un', quotedShippingType: 'informed', quotedShippingAmount: '50', quotedDeliveryDays: 5, notes: null, position: 0, distributionStatus: 'confirmed', snapshotSource: 'approval',
      stores: [
        { id: 'ds-summary-1', purchaseDestinationId: 'profile-summary', storeId: 'store-1', code: 'LOJ-001', name: 'Loja Um', city: 'Fortaleza', state: 'CE', allocatedQuantity: '4', allocationSource: 'manual' },
        { id: 'ds-summary-2', purchaseDestinationId: 'profile-summary', storeId: 'store-2', code: 'LOJ-002', name: 'Loja Dois', city: 'Sobral', state: 'CE', allocatedQuantity: '6', allocationSource: 'manual' },
      ],
    }] };
    renderPage({ ...purchase, items: [profileItem] });
    await screen.findByText('CMP-00001');
    await user.click(screen.getByRole('button', { name: 'Resumo de compras' }));
    const dialog = screen.getByRole('dialog', { name: 'Resumo de compras' });
    expect(within(dialog).getByText('Realizado conhecido')).toBeInTheDocument();
    expect(within(dialog).getByText('Pago em compras vinculadas')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Lojas' }));
    expect(within(dialog).getByText('LOJ-001')).toBeInTheDocument();
    expect(within(dialog).getByText('LOJ-002')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Prospectores/UF' }));
    expect(within(dialog).getByText('Valter Leandro')).toBeInTheDocument();
    expect(within(dialog).getByText('CE')).toBeInTheDocument();
  });

  it('filtra por pendencia de distribuicao fisica', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('CMP-00001');
    await user.selectOptions(screen.getByLabelText('Pendencia operacional'), 'line');
    expect(screen.getByText('CMP-00001')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Pendencia operacional'), 'destination');
    expect(screen.queryByText('CMP-00001')).not.toBeInTheDocument();
  });
});
