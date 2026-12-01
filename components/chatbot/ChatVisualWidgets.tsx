'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  MapPin,
  Sparkles,
  Ticket,
} from 'lucide-react';
import type { ChatReplyWidget, ReceptionistAction } from '@/lib/chatbot/types';
import styles from './Chatbot.module.css';

type PackageShowcaseData = Extract<ChatReplyWidget, { type: 'package_showcase' }>;
type FacilityShowcaseData = Extract<ChatReplyWidget, { type: 'facility_showcase' }>;
type BookingGuideData = Extract<ChatReplyWidget, { type: 'booking_guide' }>;

export function ChatPackageShowcaseWidget({
  data,
  disabled,
  onNavigate,
  onAction,
}: {
  data: PackageShowcaseData;
  disabled?: boolean;
  onNavigate: () => void;
  onAction?: (action: ReceptionistAction) => void;
}) {
  const [activeId, setActiveId] = useState(data.initialPackageId ?? data.packages[0]?.id ?? '');
  const [tierByPkg, setTierByPkg] = useState<Record<string, number>>({});
  const [detailsOpen, setDetailsOpen] = useState(false);

  const activePkg = data.packages.find((item) => item.id === activeId) ?? data.packages[0] ?? null;
  if (!activePkg) return null;

  const activeTierIndex = Math.min(
    tierByPkg[activePkg.id] ?? activePkg.priceTiers.length - 1,
    Math.max(0, activePkg.priceTiers.length - 1),
  );
  const activeTier = activePkg.priceTiers[activeTierIndex] ?? activePkg.priceTiers[0];

  return (
    <div className={styles.showcaseCard} role="region" aria-label={data.title}>
      <div className={styles.widgetTopAccent} aria-hidden="true" />

      <div className={styles.showcaseHeader}>
        <div className={styles.showcaseEyebrowRow}>
          <span className={styles.widgetIconBadge} aria-hidden="true">
            <Sparkles size={14} />
          </span>
          <div className={styles.showcaseHeadingText}>
            <span className={styles.widgetTitle}>{data.title}</span>
            <span className={styles.widgetSub}>{data.subtitle}</span>
          </div>
        </div>

        {data.packages.length > 1 ? (
          <div className={styles.showcaseTabRow} role="tablist" aria-label="Available packages">
            {data.packages.map((pkg) => {
              const selected = pkg.id === activePkg.id;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`${styles.showcaseTabBtn} ${selected ? styles.showcaseTabActive : ''}`}
                  onClick={() => {
                    setActiveId(pkg.id);
                    setDetailsOpen(false);
                  }}
                >
                  {pkg.shortName}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Visual Package Hero Photo */}
      <div className={styles.showcaseMedia}>
        <Image
          src={activePkg.imageSrc}
          alt={activePkg.imageAlt}
          fill
          sizes="(max-width: 480px) 320px, 380px"
          className={styles.showcaseImg}
        />
        <div className={styles.showcaseScrim} aria-hidden="true" />

        {activePkg.badge ? <span className={styles.showcaseBadge}>{activePkg.badge}</span> : null}

        <div className={styles.showcaseMediaOverlay}>
          <span className={styles.showcaseMediaSub}>{activePkg.subtitle}</span>
          <h4 className={styles.showcaseMediaTitle}>{activePkg.name}</h4>
        </div>
      </div>

      {/* Structured Package Body */}
      <div className={styles.showcaseBody}>
        {/* Interactive Rate / Pax Tier Pills */}
        <div className={styles.showcasePriceBox}>
          <div className={styles.showcasePriceHeader}>
            <span className={styles.showcasePriceLabel}>
              {activeTier ? activeTier.label : 'Official Rate'}
            </span>
            <span className={styles.showcasePriceValue}>
              {activeTier ? activeTier.priceLabel : 'Custom'}
            </span>
          </div>

          {activePkg.priceTiers.length > 1 ? (
            <div className={styles.tierPillRow} role="group" aria-label="Select rate tier">
              {activePkg.priceTiers.map((tier, idx) => {
                const selected = idx === activeTierIndex;
                return (
                  <button
                    key={`${activePkg.id}-${tier.label}`}
                    type="button"
                    aria-pressed={selected}
                    className={`${styles.tierPillBtn} ${selected ? styles.tierPillActive : ''}`}
                    onClick={() =>
                      setTierByPkg((prev) => ({
                        ...prev,
                        [activePkg.id]: idx,
                      }))
                    }
                  >
                    {tier.label}
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className={styles.showcaseMetaRow}>
            <span>{activePkg.excessLabel}</span>
            <span className={styles.showcaseMetaInline}>
              <Clock size={12} aria-hidden="true" />
              {activePkg.hoursLabel}
            </span>
          </div>
          {activePkg.scheduleNote ? (
            <p className={styles.showcaseScheduleNote}>{activePkg.scheduleNote}</p>
          ) : null}
        </div>

        {/* Venue Access Pill */}
        <p className={styles.showcaseVenueRow}>
          <MapPin size={14} aria-hidden="true" />
          <span>{activePkg.venueAccess}</span>
        </p>

        {/* Key Highlights */}
        <ul className={styles.showcaseHighlights}>
          {activePkg.highlights.slice(0, 4).map((item) => (
            <li key={item}>
              <Check size={13} strokeWidth={2.5} aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {/* Expandable Complete Inclusions & Policies */}
        <button
          type="button"
          className={styles.showcaseExpandBtn}
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen((prev) => !prev)}
        >
          <span>
            {detailsOpen ? 'Hide Full Inclusions & Terms' : 'View Full Inclusions & Terms'}
          </span>
          <ChevronDown
            size={15}
            aria-hidden="true"
            className={detailsOpen ? styles.chevronOpen : ''}
          />
        </button>

        {detailsOpen ? (
          <div className={styles.showcaseDetailsPanel}>
            {activePkg.inclusionGroups.map((group) => (
              <div key={group.category} className={styles.showcaseDetailGroup}>
                <p className={styles.showcaseDetailGroupTitle}>{group.category}</p>
                <ul className={styles.showcaseDetailList}>
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
            {activePkg.policyNotes.length > 0 ? (
              <div className={styles.showcaseDetailGroup}>
                <p className={styles.showcaseDetailGroupTitle}>Important Terms &amp; Notes</p>
                <ul className={styles.showcaseDetailList}>
                  {activePkg.policyNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Conversion Actions */}
        <div className={styles.showcaseActionStack}>
          <button
            type="button"
            className={styles.widgetPrimaryBtn}
            disabled={disabled || !onAction}
            onClick={() =>
              onAction?.({
                type: 'start_direct_booking',
                label: `Book ${activePkg.shortName} directly`,
                value: JSON.stringify({
                  eventType: activePkg.eventType,
                  packageName: activePkg.shortName,
                }).slice(0, 180),
              })
            }
          >
            <span>Book Directly Here</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>

          <div className={styles.showcaseLinkGrid}>
            <button
              type="button"
              className={styles.widgetSecondaryBtn}
              disabled={disabled || !onAction}
              onClick={() =>
                onAction?.({
                  type: 'start_inquiry',
                  label: `Inquire about ${activePkg.name}`,
                  value: JSON.stringify({
                    eventType: activePkg.eventType,
                    packageName: activePkg.shortName,
                  }).slice(0, 180),
                })
              }
            >
              <span>Inquire</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
            <Link
              href={activePkg.detailsHref}
              className={styles.widgetSecondaryLink}
              onClick={onNavigate}
            >
              <span>Full Page</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ChatFacilityShowcaseWidget({
  data,
  disabled,
  onNavigate,
  onAction,
}: {
  data: FacilityShowcaseData;
  disabled?: boolean;
  onNavigate: () => void;
  onAction?: (action: ReceptionistAction) => void;
}) {
  const [activeId, setActiveId] = useState(data.initialFacilityId ?? data.facilities[0]?.id ?? '');
  const activeSpace =
    data.facilities.find((item) => item.id === activeId) ?? data.facilities[0] ?? null;

  if (!activeSpace) return null;

  return (
    <div className={styles.showcaseCard} role="region" aria-label={data.title}>
      <div className={styles.widgetTopAccent} aria-hidden="true" />

      <div className={styles.showcaseHeader}>
        <div className={styles.showcaseEyebrowRow}>
          <span className={styles.widgetIconBadge} aria-hidden="true">
            <Building2 size={14} />
          </span>
          <div className={styles.showcaseHeadingText}>
            <span className={styles.widgetTitle}>{data.title}</span>
            <span className={styles.widgetSub}>{data.subtitle}</span>
          </div>
        </div>

        <div className={styles.showcaseTabRow} role="tablist" aria-label="Zion venue spaces">
          {data.facilities.map((space) => {
            const selected = space.id === activeSpace.id;
            return (
              <button
                key={space.id}
                type="button"
                role="tab"
                aria-selected={selected}
                className={`${styles.showcaseTabBtn} ${selected ? styles.showcaseTabActive : ''}`}
                onClick={() => setActiveId(space.id)}
              >
                {space.name.replace('The Pool & Scenic Grounds', 'Pool & Grounds')}
              </button>
            );
          })}
        </div>
      </div>

      {/* Facility Photo Banner */}
      <div className={styles.showcaseMedia}>
        <Image
          src={activeSpace.imageSrc}
          alt={activeSpace.imageAlt}
          fill
          sizes="(max-width: 480px) 320px, 380px"
          className={styles.showcaseImg}
        />
        <div className={styles.showcaseScrim} aria-hidden="true" />
        {activeSpace.badge ? (
          <span className={styles.showcaseBadge}>{activeSpace.badge}</span>
        ) : null}
        <div className={styles.showcaseMediaOverlay}>
          <span className={styles.showcaseMediaSub}>
            Setting {activeSpace.number} · {activeSpace.category}
          </span>
          <h4 className={styles.showcaseMediaTitle}>{activeSpace.name}</h4>
        </div>
      </div>

      <div className={styles.showcaseBody}>
        <p className={styles.showcaseDescription}>{activeSpace.description}</p>

        <div className={styles.facilityFeatureGrid}>
          {activeSpace.features.map((feature) => (
            <span key={feature} className={styles.facilityFeatureChip}>
              <Check size={12} strokeWidth={2.5} aria-hidden="true" />
              <span>{feature}</span>
            </span>
          ))}
        </div>

        <div className={styles.showcaseActionStack}>
          <button
            type="button"
            className={styles.widgetPrimaryBtn}
            disabled={disabled || !onAction}
            onClick={() =>
              onAction?.(
                activeSpace.id === 'venue-only'
                  ? {
                      type: 'start_direct_booking',
                      label: 'Book Venue Only directly',
                      value: JSON.stringify({ eventType: 'Venue Only', packageName: 'Venue Only' }),
                    }
                  : {
                      type: 'start_site_visit',
                      label: `Arrange an ocular visit for ${activeSpace.name}`,
                    },
              )
            }
          >
            <span>
              {activeSpace.id === 'venue-only' ? 'Book Venue Only Here' : 'Arrange an Ocular Visit'}
            </span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>

          <Link
            href={activeSpace.detailsHref}
            className={styles.widgetSecondaryLink}
            onClick={onNavigate}
          >
            <span>Explore Facilities</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ChatBookingGuideWidget({
  data,
  disabled,
  onNavigate,
  onAction,
}: {
  data: BookingGuideData;
  disabled?: boolean;
  onNavigate: () => void;
  onAction?: (action: ReceptionistAction) => void;
}) {
  return (
    <div className={styles.showcaseCard} role="region" aria-label={data.title}>
      <div className={styles.widgetTopAccent} aria-hidden="true" />

      <div className={styles.showcaseHeader}>
        <div className={styles.showcaseEyebrowRow}>
          <span className={styles.widgetIconBadge} aria-hidden="true">
            <Calendar size={14} />
          </span>
          <div className={styles.showcaseHeadingText}>
            <span className={styles.widgetTitle}>{data.title}</span>
            <span className={styles.widgetSub}>{data.subtitle}</span>
          </div>
        </div>

        {data.ticketNumber ? (
          <div className={styles.guideTicketPill}>
            <Ticket size={13} aria-hidden="true" />
            <span>Reference Ticket: {data.ticketNumber}</span>
          </div>
        ) : null}
      </div>

      <div className={styles.showcaseBody}>
        <div className={styles.guideInfoStrip}>
          <div className={styles.guideInfoLine}>
            <Clock size={14} aria-hidden="true" />
            <span>{data.visitingHours}</span>
          </div>
          <div className={styles.guideInfoLine}>
            <MapPin size={14} aria-hidden="true" />
            <span>{data.location}</span>
          </div>
        </div>

        <ol className={styles.guideStepsList}>
          {data.steps.map((step) => (
            <li key={step.number} className={styles.guideStepItem}>
              <span className={styles.guideStepNumber}>{step.number}</span>
              <div className={styles.guideStepText}>
                <strong>{step.title}</strong>
                <span>{step.detail}</span>
              </div>
            </li>
          ))}
        </ol>

        <div className={styles.showcaseActionStack}>
          <button
            type="button"
            className={styles.widgetPrimaryBtn}
            disabled={disabled || !onAction}
            onClick={() =>
              onAction?.(
                data.title.includes('Ocular')
                  ? {
                      type: 'start_site_visit',
                      label: 'Arrange an Ocular Visit',
                    }
                  : {
                      type: 'start_direct_booking',
                      label: 'Book an Event Directly',
                    },
              )
            }
          >
            <Calendar size={15} aria-hidden="true" />
            <span>
              {data.title.includes('Ocular')
                ? 'Arrange Ocular Visit Now'
                : 'Book Event Directly Here'}
            </span>
          </button>

          <div className={styles.showcaseLinkGrid}>
            <button
              type="button"
              className={styles.widgetSecondaryBtn}
              disabled={disabled || !onAction}
              onClick={() =>
                onAction?.(
                  data.title.includes('Ocular')
                    ? {
                        type: 'start_inquiry_with_site_visit',
                        label: 'Ocular Visit + Event Inquiry',
                      }
                    : {
                        type: 'start_inquiry',
                        label: 'Start Inquiry Form',
                      },
                )
              }
            >
              <span>{data.title.includes('Ocular') ? 'Visit + Inquiry' : 'Start Inquiry'}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
            <Link
              href={data.contactHref}
              className={styles.widgetSecondaryLink}
              onClick={onNavigate}
            >
              <span>Contact Team</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
