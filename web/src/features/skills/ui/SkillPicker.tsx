import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { createSkill, searchSkills, type CatalogItem } from '../../../shared/lib/api/cards-api';

type SkillPickerProps = {
  value: CatalogItem[];
  onChange: (value: CatalogItem[]) => void;
  multiple: boolean;
  label: string;
  allowCreate?: boolean;
};

function normalizedLabel(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase().replace(/ß/g, 'ss').replace(/ς/g, 'σ');
}

export function SkillPicker({ value, onChange, multiple, label, allowCreate = false }: SkillPickerProps) {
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
      searchSkills(normalizedQuery, controller.signal).then((items) => {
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

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [normalizedQuery, open]);

  const exactMatch = results.some((skill) => normalizedLabel(skill.name) === normalizedQueryKey);
  const canCreate = allowCreate && Boolean(normalizedQueryKey) && !exactMatch
    && (searchState === 'empty' || searchState === 'results');
  const optionCount = results.length + Number(canCreate);

  const select = (skill: CatalogItem) => {
    if (multiple) {
      if (!value.some((selected) => selected.id === skill.id)) onChange([...value, skill]);
    } else {
      onChange([skill]);
    }
    setQuery('');
    setResults([]);
    setActiveIndex(-1);
    setOpen(false);
    setCreateError(false);
    setSearchState('idle');
  };

  const addSkill = async () => {
    if (!canCreate || creating) return;
    setCreating(true);
    setCreateError(false);
    try {
      const skill = await createSkill(normalizedQuery);
      select(skill);
    } catch {
      setOpen(true);
      setCreateError(true);
    } finally {
      setCreating(false);
    }
  };

  const remove = (skillId: number) => onChange(value.filter((skill) => skill.id !== skillId));

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (event.key === 'Enter' && !event.nativeEvent.isComposing && open) {
      if (activeIndex >= 0 && activeIndex < results.length) {
        event.preventDefault();
        select(results[activeIndex]);
      } else if (activeIndex >= results.length && canCreate) {
        event.preventDefault();
        void addSkill();
      } else if (activeIndex < 0 && results.length) {
        event.preventDefault();
        select(results[0]);
      } else if (activeIndex < 0 && canCreate) {
        event.preventDefault();
        void addSkill();
      }
      return;
    }
    if (!open || optionCount === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % optionCount);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => (current <= 0 ? optionCount - 1 : current - 1));
    }
  };

  const listboxId = `${id}-options`;
  const activeOption = activeIndex >= 0
    ? `${listboxId}-${activeIndex < results.length ? results[activeIndex]?.id : 'create'}`
    : undefined;

  return (
    <div className="skill-picker">
      {value.length ? (
        <div className="skill-picker__selected" aria-live="polite">
          {value.map((skill) => (
            <span className="skill-picker__chip" key={skill.id}>
              {skill.name}
              <button type="button" aria-label={`Удалить навык ${skill.name}`} onClick={() => remove(skill.id)}>×</button>
            </span>
          ))}
          {!multiple ? <button className="skill-picker__clear" type="button" onClick={() => onChange([])}>Очистить навык</button> : null}
        </div>
      ) : null}
      <label className="skill-picker__label" htmlFor={`${id}-input`}>{label}</label>
      <input
        id={`${id}-input`}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && optionCount > 0}
        aria-controls={listboxId}
        aria-activedescendant={activeOption}
        autoComplete="off"
        maxLength={80}
        disabled={creating}
        value={query}
        placeholder="Начните вводить навык"
        onChange={(event) => {
          setQuery(event.target.value);
          setResults([]);
          setActiveIndex(-1);
          setOpen(true);
          setCreateError(false);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
      />
      {searchState === 'loading' && open ? <p className="skill-picker__message" role="status">Ищем навыки…</p> : null}
      {open && optionCount > 0 ? (
        <ul className="skill-picker__options" id={listboxId} role="listbox" aria-label={`${label}: результаты поиска`} aria-multiselectable={multiple || undefined}>
          {results.map((skill, index) => {
            const selected = value.some((item) => item.id === skill.id);
            return (
              <li
                className={`skill-picker__option${activeIndex === index ? ' is-active' : ''}`}
                id={`${listboxId}-${skill.id}`}
                key={skill.id}
                role="option"
                aria-selected={selected}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(skill)}
              >
                {skill.name}{selected ? ' · уже выбрано' : ''}
              </li>
            );
          })}
          {canCreate ? (
            <li
              className={`skill-picker__option skill-picker__option--create${activeIndex === results.length ? ' is-active' : ''}`}
              id={`${listboxId}-create`}
              role="option"
              aria-selected={activeIndex === results.length}
              aria-disabled={creating || undefined}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => void addSkill()}
            >
              {creating ? 'Добавляем…' : `＋ Добавить «${normalizedQuery}»`}
            </li>
          ) : null}
        </ul>
      ) : null}
      {open && searchState === 'empty' && !canCreate ? <p className="skill-picker__message" role="status">Навыки не найдены. Выберите другой запрос.</p> : null}
      {open && searchState === 'error' ? <p className="skill-picker__message" role="alert">Не удалось загрузить навыки. Попробуйте ещё раз.</p> : null}
      {createError ? <p className="skill-picker__message" role="alert">Не удалось добавить навык. Проверьте подключение и попробуйте ещё раз.</p> : null}
    </div>
  );
}
