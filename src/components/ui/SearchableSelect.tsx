'use client';

import React, { useState, useRef, useEffect, useId } from 'react';
import { Search, ChevronDown, X, Plus, Check } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  allowClear?: boolean;
  loading?: boolean;
  disabled?: boolean;
  onCreateNew?: (query: string) => void;
  createNewText?: string;
  className?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'Select option...',
  label,
  allowClear = true,
  loading = false,
  disabled = false,
  onCreateNew,
  createNewText = 'Add',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((o) => o.value === value);

  // When closed, display selected option label or placeholder. When open, display query.
  const displayValue = isOpen ? query : selectedOption ? selectedOption.label : '';

  const filteredOptions = options.filter((o) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return o.label.toLowerCase().includes(q) || (o.sublabel && o.sublabel.toLowerCase().includes(q));
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (optValue: string) => {
    onChange(optValue);
    setIsOpen(false);
    setQuery('');
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    setHighlightIndex(0);
    if (!isOpen) {
      setIsOpen(true);
    }
  };

  const handleInputFocus = () => {
    if (!disabled && !isOpen) {
      setIsOpen(true);
      setQuery('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    const showAddOption = onCreateNew && query.trim() && !filteredOptions.some((o) => o.label.toLowerCase() === query.trim().toLowerCase());
    const totalItems = filteredOptions.length + (showAddOption ? 1 : 0);

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev + 1) % Math.max(1, totalItems));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev - 1 + totalItems) % Math.max(1, totalItems));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightIndex < filteredOptions.length) {
        const opt = filteredOptions[highlightIndex];
        if (opt) handleSelect(opt.value);
      } else if (showAddOption && onCreateNew) {
        onCreateNew(query.trim());
        setIsOpen(false);
        setQuery('');
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setQuery('');
    }
  };

  return (
    <div className={`relative w-full ${className}`} ref={containerRef}>
      {label && <label className="mb-1 block text-xs font-semibold text-slate-700">{label}</label>}
      <div
        className={`flex h-9 w-full items-center justify-between rounded-lg border bg-white px-3 text-xs transition ${
          disabled ? 'bg-slate-100 cursor-not-allowed opacity-60' : 'border-slate-200 hover:border-slate-300 focus-within:border-[#FF5B00] focus-within:ring-1 focus-within:ring-[#FF5B00]'
        }`}
        onClick={() => {
          if (!disabled && inputRef.current) {
            inputRef.current.focus();
            setIsOpen(true);
          }
        }}
      >
        <div className="flex flex-1 items-center gap-2 overflow-hidden">
          <Search className="h-3.5 w-3.5 text-slate-400 shrink-0 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={displayValue}
            onChange={handleInputChange}
            onFocus={handleInputFocus}
            onKeyDown={handleKeyDown}
            placeholder={selectedOption ? selectedOption.label : placeholder}
            disabled={disabled}
            className="w-full bg-transparent text-xs text-[#0F172A] focus:outline-none placeholder-slate-400 truncate"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-controls={listboxId}
          />
        </div>
        <div className="flex items-center gap-1.5 shrink-0 text-slate-400">
          {allowClear && value && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
                setQuery('');
              }}
              className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              aria-label="Clear selection"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </div>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg py-1 text-xs"
        >
          {loading ? (
            <div className="px-3 py-4 text-center text-slate-400">Loading options...</div>
          ) : filteredOptions.length === 0 && (!onCreateNew || !query.trim()) ? (
            <div className="px-3 py-4 text-center text-slate-400">No matching options found.</div>
          ) : (
            <div>
              {filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightIndex;
                return (
                  <div
                    key={opt.value}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    className={`flex items-center justify-between px-3 py-2 cursor-pointer transition ${
                      isHighlighted ? 'bg-orange-50 text-[#0B1336]' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className={`font-medium ${isSelected ? 'text-[#FF5B00] font-bold' : ''}`}>{opt.label}</div>
                      {opt.sublabel && <div className="text-[10px] text-slate-400">{opt.sublabel}</div>}
                    </div>
                    {isSelected && <Check className="h-3.5 w-3.5 text-[#FF5B00]" />}
                  </div>
                );
              })}

              {onCreateNew && query.trim() && !filteredOptions.some((o) => o.label.toLowerCase() === query.trim().toLowerCase()) && (
                <div
                  role="option"
                  aria-selected={false}
                  onClick={() => {
                    onCreateNew(query.trim());
                    setIsOpen(false);
                    setQuery('');
                  }}
                  onMouseEnter={() => setHighlightIndex(filteredOptions.length)}
                  className={`flex items-center gap-2 px-3 py-2.5 border-t border-slate-100 cursor-pointer text-[#FF5B00] font-semibold transition ${
                    highlightIndex === filteredOptions.length ? 'bg-orange-50' : 'hover:bg-orange-50/50'
                  }`}
                >
                  <Plus className="h-4 w-4" />
                  <span>+ Add &ldquo;{query.trim()}&rdquo;</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
