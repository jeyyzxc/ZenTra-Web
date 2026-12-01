'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  MessageSquareQuote,
  Package,
  Pencil,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import ZionDatePicker from '@/components/client/ZionDatePicker';
import ZionSelectPopover from '@/components/client/ZionSelectPopover';
import { useReducedMotion } from '@/components/shared/useReducedMotion';
import {
  TESTIMONY_EDIT_COOLDOWN_SECONDS,
  TESTIMONY_EDIT_WINDOW_HOURS,
  TESTIMONY_MAX_EDITS,
  type PublicTestimoniesResponse,
  type PublicTestimony,
} from '@/lib/testimony-types';

const TESTIMONIES_PER_GROUP = 3;
const GROUP_AUTO_SWITCH_MS = 6000;

const FALLBACK_EVENT_TYPES = [
  'Wedding Reception',
  'Debut',
  'Birthday',
  'Christening',
  'Gender Reveal',
  'Christmas Party',
  'Anniversary',
  'Reunion',
  'Corporate Event',
  'Custom Event',
];

const TESTIMONY_PLACEHOLDERS = [
  'Share what made your celebration special...',
  'How was the food, service, and venue atmosphere?',
  'What moment stood out most for you and your guests?',
  'Tell future celebrants what you loved about Zion...',
];

const EMPTY_FORM = {
  clientName: '',
  eventType: '',
  eventDate: '',
  packageName: '',
  overallRating: 0,
  approachRating: 0,
  foodRating: 0,
  serviceRating: 0,
  venueRating: 0,
  communicationRating: 0,
  comment: '',
  consent: false,
};

function Stars({ value, size = 'h-4 w-4' }: { value: number; size?: string }) {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1"
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${size} shrink-0 ${star <= value ? 'fill-[var(--palette-gold-hover)] text-accent-ink' : 'text-neutral-300'}`}
          strokeWidth={1.8}
        />
      ))}
    </span>
  );
}

function StarInput({
  label,
  value,
  onChange,
  required = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  required?: boolean;
}) {
  const [hovered, setHovered] = useState(0);
  const display = hovered || value;
  const ratingLabel = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'][display];

  return (
    <fieldset className="rounded-2xl border border-zion-accent/20 bg-surface/80 p-4 shadow-sm transition-all duration-300 hover:border-zion-accent/45 hover:bg-surface">
      <legend className="px-1 font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink">
        {label}
        {required && <span className="text-accent-ink"> *</span>}
      </legend>
      <div
        className="mt-2 flex items-center justify-between gap-2"
        onMouseLeave={() => setHovered(0)}
      >
        <div className="flex items-center gap-0.5">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              onMouseEnter={() => setHovered(star)}
              className="rounded-lg p-1 transition-transform duration-200 hover:scale-115 focus:outline-none focus:ring-2 focus:ring-zion-accent"
              aria-label={`${star} star${star > 1 ? 's' : ''} for ${label}`}
            >
              <Star
                className={`h-6 w-6 transition-colors duration-200 sm:h-7 sm:w-7 ${
                  star <= display
                    ? 'fill-[var(--palette-client-button)] text-accent-ink'
                    : 'text-neutral-300'
                }`}
              />
            </button>
          ))}
        </div>
        <span
          className={`rounded-full px-2.5 py-1 font-sans text-xs font-semibold transition-colors ${
            display > 0
              ? 'bg-[var(--palette-client-button)]/25 text-ink'
              : 'bg-zion-accent/10 text-muted'
          }`}
        >
          {ratingLabel || 'Select'}
        </span>
      </div>
    </fieldset>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value));
}

function RatingDetail({ label, value }: { label: string; value: number | null }) {
  if (!value) return null;
  return (
    <div className="flex items-center justify-between gap-4 py-1.5 first:pt-0 last:pb-0">
      <span className="font-sans text-xs font-bold uppercase tracking-[0.12em] text-muted">
        {label}
      </span>
      <Stars value={value} size="h-4 w-4" />
    </div>
  );
}

function TestimonyCard({
  testimony,
  onEdit,
}: {
  testimony: PublicTestimony;
  onEdit?: (entry: PublicTestimony) => void;
}) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[2rem] border border-white/80 bg-surface/75 shadow-[0_18px_60px_color-mix(in_srgb,var(--palette-night)_8%,transparent)] backdrop-blur-md transition duration-500 hover:-translate-y-1 hover:shadow-[0_24px_70px_color-mix(in_srgb,var(--palette-gold)_16%,transparent)]">
      {testimony.photoUrl && (
        <div className="relative h-56 shrink-0 overflow-hidden">
          <Image
            src={testimony.photoUrl}
            alt={`${testimony.clientName}'s ${testimony.eventType} at Zion Events Place`}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover transition duration-700 group-hover:scale-105"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col p-6 md:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-sahitya text-2xl font-bold text-ink">{testimony.clientName}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2.5 text-sm text-muted">
              <span>{testimony.eventType}</span>
              <span aria-hidden="true" className="h-3.5 w-px bg-zion-accent/40" />
              <span>{formatDate(testimony.eventDate)}</span>
            </p>
          </div>
          <div className="rounded-full border border-zion-accent/25 bg-[var(--palette-gold-soft)]/75 px-3 py-1.5">
            <Stars value={testimony.overallRating} />
          </div>
        </div>

        {testimony.packageName && (
          <p className="mt-4 inline-flex w-fit rounded-full bg-[var(--palette-forest)]/8 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-ink">
            {testimony.packageName}
          </p>
        )}

        {testimony.comment.trim() && (
          <>
            <MessageSquareQuote className="mt-6 h-8 w-8 text-accent-ink/60" />
            <p className="mt-3 whitespace-pre-wrap font-serif text-[17px] leading-7 text-muted">
              “{testimony.comment}”
            </p>
          </>
        )}

        <div className="mt-6 flex flex-col divide-y divide-zion-accent/10 rounded-2xl border border-zion-accent/15 bg-[var(--palette-paper)]/70 p-4">
          <RatingDetail label="Approach" value={testimony.approachRating} />
          <RatingDetail label="Food" value={testimony.foodRating} />
          <RatingDetail label="Service" value={testimony.serviceRating} />
          <RatingDetail label="Venue" value={testimony.venueRating} />
          <RatingDetail label="Communication" value={testimony.communicationRating} />
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2.5 border-t border-zion-accent/15 pt-4">
          <p className="text-xs text-muted">
            Shared {formatDate(testimony.submittedAt)}
            {testimony.isEdited ? (
              <span className="ml-1.5 inline-flex items-center rounded-full border border-zion-accent/25 bg-[var(--palette-paper)] px-2 py-0.5 font-sans text-xs font-semibold text-ink/75">
                Edited
              </span>
            ) : null}
          </p>

          {onEdit ? (
            testimony.editPolicy?.lockedReason ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-zion-accent/20 bg-[var(--palette-paper)] px-3 py-1.5 font-sans text-xs font-medium text-muted">
                <Clock className="h-3.5 w-3.5 shrink-0 text-accent-ink" aria-hidden="true" />
                <span>{testimony.editPolicy.lockedReason}</span>
              </span>
            ) : testimony.canEdit && testimony.editPolicy ? (
              <button
                type="button"
                onClick={() => onEdit(testimony)}
                aria-label={`Edit your testimony for ${testimony.eventType}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-[var(--palette-client-button)] bg-[var(--palette-cream)] px-4 py-2 font-sans text-xs font-bold text-ink shadow-2xs transition-all duration-200 hover:bg-[var(--palette-client-button)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
              >
                <Pencil className="h-3.5 w-3.5 text-ink" aria-hidden="true" />
                <span>Edit</span>
                <span className="rounded-full bg-[var(--palette-white)] px-2 py-0.5 text-xs font-semibold text-ink/80">
                  {testimony.editPolicy.remainingEdits}/{testimony.editPolicy.maxEdits}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onEdit(testimony)}
                aria-label={`Edit testimony by ${testimony.clientName}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-zion-accent/35 bg-[var(--palette-paper)] px-4 py-2 font-sans text-xs font-semibold text-ink shadow-2xs transition-all duration-200 hover:border-zion-accent hover:bg-[var(--palette-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2"
              >
                <Pencil className="h-3.5 w-3.5 text-accent-ink" aria-hidden="true" />
                <span>Edit</span>
              </button>
            )
          ) : null}
        </div>
      </div>
    </article>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select...',
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<'down' | 'up'>('down');
  const ref = useRef<HTMLDivElement>(null);

  const toggleOpen = () => {
    if (!open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setDirection(spaceBelow < 250 ? 'up' : 'down');
    }
    setOpen(!open);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selected = options.find((opt) => opt.value === value);

  return (
    <div className="flex-1 min-w-[140px]">
      {label && (
        <label className="mb-1.5 block text-xs font-bold uppercase tracking-[0.14em] text-gray-500">
          {label}
        </label>
      )}
      <div className={`relative group/input ${open ? 'z-50' : 'z-10'}`} ref={ref}>
        <button
          type="button"
          onClick={toggleOpen}
          className={`flex h-[46px] w-full items-center justify-between rounded-xl border ${open ? 'border-zion-accent bg-surface ring-2 ring-zion-accent/20 ' : 'border-zion-accent/20 bg-surface '} px-4 font-sans text-sm shadow-sm transition-all duration-300 hover:border-zion-accent/50 hover:bg-[var(--palette-gold-soft)]/30 cursor-pointer`}
        >
          <span className="block min-w-0 truncate pr-10 text-left font-sans text-sm font-medium text-ink">
            {selected?.label || placeholder}
          </span>
        </button>

        <div
          className={`pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 transition-all duration-300 ${open ? 'text-accent-ink rotate-180' : 'text-gray-400 group-hover/input:text-accent-ink'}`}
        >
          <ChevronDown className="h-4 w-4" />
        </div>

        {open && (
          <div
            className={`events-scrollbar absolute left-0 z-50 max-h-64 w-full overflow-y-auto rounded-2xl border border-zion-accent/25 bg-surface/95 py-1.5 shadow-[0_12px_40px_color-mix(in_srgb,var(--palette-night)_15%,transparent)] backdrop-blur-xl ${direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'}`}
          >
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center px-4 py-2.5 text-left text-sm transition-colors ${value === opt.value ? 'bg-[var(--palette-gold-soft)] font-semibold text-accent-ink' : 'text-ink/85 hover:bg-[var(--palette-gold-soft)]/50 hover:text-ink'}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function TestimoniesClient({
  allowSubmissions = true,
  disabledMessage = 'Testimony submissions are temporarily unavailable.',
}: {
  allowSubmissions?: boolean;
  disabledMessage?: string;
}) {
  const [testimonies, setTestimonies] = useState<PublicTestimony[]>([]);
  const [filterOptions, setFilterOptions] = useState<PublicTestimoniesResponse['filterOptions']>({
    eventTypes: FALLBACK_EVENT_TYPES,
    packages: [],
  });
  const [filters, setFilters] = useState({
    eventType: '',
    rating: '',
    sort: 'recent',
    withPhotos: false,
    package: '',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTestimony, setEditingTestimony] = useState<PublicTestimony | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<PublicTestimony | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [copiedEditCode, setCopiedEditCode] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [photo, setPhoto] = useState<File | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submissionNotice, setSubmissionNotice] = useState<{
    message: string;
    flagged: boolean;
    reasons: string[];
    editCode?: string | null;
    entry?: PublicTestimony | null;
  } | null>(null);
  const reducedMotion = useReducedMotion();
  const [trackIndex, setTrackIndex] = useState(1);
  const [isTrackAnimated, setIsTrackAnimated] = useState(true);
  const [isHoverPaused, setIsHoverPaused] = useState(false);
  const isSteppingRef = useRef(false);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [typedLength, setTypedLength] = useState(0);
  const [isDeletingPlaceholder, setIsDeletingPlaceholder] = useState(false);
  const [isPlaceholderPaused, setIsPlaceholderPaused] = useState(false);
  const [placeholderCursorVisible, setPlaceholderCursorVisible] = useState(true);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (filters.eventType) params.set('eventType', filters.eventType);
    if (filters.rating) params.set('rating', filters.rating);
    if (filters.sort) params.set('sort', filters.sort);
    if (filters.withPhotos) params.set('withPhotos', 'true');
    if (filters.package) params.set('package', filters.package);
    return params.toString();
  }, [filters]);

  const loadTestimonies = useCallback(async () => {
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/client/testimonies?${query}`, { cache: 'no-store' });
      const payload = (await response.json()) as PublicTestimoniesResponse;
      if (!response.ok) throw new Error(payload.error || 'Unable to load testimonies.');
      setTestimonies(payload.testimonies);
      setIsTrackAnimated(false);
      setTrackIndex(1);
      isSteppingRef.current = false;
      setFilterOptions({
        eventTypes: payload.filterOptions.eventTypes.length
          ? payload.filterOptions.eventTypes
          : FALLBACK_EVENT_TYPES,
        packages: payload.filterOptions.packages,
      });
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Unable to load testimonies.');
    } finally {
      setIsLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadTestimonies(), 150);
    return () => window.clearTimeout(timeout);
  }, [loadTestimonies]);

  const updateRating = (
    key:
      | 'overallRating'
      | 'approachRating'
      | 'foodRating'
      | 'serviceRating'
      | 'venueRating'
      | 'communicationRating',
    value: number,
  ) => setForm((current) => ({ ...current, [key]: value }));

  const closeModal = useCallback(() => {
    setIsFormOpen(false);
    setEditingTestimony(null);
    setRemoveExistingPhoto(false);
    setPhoto(null);
    setHoneypot('');
    setSubmitError('');
  }, []);

  const openCreateModal = useCallback(() => {
    setEditingTestimony(null);
    setForm(EMPTY_FORM);
    setPhoto(null);
    setRemoveExistingPhoto(false);
    setHoneypot('');
    setSubmitError('');
    setIsFormOpen(true);
  }, []);

  const openEditModal = useCallback((entry: PublicTestimony) => {
    setEditingTestimony(entry);
    setForm({
      clientName: entry.clientName,
      eventType: entry.eventType,
      eventDate: entry.eventDate.slice(0, 10),
      packageName: entry.packageName ?? '',
      overallRating: entry.overallRating,
      approachRating: entry.approachRating,
      foodRating: entry.foodRating,
      serviceRating: entry.serviceRating,
      venueRating: entry.venueRating ?? 0,
      communicationRating: entry.communicationRating ?? 0,
      comment: entry.comment,
      consent: true,
    });
    setPhoto(null);
    setRemoveExistingPhoto(false);
    setHoneypot('');
    setSubmitError('');
    setIsFormOpen(true);
  }, []);

  const closeVerifyModal = useCallback(() => {
    setVerifyTarget(null);
    setVerifyCode('');
    setVerifyError('');
    setHoneypot('');
  }, []);

  const handleRequestEdit = useCallback(
    (entry: PublicTestimony) => {
      if (entry.canEdit) {
        openEditModal(entry);
        return;
      }
      setVerifyTarget(entry);
      setVerifyCode('');
      setVerifyError('');
      setHoneypot('');
    },
    [openEditModal],
  );

  const handleVerifyEditCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!verifyTarget) return;
    const trimmed = verifyCode.trim();
    if (!trimmed) {
      setVerifyError('Please enter your private edit code.');
      return;
    }

    setIsVerifyingCode(true);
    setVerifyError('');
    try {
      const response = await fetch(
        `/api/client/testimonies/${encodeURIComponent(verifyTarget.id)}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ editCode: trimmed, website: honeypot }),
        },
      );
      const payload = (await response.json()) as {
        error?: string;
        testimony?: PublicTestimony;
      };
      if (!response.ok || !payload.testimony) {
        throw new Error(payload.error || 'Invalid edit code.');
      }

      const unlocked = payload.testimony;
      setTestimonies((current) =>
        current.map((item) => (item.id === unlocked.id ? unlocked : item)),
      );
      closeVerifyModal();
      openEditModal(unlocked);
    } catch (caughtError) {
      setVerifyError(
        caughtError instanceof Error ? caughtError.message : 'Unable to verify edit code.',
      );
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError('');

    if (!allowSubmissions) {
      setSubmitError(disabledMessage);
      return;
    }

    if (!form.eventType) {
      setSubmitError('Please select an event type.');
      return;
    }

    if (!form.eventDate) {
      setSubmitError('Please select your event date.');
      return;
    }

    if (!form.overallRating || !form.approachRating || !form.foodRating || !form.serviceRating) {
      setSubmitError('Overall, approach, food, and service ratings are required.');
      return;
    }

    const trimmedComment = form.comment.trim();
    if (trimmedComment.length > 0 && trimmedComment.length < 8) {
      setSubmitError(
        'If you write a testimony, please enter at least 8 characters (or leave it blank).',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if ((key === 'venueRating' || key === 'communicationRating') && Number(value) === 0) {
          body.set(key, '');
          return;
        }
        body.set(key, String(value));
      });
      body.set('website', honeypot);
      if (editingTestimony) {
        body.set('removePhoto', String(removeExistingPhoto));
      }
      if (photo) body.set('photo', photo);

      const endpoint = editingTestimony
        ? `/api/client/testimonies/${encodeURIComponent(editingTestimony.id)}`
        : '/api/client/testimonies';
      const method = editingTestimony ? 'PATCH' : 'POST';

      const response = await fetch(endpoint, { method, body });
      const payload = (await response.json()) as {
        error?: string;
        message?: string;
        flagged?: boolean;
        flagReasons?: string[];
        editCode?: string | null;
        testimony?: PublicTestimony | null;
      };
      if (!response.ok) {
        throw new Error(
          payload.error ||
            (editingTestimony ? 'Unable to update testimony.' : 'Unable to submit testimony.'),
        );
      }

      if (editingTestimony) {
        if (payload.flagged) {
          setTestimonies((current) => current.filter((item) => item.id !== editingTestimony.id));
        } else if (payload.testimony) {
          const updated = payload.testimony;
          setTestimonies((current) =>
            current.map((item) => (item.id === updated.id ? updated : item)),
          );
        }
        void loadTestimonies();
      } else if (!payload.flagged && payload.testimony) {
        const created = payload.testimony;
        setTestimonies((current) => [created, ...current.filter((item) => item.id !== created.id)]);
        setIsTrackAnimated(false);
        setTrackIndex(1);
        isSteppingRef.current = false;
      }

      setCopiedEditCode(false);
      setSubmissionNotice({
        message: payload.flagged
          ? payload.message ||
            'Your testimony was automatically tagged for safety review and placed on hold.'
          : editingTestimony
            ? payload.message || 'Your testimony has been updated and is live below.'
            : 'Your testimony is now live. You can edit it directly from this browser for 24 hours, or save your private edit code below.',
        flagged: Boolean(payload.flagged),
        reasons: payload.flagReasons ?? [],
        editCode: !editingTestimony ? (payload.editCode ?? null) : null,
        entry: !payload.flagged ? (payload.testimony ?? null) : null,
      });
      setForm(EMPTY_FORM);
      closeModal();
    } catch (caughtError) {
      setSubmitError(
        caughtError instanceof Error
          ? caughtError.message
          : editingTestimony
            ? 'Unable to update testimony.'
            : 'Unable to submit testimony.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (!isFormOpen && !verifyTarget) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (verifyTarget) {
          closeVerifyModal();
        } else {
          closeModal();
        }
      }
    };
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFormOpen, verifyTarget, closeModal, closeVerifyModal]);

  useEffect(() => {
    if (!submissionNotice || submissionNotice.editCode) return;
    const timeout = window.setTimeout(() => setSubmissionNotice(null), 6500);
    return () => window.clearTimeout(timeout);
  }, [submissionNotice]);

  const testimonyGroups = useMemo(() => {
    const chunks: PublicTestimony[][] = [];
    for (let i = 0; i < testimonies.length; i += TESTIMONIES_PER_GROUP) {
      chunks.push(testimonies.slice(i, i + TESTIMONIES_PER_GROUP));
    }
    return chunks;
  }, [testimonies]);

  const totalGroups = testimonyGroups.length;

  // Seamless circular track: [lastGroupClone, ...realGroups, firstGroupClone]
  const circularSlides = useMemo(() => {
    if (totalGroups <= 1) {
      return testimonyGroups.map((items, index) => ({
        key: `group-${index}`,
        items,
      }));
    }
    return [
      { key: `clone-last-${totalGroups - 1}`, items: testimonyGroups[totalGroups - 1] },
      ...testimonyGroups.map((items, index) => ({
        key: `group-${index}`,
        items,
      })),
      { key: 'clone-first-0', items: testimonyGroups[0] },
    ];
  }, [testimonyGroups, totalGroups]);

  const effectiveTrackIndex =
    totalGroups <= 1 ? 0 : Math.min(Math.max(trackIndex, 0), totalGroups + 1);

  const snapLoopBoundaryIfNeeded = useCallback(
    (index: number) => {
      if (totalGroups <= 1) return;
      if (index === totalGroups + 1) {
        setIsTrackAnimated(false);
        setTrackIndex(1);
      } else if (index === 0) {
        setIsTrackAnimated(false);
        setTrackIndex(totalGroups);
      }
      isSteppingRef.current = false;
    },
    [totalGroups],
  );

  const stepGroup = useCallback(
    (direction: 1 | -1) => {
      if (totalGroups < 2) return;
      if (reducedMotion) {
        setIsTrackAnimated(false);
        setTrackIndex((current) => {
          const currentReal =
            current <= 0 ? totalGroups - 1 : current > totalGroups ? 0 : current - 1;
          const nextReal = (currentReal + direction + totalGroups) % totalGroups;
          return nextReal + 1;
        });
        return;
      }
      if (isSteppingRef.current) return;
      isSteppingRef.current = true;
      setIsTrackAnimated(true);
      setTrackIndex((current) => {
        const clamped = Math.min(Math.max(current, 1), totalGroups);
        return clamped + direction;
      });
    },
    [reducedMotion, totalGroups],
  );

  // Safety release in case transitionend doesn't fire (e.g., backgrounded tab)
  useEffect(() => {
    if (totalGroups < 2 || reducedMotion) return;
    if (effectiveTrackIndex === 0 || effectiveTrackIndex === totalGroups + 1) {
      const timer = window.setTimeout(() => {
        snapLoopBoundaryIfNeeded(effectiveTrackIndex);
      }, 760);
      return () => window.clearTimeout(timer);
    }
    if (isSteppingRef.current) {
      const release = window.setTimeout(() => {
        isSteppingRef.current = false;
      }, 760);
      return () => window.clearTimeout(release);
    }
  }, [effectiveTrackIndex, reducedMotion, snapLoopBoundaryIfNeeded, totalGroups]);

  useEffect(() => {
    if (isHoverPaused || isFormOpen || verifyTarget || totalGroups < 2) return;
    if (reducedMotion) return;
    const interval = window.setInterval(() => stepGroup(1), GROUP_AUTO_SWITCH_MS);
    return () => window.clearInterval(interval);
  }, [isHoverPaused, isFormOpen, verifyTarget, reducedMotion, stepGroup, totalGroups]);

  const activePlaceholderText =
    TESTIMONY_PLACEHOLDERS[placeholderIndex] ?? TESTIMONY_PLACEHOLDERS[0];
  const shouldAnimatePlaceholder = isFormOpen && !reducedMotion && form.comment.length === 0;

  useEffect(() => {
    if (!shouldAnimatePlaceholder) return;

    let delay = isDeletingPlaceholder ? 20 : 38;
    if (!isDeletingPlaceholder && typedLength === activePlaceholderText.length) {
      delay = isPlaceholderPaused ? 1700 : 100;
    } else if (isDeletingPlaceholder && typedLength === 0) {
      delay = 280;
    }

    const timer = window.setTimeout(() => {
      if (!isDeletingPlaceholder) {
        if (typedLength < activePlaceholderText.length) {
          setTypedLength((count) => count + 1);
          setIsPlaceholderPaused(false);
        } else if (!isPlaceholderPaused) {
          setIsPlaceholderPaused(true);
        } else {
          setIsDeletingPlaceholder(true);
          setIsPlaceholderPaused(false);
        }
      } else if (typedLength > 0) {
        setTypedLength((count) => count - 1);
      } else {
        setIsDeletingPlaceholder(false);
        setPlaceholderIndex((current) => (current + 1) % TESTIMONY_PLACEHOLDERS.length);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    shouldAnimatePlaceholder,
    activePlaceholderText.length,
    typedLength,
    isDeletingPlaceholder,
    isPlaceholderPaused,
  ]);

  useEffect(() => {
    if (!shouldAnimatePlaceholder || !isPlaceholderPaused) return;
    const blink = window.setInterval(() => {
      setPlaceholderCursorVisible((visible) => !visible);
    }, 480);
    return () => window.clearInterval(blink);
  }, [shouldAnimatePlaceholder, isPlaceholderPaused]);

  const modalInputClasses =
    'w-full rounded-2xl border border-zion-accent/25 bg-surface/85 py-3.5 pl-11 pr-4 font-sans text-sm font-normal text-ink shadow-sm transition-all duration-300 placeholder:text-muted/70 hover:border-zion-accent/45 hover:bg-surface focus:border-zion-accent focus:bg-surface focus:outline-none focus:ring-4 focus:ring-zion-accent/15';

  return (
    <>
      <section className="relative z-10 mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 md:px-8 md:py-12">
        <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-accent-ink">
              Real celebrations. Real stories.
            </p>
            <h1 className="mt-3 font-sahitya text-4xl text-ink md:text-5xl">
              Experiences worth sharing
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              if (allowSubmissions) {
                openCreateModal();
              } else {
                setSubmissionNotice(null);
                setSubmitError(disabledMessage);
              }
            }}
            disabled={!allowSubmissions}
            className="group relative inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-full border-2 border-[var(--palette-client-button)] bg-[var(--palette-client-button)] px-7 py-3.5 text-sm font-bold uppercase tracking-[0.14em] text-ink shadow-lg transition-all duration-500 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-14px_color-mix(in_srgb,var(--palette-client-button)_65%,transparent)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 translate-y-full bg-[var(--palette-client-button-hover)] transition-transform duration-500 ease-in-out group-hover:translate-y-0 motion-reduce:hidden"
            />
            <span className="relative z-10 inline-flex items-center gap-2">
              <MessageSquareQuote className="h-5 w-5" aria-hidden="true" />
              Share Your Experience
            </span>
          </button>
        </div>

        {!allowSubmissions && (
          <div className="mb-8 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-800">
            {disabledMessage}
          </div>
        )}

        {submissionNotice && (
          <div
            role={submissionNotice.flagged ? 'alert' : 'status'}
            aria-live="polite"
            className={`mb-8 flex items-start justify-between gap-4 rounded-2xl border px-5 py-4 shadow-sm animate-[fadeIn_300ms_ease-out] ${
              submissionNotice.flagged
                ? 'border-[var(--palette-danger)]/45 bg-[var(--palette-danger-soft)] text-[var(--palette-danger)]'
                : 'border-[var(--palette-success)]/30 bg-[var(--palette-success-soft)] text-[var(--palette-success)]'
            }`}
          >
            <div className="flex items-start gap-3">
              {submissionNotice.flagged ? (
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="font-sans text-sm font-bold">
                  {submissionNotice.flagged
                    ? 'Entry placed on hold for safety review'
                    : 'Successfully shared'}
                </p>
                <p className="mt-0.5 font-sans text-sm text-ink/85">{submissionNotice.message}</p>
                {submissionNotice.editCode && !submissionNotice.flagged ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[var(--palette-gold)]/45 bg-[var(--palette-white)] px-3.5 py-1.5 font-mono text-xs font-bold tracking-wider text-ink">
                      <KeyRound className="h-3.5 w-3.5 text-accent-ink" aria-hidden="true" />
                      <span>Edit Code: {submissionNotice.editCode}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (submissionNotice.editCode) {
                          void navigator.clipboard
                            ?.writeText(submissionNotice.editCode)
                            .then(() => {
                              setCopiedEditCode(true);
                              window.setTimeout(() => setCopiedEditCode(false), 2000);
                            })
                            .catch(() => undefined);
                        }
                      }}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--palette-gold)]/40 bg-[var(--palette-white)] px-3.5 py-1.5 font-sans text-xs font-semibold text-ink transition-colors hover:bg-[var(--palette-cream)]"
                    >
                      {copiedEditCode ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[var(--palette-success)]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                    {submissionNotice.entry && allowSubmissions ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (submissionNotice.entry) {
                            openEditModal(submissionNotice.entry);
                          }
                        }}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--palette-client-button)] bg-[var(--palette-client-button)] px-3.5 py-1.5 font-sans text-xs font-bold text-ink transition-colors hover:bg-[var(--palette-client-button-hover)]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit Now</span>
                      </button>
                    ) : null}
                  </div>
                ) : null}
                {submissionNotice.flagged && submissionNotice.reasons.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {submissionNotice.reasons.map((reason) => (
                      <span
                        key={reason}
                        className="inline-flex items-center rounded-full border border-[var(--palette-danger)]/35 bg-white/80 px-2.5 py-0.5 font-sans text-xs font-semibold text-[var(--palette-danger)]"
                      >
                        {reason}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss status indicator"
              onClick={() => setSubmissionNotice(null)}
              className="rounded-full p-1 text-muted transition-colors hover:bg-black/5 hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="relative z-30 mb-8 rounded-[1.75rem] border border-white/80 bg-surface/65 p-4 shadow-sm backdrop-blur-md md:p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-ink">
            <SlidersHorizontal className="h-4 w-4 text-accent-ink" />
            Browse testimonies
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 relative z-40">
            <FilterSelect
              value={filters.eventType}
              onChange={(value) => setFilters((current) => ({ ...current, eventType: value }))}
              options={[
                { value: '', label: 'All event types' },
                ...filterOptions.eventTypes.map((type) => ({ value: type, label: type })),
              ]}
            />
            <FilterSelect
              value={filters.rating}
              onChange={(value) => setFilters((current) => ({ ...current, rating: value }))}
              options={[
                { value: '', label: 'All ratings' },
                ...[5, 4, 3, 2, 1].map((rating) => ({
                  value: String(rating),
                  label: `${rating} star${rating === 1 ? '' : 's'}`,
                })),
              ]}
            />
            <FilterSelect
              value={filters.sort}
              onChange={(value) => setFilters((current) => ({ ...current, sort: value }))}
              options={[
                { value: 'recent', label: 'Most recent' },
                { value: 'highest', label: 'Highest rated' },
              ]}
            />
            <FilterSelect
              value={filters.package}
              onChange={(value) => setFilters((current) => ({ ...current, package: value }))}
              options={[
                { value: '', label: 'All packages' },
                ...filterOptions.packages.map((pkg) => ({ value: pkg, label: pkg })),
              ]}
            />
            <FilterSelect
              value={filters.withPhotos ? 'true' : ''}
              onChange={(value) =>
                setFilters((current) => ({ ...current, withPhotos: value === 'true' }))
              }
              options={[
                { value: '', label: 'Any photo' },
                { value: 'true', label: 'With photos' },
              ]}
            />
          </div>
        </div>

        {error ? (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-10 text-center">
            <p className="font-bold text-red-700">Unable to load testimonies.</p>
            <p className="mt-1 text-sm text-red-600">Please try again later.</p>
            <button
              type="button"
              onClick={() => void loadTestimonies()}
              className="mt-5 rounded-full bg-red-700 px-5 py-2 text-sm font-bold text-white"
            >
              Try again
            </button>
          </div>
        ) : isLoading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-96 animate-pulse rounded-[2rem] border border-white/70 bg-surface/50"
              />
            ))}
          </div>
        ) : testimonies.length === 0 ? (
          <div className="rounded-[2rem] border border-dashed border-zion-accent/40 bg-surface/50 px-6 py-20 text-center">
            <MessageSquareQuote className="mx-auto h-12 w-12 text-accent-ink" />
            <h3 className="mt-5 font-sahitya text-3xl text-ink">No testimonies yet.</h3>
            <p className="mt-2 text-muted">
              Be the first to share your Zion Events Place experience.
            </p>
          </div>
        ) : (
          <div
            className="relative"
            onMouseEnter={() => setIsHoverPaused(true)}
            onMouseLeave={() => setIsHoverPaused(false)}
            onFocusCapture={() => setIsHoverPaused(true)}
            onBlurCapture={() => setIsHoverPaused(false)}
          >
            {totalGroups > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => stepGroup(-1)}
                  aria-label="Previous testimony group"
                  className="touch-target absolute left-1 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-zion-accent/30 bg-surface/95 text-ink shadow-md backdrop-blur-md transition-all duration-300 hover:scale-105 hover:border-zion-accent hover:bg-[var(--palette-client-button)] motion-reduce:transform-none sm:-left-4 lg:-left-5"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => stepGroup(1)}
                  aria-label="Next testimony group"
                  className="touch-target absolute right-1 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-zion-accent/30 bg-surface/95 text-ink shadow-md backdrop-blur-md transition-all duration-300 hover:scale-105 hover:border-zion-accent hover:bg-[var(--palette-client-button)] motion-reduce:transform-none sm:-right-4 lg:-right-5"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </>
            )}

            <div className="overflow-hidden py-3 -my-3">
              <div
                onTransitionEnd={(event) => {
                  if (event.target !== event.currentTarget || event.propertyName !== 'transform') {
                    return;
                  }
                  snapLoopBoundaryIfNeeded(effectiveTrackIndex);
                }}
                style={{
                  transform: `translate3d(-${effectiveTrackIndex * 100}%, 0, 0)`,
                }}
                className={`flex will-change-transform ${
                  isTrackAnimated && !reducedMotion
                    ? 'transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]'
                    : 'transition-none'
                }`}
              >
                {circularSlides.map((slide, slideIdx) => {
                  const isActiveSlide = slideIdx === effectiveTrackIndex;
                  const isSnapPartner =
                    (effectiveTrackIndex === totalGroups + 1 && slideIdx === 1) ||
                    (effectiveTrackIndex === 0 && slideIdx === totalGroups);
                  return (
                    <div
                      key={slide.key}
                      aria-hidden={!isActiveSlide}
                      inert={!isActiveSlide}
                      className={`w-full shrink-0 ${
                        isTrackAnimated && !reducedMotion
                          ? 'transition-opacity duration-500 ease-out'
                          : 'transition-none'
                      } ${isActiveSlide || isSnapPartner ? 'opacity-100' : 'opacity-50'}`}
                    >
                      <div
                        className={`grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 xl:grid-cols-3 ${
                          totalGroups > 1 ? 'px-12 sm:px-8' : ''
                        }`}
                      >
                        {slide.items.map((testimony) => (
                          <TestimonyCard
                            key={`${slide.key}-${testimony.id}`}
                            testimony={testimony}
                            onEdit={allowSubmissions ? handleRequestEdit : undefined}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {verifyTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="verify-edit-title"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) {
              closeVerifyModal();
            }
          }}
          className="fixed inset-0 z-[160] flex items-center justify-center overscroll-contain bg-black/55 px-4 py-6 backdrop-blur-md animate-[fadeIn_200ms_ease-out]"
        >
          <div className="relative w-full max-w-md overflow-hidden rounded-[2rem] border border-zion-accent/30 bg-[var(--palette-paper)] p-6 shadow-[0_32px_90px_-24px_color-mix(in_srgb,var(--palette-night)_45%,transparent)] sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--palette-client-button)]/30 px-3 py-1 font-sans text-xs font-bold uppercase tracking-[0.18em] text-ink">
                  <KeyRound className="h-3.5 w-3.5 text-accent-ink" aria-hidden="true" />
                  Verify Ownership
                </span>
                <h2
                  id="verify-edit-title"
                  className="mt-2 font-sahitya text-2xl font-bold text-ink sm:text-3xl"
                >
                  Edit {verifyTarget.clientName}&apos;s entry
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close edit verification dialog"
                onClick={closeVerifyModal}
                className="touch-target flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-zion-accent/25 bg-surface/80 text-muted transition-colors hover:border-[var(--palette-client-button)] hover:bg-[var(--palette-client-button)] hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 font-sans text-xs leading-relaxed text-ink/75 sm:text-sm">
              Enter the private edit code provided when this entry was submitted. Entries submitted
              from this browser unlock automatically for {TESTIMONY_EDIT_WINDOW_HOURS} hours.
            </p>

            <form onSubmit={handleVerifyEditCode} className="mt-5 space-y-4">
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(event) => setHoneypot(event.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="sr-only"
              />

              <div>
                <label
                  htmlFor="testimony-verify-code"
                  className="mb-1.5 block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink"
                >
                  Private Edit Code
                </label>
                <input
                  id="testimony-verify-code"
                  type="text"
                  required
                  maxLength={16}
                  autoComplete="off"
                  value={verifyCode}
                  onChange={(event) => {
                    setVerifyCode(event.target.value.toUpperCase());
                    setVerifyError('');
                  }}
                  placeholder="e.g., AB3-9KM"
                  className="w-full min-h-12 rounded-2xl border-2 border-[var(--palette-gold)]/45 bg-[var(--palette-white)] px-4 py-3 font-mono text-sm font-semibold tracking-wider text-ink placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-muted/70 focus:border-zion-accent focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                />
              </div>

              {verifyError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--palette-danger)]/35 bg-[var(--palette-danger-soft)] px-3.5 py-2.5 font-sans text-xs font-semibold text-[var(--palette-danger)]"
                >
                  {verifyError}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeVerifyModal}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-zion-accent/30 px-5 py-2.5 font-sans text-xs font-bold uppercase tracking-[0.14em] text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingCode}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-[var(--palette-client-button)] bg-[var(--palette-client-button)] px-6 py-2.5 font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink shadow-xs transition-colors hover:bg-[var(--palette-client-button-hover)] disabled:opacity-60"
                >
                  {isVerifyingCode ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isVerifyingCode ? 'Verifying…' : 'Unlock & Edit'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isFormOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-experience-title"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
          className="fixed inset-0 z-[160] flex items-center justify-center overscroll-contain bg-black/55 px-3 py-6 backdrop-blur-md animate-[fadeIn_200ms_ease-out]"
        >
          <div className="events-scrollbar relative max-h-[92vh] w-full max-w-4xl overflow-y-auto overscroll-contain rounded-[2rem] border border-zion-accent/25 bg-[var(--palette-paper)] shadow-[0_32px_90px_-24px_color-mix(in_srgb,var(--palette-night)_45%,transparent)]">
            {/* Top gold accent bar */}
            <div
              aria-hidden="true"
              className="pointer-events-none sticky top-0 z-20 h-1 w-full bg-gradient-to-r from-transparent via-[var(--palette-client-button)] to-transparent"
            />

            {/* Sticky Modal Header */}
            <div className="sticky top-1 z-10 border-b border-zion-accent/15 bg-[var(--palette-paper)]/95 px-6 py-5 backdrop-blur-md md:px-10">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--palette-client-button)]/25 px-3 py-1 font-sans text-xs font-bold uppercase tracking-[0.2em] text-ink">
                    {editingTestimony ? (
                      <Pencil className="h-3.5 w-3.5 text-accent-ink" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-accent-ink" aria-hidden="true" />
                    )}
                    {editingTestimony ? 'Edit Your Entry' : 'Client Testimony'}
                  </span>
                  <h2
                    id="share-experience-title"
                    className="mt-2 font-sahitya text-3xl text-ink md:text-4xl"
                  >
                    {editingTestimony ? 'Update your Zion testimony' : 'Share your Zion experience'}
                  </h2>
                  <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-zion-accent/25 bg-[var(--palette-gold-soft)]/45 px-4 py-3 text-left">
                    <ShieldCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent-ink"
                      aria-hidden="true"
                    />
                    <p className="font-sans text-xs leading-relaxed text-ink/90">
                      {editingTestimony && editingTestimony.editPolicy ? (
                        <>
                          <span className="font-bold text-ink">
                            Edit protection ({editingTestimony.editPolicy.remainingEdits} of{' '}
                            {editingTestimony.editPolicy.maxEdits} edits remaining):
                          </span>{' '}
                          To prevent spam and abuse, entries may be edited up to{' '}
                          {TESTIMONY_MAX_EDITS} times within {TESTIMONY_EDIT_WINDOW_HOURS} hours of
                          submission ({Math.round(TESTIMONY_EDIT_COOLDOWN_SECONDS / 60)}-minute
                          cooldown between edits). Updated content is automatically re-screened for
                          community safety.
                        </>
                      ) : (
                        <>
                          <span className="font-bold text-ink">Community reminder:</span> Please use
                          proper, respectful, and ethical words when sharing your experience, and
                          avoid curses, profanity, or any inappropriate or unethical remarks and
                          photos.
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={
                    editingTestimony
                      ? 'Close edit testimony dialog'
                      : 'Close share experience dialog'
                  }
                  onClick={closeModal}
                  className="touch-target flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-zion-accent/25 bg-surface/80 text-muted transition-all duration-300 hover:border-[var(--palette-client-button)] hover:bg-[var(--palette-client-button)] hover:text-ink"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <form onSubmit={submit} className="space-y-8 p-6 md:p-10">
              {/* Anti-bot honeypot field */}
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(event) => setHoneypot(event.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="sr-only"
              />
              {/* Section 01: Your Celebration */}
              <section className="space-y-5">
                <div className="flex items-center gap-3">
                  <span className="font-sans text-xs font-bold uppercase tracking-[0.2em] text-accent-ink">
                    01
                  </span>
                  <span aria-hidden="true" className="h-px w-8 bg-zion-accent/50" />
                  <h3 className="font-serif text-xl font-semibold text-ink">Your Celebration</h3>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div className="group/input">
                    <label
                      htmlFor="testimony-client-name"
                      className="mb-2 block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink"
                    >
                      Name or Nickname <span className="text-accent-ink">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <User
                        aria-hidden="true"
                        className="pointer-events-none absolute left-4 h-4 w-4 text-muted/80 transition-colors group-focus-within/input:text-accent-ink"
                      />
                      <input
                        id="testimony-client-name"
                        required
                        maxLength={160}
                        placeholder="e.g., Maria & Juan"
                        value={form.clientName}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, clientName: event.target.value }))
                        }
                        className={modalInputClasses}
                      />
                    </div>
                  </div>

                  <div className="group/input">
                    <label
                      htmlFor="testimony-package"
                      className="mb-2 block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink"
                    >
                      Package Availed{' '}
                      <span className="font-normal lowercase text-muted">(optional)</span>
                    </label>
                    <div className="relative flex items-center">
                      <Package
                        aria-hidden="true"
                        className="pointer-events-none absolute left-4 h-4 w-4 text-muted/80 transition-colors group-focus-within/input:text-accent-ink"
                      />
                      <input
                        id="testimony-package"
                        maxLength={255}
                        placeholder="e.g., Wedding Premium Package"
                        value={form.packageName}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, packageName: event.target.value }))
                        }
                        className={modalInputClasses}
                      />
                    </div>
                  </div>

                  <div className="group/input">
                    <label
                      htmlFor="testimony-event-type"
                      className="mb-2 block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink"
                    >
                      Event Type <span className="text-accent-ink">*</span>
                    </label>
                    <ZionSelectPopover
                      id="testimony-event-type"
                      value={form.eventType}
                      placeholder="Select event type"
                      leadingIcon={
                        <Sparkles aria-hidden="true" className="h-4 w-4 text-accent-ink" />
                      }
                      options={filterOptions.eventTypes.map((eventType) => ({
                        value: eventType,
                        label: eventType,
                      }))}
                      onChange={(value) => setForm((current) => ({ ...current, eventType: value }))}
                      triggerClassName="rounded-2xl border border-zion-accent/25 bg-surface/85 px-4 py-3.5 shadow-sm hover:border-zion-accent/45 hover:bg-surface focus:border-zion-accent focus:bg-surface focus:ring-4 focus:ring-zion-accent/15"
                    />
                  </div>

                  <div className="group/input">
                    <label
                      htmlFor="testimony-event-date"
                      className="mb-2 block font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink"
                    >
                      Event Date <span className="text-accent-ink">*</span>
                    </label>
                    <ZionDatePicker
                      id="testimony-event-date"
                      value={form.eventDate}
                      maxDate={new Date().toISOString().slice(0, 10)}
                      placeholder="Select event date"
                      onChange={(value) => setForm((current) => ({ ...current, eventDate: value }))}
                    />
                  </div>
                </div>
              </section>

              {/* Section 02: Ratings */}
              <section className="space-y-5 border-t border-zion-accent/15 pt-7">
                <div className="flex items-center gap-3">
                  <span className="font-sans text-xs font-bold uppercase tracking-[0.2em] text-accent-ink">
                    02
                  </span>
                  <span aria-hidden="true" className="h-px w-8 bg-zion-accent/50" />
                  <h3 className="font-serif text-xl font-semibold text-ink">
                    Rate Your Experience
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <StarInput
                    label="Overall rating"
                    value={form.overallRating}
                    onChange={(value) => updateRating('overallRating', value)}
                    required
                  />
                  <StarInput
                    label="Approach"
                    value={form.approachRating}
                    onChange={(value) => updateRating('approachRating', value)}
                    required
                  />
                  <StarInput
                    label="Food"
                    value={form.foodRating}
                    onChange={(value) => updateRating('foodRating', value)}
                    required
                  />
                  <StarInput
                    label="Service"
                    value={form.serviceRating}
                    onChange={(value) => updateRating('serviceRating', value)}
                    required
                  />
                  <StarInput
                    label="Venue"
                    value={form.venueRating}
                    onChange={(value) => updateRating('venueRating', value)}
                  />
                  <StarInput
                    label="Communication"
                    value={form.communicationRating}
                    onChange={(value) => updateRating('communicationRating', value)}
                  />
                </div>
              </section>

              {/* Section 03: Written Testimony & Photo */}
              <section className="space-y-5 border-t border-zion-accent/15 pt-7">
                <div className="flex items-center gap-3">
                  <span className="font-sans text-xs font-bold uppercase tracking-[0.2em] text-accent-ink">
                    03
                  </span>
                  <span aria-hidden="true" className="h-px w-8 bg-zion-accent/50" />
                  <h3 className="font-serif text-xl font-semibold text-ink">
                    Your Story &amp; Photo
                  </h3>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <label
                      htmlFor="testimony-comment"
                      className="font-sans text-xs font-bold uppercase tracking-[0.14em] text-ink"
                    >
                      Written Testimony{' '}
                      <span className="font-normal lowercase text-muted">(optional)</span>
                    </label>
                    <span className="font-sans text-xs font-medium text-muted">
                      {form.comment.length.toLocaleString()} / 1,000
                    </span>
                  </div>
                  <div className="relative">
                    {form.comment.length === 0 && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-5 top-4 select-none font-serif text-base leading-relaxed text-muted/70"
                      >
                        {shouldAnimatePlaceholder
                          ? activePlaceholderText.slice(0, typedLength)
                          : TESTIMONY_PLACEHOLDERS[0]}
                        {shouldAnimatePlaceholder && (
                          <span
                            className={`ml-0.5 inline-block font-sans font-light text-accent-ink transition-opacity duration-150 ${
                              isPlaceholderPaused && !placeholderCursorVisible
                                ? 'opacity-0'
                                : 'opacity-100'
                            }`}
                          >
                            |
                          </span>
                        )}
                      </span>
                    )}
                    <textarea
                      id="testimony-comment"
                      maxLength={1000}
                      rows={5}
                      value={form.comment}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, comment: event.target.value }))
                      }
                      className="w-full resize-y rounded-2xl border border-zion-accent/25 bg-surface/85 px-5 py-4 font-serif text-base leading-relaxed text-ink shadow-sm transition-all duration-300 hover:border-zion-accent/45 hover:bg-surface focus:border-zion-accent focus:bg-surface focus:outline-none focus:ring-4 focus:ring-zion-accent/15"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-zion-accent/40 bg-surface/65 p-5 transition-colors duration-300 hover:border-zion-accent/70 hover:bg-surface/90 sm:flex-row sm:items-center sm:justify-between">
                  <label className="flex flex-1 cursor-pointer items-center gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--palette-client-button)]/25 text-accent-ink shadow-sm">
                      <Camera className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-sans text-sm font-bold text-ink">
                        {editingTestimony && editingTestimony.photoUrl && !removeExistingPhoto
                          ? 'Replace existing event photo (optional)'
                          : 'Optional event photo'}
                      </span>
                      <span className="mt-0.5 block truncate font-sans text-xs text-muted">
                        {photo
                          ? photo.name
                          : editingTestimony && editingTestimony.photoUrl && !removeExistingPhoto
                            ? 'Current photo will remain attached unless replaced or removed.'
                            : 'Click to upload JPG, PNG, or WebP (up to 4 MB)'}
                      </span>
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => {
                        setPhoto(event.target.files?.[0] ?? null);
                        setRemoveExistingPhoto(false);
                      }}
                      className="sr-only"
                    />
                  </label>
                  {photo ? (
                    <button
                      type="button"
                      onClick={() => setPhoto(null)}
                      aria-label="Remove selected photo"
                      className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-full border border-zion-accent/25 bg-surface px-3.5 py-2 font-sans text-xs font-semibold text-muted transition-colors hover:border-zion-accent hover:text-ink sm:self-center"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  ) : editingTestimony && editingTestimony.photoUrl && !removeExistingPhoto ? (
                    <button
                      type="button"
                      onClick={() => setRemoveExistingPhoto(true)}
                      aria-label="Remove existing event photo"
                      className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-full border border-[var(--palette-danger)]/35 bg-[var(--palette-danger-soft)] px-3.5 py-2 font-sans text-xs font-semibold text-[var(--palette-danger)] transition-colors hover:border-[var(--palette-danger)] sm:self-center"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove Photo
                    </button>
                  ) : editingTestimony && editingTestimony.photoUrl && removeExistingPhoto ? (
                    <button
                      type="button"
                      onClick={() => setRemoveExistingPhoto(false)}
                      className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-full border border-zion-accent/35 bg-surface px-3.5 py-2 font-sans text-xs font-semibold text-ink transition-colors hover:bg-[var(--palette-cream)] sm:self-center"
                    >
                      Keep Current Photo
                    </button>
                  ) : null}
                </div>

                {!editingTestimony ? (
                  <label className="flex cursor-pointer items-start gap-3.5 rounded-2xl border border-zion-accent/20 bg-surface/75 p-4 text-sm leading-6 text-muted transition-colors hover:border-zion-accent/35">
                    <input
                      required
                      type="checkbox"
                      checked={form.consent}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, consent: event.target.checked }))
                      }
                      className="mt-1 h-4 w-4 flex-shrink-0 accent-[var(--palette-gold-ink)]"
                    />
                    <span className="font-serif">
                      I consent to Zion Events Place publishing my ratings, written testimony, and
                      any attached photo publicly right away.
                    </span>
                  </label>
                ) : null}
              </section>

              {submitError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm font-semibold text-red-700"
                >
                  {submitError}
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-zion-accent/15 pt-6 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  className="inline-flex min-h-12 items-center justify-center rounded-full border border-zion-accent/30 bg-transparent px-7 py-3 font-sans text-xs font-bold uppercase tracking-[0.16em] text-muted transition-colors duration-300 hover:border-zion-accent hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="group/submit relative inline-flex min-h-12 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--palette-client-button)] bg-[var(--palette-client-button)] px-8 py-3 font-sans text-xs font-bold uppercase tracking-[0.18em] text-ink shadow-sm transition-all duration-500 hover:shadow-[0_16px_34px_-14px_color-mix(in_srgb,var(--palette-client-button)_65%,transparent)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 translate-y-full bg-[var(--palette-client-button-hover)] transition-transform duration-500 ease-in-out group-hover/submit:translate-y-0 motion-reduce:hidden"
                  />
                  <span className="relative z-10 inline-flex items-center gap-2">
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : editingTestimony ? (
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Send
                        className="h-4 w-4 transition-transform duration-300 group-hover/submit:-translate-y-0.5 group-hover/submit:translate-x-0.5 motion-reduce:transform-none"
                        aria-hidden="true"
                      />
                    )}
                    {isSubmitting
                      ? editingTestimony
                        ? 'Saving Changes...'
                        : 'Submitting...'
                      : editingTestimony
                        ? 'Save Changes'
                        : 'Submit Testimony'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
