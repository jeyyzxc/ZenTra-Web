'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AtSign,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Mail,
  Minus,
  Phone,
  Plus,
  User,
  Users,
} from 'lucide-react';
import { BOOKING_GUEST_PRESETS } from '@/lib/booking/booking-constants';
import {
  COUNTRY_CODES,
  formatPhoneForCountry,
  formatReadableDate,
  getGuestScaleLabel,
  getPhoneRule,
  validateEmail,
  validateFacebookAccount,
  validateFullName,
  validatePhone,
} from '@/lib/booking/booking-helpers';
import { evaluateConciergeDate } from '@/lib/chatbot/concierge-enhancements';
import { PUBLIC_CALENDAR_MAX_FUTURE_YEARS } from '@/lib/public-calendar';
import { useLiveZionCalendar } from '@/components/client/useLiveZionCalendar';
import styles from './Chatbot.module.css';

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

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

export function scrollChatLogToWidget(element: HTMLElement | null): void {
  if (!element) return;
  const scroller = element.closest('[role="log"]') as HTMLElement | null;
  if (!scroller) return;
  const scrollerRect = scroller.getBoundingClientRect();
  const elRect = element.getBoundingClientRect();
  const targetTop = scroller.scrollTop + (elRect.top - scrollerRect.top) - 12;
  scroller.scrollTop = Math.max(0, targetTop);
}

export function splitPhoneForCountry(rawPhone?: string): {
  countryCode: string;
  phone: string;
} {
  const raw = (rawPhone ?? '').trim();
  if (!raw) {
    return { countryCode: '+63', phone: '' };
  }
  const normalized = raw.replace(/[\s()-]/g, '');
  const sortedCodes = [...COUNTRY_CODES]
    .map((entry) => entry.value)
    .sort((a, b) => b.length - a.length);

  for (const code of sortedCodes) {
    if (normalized.startsWith(code)) {
      const local = normalized.slice(code.length);
      return {
        countryCode: code,
        phone: formatPhoneForCountry(code, local),
      };
    }
  }
  return {
    countryCode: '+63',
    phone: formatPhoneForCountry('+63', normalized),
  };
}

export function composeFullPhone(countryCode: string, phone: string): string {
  const formatted = formatPhoneForCountry(countryCode, phone).trim();
  if (!formatted) return '';
  return `${countryCode} ${formatted}`;
}

export interface ChatContactValues {
  fullName: string;
  email: string;
  countryCode: string;
  phone: string;
  facebookAccount: string;
}

export function validateChatContactValues(
  values: ChatContactValues,
  options: { facebookOptional?: boolean } = {},
): {
  fullName: string;
  email: string;
  phone: string;
  facebookAccount: string;
  firstError: string;
} {
  const fullName = validateFullName(values.fullName);
  const email = validateEmail(values.email);
  const phone = validatePhone(values.countryCode, values.phone);
  const facebookAccount =
    options.facebookOptional && !values.facebookAccount.trim()
      ? ''
      : validateFacebookAccount(values.facebookAccount);
  return {
    fullName,
    email,
    phone,
    facebookAccount,
    firstError: fullName || email || phone || facebookAccount,
  };
}

export function ChatJourneyHeader({
  badge,
  title,
  subtitle,
  steps,
  currentStep,
}: {
  badge: string;
  title: string;
  subtitle?: string;
  steps: readonly { number: number; label: string }[];
  currentStep: number;
  maxUnlockedStep?: number;
  onJumpStep?: (stepNumber: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className={styles.stepProgressBlock}>
      <div className={styles.widgetHeaderMeta}>
        <span className={styles.widgetStepBadge}>{badge}</span>
      </div>
      <div className={styles.stepProgressTrack} aria-hidden="true">
        {steps.map((item) => (
          <span
            key={item.number}
            className={
              item.number <= currentStep ? styles.stepProgressFill : styles.stepProgressEmpty
            }
          />
        ))}
      </div>
      <div className={styles.widgetHeadingGroup}>
        <span className={styles.widgetTitle}>{title}</span>
        {subtitle ? <p className={styles.widgetSub}>{subtitle}</p> : null}
      </div>
    </div>
  );
}

export function ChatContactFieldSet({
  uid,
  values,
  onChange,
  disabled,
  showErrors,
  facebookOptional = false,
}: {
  uid: string;
  values: ChatContactValues;
  onChange: (next: Partial<ChatContactValues>) => void;
  disabled?: boolean;
  showErrors: boolean;
  facebookOptional?: boolean;
}) {
  const [touched, setTouched] = useState({
    fullName: false,
    email: false,
    phone: false,
    facebookAccount: false,
  });

  const phoneRule = getPhoneRule(values.countryCode);
  const errors = useMemo(
    () => validateChatContactValues(values, { facebookOptional }),
    [values, facebookOptional],
  );

  const showNameErr = (showErrors || touched.fullName) && Boolean(errors.fullName);
  const showEmailErr = (showErrors || touched.email) && Boolean(errors.email);
  const showPhoneErr = (showErrors || touched.phone) && Boolean(errors.phone);
  const showFbErr = (showErrors || touched.facebookAccount) && Boolean(errors.facebookAccount);

  return (
    <div className={styles.contactFieldGrid}>
      <div className={styles.formField}>
        <label htmlFor={`${uid}-name`} className={styles.formLabel}>
          Full Name <span aria-hidden="true">*</span>
        </label>
        <div className={styles.inputIconWrap}>
          <User size={14} className={styles.inputFieldIcon} aria-hidden="true" />
          <input
            id={`${uid}-name`}
            type="text"
            required
            autoComplete="name"
            disabled={disabled}
            value={values.fullName}
            aria-invalid={showNameErr}
            onBlur={() => setTouched((prev) => ({ ...prev, fullName: true }))}
            onChange={(e) => onChange({ fullName: e.target.value })}
            placeholder="e.g., Maria Clara Santos"
            className={`${styles.formInputWithIcon} ${showNameErr ? styles.formInputInvalid : ''}`}
          />
        </div>
        {showNameErr ? (
          <p className={styles.fieldInlineError} role="alert">
            {errors.fullName}
          </p>
        ) : null}
      </div>

      <div className={styles.formField}>
        <label htmlFor={`${uid}-email`} className={styles.formLabel}>
          Active Email Address <span aria-hidden="true">*</span>
        </label>
        <div className={styles.inputIconWrap}>
          <Mail size={14} className={styles.inputFieldIcon} aria-hidden="true" />
          <input
            id={`${uid}-email`}
            type="email"
            required
            autoComplete="email"
            disabled={disabled}
            value={values.email}
            aria-invalid={showEmailErr}
            onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
            onChange={(e) => onChange({ email: e.target.value })}
            placeholder="e.g., maria@example.com"
            className={`${styles.formInputWithIcon} ${showEmailErr ? styles.formInputInvalid : ''}`}
          />
        </div>
        {showEmailErr ? (
          <p className={styles.fieldInlineError} role="alert">
            {errors.email}
          </p>
        ) : null}
      </div>

      <div className={styles.formField}>
        <label htmlFor={`${uid}-phone`} className={styles.formLabel}>
          Mobile Number <span aria-hidden="true">*</span>
        </label>
        <div className={styles.phoneCountryRow}>
          <select
            aria-label="Country dialing code"
            disabled={disabled}
            value={values.countryCode}
            onChange={(e) => {
              const nextCode = e.target.value;
              onChange({
                countryCode: nextCode,
                phone: formatPhoneForCountry(nextCode, values.phone),
              });
            }}
            className={styles.countryCodeSelect}
          >
            {COUNTRY_CODES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.value}
              </option>
            ))}
          </select>
          <div className={`${styles.inputIconWrap} ${styles.phoneInputWrap}`}>
            <Phone size={14} className={styles.inputFieldIcon} aria-hidden="true" />
            <input
              id={`${uid}-phone`}
              type="tel"
              required
              inputMode="tel"
              autoComplete="tel-national"
              disabled={disabled}
              value={values.phone}
              aria-invalid={showPhoneErr}
              onBlur={() => setTouched((prev) => ({ ...prev, phone: true }))}
              onChange={(e) =>
                onChange({
                  phone: formatPhoneForCountry(values.countryCode, e.target.value),
                })
              }
              placeholder={phoneRule.placeholder}
              className={`${styles.formInputWithIcon} ${showPhoneErr ? styles.formInputInvalid : ''}`}
            />
          </div>
        </div>
        {showPhoneErr ? (
          <p className={styles.fieldInlineError} role="alert">
            {errors.phone}
          </p>
        ) : null}
      </div>

      <div className={styles.formField}>
        <label htmlFor={`${uid}-fb`} className={styles.formLabel}>
          Facebook Account {!facebookOptional ? <span aria-hidden="true">*</span> : '(Optional)'}
        </label>
        <div className={styles.inputIconWrap}>
          <AtSign size={14} className={styles.inputFieldIcon} aria-hidden="true" />
          <input
            id={`${uid}-fb`}
            type="text"
            required={!facebookOptional}
            disabled={disabled}
            value={values.facebookAccount}
            maxLength={180}
            aria-invalid={showFbErr}
            onBlur={() => setTouched((prev) => ({ ...prev, facebookAccount: true }))}
            onChange={(e) => onChange({ facebookAccount: e.target.value })}
            placeholder="Name or facebook.com/profile"
            className={`${styles.formInputWithIcon} ${showFbErr ? styles.formInputInvalid : ''}`}
          />
        </div>
        {showFbErr ? (
          <p className={styles.fieldInlineError} role="alert">
            {errors.facebookAccount}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function ChatInlineDatePicker({
  id,
  label,
  value,
  todayIso,
  confirmedBookedDates,
  activeInquiryDates,
  ocularMode = false,
  canVisitToday = true,
  todayClosedReason,
  disabled,
  placeholder = 'Select an available date',
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  todayIso: string;
  confirmedBookedDates: ReadonlySet<string>;
  activeInquiryDates?: ReadonlySet<string>;
  ocularMode?: boolean;
  canVisitToday?: boolean;
  todayClosedReason?: string;
  disabled?: boolean;
  placeholder?: string;
  onChange: (iso: string) => void;
}) {
  const { snapshot: liveSnapshot, calendarSets: liveSets } = useLiveZionCalendar();
  const effectiveBookedDates = useMemo(() => {
    if (liveSnapshot) return liveSets.bookedDates;
    return confirmedBookedDates;
  }, [liveSnapshot, liveSets.bookedDates, confirmedBookedDates]);
  const effectiveInquiryDates = useMemo(() => {
    if (liveSnapshot) {
      return new Set<string>([...liveSets.pendingDates, ...liveSets.inquiredDates]);
    }
    return activeInquiryDates ?? new Set<string>();
  }, [liveSnapshot, liveSets.pendingDates, liveSets.inquiredDates, activeInquiryDates]);

  const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayIso;
  const [initY, initM] = initialDate.split('-').map(Number);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initY || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState((initM || new Date().getMonth() + 1) - 1);

  const [todayY, todayM] = todayIso.split('-').map(Number);
  const minYear = todayY || new Date().getFullYear();
  const minMonth = (todayM || 1) - 1;
  const maxYear = minYear + PUBLIC_CALENDAR_MAX_FUTURE_YEARS;

  const yearOptions = useMemo(
    () => Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i),
    [minYear, maxYear],
  );

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();

  const evaluateDay = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    const weekday = new Date(y, m - 1, d).getDay();
    if (iso < todayIso) {
      return { selectable: false, kind: 'past' as const, note: 'Past date' };
    }
    if (ocularMode && weekday === 1) {
      return {
        selectable: false,
        kind: 'unavailable' as const,
        note: 'Closed Mondays',
      };
    }
    if (ocularMode && iso === todayIso && !canVisitToday) {
      return {
        selectable: false,
        kind: 'unavailable' as const,
        note: todayClosedReason || 'Today is unavailable for viewing.',
      };
    }
    const evalResult = evaluateConciergeDate(
      iso,
      effectiveBookedDates,
      effectiveInquiryDates,
      liveSets.unavailableDates,
    );
    if (evalResult.indicator === 'booked') {
      return { selectable: false, kind: 'booked' as const, note: 'Booked' };
    }
    if (evalResult.indicator === 'holiday') {
      return {
        selectable: false,
        kind: 'holiday' as const,
        note: evalResult.label || 'Holiday',
      };
    }
    if (evalResult.indicator === 'admin_unavailable') {
      return {
        selectable: false,
        kind: 'unavailable' as const,
        note: evalResult.label || 'Unavailable',
      };
    }
    if (evalResult.indicator === 'inquired') {
      return {
        selectable: true,
        kind: 'inquired' as const,
        note: 'High Demand — open to book',
      };
    }
    return { selectable: true, kind: 'available' as const, note: 'Available' };
  };

  const selectedEval = /^\d{4}-\d{2}-\d{2}$/.test(value) ? evaluateDay(value) : null;
  // Avoid redundant "Available" pills beneath the date trigger; only surface status cues
  // when a date is unavailable, closed, booked, or marked high demand.
  const showSelectedEval = Boolean(selectedEval && selectedEval.kind !== 'available');

  const canGoPrev = viewYear > minYear || viewMonth > minMonth;
  const canGoNext = viewYear < maxYear || viewMonth < 11;

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (!canGoNext) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className={styles.formField}>
      <label htmlFor={id} className={styles.formLabel}>
        {label} <span aria-hidden="true">*</span>
      </label>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`${styles.inlineDateTrigger} ${open ? styles.inlineDateTriggerOpen : ''}`}
      >
        <span className={styles.inlineDateTriggerLeft}>
          <Calendar size={15} className={styles.inlineDateIcon} aria-hidden="true" />
          <span className={value ? styles.inlineDateValue : styles.inlineDatePlaceholder}>
            {value ? formatReadableDate(value) : placeholder}
          </span>
        </span>
        <ChevronDown
          size={15}
          className={open ? styles.chevronOpen : undefined}
          aria-hidden="true"
        />
      </button>

      {showSelectedEval && selectedEval ? (
        <div
          className={[
            styles.inlineDateStatus,
            selectedEval.kind === 'available' ? styles.inlineDateStatusOpen : '',
            selectedEval.kind === 'inquired' ? styles.inlineDateStatusDemand : '',
            !selectedEval.selectable ? styles.inlineDateStatusBlocked : '',
          ]
            .filter(Boolean)
            .join(' ')}
          role={!selectedEval.selectable ? 'alert' : 'status'}
        >
          {!selectedEval.selectable ? (
            <AlertCircle size={13} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={13} aria-hidden="true" />
          )}
          <span>{selectedEval.note}</span>
        </div>
      ) : null}

      {open ? (
        <div className={styles.inlineCalPopover} role="group" aria-label={`${label} calendar`}>
          <div className={styles.calToolbar}>
            <button
              type="button"
              className={styles.calNavBtn}
              disabled={!canGoPrev}
              onClick={handlePrevMonth}
              aria-label="Previous month"
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
            <div className={styles.calSelectPair}>
              <select
                aria-label="Month"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className={styles.calSelect}
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx} disabled={viewYear === minYear && idx < minMonth}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Year"
                value={viewYear}
                onChange={(e) => {
                  const nextY = Number(e.target.value);
                  setViewYear(nextY);
                  if (nextY === minYear && viewMonth < minMonth) {
                    setViewMonth(minMonth);
                  }
                }}
                className={styles.calSelect}
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className={styles.calNavBtn}
              disabled={!canGoNext}
              onClick={handleNextMonth}
              aria-label="Next month"
            >
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.calGridSurface}>
            <div className={styles.calWeekdays} aria-hidden="true">
              {WEEKDAYS.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className={styles.calDaysGrid}>
              {Array.from({ length: firstWeekday }, (_, idx) => (
                <span key={`empty-${idx}`} className={styles.calendarEmpty} aria-hidden="true" />
              ))}
              {Array.from({ length: daysInMonth }, (_, idx) => {
                const day = idx + 1;
                const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const status = evaluateDay(iso);
                const isSelected = value === iso;
                const isToday = iso === todayIso;
                const tileClass =
                  status.kind === 'past'
                    ? styles.dayPast
                    : status.kind === 'booked'
                      ? styles.dayBooked
                      : status.kind === 'holiday'
                        ? styles.dayHoliday
                        : status.kind === 'unavailable'
                          ? styles.dayAdminUnavailable
                          : status.kind === 'inquired'
                            ? styles.dayInquired
                            : styles.dayAvailable;
                const dotClass =
                  status.kind === 'booked'
                    ? styles.dotBooked
                    : status.kind === 'holiday'
                      ? styles.dotHoliday
                      : status.kind === 'unavailable'
                        ? styles.dotAdminUnavailable
                        : status.kind === 'inquired'
                          ? styles.dotInquired
                          : styles.dotAvailable;

                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={disabled || !status.selectable}
                    aria-pressed={isSelected}
                    aria-label={`${MONTH_NAMES[viewMonth]} ${day}, ${viewYear} (${status.note})`}
                    title={status.note}
                    onClick={() => {
                      onChange(iso);
                      setOpen(false);
                    }}
                    className={[
                      styles.calDayTile,
                      tileClass,
                      isToday ? styles.dayToday : '',
                      isSelected ? styles.calDaySelected : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <span className={styles.calendarDayNumber}>{day}</span>
                    {status.kind !== 'past' ? (
                      <span className={`${styles.calDayDot} ${dotClass}`} aria-hidden="true" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.calLegendStrip} aria-hidden="true">
            <span className={styles.calLegendChip}>
              <span className={`${styles.calDayDot} ${styles.dotAvailable}`} />
              Open
            </span>
            <span className={styles.calLegendChip}>
              <span className={`${styles.calDayDot} ${styles.dotInquired}`} />
              Inquired
            </span>
            <span className={styles.calLegendChip}>
              <span className={`${styles.calDayDot} ${styles.dotBooked}`} />
              Booked
            </span>
            <span className={styles.calLegendChip}>
              <span className={`${styles.calDayDot} ${styles.dotHoliday}`} />
              Holiday
            </span>
            {ocularMode ? (
              <span className={styles.calLegendChip}>
                <span className={`${styles.calDayDot} ${styles.dotAdminUnavailable}`} />
                Closed Mon
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ChatGuestStepperCard({
  uid,
  guests,
  onChange,
  presets = BOOKING_GUEST_PRESETS,
  disabled,
  subtitle,
  pricePreview,
}: {
  uid: string;
  guests: number;
  onChange: (nextGuests: number) => void;
  presets?: readonly number[];
  disabled?: boolean;
  subtitle?: string;
  pricePreview?: { label: string; totalLabel: string; note?: string };
}) {
  const safeGuests = Math.max(10, Math.min(500, Math.round(guests || 50)));

  return (
    <div className={styles.guestStepperBox}>
      <div className={styles.guestStepperTop}>
        <div>
          <label htmlFor={`${uid}-guest-count`} className={styles.formLabel}>
            Estimated Guests
          </label>
          {subtitle ? <p className={styles.guestStepperSub}>{subtitle}</p> : null}
        </div>
        <span className={styles.guestScalePill}>
          <Users size={12} aria-hidden="true" />
          <span>{getGuestScaleLabel(safeGuests)}</span>
        </span>
      </div>

      <div className={styles.guestStepperControlRow}>
        <button
          type="button"
          className={styles.stepperBtn}
          disabled={disabled || safeGuests <= 10}
          aria-label="Decrease guests by 5"
          onClick={() => onChange(Math.max(10, safeGuests - 5))}
        >
          <Minus size={14} aria-hidden="true" />
        </button>
        <div className={styles.guestInputWrap}>
          <input
            id={`${uid}-guest-count`}
            type="number"
            min={10}
            max={500}
            inputMode="numeric"
            disabled={disabled}
            value={safeGuests}
            onChange={(e) => {
              const parsed = Number.parseInt(e.target.value, 10);
              if (Number.isFinite(parsed)) {
                onChange(Math.max(10, Math.min(500, parsed)));
              }
            }}
            className={styles.guestNumberInput}
          />
          <span className={styles.guestUnitLabel}>pax</span>
        </div>
        <button
          type="button"
          className={styles.stepperBtn}
          disabled={disabled || safeGuests >= 500}
          aria-label="Increase guests by 5"
          onClick={() => onChange(Math.min(500, safeGuests + 5))}
        >
          <Plus size={14} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.guestPresetRow} role="group" aria-label="Guest count presets">
        {presets.map((count) => {
          const active = safeGuests === count;
          return (
            <button
              key={count}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onChange(count)}
              className={`${styles.guestPresetPill} ${active ? styles.optionCardSelected : ''}`}
            >
              {count} pax
            </button>
          );
        })}
      </div>

      {pricePreview ? (
        <div className={styles.liveEstimateStrip}>
          <div className={styles.liveEstimateTop}>
            <span className={styles.liveEstimateLabel}>{pricePreview.label}</span>
            <strong className={styles.liveEstimateAmount}>{pricePreview.totalLabel}</strong>
          </div>
          {pricePreview.note ? (
            <p className={styles.liveEstimateNote}>{pricePreview.note}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
