type SegmentedTabsProps<T extends string> = {
  items: { value: T; label: string }[];
  value: T;
  ariaLabel: string;
  onChange(value: T): void;
};

export function SegmentedTabs<T extends string>({ items, value, ariaLabel, onChange }: SegmentedTabsProps<T>) {
  return <div className="segmented-tabs" role="group" aria-label={ariaLabel}>
    {items.map((item) => <button
      key={item.value}
      className={`segmented-tabs__tab${value === item.value ? ' segmented-tabs__tab--active' : ''}`}
      type="button"
      aria-pressed={value === item.value}
      onClick={() => onChange(item.value)}
    >{item.label}</button>)}
  </div>;
}
