'use client';

// Standardized search input used across the whole app.
//
// Architecture: a Flexbox row (icon / input / clear) — never absolutely
// positioned icons — so the search icon and clear button can never overlap
// or obscure the text at any viewport or font scale. The clear (X) button
// sits inside the right edge of the bordered container.
//
// Supports controlled (`value` + `onChange`) and uncontrolled
// (`defaultValue`, e.g. GET forms using `name`) usage. Clearing notifies
// via `onClear` when provided, otherwise via a synthesized empty
// `onChange`. Escape clears a non-empty query, or calls `onClose` when
// the query is already empty (expandable/modal search bars).
import {
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SearchInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'type'> {
  /** Controlled value. Omit for uncontrolled (GET form) usage. */
  value?: string;
  /** Called when the query is cleared (X button or Escape on non-empty). */
  onClear?: () => void;
  /** Called on Escape when the query is already empty (close the search UI). */
  onClose?: () => void;
  /** Extra content rendered at the right edge, before the clear button (e.g. loading spinner). */
  rightSlot?: ReactNode;
  /** Hide the built-in leading magnifying glass icon (e.g. when paired with an attached search submit button). */
  hideLeadingIcon?: boolean;
  type?: string;
}

export function SearchInput({
  value,
  defaultValue,
  onChange,
  onClear,
  onClose,
  rightSlot,
  hideLeadingIcon = false,
  type = 'search',
  className,
  disabled,
  ...rest
}: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() => {
    if (typeof defaultValue === 'string') return defaultValue;
    if (typeof defaultValue === 'number') return String(defaultValue);
    return '';
  });

  const currentValue = isControlled ? value : internalValue;

  const clear = () => {
    if (!isControlled) setInternalValue('');
    if (onClear) {
      onClear();
    } else if (onChange) {
      onChange({
        target: { value: '' },
        currentTarget: { value: '' },
      } as ChangeEvent<HTMLInputElement>);
    }
    inputRef.current?.focus();
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (!isControlled) setInternalValue(e.target.value);
    onChange?.(e);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    rest.onKeyDown?.(e);
    if (e.key === 'Escape') {
      if (currentValue.length > 0) {
        clear();
      } else {
        onClose?.();
      }
    }
  };

  const showClear = currentValue.length > 0 || Boolean(onClose);

  const handleClearClick = () => {
    if (currentValue.length > 0) {
      clear();
    } else {
      onClose?.();
      inputRef.current?.focus();
    }
  };

  return (
    <div
      className={cn(
        'flex w-full min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 transition-all hover:border-slate-300',
        'focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100',
        'dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 dark:focus-within:ring-blue-950',
        className,
      )}
    >
      {!hideLeadingIcon ? (
        <Search
          className="pointer-events-none h-4 w-4 shrink-0 text-slate-400"
          aria-hidden="true"
        />
      ) : null}
      <input
        {...rest}
        ref={inputRef}
        type={type}
        value={currentValue}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        aria-label={rest['aria-label'] ?? 'Search'}
        className="w-full min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 text-sm text-slate-900 shadow-none outline-none placeholder:text-slate-400 focus:border-0 focus:ring-0 focus:shadow-none focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500 [&::-webkit-search-cancel-button]:hidden"
      />
      {rightSlot}
      {showClear ? (
        <button
          type="button"
          onClick={handleClearClick}
          aria-label="Clear search"
          className="flex shrink-0 cursor-pointer items-center justify-center rounded-full p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
