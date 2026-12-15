import { ChevronDown, Search } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import './store-search-select.css';

export type StoreSearchOption = {
  value: string;
  label: string;
  searchText?: string;
};

export function normalizeStoreSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim();
}

/**
 * Single-selection store filter: clicking opens the complete list, while typing
 * narrows it by code, full/partial name or city, ignoring accents and case.
 * Selection is controlled by the parent so existing store, UF and wave scopes
 * remain the source of truth; searching never changes the selected store.
 */
export function StoreSearchSelect({
  value,
  options,
  onChange,
  placeholder = 'Todas as lojas',
  ariaLabel = 'Filtrar loja',
  disabled = false,
  required = false,
}: {
  value: string;
  options: StoreSearchOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLSpanElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  const selected = options.find((option) => option.value === value);
  const normalizedSearch = normalizeStoreSearch(search);
  const filtered = useMemo(
    () =>
      normalizedSearch
        ? options.filter((option) =>
            normalizeStoreSearch(`${option.label} ${option.searchText || ''}`).includes(
              normalizedSearch,
            ),
          )
        : options,
    [normalizedSearch, options],
  );

  useEffect(() => {
    if (open) searchRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setSearch('');
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const select = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    setSearch('');
    setActiveIndex(-1);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      setSearch('');
      setActiveIndex(-1);
      triggerRef.current?.focus();
    } else if (event.key === 'ArrowDown' && filtered.length) {
      event.preventDefault();
      setActiveIndex((current) => Math.min(current + 1, filtered.length - 1));
    } else if (event.key === 'ArrowUp' && filtered.length) {
      event.preventDefault();
      setActiveIndex((current) => (current <= 0 ? filtered.length - 1 : current - 1));
    } else if (event.key === 'Enter' && filtered.length) {
      event.preventDefault();
      select(filtered[Math.max(0, activeIndex)].value);
    }
  };

  return (
    <span className="store-search-select" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="store-search-select__trigger"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        title={selected?.label || placeholder}
        onClick={() => {
          if (open) {
            setSearch('');
            setActiveIndex(-1);
          }
          setOpen(!open);
        }}
      >
        <span className="store-search-select__value">{selected?.label || placeholder}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && !disabled && (
        <span className="store-search-select__panel">
          <span className="store-search-select__search">
            <Search size={15} aria-hidden="true" />
            <input
              ref={searchRef}
              role="combobox"
              aria-autocomplete="list"
              aria-label={`Pesquisar ${ariaLabel.toLocaleLowerCase('pt-BR')}`}
              aria-controls={listId}
              aria-expanded="true"
              aria-activedescendant={activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined}
              placeholder="Digite o nome, parte dele ou código"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setActiveIndex(-1);
              }}
              onKeyDown={handleKeyDown}
            />
          </span>
          <span id={listId} className="store-search-select__options" role="listbox" aria-label={ariaLabel}>
            {!required && (
              <button
                type="button"
                role="option"
                aria-selected={!value}
                className="store-search-select__option"
                onClick={() => select('')}
              >
                {placeholder}
              </button>
            )}
            {filtered.map((option, index) => (
              <button
                type="button"
                role="option"
                id={`${listId}-option-${index}`}
                key={option.value}
                className={`store-search-select__option${index === activeIndex ? ' is-active' : ''}`}
                aria-selected={option.value === value}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => select(option.value)}
                title={option.label}
              >
                {option.label}
              </button>
            ))}
            {!filtered.length && (
              <span className="store-search-select__empty">Nenhuma loja encontrada</span>
            )}
          </span>
        </span>
      )}
    </span>
  );
}
