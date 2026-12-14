import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  normalizeStoreSearch,
  StoreSearchSelect,
  type StoreSearchOption,
} from '../components/store-search-select';

const stores: StoreSearchOption[] = [
  { value: '1', label: 'LOJ-020 · João Câmara - RN' },
  { value: '2', label: 'LOJ-023 · Monte Alegre de Minas - MG' },
  { value: '3', label: 'LOJ-018 · São Tiago - MG' },
];

describe('StoreSearchSelect', () => {
  it('abre a lista completa e permite selecionar uma loja sem pesquisar', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StoreSearchSelect options={stores} value="" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Filtrar loja' }));
    expect(screen.getAllByRole('option')).toHaveLength(4);
    await user.click(screen.getByRole('option', { name: 'LOJ-023 · Monte Alegre de Minas - MG' }));
    expect(onChange).toHaveBeenCalledWith('2');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('pesquisa por nome parcial, acento ignorado e código da loja', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StoreSearchSelect options={stores} value="" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Filtrar loja' }));
    const search = screen.getByRole('combobox');
    await user.type(search, 'joao camara');
    expect(screen.getByRole('option', { name: /João Câmara/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Monte Alegre/ })).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'LOJ-023');
    expect(screen.getByRole('option', { name: /Monte Alegre/ })).toBeInTheDocument();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith('2');
    expect(normalizeStoreSearch('SÃO TIAGO')).toBe('sao tiago');
  });

  it('mantém a seleção ao apenas pesquisar, permite limpar e respeita disabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <StoreSearchSelect options={stores} value="1" onChange={onChange} />,
    );
    expect(screen.getByRole('button', { name: 'Filtrar loja' })).toHaveTextContent('João Câmara');
    await user.click(screen.getByRole('button', { name: 'Filtrar loja' }));
    await user.type(screen.getByRole('combobox'), 'sem loja');
    expect(screen.getByText('Nenhuma loja encontrada')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Filtrar loja' }));
    await user.click(screen.getByRole('option', { name: 'Todas as lojas' }));
    expect(onChange).toHaveBeenCalledWith('');
    rerender(<StoreSearchSelect options={stores} value="1" onChange={onChange} disabled />);
    expect(screen.getByRole('button', { name: 'Filtrar loja' })).toBeDisabled();
  });
});
