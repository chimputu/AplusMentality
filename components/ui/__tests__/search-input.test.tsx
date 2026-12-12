import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SearchInput } from '../search-input';

describe('SearchInput', () => {
  it('renders icon + input with placeholder and no clear button when empty', () => {
    render(<SearchInput placeholder="Search courses..." aria-label="Search courses" />);
    const input = screen.getByLabelText('Search courses');
    expect(input).toHaveAttribute('placeholder', 'Search courses...');
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
  });

  it('controlled: typing calls onChange with the new value', () => {
    let seenValue: string | undefined;
    const onChange = vi.fn((e: { target: { value: string } }) => {
      seenValue = e.target.value;
    });
    render(<SearchInput value="abc" onChange={onChange} aria-label="Search" />);
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'abcd' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(seenValue).toBe('abcd');
  });

  it('clear button shows with a value, calls onClear, and refocuses the input', () => {
    const onClear = vi.fn();
    render(<SearchInput value="query" onChange={vi.fn()} onClear={onClear} aria-label="Search" />);
    const clear = screen.getByRole('button', { name: 'Clear search' });
    expect(clear).toHaveAttribute('type', 'button');
    fireEvent.click(clear);
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByLabelText('Search'));
  });

  it('without onClear, clear synthesizes an empty onChange', () => {
    const onChange = vi.fn();
    render(<SearchInput value="query" onChange={onChange} aria-label="Search" />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].target.value).toBe('');
  });

  it('Escape clears a non-empty query', () => {
    const onClear = vi.fn();
    render(<SearchInput value="query" onChange={vi.fn()} onClear={onClear} aria-label="Search" />);
    fireEvent.keyDown(screen.getByLabelText('Search'), { key: 'Escape' });
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('Escape on empty query triggers onClose; X button also closes when empty', () => {
    const onClose = vi.fn();
    render(<SearchInput value="" onChange={vi.fn()} onClose={onClose} aria-label="Search" />);
    fireEvent.keyDown(screen.getByLabelText('Search'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('uncontrolled: defaultValue + name render, typing and clearing update the DOM value', () => {
    render(<SearchInput name="search" defaultValue="initial" aria-label="Search" />);
    const input = screen.getByLabelText('Search') as HTMLInputElement;
    expect(input.name).toBe('search');
    expect(input.value).toBe('initial');

    fireEvent.change(input, { target: { value: 'typed' } });
    expect(input.value).toBe('typed');

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(input.value).toBe('');
  });
});
