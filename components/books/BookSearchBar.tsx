// components/books/BookSearchBar.tsx
'use client';

import { useState, useEffect } from 'react';
import { SearchInput } from '@/components/ui/search-input';

interface BookSearchBarProps {
  value: string;
  onChange: (query: string) => void;
  placeholder?: string;
}

export default function BookSearchBar({
  value,
  onChange,
  placeholder = 'Search books, authors, subjects...',
}: BookSearchBarProps) {
  const [local, setLocal] = useState(value);

  // Sync external value changes
  useEffect(() => {
    queueMicrotask(() => setLocal(value));
  }, [value]);

  // Debounce — fires onChange 350ms after user stops typing
  useEffect(() => {
    if (local === value) return;

    const timer = setTimeout(() => {
      onChange(local);
    }, 350);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local]);

  const clear = () => {
    setLocal('');
    onChange('');
  };

  return (
    <SearchInput
      value={local}
      onChange={(e) => setLocal(e.target.value)}
      onClear={clear}
      placeholder={placeholder}
      aria-label="Search books"
    />
  );
}