'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, CalendarCheck, ChevronDown, FileText, MapPin, Plus } from 'lucide-react';
import type { ReceptionistAction } from '@/lib/chatbot/types';
import styles from './Chatbot.module.css';

interface NewEntryOption {
  readonly id: 'booking' | 'ocular' | 'inquiry';
  readonly title: string;
  readonly description: string;
  readonly action: ReceptionistAction;
}

export const NEW_ENTRY_OPTIONS: readonly NewEntryOption[] = [
  {
    id: 'booking',
    title: 'Book an Event',
    description: 'Reserve an event date and package',
    action: {
      type: 'start_direct_booking',
      label: 'Start a new event booking',
      value: JSON.stringify({ newEntry: true }),
    },
  },
  {
    id: 'ocular',
    title: 'Arrange Ocular Visit',
    description: 'Schedule a guided venue tour',
    action: {
      type: 'start_site_visit',
      label: 'Start a new ocular visit',
      value: JSON.stringify({ newEntry: true }),
    },
  },
  {
    id: 'inquiry',
    title: 'Start Inquiry',
    description: 'Request rates and a custom quote',
    action: {
      type: 'start_inquiry',
      label: 'Start a new inquiry',
      value: JSON.stringify({ newEntry: true }),
    },
  },
];

function EntryOptionIcon({ id }: { id: NewEntryOption['id'] }) {
  if (id === 'booking') return <CalendarCheck size={16} aria-hidden="true" />;
  if (id === 'ocular') return <MapPin size={16} aria-hidden="true" />;
  return <FileText size={16} aria-hidden="true" />;
}

export function ChatNewEntryLauncher({
  disabled = false,
  reducedMotion = false,
  onSelectAction,
}: {
  disabled?: boolean;
  reducedMotion?: boolean;
  onSelectAction: (action: ReceptionistAction) => void;
}) {
  const panelId = useId();
  const [expanded, setExpanded] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!expanded) return;
    const dock = dockRef.current;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setExpanded(false);
      triggerRef.current?.focus({ preventScroll: true });
    };
    dock?.addEventListener('keydown', handleKeyDown);
    const rafId = window.requestAnimationFrame(() => {
      panelRef.current?.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
      });
    });
    return () => {
      dock?.removeEventListener('keydown', handleKeyDown);
      window.cancelAnimationFrame(rafId);
    };
  }, [expanded, reducedMotion]);

  return (
    <div ref={dockRef} className={styles.newEntryDock}>
      <button
        ref={triggerRef}
        type="button"
        className={[styles.newEntryTriggerBtn, expanded ? styles.newEntryTriggerBtnOpen : '']
          .filter(Boolean)
          .join(' ')}
        aria-expanded={expanded}
        aria-controls={expanded ? panelId : undefined}
        disabled={disabled}
        onClick={() => setExpanded((previous) => !previous)}
      >
        <span className={styles.newEntryTriggerBadge} aria-hidden="true">
          <Plus size={15} strokeWidth={2.4} />
        </span>
        <span className={styles.newEntryTriggerText}>Start a New Entry</span>
        <ChevronDown
          size={16}
          className={[
            styles.newEntryTriggerChevron,
            expanded ? styles.newEntryTriggerChevronOpen : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-hidden="true"
        />
      </button>

      {expanded ? (
        <div
          ref={panelRef}
          id={panelId}
          className={styles.newEntryCard}
          role="region"
          aria-label="Choose a new entry"
        >
          <p className={styles.newEntrySubtitle}>Choose what you would like to start next:</p>

          <div className={styles.newEntryOptionList} role="group" aria-label="New entry options">
            {NEW_ENTRY_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={styles.newEntryOptionBtn}
                disabled={disabled}
                onClick={() => {
                  setExpanded(false);
                  onSelectAction(option.action);
                }}
              >
                <span className={styles.newEntryOptionIcon} aria-hidden="true">
                  <EntryOptionIcon id={option.id} />
                </span>
                <span className={styles.newEntryOptionCopy}>
                  <span className={styles.newEntryOptionTitle}>{option.title}</span>
                  <span className={styles.newEntryOptionDesc}>{option.description}</span>
                </span>
                <ArrowRight size={15} className={styles.newEntryOptionArrow} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
