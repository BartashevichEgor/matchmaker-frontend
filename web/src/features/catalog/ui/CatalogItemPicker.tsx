import { tr, useLocale } from '../../../shared/i18n/index';
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import type { CatalogItem } from '../../../shared/lib/api/cards-api';

type CatalogItemPickerProps = {
  value: CatalogItem[];
  onChange: (value: CatalogItem[]) => void;
  multiple: boolean;
  label: string;
  itemName: string;
  placeholder: string;
  notFoundMessage: string;
  allowCreate?: boolean;
  searchItems: (query: string, signal?: AbortSignal) => Promise<CatalogItem[]>;
  createItem: (name: string, signal?: AbortSignal) => Promise<CatalogItem>;
};

function normalizedLabel(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase().replace(/ß/g, 'ss').replace(/ς/g, 'σ');
}

export function CatalogItemPicker({
  value, onChange, multiple, label, itemName, placeholder, notFoundMessage,
  allowCreate = false, searchItems, createItem,
}: CatalogItemPickerProps) {
  useLocale();
  const id = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(false);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'results' | 'empty' | 'error'>('idle');
  const normalizedQuery = query.normalize('NFKC').trim().replace(/\s+/g, ' ');
  const normalizedQueryKey = normalizedLabel(query);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setResults([]);
    setSearchState('loading');
    const timeout = window.setTimeout(() => {
      searchItems(normalizedQuery, controller.signal).then((items) => {
        if (controller.signal.aborted) return;
        setResults(items);
        setActiveIndex(-1);
        setSearchState(items.length ? 'results' : 'empty');
      }).catch(() => {
        if (!controller.signal.aborted) {
          setResults([]);
          setSearchState('error');
        }
      });
    }, normalizedQuery ? 250 : 0);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [normalizedQuery, open, searchItems]);

  const exactMatch = results.some((item) => normalizedLabel(item.name) === normalizedQueryKey);
  const canCreate = allowCreate && Boolean(normalizedQueryKey) && !exactMatch
    && (searchState === 'empty' || searchState === 'results');
  const optionCount = results.length + Number(canCreate);

  const select = (item: CatalogItem) => {
    if (multiple) {
      if (!value.some((selected) => selected.id === item.id)) onChange([...value, item]);
    } else onChange([item]);
    setQuery(''); setResults([]); setActiveIndex(-1); setOpen(false); setCreateError(false); setSearchState('idle');
  };

  const addItem = async () => {
    if (!canCreate || creating) return;
    setCreating(true); setCreateError(false);
    try { select(await createItem(normalizedQuery)); }
    catch { setOpen(true); setCreateError(true); }
    finally { setCreating(false); }
  };

  const remove = (itemId: number) => onChange(value.filter((item) => item.id !== itemId));
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') { setOpen(false); setActiveIndex(-1); return; }
    if (event.key === 'Enter' && !event.nativeEvent.isComposing && open) {
      if (activeIndex >= 0 && activeIndex < results.length) { event.preventDefault(); select(results[activeIndex]); }
      else if (activeIndex >= results.length && canCreate) { event.preventDefault(); void addItem(); }
      else if (activeIndex < 0 && results.length) { event.preventDefault(); select(results[0]); }
      else if (activeIndex < 0 && canCreate) { event.preventDefault(); void addItem(); }
      return;
    }
    if (!open || optionCount === 0) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((current) => (current + 1) % optionCount); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((current) => (current <= 0 ? optionCount - 1 : current - 1)); }
  };

  const listboxId = `${id}-options`;
  const activeOption = activeIndex >= 0
    ? `${listboxId}-${activeIndex < results.length ? results[activeIndex]?.id : 'create'}`
    : undefined;

  return <div className="skill-picker">
    <label className="skill-picker__label" htmlFor={`${id}-input`}>{label}</label>
    {value.length ? <div className="skill-picker__selected" aria-live="polite">
      {value.map((item) => <span className="skill-picker__chip" key={item.id}>
        {item.name}<button type="button" aria-label={tr('remove', { v0: itemName, v1: item.name })} onClick={() => remove(item.id)}>×</button>
      </span>)}
      {!multiple ? <button className="skill-picker__clear" type="button" onClick={() => onChange([])}>{tr('clear')} {itemName}</button> : null}
    </div> : null}
    <input
      id={`${id}-input`} role="combobox" aria-autocomplete="list" aria-expanded={open && optionCount > 0}
      aria-controls={listboxId} aria-activedescendant={activeOption} autoComplete="off" maxLength={80}
      disabled={creating} value={query} placeholder={placeholder}
      onChange={(event) => { setQuery(event.target.value); setResults([]); setActiveIndex(-1); setOpen(true); setCreateError(false); }}
      onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={handleKeyDown}
    />
    {searchState === 'loading' && open ? <p className="skill-picker__message" role="status">{tr('searching')}</p> : null}
    {open && optionCount > 0 ? <ul className="skill-picker__options" id={listboxId} role="listbox" aria-label={tr('search_results', { v0: label })} aria-multiselectable={multiple || undefined}>
      {results.map((item, index) => {
        const selected = value.some((entry) => entry.id === item.id);
        return <li className={`skill-picker__option${activeIndex === index ? ' is-active' : ''}`} id={`${listboxId}-${item.id}`} key={item.id}
          role="option" aria-selected={selected} onMouseDown={(event) => event.preventDefault()} onClick={() => select(item)}>
          {item.name}{selected ? tr('already_selected') : ''}
        </li>;
      })}
      {canCreate ? <li className={`skill-picker__option skill-picker__option--create${activeIndex === results.length ? ' is-active' : ''}`}
        id={`${listboxId}-create`} role="option" aria-selected={activeIndex === results.length} aria-disabled={creating || undefined}
        onMouseDown={(event) => event.preventDefault()} onClick={() => void addItem()}>
        {creating ? tr('adding', { v0: itemName }) : tr('add', { v0: normalizedQuery })}
      </li> : null}
    </ul> : null}
    {open && searchState === 'empty' && !canCreate ? <p className="skill-picker__message" role="status">{notFoundMessage}</p> : null}
    {open && searchState === 'error' ? <p className="skill-picker__message" role="alert">{tr('could_not_load_the_catalog_please_try_again')}</p> : null}
    {createError ? <p className="skill-picker__message" role="alert">{tr('could_not_add')} {itemName}{tr('check_your_connection_and_try_again')}</p> : null}
  </div>;
}
