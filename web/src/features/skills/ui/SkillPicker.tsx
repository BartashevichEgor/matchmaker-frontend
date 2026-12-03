import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { searchSkills, type CatalogItem } from '../../../shared/lib/api/cards-api';

type SkillPickerProps = {
  value: CatalogItem[];
  onChange: (value: CatalogItem[]) => void;
  multiple: boolean;
  label: string;
};

export function SkillPicker({ value, onChange, multiple, label }: SkillPickerProps) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [open, setOpen] = useState(false);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'results' | 'empty' | 'error'>('idle');

  useEffect(() => {
    const normalizedQuery = query.trim();
    if (!normalizedQuery) {
      setResults([]);
      setSearchState('idle');
      return;
    }

    setResults([]);
    const controller = new AbortController();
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
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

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
    setSearchState('idle');
  };

  const remove = (skillId: number) => onChange(value.filter((skill) => skill.id !== skillId));

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!open || !results.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => (current <= 0 ? results.length - 1 : current - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      select(results[activeIndex < 0 ? 0 : activeIndex]);
    }
  };

  const listboxId = `${id}-options`;
  const activeOption = activeIndex >= 0 ? `${listboxId}-${results[activeIndex]?.id}` : undefined;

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
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={open && results.length > 0}
        aria-controls={listboxId}
        aria-activedescendant={activeOption}
        autoComplete="off"
        maxLength={80}
        value={query}
        placeholder="Начните вводить навык"
        onChange={(event) => { setQuery(event.target.value); setResults([]); setActiveIndex(-1); setOpen(true); }}
        onFocus={() => { if (results.length || searchState === 'empty' || searchState === 'error') setOpen(true); }}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
      />
      {searchState === 'loading' ? <p className="skill-picker__message" role="status">Ищем навыки…</p> : null}
      {open && results.length ? (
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
        </ul>
      ) : null}
      {open && searchState === 'empty' ? <p className="skill-picker__message" role="status">Навыки не найдены. Выберите другой запрос.</p> : null}
      {open && searchState === 'error' ? <p className="skill-picker__message" role="alert">Не удалось загрузить навыки. Попробуйте ещё раз.</p> : null}
    </div>
  );
}
