'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { getHolidayNameForIso, getManilaTodayIso } from '@/lib/public-calendar';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
const ESTIMATED_CALENDAR_HEIGHT = 360;
const CALENDAR_WIDTH = 312;
const VIEWPORT_MARGIN = 12;

export type ZionDateStatus = 'available' | 'inquired' | 'booked' | 'holiday' | 'unavailable';

interface ZionDatePickerProps {
  id?: string;
  value: string;
  minDate?: string;
  maxDate?: string;
  placeholder?: string;
  disabled?: boolean;
  getDateStatus?: (iso: string) => ZionDateStatus;
  showUnavailableLegend?: boolean;
  unavailableLegendLabel?: string;
  onChange: (value: string) => void;
}

function parseIsoDate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatReadableDate(iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export default function ZionDatePicker({
  id,
  value,
  minDate,
  maxDate,
  placeholder = 'Select event date',
  disabled = false,
  getDateStatus,
  showUnavailableLegend = false,
  unavailableLegendLabel = 'Closed Mon',
  onChange,
}: ZionDatePickerProps) {
  const todayIso = useMemo(() => getManilaTodayIso(), []);
  const todayDate = useMemo(() => parseIsoDate(todayIso) ?? new Date(), [todayIso]);
  const initialDate = parseIsoDate(value) ?? todayDate;

  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(
    null,
  );
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const trigger = containerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(CALENDAR_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    let top: number;
    if (spaceBelow >= ESTIMATED_CALENDAR_HEIGHT + 12 || spaceBelow >= spaceAbove) {
      top = Math.min(
        rect.bottom + 8,
        window.innerHeight - ESTIMATED_CALENDAR_HEIGHT - VIEWPORT_MARGIN,
      );
    } else {
      top = rect.top - ESTIMATED_CALENDAR_HEIGHT - 8;
    }
    top = Math.max(VIEWPORT_MARGIN, top);

    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(rect.left, window.innerWidth - width - VIEWPORT_MARGIN),
    );

    setPosition({ top, left, width });
  }, []);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open) {
      const target = parseIsoDate(value) ?? todayDate;
      setViewYear(target.getFullYear());
      setViewMonth(target.getMonth());
      updatePosition();
    }
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, updatePosition]);

  const minBound = useMemo(() => (minDate ? parseIsoDate(minDate) : null), [minDate]);
  const maxBound = useMemo(() => (maxDate ? parseIsoDate(maxDate) : null), [maxDate]);
  const minYear = minBound ? minBound.getFullYear() : todayDate.getFullYear() - 10;
  const minMonth = minBound ? minBound.getMonth() : 0;
  const maxYear = maxBound ? maxBound.getFullYear() : todayDate.getFullYear() + 3;
  const maxMonth = maxBound ? maxBound.getMonth() : 11;

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = minYear; y <= maxYear; y += 1) years.push(y);
    return years;
  }, [minYear, maxYear]);

  const canGoPrev = viewYear > minYear || (viewYear === minYear && viewMonth > minMonth);
  const canGoNext = viewYear < maxYear || (viewYear === maxYear && viewMonth < maxMonth);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) cells.push(day);
    return cells;
  }, [viewMonth, viewYear]);

  const goPrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (!canGoNext) return;
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const formattedLabel = formatReadableDate(value);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggleOpen}
        className={`group flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
          open
            ? 'border-[var(--palette-gold-ink)] bg-[var(--palette-white)] shadow-md ring-4 ring-[var(--palette-booklet-cover)]/40'
            : formattedLabel
              ? 'border-[var(--palette-gold)]/70 bg-[var(--palette-white)] shadow-[0_8px_22px_-12px_color-mix(in_srgb,var(--palette-ink)_28%,transparent)] hover:border-[var(--palette-gold-ink)] hover:shadow-md'
              : 'border-[var(--palette-gold)]/60 bg-[var(--palette-white)] shadow-[0_8px_22px_-12px_color-mix(in_srgb,var(--palette-ink)_26%,transparent)] hover:border-[var(--palette-gold-ink)] hover:shadow-md'
        }`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-3">
          <span
            aria-hidden="true"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
              open || formattedLabel
                ? 'bg-[var(--palette-booklet-cover)] text-ink'
                : 'bg-[var(--palette-booklet-cover)]/55 text-ink group-hover:bg-[var(--palette-booklet-cover)]'
            }`}
          >
            <Calendar className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <span
            className={`block min-w-0 truncate font-sans text-sm ${
              formattedLabel ? 'font-semibold text-ink' : 'font-medium text-ink/75'
            }`}
          >
            {formattedLabel || placeholder}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-ink/75 transition-transform duration-300 group-hover:text-ink ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        position &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Choose event date"
            style={{
              position: 'fixed',
              top: position.top,
              left: position.left,
              width: position.width,
            }}
            className="z-[220] rounded-2xl border-2 border-[var(--palette-gold)]/55 bg-[var(--palette-white)] p-4 shadow-[0_22px_54px_color-mix(in_srgb,var(--palette-ink)_24%,transparent)]"
          >
            {/* Month / Year Header */}
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-zion-accent/15 pb-3">
              <button
                type="button"
                onClick={goPrevMonth}
                disabled={!canGoPrev}
                aria-label="Previous month"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-zion-accent/20 bg-surface text-ink transition-colors hover:border-[var(--palette-client-button)] hover:bg-[var(--palette-gold-soft)] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Select month"
                  value={viewMonth}
                  onChange={(event) => setViewMonth(Number(event.target.value))}
                  className="cursor-pointer rounded-full border border-[var(--palette-gold)]/25 bg-[var(--palette-paper)] px-2.5 py-1 font-serif text-sm font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)]"
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option
                      key={name}
                      value={idx}
                      disabled={
                        (viewYear === minYear && idx < minMonth) ||
                        (viewYear === maxYear && idx > maxMonth)
                      }
                    >
                      {name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Select year"
                  value={viewYear}
                  onChange={(event) => {
                    const nextYear = Number(event.target.value);
                    setViewYear(nextYear);
                    if (nextYear === minYear && viewMonth < minMonth) {
                      setViewMonth(minMonth);
                    } else if (nextYear === maxYear && viewMonth > maxMonth) {
                      setViewMonth(maxMonth);
                    }
                  }}
                  className="cursor-pointer rounded-full border border-[var(--palette-gold)]/25 bg-[var(--palette-paper)] px-2.5 py-1 font-sans text-xs font-medium tabular-nums text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)]"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={goNextMonth}
                disabled={!canGoNext}
                aria-label="Next month"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-zion-accent/20 bg-surface text-ink transition-colors hover:border-[var(--palette-client-button)] hover:bg-[var(--palette-gold-soft)] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Weekday labels */}
            <div className="mb-1.5 grid grid-cols-7 text-center">
              {WEEKDAYS.map((day) => (
                <span
                  key={day}
                  className="py-1 font-sans text-xs font-medium uppercase tracking-[0.06em] text-accent-ink/80"
                >
                  {day}
                </span>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((day, idx) => {
                if (day === null) {
                  return <span key={`empty-${idx}`} aria-hidden="true" />;
                }

                const iso = toIsoDate(viewYear, viewMonth, day);
                const isSelected = iso === value;
                const isToday = iso === todayIso;
                const isOutOfBounds = Boolean(
                  (minDate && iso < minDate) || (maxDate && iso > maxDate),
                );
                const dateStatus = !isOutOfBounds && getDateStatus ? getDateStatus(iso) : undefined;
                const isBlocked =
                  dateStatus === 'booked' ||
                  dateStatus === 'holiday' ||
                  dateStatus === 'unavailable';
                const isDisabled = isOutOfBounds || isBlocked;
                const holidayName = dateStatus === 'holiday' ? getHolidayNameForIso(iso) : null;

                const statusDotClass =
                  dateStatus === 'booked'
                    ? 'bg-[var(--palette-danger)]'
                    : dateStatus === 'holiday'
                      ? 'bg-[var(--palette-info)]'
                      : dateStatus === 'unavailable'
                        ? 'bg-muted/50'
                        : dateStatus === 'inquired'
                          ? 'bg-[var(--palette-booklet-cover)]'
                          : dateStatus === 'available'
                            ? 'bg-[var(--palette-success)]'
                            : '';

                const statusLabel =
                  dateStatus === 'booked'
                    ? 'Already booked'
                    : dateStatus === 'holiday'
                      ? holidayName
                        ? `Holiday — ${holidayName}`
                        : 'Holiday'
                      : dateStatus === 'unavailable'
                        ? unavailableLegendLabel === 'Closed Mon'
                          ? 'Closed Mondays'
                          : 'Not available'
                        : dateStatus === 'inquired'
                          ? 'Available — high demand'
                          : dateStatus === 'available'
                            ? 'Available'
                            : '';

                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    title={statusLabel || undefined}
                    aria-label={
                      statusLabel ? `${formatReadableDate(iso)} (${statusLabel})` : undefined
                    }
                    onClick={() => {
                      onChange(iso);
                      setOpen(false);
                    }}
                    className={`relative flex h-9 w-full flex-col items-center justify-center rounded-xl font-sans text-sm tabular-nums transition-all duration-200 ${
                      isSelected
                        ? 'bg-[var(--palette-client-button)] font-semibold text-ink shadow-sm'
                        : isBlocked
                          ? 'cursor-not-allowed bg-[var(--palette-pearl)] text-muted/55'
                          : isOutOfBounds
                            ? 'cursor-not-allowed text-muted/35'
                            : isToday
                              ? 'cursor-pointer border border-zion-accent/50 font-semibold text-accent-ink hover:bg-[var(--palette-gold-soft)]'
                              : 'cursor-pointer text-ink/85 hover:bg-[var(--palette-gold-soft)]/70 hover:text-ink'
                    }`}
                  >
                    <span className="leading-none">{day}</span>
                    {statusDotClass ? (
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 h-1.5 w-1.5 rounded-full ${statusDotClass}`}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Optional status legend */}
            {getDateStatus ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zion-accent/15 pt-2.5 font-sans text-xs text-ink/75">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[var(--palette-success)]" />
                  Available
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[var(--palette-booklet-cover)]" />
                  Inquired
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[var(--palette-danger)]" />
                  Booked
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[var(--palette-info)]" />
                  Holiday
                </span>
                {showUnavailableLegend ? (
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-muted/50" />
                    {unavailableLegendLabel}
                  </span>
                ) : null}
              </div>
            ) : null}

            {/* Quick footer */}
            <div className="mt-3 flex items-center justify-between border-t border-zion-accent/15 pt-3">
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="cursor-pointer rounded-full px-3 py-1 font-sans text-xs font-semibold text-muted transition-colors hover:bg-[var(--palette-gold-soft)]/60 hover:text-ink"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={Boolean(
                  (maxDate && todayIso > maxDate) ||
                  (minDate && todayIso < minDate) ||
                  (() => {
                    if (!getDateStatus) return false;
                    const todayStatus = getDateStatus(todayIso);
                    return (
                      todayStatus === 'booked' ||
                      todayStatus === 'holiday' ||
                      todayStatus === 'unavailable'
                    );
                  })(),
                )}
                onClick={() => {
                  onChange(todayIso);
                  setOpen(false);
                }}
                className="cursor-pointer rounded-full bg-[var(--palette-gold-soft)] px-3.5 py-1 font-sans text-xs font-semibold text-accent-ink transition-colors hover:bg-[var(--palette-client-button)] hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                Today
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
