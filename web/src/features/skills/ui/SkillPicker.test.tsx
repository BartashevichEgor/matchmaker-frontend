import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SkillPicker } from './SkillPicker';
import type { CatalogItem } from '../../../shared/lib/api/cards-api';

const { createSkillMock, searchSkillsMock } = vi.hoisted(() => ({ createSkillMock: vi.fn(), searchSkillsMock: vi.fn() }));

vi.mock('../../../shared/lib/api/cards-api', () => ({ createSkill: createSkillMock, searchSkills: searchSkillsMock }));

const sql = { id: 10, name: 'SQL' };
const react = { id: 12, name: 'React' };

describe('SkillPicker', () => {
  beforeEach(() => { searchSkillsMock.mockReset(); createSkillMock.mockReset(); });
  afterEach(() => vi.useRealTimers());

  it('searches regardless of query casing and selects the canonical catalog item', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    searchSkillsMock.mockResolvedValue([sql]);
    render(<SkillPicker value={[]} onChange={onChange} multiple={false} label="Навык" />);

    await user.type(screen.getByRole('combobox', { name: 'Навык' }), 'sQl');
    const option = await screen.findByRole('option', { name: 'SQL' });
    await user.click(option);

    expect(searchSkillsMock).toHaveBeenCalledWith('sQl', expect.any(AbortSignal));
    expect(onChange).toHaveBeenCalledWith([sql]);
  });

  it('matches case and repeated whitespace variants to one canonical skill', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const sqlServer = { id: 14, name: 'SQL Server' };
    searchSkillsMock.mockResolvedValue([sqlServer]);
    render(<SkillPicker value={[]} onChange={onChange} multiple={false} label="Навык" />);

    await user.type(screen.getByRole('combobox', { name: 'Навык' }), '  sql   server  ');
    await user.click(await screen.findByRole('option', { name: 'SQL Server' }));

    expect(searchSkillsMock).toHaveBeenCalledWith('sql server', expect.any(AbortSignal));
    expect(onChange).toHaveBeenCalledWith([sqlServer]);
  });

  it('clears a selected single skill', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SkillPicker value={[sql]} onChange={onChange} multiple={false} label="Навык" />);

    await user.click(screen.getByRole('button', { name: 'Очистить навык' }));

    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('adds and removes multiple canonical selections', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    searchSkillsMock.mockResolvedValue([sql, react]);
    const { rerender } = render(<SkillPicker value={[]} onChange={onChange} multiple label="Навыки" />);
    const input = screen.getByRole('combobox', { name: 'Навыки' });

    await user.type(input, 'r');
    expect(await screen.findByRole('listbox', { name: 'Навыки: результаты поиска' })).toHaveAttribute('aria-multiselectable', 'true');
    await user.click(await screen.findByRole('option', { name: 'React' }));
    expect(onChange).toHaveBeenLastCalledWith([react]);

    rerender(<SkillPicker value={[react]} onChange={onChange} multiple label="Навыки" />);
    await user.click(screen.getByRole('button', { name: 'Удалить навык React' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('explains when the catalog has no matching skill', async () => {
    const user = userEvent.setup();
    searchSkillsMock.mockResolvedValue([]);
    render(<SkillPicker value={[]} onChange={vi.fn()} multiple label="Навык" />);

    await user.type(screen.getByRole('combobox', { name: 'Навык' }), 'unknown');

    expect(await screen.findByText('Навыки не найдены. Выберите другой запрос.')).toBeInTheDocument();
  });

  it('ignores a slower response for an earlier query', async () => {
    const user = userEvent.setup();
    let resolveOldQuery!: (items: CatalogItem[]) => void;
    const oldQuery = new Promise<CatalogItem[]>((resolve) => { resolveOldQuery = resolve; });
    searchSkillsMock.mockImplementation((query: string) => query === 's' ? oldQuery : Promise.resolve([react]));
    render(<SkillPicker value={[]} onChange={vi.fn()} multiple={false} label="Навык" />);
    const input = screen.getByRole('combobox', { name: 'Навык' });

    await user.type(input, 's');
    await waitFor(() => expect(searchSkillsMock).toHaveBeenCalledWith('s', expect.any(AbortSignal)));
    await user.clear(input);
    await user.type(input, 'r');
    expect(await screen.findByRole('option', { name: 'React' })).toBeInTheDocument();
    resolveOldQuery([sql]);

    expect(screen.queryByRole('option', { name: 'SQL' })).not.toBeInTheDocument();
  });

  it('supports arrow and Enter selection, and Escape closes the results', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    searchSkillsMock.mockResolvedValue([sql, react]);
    render(<SkillPicker value={[]} onChange={onChange} multiple={false} label="Навык" />);
    const input = screen.getByRole('combobox', { name: 'Навык' });

    await user.type(input, 's');
    await screen.findByRole('option', { name: 'SQL' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith([sql]);

    fireEvent.change(input, { target: { value: 'r' } });
    await screen.findByRole('option', { name: 'React' });
    fireEvent.keyDown(input, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
  });

  it('keeps results closed when Escape is pressed while the search is pending', async () => {
    const user = userEvent.setup();
    let resolveSearch!: (items: CatalogItem[]) => void;
    const pendingSearch = new Promise<CatalogItem[]>((resolve) => { resolveSearch = resolve; });
    searchSkillsMock.mockReturnValue(pendingSearch);
    render(<SkillPicker value={[]} onChange={vi.fn()} multiple={false} label="Навык" />);
    const input = screen.getByRole('combobox', { name: 'Навык' });

    await user.type(input, 's');
    await waitFor(() => expect(searchSkillsMock).toHaveBeenCalledWith('s', expect.any(AbortSignal)));
    fireEvent.keyDown(input, { key: 'Escape' });
    await act(async () => {
      resolveSearch([sql]);
      await pendingSearch;
    });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('loads the bounded catalogue when focused with an empty query', async () => {
    const user = userEvent.setup();
    searchSkillsMock.mockResolvedValue([sql, react]);
    render(<SkillPicker value={[]} onChange={vi.fn()} multiple={false} label="Навык" />);

    await user.click(screen.getByRole('combobox', { name: 'Навык' }));

    expect(await screen.findByRole('option', { name: 'SQL' })).toBeInTheDocument();
    expect(searchSkillsMock).toHaveBeenCalledWith('', expect.any(AbortSignal));
  });

  it('creates an unknown skill only when enabled and selects the returned canonical item', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    searchSkillsMock.mockResolvedValue([]);
    createSkillMock.mockResolvedValue({ id: 31, name: 'Custom Skill' });
    render(<SkillPicker value={[]} onChange={onChange} multiple label="Навыки" allowCreate />);
    const input = screen.getByRole('combobox', { name: 'Навыки' });

    await user.type(input, '  Custom Skill');
    await user.click(await screen.findByRole('option', { name: '＋ Добавить «Custom Skill»' }));

    expect(createSkillMock).toHaveBeenCalledWith('Custom Skill');
    expect(onChange).toHaveBeenCalledWith([{ id: 31, name: 'Custom Skill' }]);
  });

  it('collapses repeated whitespace before creating a custom skill', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    searchSkillsMock.mockResolvedValue([]);
    createSkillMock.mockResolvedValue({ id: 32, name: 'Custom Skill' });
    render(<SkillPicker value={[]} onChange={onChange} multiple label="Навыки" allowCreate />);

    await user.type(screen.getByRole('combobox', { name: 'Навыки' }), '  Custom   Skill  ');
    await user.click(await screen.findByRole('option', { name: '＋ Добавить «Custom Skill»' }));

    expect(searchSkillsMock).toHaveBeenCalledWith('Custom Skill', expect.any(AbortSignal));
    expect(createSkillMock).toHaveBeenCalledWith('Custom Skill');
    expect(onChange).toHaveBeenCalledWith([{ id: 32, name: 'Custom Skill' }]);
  });

  it('does not offer creation in a picker where it is disabled', async () => {
    const user = userEvent.setup();
    searchSkillsMock.mockResolvedValue([]);
    render(<SkillPicker value={[]} onChange={vi.fn()} multiple={false} label="Фильтр навыка" />);
    const input = screen.getByRole('combobox', { name: 'Фильтр навыка' });

    await user.type(input, 'New skill');

    expect(await screen.findByText('Навыки не найдены. Выберите другой запрос.')).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Добавить/ })).not.toBeInTheDocument();
    expect(createSkillMock).not.toHaveBeenCalled();
  });

  it('selects an existing mixed-case exact match instead of offering a duplicate', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    searchSkillsMock.mockResolvedValue([sql]);
    render(<SkillPicker value={[]} onChange={onChange} multiple label="Навыки" allowCreate />);
    const input = screen.getByRole('combobox', { name: 'Навыки' });

    await user.type(input, 'sql');
    await screen.findByRole('option', { name: 'SQL' });

    expect(screen.queryByRole('option', { name: /Добавить/ })).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith([sql]);
    expect(createSkillMock).not.toHaveBeenCalled();
  });

  it('retains the query and announces a creation failure', async () => {
    const user = userEvent.setup();
    searchSkillsMock.mockResolvedValue([]);
    createSkillMock.mockRejectedValue(new Error('offline'));
    render(<SkillPicker value={[]} onChange={vi.fn()} multiple label="Навыки" allowCreate />);
    const input = screen.getByRole('combobox', { name: 'Навыки' });

    await user.type(input, 'Missing skill');
    await user.click(await screen.findByRole('option', { name: '＋ Добавить «Missing skill»' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось добавить навык.');
    expect(input).toHaveValue('Missing skill');
  });

  it('does not add a duplicate selected ID', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    searchSkillsMock.mockResolvedValue([sql]);
    render(<SkillPicker value={[sql]} onChange={onChange} multiple label="Навыки" />);
    const input = screen.getByRole('combobox', { name: 'Навыки' });

    await user.type(input, 'SQL');
    await user.click(await screen.findByRole('option', { name: 'SQL · уже выбрано' }));

    expect(onChange).not.toHaveBeenCalled();
  });
});
