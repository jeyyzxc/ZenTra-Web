'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { evaluateConciergeDate, formatReadableIsoDate } from '@/lib/chatbot/concierge-enhancements';
import type { ChatReplyWidget, ReceptionistAction } from '@/lib/chatbot/types';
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
  const today = useMemo(() => new Date(), []);
  const todayIso = useMemo(
    () => toIsoDate(today.getFullYear(), today.getMonth(), today.getDate()),
    [today],
  );
  const minYear = today.getFullYear();
  const maxYear = today.getFullYear() + 2;

  const [viewYear, setViewYear] = useState(Math.min(Math.max(data.initialYear, minYear), maxYear));
  const [viewMonth, setViewMonth] = useState(data.initialMonth);
  const [pickedIso, setPickedIso] = useState<string>(
    data.selectedDate || data.highlightedDate || '',
  );

  const confirmedBookedSet = useMemo(
    () => new Set(data.confirmedBookedDates),
    [data.confirmedBookedDates],
  );
  const activeInquirySet = useMemo(
    () => new Set(data.activeInquiryDates),
    [data.activeInquiryDates],
  );

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = minYear; y <= maxYear; y += 1) years.push(y);
    return years;
  }, [minYear, maxYear]);

  const cells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const list: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) list.push(null);
    for (let day = 1; day <= totalDays; day += 1) list.push(day);
    return list;
  }, [viewYear, viewMonth]);

  const pickedEval = useMemo(
    () =>
      pickedIso ? evaluateConciergeDate(pickedIso, confirmedBookedSet, activeInquirySet) : null,
    [pickedIso, confirmedBookedSet, activeInquirySet],
  );

  const canGoPrev = viewYear > minYear || (viewYear === minYear && viewMonth > today.getMonth());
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

  const pickedIsClosedMonday = isSiteVisitMode && Boolean(pickedIso) && isMondayIso(pickedIso);
  const canConfirmPicked = Boolean(
    pickedEval &&
    pickedIso >= todayIso &&
    !pickedIsClosedMonday &&
    (pickedEval.indicator === 'available' || pickedEval.indicator === 'inquired'),
  );

  return (
    <div
      className={styles.widgetCard}
      role="region"
      aria-label={
        isSiteVisitMode
          ? 'Zion Events Place site visit date calendar'
          : 'Zion Events Place interactive availability calendar'
      }
    >
      <div className={styles.widgetTopAccent} aria-hidden="true" />

      <div className={styles.widgetInner}>
        {data.mode === 'select_inquiry_date' ? (
          <div className={styles.stepProgressBlock}>
            <div className={styles.widgetHeaderRow}>
              <span className={styles.widgetStepBadge}>Step 5 of 5</span>
              <span className={styles.widgetTitle}>Event Date</span>
            </div>
            <div className={styles.stepProgressTrack} aria-hidden="true">
              {[1, 2, 3, 4, 5].map((segment) => (
                <span key={segment} className={styles.stepProgressFill} />
              ))}
            </div>
          </div>
        ) : isSiteVisitMode ? (
          <div className={styles.calendarHeadingRow}>
            <span className={styles.widgetIconBadge} aria-hidden="true">
              <CalendarIcon size={15} />
            </span>
            <div className={styles.showcaseHeadingText}>
              <span className={styles.widgetTitle}>Site Visit Date</span>
              <span className={styles.widgetSub}>
                Tue–Sat 10AM–6PM · Sun 2PM–6PM · Closed Mondays
              </span>
            </div>
          </div>
        ) : (
          <div className={styles.calendarHeadingRow}>
            <span className={styles.widgetIconBadge} aria-hidden="true">
              <CalendarIcon size={15} />
            </span>
            <div className={styles.showcaseHeadingText}>
              <span className={styles.widgetTitle}>Event Date Calendar</span>
              <span className={styles.widgetSub}>One exclusive event per day</span>
            </div>
          </div>
        )}

        <div className={styles.calendarNavBar}>
          <button
            type="button"
            className={styles.calendarNavBtn}
            onClick={goPrevMonth}
            disabled={!canGoPrev}
            aria-label="Previous month"
          >
            <ChevronLeft size={18} aria-hidden="true" />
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
                className={styles.calendarSelect}
                value={viewMonth}
                onChange={(event) => setViewMonth(Number(event.target.value))}
              >
                {MONTH_NAMES.map((name, index) => (
                  <option
                    key={name}
                    value={index}
                    disabled={viewYear === minYear && index < today.getMonth()}
                  >
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className={styles.calendarSelectCaret} aria-hidden="true" />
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
                className={styles.calendarSelect}
                value={viewYear}
                onChange={(event) => {
                  const nextYear = Number(event.target.value);
                  setViewYear(nextYear);
                  if (nextYear === minYear && viewMonth < today.getMonth()) {
                    setViewMonth(today.getMonth());
                  }
                }}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className={styles.calendarSelectCaret} aria-hidden="true" />
            </div>
          </div>

          <button
            type="button"
            className={styles.calendarNavBtn}
            onClick={goNextMonth}
            disabled={!canGoNext}
            aria-label="Next month"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.calendarSurface}>
          <div className={styles.calendarWeekdays} aria-hidden="true">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div
            className={styles.calendarGrid}
            role="grid"
            aria-label={`${MONTH_NAMES[viewMonth]} ${viewYear}`}
          >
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
              const status = evaluateConciergeDate(iso, confirmedBookedSet, activeInquirySet);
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
                  ? `${formatReadableIsoDate(iso)} — Closed Mondays for venue maintenance`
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
                    styles.calendarDay,
                    statusClass,
                    isToday ? styles.dayToday : '',
                    isSelected ? styles.daySelected : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span className={styles.calendarDayNumber}>{day}</span>
                  {dotClass ? (
                    <span aria-hidden="true" className={`${styles.calendarDot} ${dotClass}`} />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.calendarLegend} aria-label="Calendar status indicators">
          <span className={styles.legendItem}>
            <span className={`${styles.calendarDot} ${styles.dotAvailable}`} aria-hidden="true" />
            Available
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.calendarDot} ${styles.dotInquired}`} aria-hidden="true" />
            Inquired
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.calendarDot} ${styles.dotBooked}`} aria-hidden="true" />
            Booked / Event
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.calendarDot} ${styles.dotHoliday}`} aria-hidden="true" />
            Holiday
          </span>
          <span className={styles.legendItem}>
            <span
              className={`${styles.calendarDot} ${styles.dotAdminUnavailable}`}
              aria-hidden="true"
            />
            {isSiteVisitMode ? 'Closed / Hold' : 'Admin Hold'}
          </span>
        </div>

        {pickedEval ? (
          <div className={styles.calendarSelectionBar}>
            <div className={styles.calendarSelectionInfo}>
              <span className={styles.calendarSelectionDate}>{pickedEval.readable}</span>
              <span className={styles.calendarSelectionStatus}>
                {pickedIsClosedMonday
                  ? 'Closed on Mondays for weekly venue maintenance.'
                  : pickedEval.label}
              </span>
            </div>
            {canConfirmPicked ? (
              <button
                type="button"
                className={styles.widgetPrimaryBtn}
                disabled={disabled || !onAction}
                onClick={() => {
                  if (!onAction) return;
                  if (isSiteVisitMode) {
                    onAction({
                      type: 'select_site_visit_date',
                      label: `Arrange site visit on ${pickedEval.readable}`,
                      value: pickedIso,
                    });
                  } else if (data.mode === 'select_inquiry_date') {
                    onAction({
                      type: 'select_event_date',
                      label: `Select ${pickedEval.readable}`,
                      value: pickedIso,
                    });
                  } else {
                    onAction({
                      type: 'start_inquiry',
                      label: `Inquire for ${pickedEval.readable}`,
                      value: pickedIso,
                    });
                  }
                }}
              >
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>
                  {isSiteVisitMode
                    ? 'Confirm Site Visit Date'
                    : data.mode === 'select_inquiry_date'
                      ? 'Confirm Event Date'
                      : 'Inquire for This Date'}
                </span>
              </button>
            ) : null}
          </div>
        ) : (
          <p className={styles.widgetHint}>
            {isSiteVisitMode
              ? 'Tap an open Tuesday–Sunday date above to schedule your site visit.'
              : 'Tap any available or inquired date above to continue.'}
          </p>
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
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
