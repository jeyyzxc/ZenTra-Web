'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import {
  evaluateConciergeDate,
  findClosestAvailableDates,
  formatReadableIsoDate,
} from '@/lib/chatbot/concierge-enhancements';
import type { ChatReplyWidget, ReceptionistAction } from '@/lib/chatbot/types';
import { PUBLIC_CALENDAR_MAX_FUTURE_YEARS } from '@/lib/public-calendar';
import { useLiveZionCalendar } from '@/components/client/useLiveZionCalendar';
import styles from './Chatbot.module.css';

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

type CalendarWidgetData = Extract<ChatReplyWidget, { type: 'calendar' }>;

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isMondayIso(iso: string): boolean {
  const date = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.getUTCDay() === 1;
}

function formatFullWeekdayDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = dt.toLocaleDateString('en-US', { weekday: 'long' });
  return `${weekday}, ${formatReadableIsoDate(iso)}`;
}

export function ChatCalendarWidget({
  data,
  disabled,
  onAction,
}: {
  data: CalendarWidgetData;
  disabled?: boolean;
  onAction?: (action: ReceptionistAction) => void;
}) {
  const isSiteVisitMode = data.mode === 'select_site_visit_date';
  const isInquiryDateMode = data.mode === 'select_inquiry_date';
  const isBookingDateMode = data.mode === 'select_booking_date';
  const isStepDateMode = isInquiryDateMode || isBookingDateMode;

  const { calendarSets, todayIso } = useLiveZionCalendar({
    initialBookedDates: data.confirmedBookedDates,
    initialInquiredDates: data.activeInquiryDates,
  });

  const [todayYear, todayMonthOneBased] = useMemo(
    () => todayIso.split('-').map(Number) as [number, number, number],
    [todayIso],
  );
  const todayMonthIndex = todayMonthOneBased - 1;
  const minYear = todayYear;
  const maxYear = todayYear + PUBLIC_CALENDAR_MAX_FUTURE_YEARS;

  const [viewYear, setViewYear] = useState(Math.min(Math.max(data.initialYear, minYear), maxYear));
  const [viewMonth, setViewMonth] = useState(data.initialMonth);
  const [pickedIso, setPickedIso] = useState<string>(
    data.selectedDate || data.highlightedDate || (isSiteVisitMode ? todayIso : ''),
  );

  const confirmedBookedSet = calendarSets.bookedDates;
  const adminUnavailableSet = calendarSets.unavailableDates;
  const activeInquirySet = useMemo(
    () => new Set<string>([...calendarSets.pendingDates, ...calendarSets.inquiredDates]),
    [calendarSets.pendingDates, calendarSets.inquiredDates],
  );

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = minYear; y <= maxYear; y += 1) years.push(y);
    return years;
  }, [minYear, maxYear]);

  const { cells, openCountInMonth } = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const list: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) list.push(null);

    let openCount = 0;
    for (let day = 1; day <= totalDays; day += 1) {
      list.push(day);
      const iso = toIsoDate(viewYear, viewMonth, day);
      if (iso >= todayIso) {
        const closedMon = isSiteVisitMode && isMondayIso(iso);
        const evalResult = evaluateConciergeDate(
          iso,
          confirmedBookedSet,
          activeInquirySet,
          adminUnavailableSet,
        );
        if (
          !closedMon &&
          (evalResult.indicator === 'available' || evalResult.indicator === 'inquired')
        ) {
          openCount += 1;
        }
      }
    }
    return { cells: list, openCountInMonth: openCount };
  }, [
    viewYear,
    viewMonth,
    todayIso,
    isSiteVisitMode,
    confirmedBookedSet,
    activeInquirySet,
    adminUnavailableSet,
  ]);

  const pickedEval = useMemo(
    () =>
      pickedIso
        ? evaluateConciergeDate(
            pickedIso,
            confirmedBookedSet,
            activeInquirySet,
            adminUnavailableSet,
          )
        : null,
    [pickedIso, confirmedBookedSet, activeInquirySet, adminUnavailableSet],
  );

  const isViewingCurrentMonth = viewYear === todayYear && viewMonth === todayMonthIndex;
  const canGoPrev = viewYear > minYear || (viewYear === minYear && viewMonth > todayMonthIndex);
  const canGoNext = viewYear < maxYear || (viewYear === maxYear && viewMonth < 11);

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

  const jumpToToday = () => {
    setViewYear(todayYear);
    setViewMonth(todayMonthIndex);
  };

  const jumpToNextOpenDate = () => {
    const startSearchIso =
      toIsoDate(viewYear, viewMonth, 1) > todayIso ? toIsoDate(viewYear, viewMonth, 1) : todayIso;
    const candidates = findClosestAvailableDates(
      startSearchIso,
      8,
      confirmedBookedSet,
      activeInquirySet,
      adminUnavailableSet,
    );
    const nextOpen = candidates.find(
      (item) => item.iso >= todayIso && (!isSiteVisitMode || !isMondayIso(item.iso)),
    );
    if (!nextOpen) return;
    const [y, m] = nextOpen.iso.split('-').map(Number);
    if (y >= minYear && y <= maxYear) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
    setPickedIso(nextOpen.iso);
  };

  const pickedIsClosedMonday = isSiteVisitMode && Boolean(pickedIso) && isMondayIso(pickedIso);
  const canConfirmPicked = Boolean(
    pickedEval &&
    pickedIso >= todayIso &&
    !pickedIsClosedMonday &&
    (pickedEval.indicator === 'available' || pickedEval.indicator === 'inquired'),
  );

  const pickedBadgeTone = pickedIsClosedMonday
    ? styles.calStatusMuted
    : pickedEval?.indicator === 'available'
      ? styles.calStatusOpen
      : pickedEval?.indicator === 'inquired'
        ? styles.calStatusInquired
        : pickedEval?.indicator === 'booked'
          ? styles.calStatusBooked
          : pickedEval?.indicator === 'holiday'
            ? styles.calStatusHoliday
            : styles.calStatusMuted;

  const pickedBadgeText = pickedIsClosedMonday
    ? 'Closed Mondays'
    : pickedEval?.indicator === 'available'
      ? 'Open'
      : pickedEval?.indicator === 'inquired'
        ? 'Open · Inquired'
        : pickedEval?.indicator === 'booked'
          ? 'Booked'
          : pickedEval?.indicator === 'holiday'
            ? 'Holiday'
            : 'Unavailable';

  return (
    <div
      className={styles.calCard}
      role="region"
      aria-label={
        isSiteVisitMode
          ? 'Zion Events Place ocular visit date calendar'
          : 'Zion Events Place interactive availability calendar'
      }
    >
      <div className={styles.widgetTopAccent} aria-hidden="true" />

      {/* Editorial Header Band */}
      <div className={styles.calHeroBand}>
        <div className={styles.calHeroTop}>
          <div className={styles.calHeroLeft}>
            {isStepDateMode ? (
              <span className={styles.widgetStepBadge}>
                {isBookingDateMode ? 'Booking · Step 4 of 5' : 'Step 5 of 5'}
              </span>
            ) : (
              <span className={styles.calHeroIcon} aria-hidden="true">
                <CalendarIcon size={14} />
              </span>
            )}
            <div className={styles.calHeroTitles}>
              <span className={styles.calTitle}>
                {isSiteVisitMode
                  ? 'Ocular Visit Date'
                  : isStepDateMode
                    ? 'Select Event Date'
                    : 'Venue Calendar'}
              </span>
              <span className={styles.calSubtitle}>
                {isSiteVisitMode ? 'Tue–Sat 10AM–6PM · Sun 2PM–6PM' : 'Select an available date'}
              </span>
            </div>
          </div>

          <span className={styles.calOpenPill} aria-live="polite">
            {openCountInMonth} open
          </span>
        </div>

        {isStepDateMode ? (
          <div className={styles.stepProgressTrack} aria-hidden="true">
            {[1, 2, 3, 4, 5].map((segment) => (
              <span
                key={segment}
                className={
                  isBookingDateMode && segment === 5
                    ? styles.stepProgressEmpty
                    : styles.stepProgressFill
                }
              />
            ))}
          </div>
        ) : null}
      </div>

      {/* Main Calendar Body */}
      <div className={styles.calBody}>
        {/* Month / Year Navigation Bar + Quick Jumps */}
        <div className={styles.calToolbar}>
          <button
            type="button"
            className={styles.calNavBtn}
            onClick={goPrevMonth}
            disabled={!canGoPrev}
            aria-label="Previous month"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>

          <div className={styles.calendarSelectGroup}>
            <div className={styles.calendarSelectWrap}>
              <label
                className={styles.srOnly}
                htmlFor={`cal-month-${data.mode}-${data.initialYear}-${data.initialMonth}`}
              >
                Select month
              </label>
              <select
                id={`cal-month-${data.mode}-${data.initialYear}-${data.initialMonth}`}
                className={styles.calSelect}
                value={viewMonth}
                onChange={(event) => setViewMonth(Number(event.target.value))}
              >
                {MONTH_NAMES.map((name, index) => (
                  <option
                    key={name}
                    value={index}
                    disabled={viewYear === minYear && index < todayMonthIndex}
                  >
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown size={13} className={styles.calendarSelectCaret} aria-hidden="true" />
            </div>

            <div className={styles.calendarSelectWrap}>
              <label
                className={styles.srOnly}
                htmlFor={`cal-year-${data.mode}-${data.initialYear}-${data.initialMonth}`}
              >
                Select year
              </label>
              <select
                id={`cal-year-${data.mode}-${data.initialYear}-${data.initialMonth}`}
                className={styles.calSelect}
                value={viewYear}
                onChange={(event) => {
                  const nextYear = Number(event.target.value);
                  setViewYear(nextYear);
                  if (nextYear === minYear && viewMonth < todayMonthIndex) {
                    setViewMonth(todayMonthIndex);
                  }
                }}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <ChevronDown size={13} className={styles.calendarSelectCaret} aria-hidden="true" />
            </div>
          </div>

          <button
            type="button"
            className={styles.calNavBtn}
            onClick={goNextMonth}
            disabled={!canGoNext}
            aria-label="Next month"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.calQuickRow}>
          <button
            type="button"
            className={styles.calQuickBtn}
            onClick={jumpToNextOpenDate}
            disabled={disabled}
          >
            <Sparkles size={12} aria-hidden="true" />
            <span>Next Open Date</span>
          </button>
          {!isViewingCurrentMonth ? (
            <button
              type="button"
              className={styles.calQuickBtn}
              onClick={jumpToToday}
              disabled={disabled}
            >
              <span>Today</span>
            </button>
          ) : null}
        </div>

        {/* Interactive Day Grid */}
        <div className={styles.calGridSurface}>
          <div className={styles.calWeekdays} aria-hidden="true">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className={styles.calDaysGrid} aria-label={`${MONTH_NAMES[viewMonth]} ${viewYear}`}>
            {cells.map((day, index) => {
              if (day === null) {
                return (
                  <span
                    key={`empty-${index}`}
                    className={styles.calendarEmpty}
                    aria-hidden="true"
                  />
                );
              }

              const iso = toIsoDate(viewYear, viewMonth, day);
              const isPast = iso < todayIso;
              const isSelected = iso === pickedIso;
              const isToday = iso === todayIso;
              const isClosedMonday = isSiteVisitMode && !isPast && isMondayIso(iso);
              const status = evaluateConciergeDate(
                iso,
                confirmedBookedSet,
                activeInquirySet,
                adminUnavailableSet,
              );
              const isBlocked =
                isPast ||
                isClosedMonday ||
                status.indicator === 'booked' ||
                status.indicator === 'holiday' ||
                status.indicator === 'admin_unavailable';

              const statusClass = isPast
                ? styles.dayPast
                : isClosedMonday
                  ? styles.dayAdminUnavailable
                  : status.indicator === 'booked'
                    ? styles.dayBooked
                    : status.indicator === 'holiday'
                      ? styles.dayHoliday
                      : status.indicator === 'admin_unavailable'
                        ? styles.dayAdminUnavailable
                        : status.indicator === 'inquired'
                          ? styles.dayInquired
                          : styles.dayAvailable;

              const dotClass = isPast
                ? ''
                : isClosedMonday
                  ? styles.dotAdminUnavailable
                  : status.indicator === 'booked'
                    ? styles.dotBooked
                    : status.indicator === 'holiday'
                      ? styles.dotHoliday
                      : status.indicator === 'admin_unavailable'
                        ? styles.dotAdminUnavailable
                        : status.indicator === 'inquired'
                          ? styles.dotInquired
                          : styles.dotAvailable;

              const tooltipText = isPast
                ? `${formatReadableIsoDate(iso)} — Past date`
                : isClosedMonday
                  ? `${formatReadableIsoDate(iso)} — Closed Mondays`
                  : `${formatReadableIsoDate(iso)} — ${status.label}`;

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={isBlocked}
                  aria-pressed={isSelected}
                  title={tooltipText}
                  aria-label={tooltipText}
                  onClick={() => setPickedIso(iso)}
                  className={[
                    styles.calDayTile,
                    statusClass,
                    isToday ? styles.dayToday : '',
                    isSelected ? styles.calDaySelected : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span className={styles.calendarDayNumber}>{day}</span>
                  {dotClass ? (
                    <span aria-hidden="true" className={`${styles.calDayDot} ${dotClass}`} />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sleek Inline Status Legend */}
        <div className={styles.calLegendStrip} aria-label="Calendar status indicators">
          <span className={styles.calLegendChip}>
            <span className={`${styles.calDayDot} ${styles.dotAvailable}`} aria-hidden="true" />
            Open
          </span>
          <span className={styles.calLegendChip}>
            <span className={`${styles.calDayDot} ${styles.dotInquired}`} aria-hidden="true" />
            Inquired
          </span>
          <span className={styles.calLegendChip}>
            <span className={`${styles.calDayDot} ${styles.dotBooked}`} aria-hidden="true" />
            Booked
          </span>
          <span className={styles.calLegendChip}>
            <span className={`${styles.calDayDot} ${styles.dotHoliday}`} aria-hidden="true" />
            Holiday
          </span>
          {isSiteVisitMode || adminUnavailableSet.size > 0 ? (
            <span className={styles.calLegendChip}>
              <span
                className={`${styles.calDayDot} ${styles.dotAdminUnavailable}`}
                aria-hidden="true"
              />
              {isSiteVisitMode ? 'Closed Mon' : 'Admin Hold'}
            </span>
          ) : null}
        </div>

        {/* Live Selection Detail & Action Footer */}
        {pickedEval ? (
          <div className={styles.calSelectionCard}>
            <div className={styles.calSelectionHeader}>
              <span className={styles.calSelectionDate}>{formatFullWeekdayDate(pickedIso)}</span>
              <span className={`${styles.calStatusPill} ${pickedBadgeTone}`}>
                {pickedBadgeText}
              </span>
            </div>
            <p className={styles.calSelectionNote}>
              {pickedIsClosedMonday ? 'Closed Mondays.' : pickedEval.label}
            </p>

            {canConfirmPicked ? (
              data.mode === 'browse' ? (
                <div className={styles.calBrowseActions}>
                  <button
                    type="button"
                    className={styles.widgetPrimaryBtn}
                    disabled={disabled || !onAction}
                    onClick={() =>
                      onAction?.({
                        type: 'start_direct_booking',
                        label: `Book ${pickedEval.readable}`,
                        value: pickedIso,
                      })
                    }
                  >
                    <CalendarCheck size={14} aria-hidden="true" />
                    <span>Book Date</span>
                  </button>
                  <button
                    type="button"
                    className={styles.widgetSecondaryBtn}
                    disabled={disabled || !onAction}
                    onClick={() =>
                      onAction?.({
                        type: 'start_inquiry',
                        label: `Inquire for ${pickedEval.readable}`,
                        value: pickedIso,
                      })
                    }
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>Inquire Date</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className={styles.widgetPrimaryBtn}
                  disabled={disabled || !onAction}
                  onClick={() => {
                    if (!onAction) return;
                    if (isSiteVisitMode) {
                      onAction({
                        type: 'select_site_visit_date',
                        label: `Arrange ocular visit on ${pickedEval.readable}`,
                        value: pickedIso,
                      });
                    } else {
                      onAction({
                        type: 'select_event_date',
                        label: `Select ${pickedEval.readable}`,
                        value: pickedIso,
                      });
                    }
                  }}
                >
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>
                    {isSiteVisitMode ? 'Confirm Ocular Visit Date' : 'Confirm Event Date'}
                  </span>
                </button>
              )
            ) : null}
          </div>
        ) : (
          <p className={styles.widgetHint}>Select an available date above.</p>
        )}

        {data.canGoBack ? (
          <div className={styles.widgetFooterRow}>
            <button
              type="button"
              className={styles.widgetBackBtn}
              disabled={disabled || !onAction}
              onClick={() =>
                onAction?.({
                  type: 'previous_inquiry_step',
                  label: 'Back to previous step',
                  value: isSiteVisitMode ? 'site_visit_date' : 'date',
                })
              }
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
