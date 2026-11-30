import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listPurchaseDeliveryMatrix } from '../data/purchase-delivery/purchase-delivery-repository';

const db = vi.hoisted(() => ({ requests: [] as string[] }));

vi.mock('../lib/env', () => ({
  publicEnv: { supabaseUrl: 'https://dev-example.supabase.co', supabasePublishableKey: 'public-test-key' },
}));
vi.mock('../data/supabase/client', () => ({
  supabase: { auth: { getSession: () => Promise.resolve({
    data: { session: { access_token: 'valid-test-session' } },
  }) } },
}));
vi.mock('../data/supabase/retry-fetch', () => ({
  createRetryingFetch: () => (url: string) => {
    const request = new URL(url);
    db.requests.push(request.pathname + request.search);
    const table = request.pathname.split('/').at(-1);
    const offset = Number(request.searchParams.get('offset') ?? '0');
    const limit = Number(request.searchParams.get('limit') ?? '500');
    const rows = table === 'purchase_delivery_cells'
      ? Array.from({ length: 1203 }, (_, i) => ({
          id: `cell-${String(i).padStart(4, '0')}`,
          item_id: 'item-1', destination_id: 'destination-1',
          quantity: i + 1, status: 'purchased', note: null,
        }))
      : table === 'purchase_delivery_items'
        ? [{ id: 'item-1', name: 'Ar-condicionado', purchase_total: 3,
          acquired_quantity: 2, expected_delivery_date: null, position: 1,
          active: true, notes: null }]
        : table === 'purchase_delivery_destinations'
          ? [{ id: 'destination-1', label: 'LOJ-001', keyword: null,
            is_video_service: false, header_tone: 'default',
            position: 1, active: true, notes: null }]
          : [];
    return Promise.resolve(new Response(JSON.stringify(rows.slice(offset, offset + limit)), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
  },
}));

beforeEach(() => { db.requests = []; });

describe('Controle manual de compra/entrega — paginação integral', () => {
  it('lê todas as 1.203 células sem truncar no limite de 1.000 linhas da API', async () => {
    const matrix = await listPurchaseDeliveryMatrix();
    expect(matrix.destinations).toHaveLength(1);
    expect(matrix.items).toHaveLength(1);
    expect(matrix.cells).toHaveLength(1203);
    expect(matrix.cells[0].id).toBe('cell-0000');
    expect(matrix.cells.at(-1)?.id).toBe('cell-1202');
    const calls = db.requests.filter((url) => url.includes('purchase_delivery_cells'));
    expect(calls).toHaveLength(3);
    expect(calls.map((url) => new URL('https://dev-example.supabase.co' + url).searchParams.get('offset')))
      .toEqual(['0', '500', '1000']);
    expect(calls.every((url) => url.includes('order=id.asc'))).toBe(true);
  });
});
