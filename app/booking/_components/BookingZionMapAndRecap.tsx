'use client';

import {
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Mail,
  MapPin,
  Navigation,
  Sparkles,
} from 'lucide-react';

import { BRAND } from '@/config/brand';

export type BookingRecapMode = 'booking' | 'ocular' | 'inquiry';

interface BookingZionMapAndRecapProps {
  mode: BookingRecapMode;
  referenceNumber: string;
  recipientEmail: string;
  emailSent?: boolean;
  emailQueued?: boolean;
  isSending?: boolean;
  submissionRecorded?: boolean;
  scheduledDateLabel?: string;
  scheduledTimeSlot?: string;
  paymentChannel?: string;
}

interface RecapStepItem {
  readonly title: string;
  readonly detail: string;
}

function getRecapSteps(props: BookingZionMapAndRecapProps): readonly RecapStepItem[] {
  const dateDisplay = props.scheduledDateLabel || 'your selected date';

  if (props.mode === 'booking') {
    return [
      {
        title: 'Payment Verification (Within 24 Hours)',
        detail: `Our Admin Desk is reviewing your uploaded ${props.paymentChannel || 'downpayment'} screenshot and reference number.`,
      },
      {
        title: 'Date Lock & Formal Contract',
        detail: `Once verified, ${dateDisplay} is exclusively locked for your celebration and our Events Coordinator will send your formal contract and planning checklist.`,
      },
      {
        title: 'Balance & Pre-Event Coordination',
        detail:
          'Remaining balance is due 30 days prior to your event. You may also schedule an ocular walkthrough anytime ahead of your celebration.',
      },
    ];
  }

  if (props.mode === 'ocular') {
    return [
      {
        title: 'Keep Your Pass Ready',
        detail:
          'Your viewing appointment is logged on Zion’s schedule—no additional registration is required before your visit.',
      },
      {
        title: 'Arrival & Gate Check-In',
        detail:
          'Please arrive 10–15 minutes before your selected slot and present your reference code above at the entrance gate.',
      },
      {
        title: 'Reschedule or Reserve Anytime',
        detail:
          'Reply to Zeni’s confirmation email if your schedule changes, or tap Book an Event below whenever you are ready to lock your date.',
      },
    ];
  }

  return [
    {
      title: 'Coordinator Follow-Up (Within 24 Hours)',
      detail:
        'Our Events Coordinator will reach out via Email, Mobile, or Facebook with a tailored quotation and live date confirmation.',
    },
    {
      title: 'Optional In-Person Ocular Visit',
      detail:
        'Prefer to tour Zion first? Schedule an ocular walkthrough during the viewing hours listed in our venue guide below.',
    },
    {
      title: 'Lock Your Date When Ready',
      detail: `Ready to reserve ${dateDisplay}? Tap Proceed to Book This Event below—your entered details will carry over automatically.`,
    },
  ];
}

export default function BookingZionMapAndRecap(props: BookingZionMapAndRecapProps) {
  const {
    mode,
    referenceNumber,
    recipientEmail,
    emailSent,
    emailQueued,
    isSending,
    submissionRecorded,
  } = props;
  const steps = getRecapSteps(props);

  const headingLabel =
    mode === 'booking'
      ? 'Next Steps & Booking Reminder'
      : mode === 'ocular'
        ? 'Next Steps & Ocular Visit Reminder'
        : 'Next Steps & Inquiry Reminder';

  const emailNoticeText = isSending
    ? `Submitting your booking to Zion Events Place and sending your official summary email to ${recipientEmail}…`
    : emailSent
      ? `Zeni automatically emailed a copy of this summary (with our venue map) to ${recipientEmail}. Kindly check Spam or Promotions if it does not appear in your Inbox.`
      : emailQueued
        ? `Your request is safely recorded. Zeni has queued your confirmation email to ${recipientEmail} and will send it automatically once delivery reconnects.`
        : submissionRecorded
          ? `Your submission is recorded with Zion Events Place under ${referenceNumber}. Keep your reference code handy for follow-ups with our Events Coordination Team.`
          : `Keep your reference code ${referenceNumber} handy for follow-ups with our Events Coordination Team.`;

  return (
    <div className="mt-6 space-y-5">
      {/* Concise Next Steps & Reminder Recap */}
      <section
        aria-labelledby="next-steps-recap-heading"
        className="rounded-2xl border border-[var(--palette-gold)]/30 bg-[var(--palette-paper)]/85 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--palette-gold)]/20 pb-3.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--palette-booklet-cover)]/45 text-ink">
            <Sparkles className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </span>
          <div>
            <p className="font-sans text-xs font-medium uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
              Quick Recap &amp; What to Expect
            </p>
            <h3
              id="next-steps-recap-heading"
              className="font-serif text-lg font-medium text-ink sm:text-xl"
            >
              {headingLabel}
            </h3>
          </div>
        </div>

        {/* Single Zeni Automatic Email & Delivery Status Strip */}
        <div
          role="status"
          className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 font-sans text-xs leading-relaxed sm:text-sm ${
            emailSent || submissionRecorded
              ? 'border-[var(--palette-success)]/30 bg-[var(--palette-success-soft)] text-[var(--palette-success)]'
              : 'border-[var(--palette-gold)]/35 bg-[var(--palette-cream)]/65 text-ink'
          }`}
        >
          {emailSent || submissionRecorded ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Mail
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
              aria-hidden="true"
            />
          )}
          <span>{emailNoticeText}</span>
        </div>

        <ol className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="flex flex-col rounded-xl border border-[var(--palette-gold)]/20 bg-[var(--palette-white)] p-4"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--palette-booklet-cover)] font-sans text-xs font-semibold tabular-nums text-ink">
                  {index + 1}
                </span>
                <p className="font-sans text-xs font-semibold uppercase tracking-[0.06em] text-ink">
                  {step.title}
                </p>
              </div>
              <p className="mt-2 font-sans text-xs leading-relaxed text-ink/75">{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Dedicated Zion Pinpoint Map & Location Guide */}
      <section
        aria-labelledby="summary-zion-map-heading"
        className="overflow-hidden rounded-2xl border border-[var(--palette-gold)]/30 bg-[var(--palette-white)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--palette-gold)]/20 bg-[var(--palette-cream)]/45 px-5 py-4">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--palette-booklet-cover)]/55 text-ink">
              <MapPin className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <p className="font-sans text-xs font-medium uppercase tracking-[0.12em] text-[var(--palette-gold-ink)]">
                Venue Location &amp; Directions
              </p>
              <h3
                id="summary-zion-map-heading"
                className="font-serif text-lg font-medium text-ink sm:text-xl"
              >
                Pinpoint Map to {BRAND.legalName}
              </h3>
              <p className="mt-0.5 font-sans text-xs text-ink/70">{BRAND.address.full}</p>
            </div>
          </div>

          <a
            href={BRAND.maps.directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--palette-booklet-cover)] bg-[var(--palette-booklet-cover)] px-4 py-2 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-ink shadow-2xs transition-colors hover:bg-[var(--palette-client-button-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--palette-gold-ink)] focus-visible:ring-offset-2"
          >
            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open Pinpoint Map</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="grid grid-cols-1 gap-0 lg:grid-cols-12">
          <div className="relative min-h-60 w-full bg-[var(--palette-paper)] lg:col-span-7 print:hidden">
            <iframe
              src={BRAND.maps.embedUrl}
              title="Zion Events Place Pinpoint Location Map"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-64 w-full border-0 lg:h-full lg:min-h-64"
            />
          </div>

          <div className="flex flex-col justify-center gap-4 border-t border-[var(--palette-gold)]/20 bg-[var(--palette-paper)]/60 p-5 lg:col-span-5 lg:border-t-0 lg:border-l">
            <div className="space-y-3.5">
              <div className="flex items-start gap-2.5">
                <Clock
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <div className="font-sans text-xs leading-relaxed text-ink/80">
                  <p className="font-semibold uppercase tracking-[0.08em] text-ink">
                    Ocular Visit Hours
                  </p>
                  <p className="mt-1 tabular-nums">Tuesdays to Saturdays: 10:00 AM – 6:00 PM</p>
                  <p className="tabular-nums">Sundays: 2:00 PM – 6:00 PM · Closed Mondays</p>
                  <p className="mt-0.5 font-medium text-[var(--palette-gold-ink)]">
                    {BRAND.visits.notice}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Compass
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--palette-gold-ink)]"
                  aria-hidden="true"
                />
                <div className="font-sans text-xs leading-relaxed text-ink/80">
                  <p className="font-semibold uppercase tracking-[0.08em] text-ink">
                    Landmark Guide
                  </p>
                  <p className="mt-1">{BRAND.directions[0]}</p>
                  <p className="mt-1">{BRAND.directions[2]}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
