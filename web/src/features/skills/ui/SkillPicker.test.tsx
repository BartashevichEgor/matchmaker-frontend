import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SkillPicker } from './SkillPicker';
import type { CatalogItem } from '../../../shared/lib/api/cards-api';

const { searchSkillsMock } = vi.hoisted(() => ({ searchSkillsMock: vi.fn() }));

vi.mock('../../../shared/lib/api/cards-api', () => ({ searchSkills: searchSkillsMock }));

const sql = { id: 10, name: 'SQL' };
const react = { id: 12, name: 'React' };

describe('SkillPicker', () => {
  beforeEach(() => searchSkillsMock.mockReset());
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
});
