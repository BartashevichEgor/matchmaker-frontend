import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Chevron } from './Chevron';

describe('Chevron', () => {
  it('reflects open state while remaining decorative', () => {
    const { container, rerender } = render(<Chevron />);
    const chevron = container.firstElementChild as HTMLSpanElement;

    expect(chevron).toHaveClass('accordion-chevron');
    expect(chevron).not.toHaveClass('accordion-chevron--open');
    expect(chevron).toHaveAttribute('aria-hidden', 'true');
    expect(chevron.querySelector('svg')).toHaveAttribute('focusable', 'false');

    rerender(<Chevron open />);

    expect(chevron).toHaveClass('accordion-chevron--open');
    expect(chevron).toHaveAttribute('aria-hidden', 'true');
  });
});
