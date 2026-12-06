import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SegmentedTabs } from './SegmentedTabs';

it('labels the group and exposes selected state with keyboard-activatable buttons', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<SegmentedTabs items={[{ value: 'projects', label: 'Проекты' }, { value: 'profiles', label: 'Специалисты' }]} value="projects" ariaLabel="Тип каталога" onChange={onChange} />);

  expect(screen.getByRole('group', { name: 'Тип каталога' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Проекты' })).toHaveAttribute('aria-pressed', 'true');
  await user.tab();
  await user.tab();
  await user.keyboard('{Enter}');
  expect(onChange).toHaveBeenCalledWith('profiles');
});
