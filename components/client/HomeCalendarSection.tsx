'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  CalendarOff,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lock,
  RefreshCcw,
  X,
} from 'lucide-react';
import {
  buildPublicCalendarMonth,
  CALENDAR_MONTH_NAMES,
  CALENDAR_WEEKDAYS_SHORT,
  formatCalendarDateFull,
  PUBLIC_CALENDAR_MAX_FUTURE_YEARS,
  type PublicCalendarDayInsight,
} from '@/lib/public-calendar';
import { useLiveZionCalendar } from './useLiveZionCalendar';
import styles from './HomeCalendarSection.module.css';

type IndicatorFilterKey = 'available' | 'pending' | 'booked' | 'holiday' | 'unavailable';

interface BookingRoadmapStep {
  readonly number: string;
  readonly title: string;
  readonly summary: string;
  readonly details: readonly string[];
}

const MONTH_SHORT_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const BOOKING_ROADMAP_STEPS: readonly BookingRoadmapStep[] = [
  {
    number: '01',
    title: 'Check Availability & Choose Your Path',
    summary:
      'Review open dates on the live calendar, then start an Event Booking, Ocular Visit, or Event Inquiry on Book Now.',
    details: [
      'Available for Weddings, Debuts, Birthdays, Christenings, Christmas Parties, Gender Reveals, and Venue Only rentals.',
      'Optional ocular visits run Tue–Sat (10 AM–6 PM) and Sun (2–6 PM), strictly by appointment; closed Mondays for maintenance.',
    ],
  },
  {
    number: '02',
    title: 'Set Event Details & Guest Scale',
    summary:
      'Choose your occasion, preferred theme or Venue Only setup, estimated guest count, open date, and budget range.',
    details: [
      'Pick Modern, Classic, Enchanted, or Glamorous styling for full packages, or exclusive hall and garden rental for Venue Only.',
      'Intimate Wedding runs Mon–Thu; Venue Only applies fixed Non-Peak (₱99,000) or Peak Feb/Jun/Dec (₱115,000) seasonal rates.',
    ],
  },
  {
    number: '03',
    title: 'Select Package & Add-Ons',
    summary:
      'Compare matched Zion packages for your specific event with upfront rates and inclusions—or send a custom inquiry.',
    details: [
      'Covers every official tier across Weddings, Debuts, Birthdays, Christenings, Christmas Parties, Gender Reveals, and Venue Only.',
      'Add approved upgrades such as LED wall, catering, styling, photo/video, outside food carts, or accredited suppliers.',
    ],
  },
  {
    number: '04',
    title: 'Submit Reservation & Downpayment',
    summary:
      'Enter your contact details, settle the required downpayment, and upload your receipt for admin payment verification.',
    details: [
      'Required downpayment: 30% for all-in event packages; 50% for Venue Only rentals.',
      'Pay via GCash, BPI, or BDO (InstaPay QR), Maya, GoTyme, Metrobank, UnionBank, or On-Hand Cash at Zion Admin (PNG/JPG/WebP proof, max 4 MB).',
    ],
  },
  {
    number: '05',
    title: 'Confirmation, Final Balance & Event Day',
    summary:
      'Our admin verifies your receipt and locks your exclusive date—then settle remaining balances ahead of your event.',
    details: [
      'Settle 50% of the remaining balance 60 days before the event; complete full payment, final headcount, and ₱5,000 refundable security deposit 14 days prior.',
      'One exclusive event per day with strict 10:00 PM check-out; security deposit refunds within 2–48 hours after post-event inspection.',
    ],
  },
] as const;

const INDICATOR_ITEMS: readonly {
  readonly key: IndicatorFilterKey;
  readonly label: string;
  readonly description: string;
  readonly isBlocked: boolean;
}[] = [
  {
    key: 'available',
    label: 'Available',
    description: 'Open for exclusive full-day booking',
    isBlocked: false,
  },
  {
    key: 'pending',
    label: 'Inquired',
    description: 'Active inquiry — still open to book until confirmed',
    isBlocked: false,
  },
  {
    key: 'booked',
    label: 'Booked',
    description: 'Already reserved — unavailable',
    isBlocked: true,
  },
  {
    key: 'holiday',
    label: 'Holiday',
    description: 'Philippine public or special holiday — unavailable',
    isBlocked: true,
  },
  {
    key: 'unavailable',
    label: 'Admin Hold',
    description: 'Venue maintenance or administrative hold — unavailable',
    isBlocked: true,
  },
] as const;

function buildIndicatorSummary(
  key: IndicatorFilterKey,
  monthName: string,
  year: number,
  matchingDays: readonly PublicCalendarDayInsight[],
): string {
  const count = matchingDays.length;
  const meta = INDICATOR_ITEMS.find((item) => item.key === key);
  const label = meta?.label ?? 'Status';

  if (count === 0) {
    return `No ${label.toLowerCase()} dates in ${monthName} ${year}.`;
  }

  if (key === 'holiday') {
    const listed = matchingDays
      .slice(0, 4)
      .map((day) => `${monthName.slice(0, 3)} ${day.day} (${day.holidayName ?? 'Holiday'})`)
      .join(', ');
    const overflow = count > 4 ? ` +${count - 4} more` : '';
    return `${count} ${count === 1 ? 'holiday' : 'holidays'} in ${monthName} ${year}: ${listed}${overflow}.`;
  }

  if (key === 'available') {
    return `${count} open ${count === 1 ? 'date' : 'dates'} available to book in ${monthName} ${year}.`;
  }

  if (key === 'pending') {
    const listed = matchingDays
      .slice(0, 5)
      .map((day) => `${monthName.slice(0, 3)} ${day.day}`)
      .join(', ');
    const overflow = count > 5 ? ` +${count - 5} more` : '';
    return `${count} inquired ${count === 1 ? 'date' : 'dates'} (${listed}${overflow}) — still open until confirmed.`;
  }

  const listed = matchingDays
    .slice(0, 5)
    .map((day) => `${monthName.slice(0, 3)} ${day.day}`)
    .join(', ');
  const overflow = count > 5 ? ` +${count - 5} more` : '';
  return `${count} ${label.toLowerCase()} ${count === 1 ? 'date' : 'dates'} in ${monthName} ${year}: ${listed}${overflow} (unavailable).`;
}

export default function HomeCalendarSection() {
  const headingId = useId();
  const monthMenuId = useId();
  const yearMenuId = useId();

  const navBarRef = useRef<HTMLDivElement | null>(null);
  const monthTriggerRef = useRef<HTMLButtonElement | null>(null);
  const yearTriggerRef = useRef<HTMLButtonElement | null>(null);

  const { snapshot, todayIso, isLoading, errorMessage, retry } = useLiveZionCalendar();

  const [initialYear, initialMonth] = useMemo(
    () => todayIso.split('-').map(Number) as [number, number, number],
    [todayIso],
  );

  const minYear = initialYear;
  const maxYear = initialYear + PUBLIC_CALENDAR_MAX_FUTURE_YEARS;

  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth); // 1..12
  const [openPicker, setOpenPicker] = useState<'month' | 'year' | null>(null);
  const [activeIndicator, setActiveIndicator] = useState<IndicatorFilterKey | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState(0);

  // Close custom Month/Year popover on outside click or Escape key
  useEffect(() => {
    if (!openPicker) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (navBarRef.current && !navBarRef.current.contains(event.target as Node)) {
        setOpenPicker(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const returningTrigger =
          openPicker === 'month' ? monthTriggerRef.current : yearTriggerRef.current;
        setOpenPicker(null);
        returningTrigger?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPicker]);

  const activeSnapshot = useMemo(
    () => (snapshot ? { ...snapshot, year: viewYear, month: viewMonth } : null),
    [snapshot, viewYear, viewMonth],
  );

  const monthSummary = useMemo(
    () => (activeSnapshot ? buildPublicCalendarMonth(activeSnapshot, 'best') : null),
    [activeSnapshot],
  );

  const indicatorCounts = useMemo<Record<IndicatorFilterKey, number>>(
    () => ({
      available: monthSummary?.openCount ?? 0,
      pending: monthSummary?.pendingCount ?? 0,
      booked: monthSummary?.bookedCount ?? 0,
      holiday: monthSummary?.holidayCount ?? 0,
      unavailable: monthSummary?.unavailableCount ?? 0,
    }),
    [monthSummary],
  );

  const highlightedDays = useMemo(() => {
    if (!activeIndicator || !monthSummary) return [];
    return monthSummary.days.filter((day) => day.status === activeIndicator);
  }, [activeIndicator, monthSummary]);

  const canGoPrev = viewYear > minYear || (viewYear === minYear && viewMonth > initialMonth);
  const canGoNext = viewYear < maxYear || (viewYear === maxYear && viewMonth < 12);

  const goPrevMonth = () => {
    if (!canGoPrev) return;
    setOpenPicker(null);
    if (viewMonth === 1) {
      setViewYear((year) => year - 1);
      setViewMonth(12);
    } else {
      setViewMonth((month) => month - 1);
    }
  };

  const goNextMonth = () => {
    if (!canGoNext) return;
    setOpenPicker(null);
    if (viewMonth === 12) {
      setViewYear((year) => year + 1);
      setViewMonth(1);
    } else {
      setViewMonth((month) => month + 1);
    }
  };

  const handleSelectMonth = (monthNumber: number) => {
    if (viewYear === minYear && monthNumber < initialMonth) return;
    setViewMonth(monthNumber);
    setOpenPicker(null);
  };

  const handleSelectYear = (nextYear: number) => {
    if (nextYear < minYear || nextYear > maxYear) return;
    setViewYear(nextYear);
    if (nextYear === minYear && viewMonth < initialMonth) {
      setViewMonth(initialMonth);
    }
    setOpenPicker(null);
  };

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = minYear; y <= maxYear; y += 1) years.push(y);
    return years;
  }, [minYear, maxYear]);

  const totalSteps = BOOKING_ROADMAP_STEPS.length;

  return (
    <section
      id="zion-calendar"
      aria-labelledby={headingId}
      className="w-full scroll-mt-24 border-t border-neutral-900/10 bg-transparent px-4 py-10 md:px-12 md:py-12"
    >
      <div className="mx-auto max-w-6xl">
        {/* Editorial Heading & Sub-Text matching Our Event Featured / FAQ / Contact Us */}
        <div className="mb-8 flex w-full flex-col items-center overflow-hidden">
          <div
            className="group relative flex w-full min-w-0 cursor-default items-center justify-center gap-3 md:gap-6"
            data-motion="decorative"
          >
            <div className="h-[1.5px] min-w-0 flex-1 bg-gradient-to-r from-transparent to-[var(--palette-client-section)]/75 opacity-70 transition-all duration-700 ease-out group-hover:to-[var(--palette-client-section)] group-hover:opacity-100 motion-reduce:transition-none md:max-w-20 md:group-hover:max-w-40" />

            <h2
              id={headingId}
              className="shrink-0 text-center font-serif text-[1.05rem] font-normal uppercase tracking-[0.08em] text-ink transition-all duration-700 ease-out group-hover:text-[var(--palette-client-section)] group-hover:drop-shadow-[0_1px_1px_color-mix(in_srgb,var(--palette-ink)_22%,transparent)] motion-reduce:transition-none min-[360px]:text-xl min-[360px]:tracking-[0.1em] md:text-4xl md:tracking-[0.14em] md:group-hover:tracking-[0.17em]"
            >
              ZION CALENDAR
            </h2>

            <div className="h-[1.5px] min-w-0 flex-1 bg-gradient-to-l from-transparent to-[var(--palette-client-section)]/75 opacity-70 transition-all duration-700 ease-out group-hover:to-[var(--palette-client-section)] group-hover:opacity-100 motion-reduce:transition-none md:max-w-20 md:group-hover:max-w-40" />
          </div>
          <p className="mt-2 text-center font-sans text-base text-muted md:text-lg">
            Check live venue availability and follow our simple steps to book your event.
          </p>
        </div>

        {/* Unified Container: Left Live Calendar | Right Interactive Start-to-End Booking Guide */}
        <div className={styles.shell}>
          <div className={styles.layoutGrid}>
            {/* Left Pane: Clean Live Availability Calendar */}
            <div className={styles.calendarPane}>
              {/* Single Unified Control Capsule: [ < | Month ▾ · Year ▾ | > ] */}
              <div className={styles.headerArea}>
                <div ref={navBarRef} className={styles.unifiedControlBar}>
                  <button
                    type="button"
                    className={styles.navBtn}
                    onClick={goPrevMonth}
                    disabled={!canGoPrev}
                    aria-label="Previous month"
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                  </button>

                  <span className={styles.controlDivider} aria-hidden="true" />

                  <div className={styles.centerPickers}>
                    {/* Custom Modern Minimalist Month Picker */}
                    <button
                      ref={monthTriggerRef}
                      type="button"
                      className={`${styles.pickerTrigger} ${styles.monthTrigger} ${
                        openPicker === 'month' ? styles.pickerTriggerOpen : ''
                      }`}
                      aria-haspopup="listbox"
                      aria-expanded={openPicker === 'month'}
                      aria-controls={openPicker === 'month' ? monthMenuId : undefined}
                      aria-label={`Month: ${CALENDAR_MONTH_NAMES[viewMonth - 1]}`}
                      onClick={() =>
                        setOpenPicker((current) => (current === 'month' ? null : 'month'))
                      }
                    >
                      <span className={styles.monthTriggerText}>
                        {CALENDAR_MONTH_NAMES[viewMonth - 1]}
                      </span>
                      <ChevronDown
                        size={14}
                        className={`${styles.triggerCaret} ${
                          openPicker === 'month' ? styles.triggerCaretOpen : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <span className={styles.pickerSeparator} aria-hidden="true" />

                    {/* Custom Modern Minimalist Year Picker */}
                    <button
                      ref={yearTriggerRef}
                      type="button"
                      className={`${styles.pickerTrigger} ${styles.yearTrigger} ${
                        openPicker === 'year' ? styles.pickerTriggerOpen : ''
                      }`}
                      aria-haspopup="listbox"
                      aria-expanded={openPicker === 'year'}
                      aria-controls={openPicker === 'year' ? yearMenuId : undefined}
                      aria-label={`Year: ${viewYear}`}
                      onClick={() =>
                        setOpenPicker((current) => (current === 'year' ? null : 'year'))
                      }
                    >
                      <span className={styles.yearTriggerText}>{viewYear}</span>
                      <ChevronDown
                        size={14}
                        className={`${styles.triggerCaret} ${
                          openPicker === 'year' ? styles.triggerCaretOpen : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <span className={styles.controlDivider} aria-hidden="true" />

                  <button
                    type="button"
                    className={styles.navBtn}
                    onClick={goNextMonth}
                    disabled={!canGoNext}
                    aria-label="Next month"
                  >
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>

                  {/* Month Dropdown Popover */}
                  {openPicker === 'month' ? (
                    <div
                      id={monthMenuId}
                      role="listbox"
                      aria-label={`Choose month in ${viewYear}`}
                      className={styles.monthPopover}
                    >
                      <div className={styles.popoverHeader}>
                        <span className={styles.popoverTitle}>Select Month</span>
                        <span className={styles.popoverMeta}>{viewYear}</span>
                      </div>
                      <div className={styles.monthGrid}>
                        {CALENDAR_MONTH_NAMES.map((fullName, idx) => {
                          const monthNumber = idx + 1;
                          const isDisabled = viewYear === minYear && monthNumber < initialMonth;
                          const isSelected = monthNumber === viewMonth;
                          return (
                            <button
                              key={fullName}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              disabled={isDisabled}
                              title={isDisabled ? `${fullName} ${viewYear} (Past)` : fullName}
                              onClick={() => handleSelectMonth(monthNumber)}
                              className={[
                                styles.monthOption,
                                isSelected ? styles.optionActive : '',
                                isDisabled ? styles.optionDisabled : '',
                              ]
                                .filter(Boolean)
                                .join(' ')}
                            >
                              <span className={styles.monthOptionShort}>
                                {MONTH_SHORT_LABELS[idx]}
                              </span>
                              <span className={styles.monthOptionFull}>{fullName}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* Year Dropdown Popover */}
                  {openPicker === 'year' ? (
                    <div
                      id={yearMenuId}
                      role="listbox"
                      aria-label="Choose year"
                      className={styles.yearPopover}
                    >
                      <div className={styles.popoverHeader}>
                        <span className={styles.popoverTitle}>Select Year</span>
                        <span className={styles.popoverMeta}>
                          {minYear}–{maxYear}
                        </span>
                      </div>
                      <div className={styles.yearList}>
                        {yearOptions.map((yearOption) => {
                          const isSelected = yearOption === viewYear;
                          return (
                            <button
                              key={yearOption}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => handleSelectYear(yearOption)}
                              className={[styles.yearOption, isSelected ? styles.optionActive : '']
                                .filter(Boolean)
                                .join(' ')}
                            >
                              <span className={styles.yearOptionValue}>{yearOption}</span>
                              {yearOption === minYear ? (
                                <span className={styles.yearTag}>Current</span>
                              ) : isSelected ? (
                                <Check size={14} aria-hidden="true" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              {errorMessage ? (
                <div role="alert" className={styles.alertRow}>
                  <span className={styles.alertMessage}>
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{errorMessage}</span>
                  </span>
                  <button type="button" className={styles.retryBtn} onClick={retry}>
                    <RefreshCcw size={13} aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : null}

              {/* Calendar Grid */}
              <div className={styles.gridSurface} aria-busy={isLoading}>
                <div className={styles.weekdayRow} aria-hidden="true">
                  {CALENDAR_WEEKDAYS_SHORT.map((day) => (
                    <span key={day} className={styles.weekdayLabel}>
                      {day}
                    </span>
                  ))}
                </div>

                {isLoading && !monthSummary ? (
                  <div className={styles.skeletonGrid} aria-label="Loading Zion calendar">
                    {Array.from({ length: 35 }, (_, idx) => (
                      <span key={idx} className={styles.skeletonCell} aria-hidden="true" />
                    ))}
                  </div>
                ) : monthSummary ? (
                  <div
                    className={styles.daysGrid}
                    aria-label={`${monthSummary.monthName} ${monthSummary.year} Zion calendar`}
                  >
                    {Array.from({ length: monthSummary.leadingBlanks }, (_, idx) => (
                      <span key={`blank-${idx}`} className={styles.emptyCell} aria-hidden="true" />
                    ))}

                    {monthSummary.days.map((cell) => {
                      const isPast = cell.status === 'past';
                      const isBooked = cell.status === 'booked';
                      const isHoliday = cell.status === 'holiday';
                      const isAdminBlocked = cell.status === 'unavailable';
                      const isUnavailable = isBooked || isHoliday || isAdminBlocked;

                      const isFiltered = activeIndicator !== null;
                      const isSpotlight = isFiltered && cell.status === activeIndicator;
                      const isDimmed = isFiltered && !isSpotlight;

                      const toneClass = isPast
                        ? styles.dayPast
                        : isUnavailable
                          ? styles.dayUnavailable
                          : cell.status === 'pending'
                            ? styles.dayInquired
                            : styles.dayAvailable;

                      const labelText = isPast
                        ? `${formatCalendarDateFull(cell.iso)} — Past`
                        : isBooked
                          ? `${formatCalendarDateFull(cell.iso)} — Booked (Unavailable)`
                          : isHoliday
                            ? `${formatCalendarDateFull(cell.iso)} — ${cell.holidayName ?? 'Holiday'} (Unavailable)`
                            : isAdminBlocked
                              ? `${formatCalendarDateFull(cell.iso)} — Admin Hold (Unavailable)`
                              : cell.status === 'pending'
                                ? `${formatCalendarDateFull(cell.iso)} — Inquired (Open)`
                                : `${formatCalendarDateFull(cell.iso)} — Available`;

                      return (
                        <div
                          key={cell.iso}
                          title={labelText}
                          aria-disabled={isPast || isUnavailable ? true : undefined}
                          className={[
                            styles.dayCell,
                            toneClass,
                            cell.isToday && !isUnavailable ? styles.dayToday : '',
                            isSpotlight ? styles.daySpotlight : '',
                            isDimmed ? styles.dayDimmed : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          <span className={styles.dayNumber} aria-hidden="true">
                            {cell.day}
                          </span>
                          <span className="sr-only">{labelText}</span>

                          {!isPast ? (
                            <span className={styles.cellIndicator} aria-hidden="true">
                              {isBooked ? (
                                <Ban size={11} className={styles.cellBlockedIcon} />
                              ) : isHoliday ? (
                                <CalendarOff size={11} className={styles.cellBlockedIcon} />
                              ) : isAdminBlocked ? (
                                <Lock size={11} className={styles.cellBlockedIcon} />
                              ) : cell.status === 'pending' ? (
                                <span className={`${styles.dot} ${styles.dotInquired}`} />
                              ) : (
                                <span className={`${styles.dot} ${styles.dotAvailable}`} />
                              )}
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              {/* Interactive Modern Indicator Legend */}
              <div className={styles.indicatorSection}>
                <div
                  className={styles.indicatorBar}
                  role="group"
                  aria-label="Filter calendar by status indicator"
                >
                  {INDICATOR_ITEMS.map((item) => {
                    const isActive = activeIndicator === item.key;
                    const count = indicatorCounts[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        aria-pressed={isActive}
                        title={item.description}
                        onClick={() =>
                          setActiveIndicator((current) => (current === item.key ? null : item.key))
                        }
                        className={[
                          styles.indicatorPill,
                          item.isBlocked ? styles.indicatorPillMuted : '',
                          isActive ? styles.indicatorPillActive : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <span className={styles.indicatorGlyph} aria-hidden="true">
                          {item.key === 'available' ? (
                            <span className={`${styles.dot} ${styles.dotAvailable}`} />
                          ) : item.key === 'pending' ? (
                            <span className={`${styles.dot} ${styles.dotInquired}`} />
                          ) : item.key === 'booked' ? (
                            <Ban size={12} />
                          ) : item.key === 'holiday' ? (
                            <CalendarOff size={12} />
                          ) : (
                            <Lock size={12} />
                          )}
                        </span>
                        <span className={styles.indicatorText}>{item.label}</span>
                        {monthSummary ? (
                          <span className={styles.indicatorCount}>{count}</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {activeIndicator && monthSummary ? (
                  <div className={styles.indicatorSummaryBar} aria-live="polite">
                    <span className={styles.indicatorSummaryText}>
                      {buildIndicatorSummary(
                        activeIndicator,
                        monthSummary.monthName,
                        monthSummary.year,
                        highlightedDays,
                      )}
                    </span>
                    <button
                      type="button"
                      className={styles.clearFilterBtn}
                      onClick={() => setActiveIndicator(null)}
                      aria-label="Clear status highlight"
                    >
                      <X size={13} aria-hidden="true" />
                      <span>Clear</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Right Pane: Interactive Start-to-End Booking Guide Map */}
            <div className={styles.guidePane} aria-label="Step-by-step booking guide">
              <div className={styles.guideHeader}>
                <h3 className={styles.guideTitle}>Booking Guide</h3>
                <span className={styles.stepCounter} aria-live="polite">
                  Step {activeStepIndex + 1} of {totalSteps}
                </span>
              </div>

              <ol className={styles.roadmapList}>
                {BOOKING_ROADMAP_STEPS.map((step, index) => {
                  const isActive = index === activeStepIndex;
                  const isCompleted = index < activeStepIndex;
                  const isLast = index === totalSteps - 1;
                  const panelId = `booking-guide-step-${step.number}`;

                  return (
                    <li
                      key={step.number}
                      className={[
                        styles.roadmapItem,
                        isActive ? styles.roadmapItemActive : '',
                        isCompleted ? styles.roadmapItemCompleted : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {!isLast ? (
                        <span
                          aria-hidden="true"
                          className={`${styles.roadmapRail} ${
                            isCompleted ? styles.roadmapRailCompleted : ''
                          }`}
                        />
                      ) : null}

                      <button
                        type="button"
                        className={styles.roadmapTrigger}
                        aria-expanded={isActive}
                        aria-controls={panelId}
                        aria-current={isActive ? 'step' : undefined}
                        onClick={() => setActiveStepIndex(index)}
                      >
                        <span
                          aria-hidden="true"
                          className={[
                            styles.stepNode,
                            isActive ? styles.stepNodeActive : '',
                            isCompleted ? styles.stepNodeCompleted : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          {isCompleted ? <Check size={14} strokeWidth={2.4} /> : step.number}
                        </span>

                        <span className={styles.stepLabelGroup}>
                          <span className={styles.stepTitle}>{step.title}</span>
                          {!isActive ? (
                            <span className={styles.stepPreview}>{step.summary}</span>
                          ) : null}
                        </span>
                      </button>

                      {isActive ? (
                        <div id={panelId} className={styles.stepPanel}>
                          <p className={styles.stepSummary}>{step.summary}</p>
                          <ul className={styles.stepBullets}>
                            {step.details.map((line) => (
                              <li key={line} className={styles.stepBullet}>
                                {line}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ol>

              <div className={styles.guideFooter}>
                <span className={styles.guideHint}>Select any step above to view details.</span>

                <Link href="/booking" className={styles.bookAction}>
                  <span>Book Now</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
