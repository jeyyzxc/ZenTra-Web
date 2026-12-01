'use client';
import { useEffect, useId, useRef, useState } from 'react';
import {
  ADMIN_PASSWORD_HISTORY_LIMIT,
  ADMIN_PASSWORD_MIN_LENGTH,
  evaluateAdminPasswordRules,
  money,
  paymentRules,
  validateAdminNewPassword,
} from '@/lib/admin/domain';
import { manilaInput } from './BookingDetail';
import type { AdminData, Inquiry, Mutate, Policy } from './types';
import styles from './admin.module.css';
import Image from 'next/image';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Circle,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { BRAND } from '@/config/brand';
import AdminAvatar from './AdminAvatar';
export function BookingForm({
  policy,
  inquiry,
  busy,
  mutate,
}: {
  policy: Policy;
  inquiry?: Inquiry;
  busy: boolean;
  mutate: Mutate;
}) {
  const clientNameRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    clientNameRef.current?.focus();
  }, []);
  return (
    <section className={styles.card} key={inquiry?.inquiryReference || 'new-request'}>
      <h2>New staff-entered request</h2>
      <p>
        This creates a pending request, not a confirmed booking. Contact verification and policy
        checks follow.
      </p>
      {inquiry && (
        <div className={styles.notice}>
          Inquiry {inquiry.inquiryReference}: {inquiry.message}
        </div>
      )}
      <form
        className={styles.formGrid}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            text = (k: string) => String(f.get(k) || '');
          try {
            await mutate('bookings', {
              op: 'create-booking',
              sourceInquiryId: inquiry?.id,
              booking: {
                clientName: text('clientName'),
                email: text('email'),
                phone: text('phone'),
                eventType: text('eventType'),
                packageName: text('packageName'),
                venue: 'Zion Events Place',
                startsAt: new Date(`${text('startsAt')}:00+08:00`).toISOString(),
                endsAt: new Date(`${text('endsAt')}:00+08:00`).toISOString(),
                guests: Number(f.get('guests')),
                totalCents: Math.round(Number(f.get('total')) * 100),
                depositCents: Math.round(Number(f.get('deposit')) * 100),
                paymentRule: policy.paymentRule,
                notes: text('notes'),
              },
            });
          } catch {}
        }}
      >
        <fieldset className={`${styles.full} ${styles.formSection}`}>
          <legend>Client details</legend>
          <div className={styles.formGrid}>
            <label>
              Client name
              <input
                name="clientName"
                ref={clientNameRef}
                placeholder="Full client name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={180}
                defaultValue={inquiry?.fullName}
              />
            </label>
            <label>
              Email address
              <input
                name="email"
                type="email"
                required
                placeholder="client@example.com"
                autoComplete="email"
                defaultValue={inquiry?.email}
              />
            </label>
            <label>
              Contact number
              <input
                name="phone"
                placeholder="09XX XXX XXXX"
                autoComplete="tel"
                type="tel"
                required
                maxLength={40}
                defaultValue={inquiry?.phoneNumber || ''}
              />
            </label>
          </div>
        </fieldset>
        <fieldset className={`${styles.full} ${styles.formSection}`}>
          <legend>Event details</legend>
          <div className={styles.formGrid}>
            <label>
              Event type
              <select name="eventType" defaultValue={inquiry?.eventInterest || 'Wedding'}>
                {[
                  'Wedding',
                  'Birthday',
                  'Debut',
                  'Christening',
                  'Christmas party',
                  'Gender reveal',
                  'Venue Only',
                  'Corporate event',
                  'Other',
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Reviewed package / service
              <input
                name="packageName"
                required
                minLength={2}
                maxLength={180}
                defaultValue={inquiry?.packageInterest || ''}
                placeholder="Use the agreed package name"
              />
            </label>
            <label>
              Guest count
              <input name="guests" type="number" min={1} max={10000} required />
            </label>
            <label>
              Start · Manila
              <input name="startsAt" type="datetime-local" required min={manilaInput()} />
            </label>
            <label>
              End · Manila
              <input name="endsAt" type="datetime-local" required min={manilaInput()} />
            </label>
          </div>
        </fieldset>
        <fieldset className={`${styles.full} ${styles.formSection}`}>
          <legend>Agreement & cash policy</legend>
          <div className={styles.formGrid}>
            <label>
              Agreed contract price · PHP
              <input name="total" type="number" min="0.01" max="20000000" step="0.01" required />
            </label>
            <label>
              Agreed reservation fee · PHP
              <input
                name="deposit"
                type="number"
                min={policy.paymentRule === 'DEPOSIT_REQUIRED' ? '0.01' : '0'}
                step="0.01"
                required
                defaultValue={policy.paymentRule === 'NO_PAYMENT_REQUIRED' ? 0 : undefined}
              />
            </label>
            <div className={styles.notice}>
              Venue: Zion Events Place
              <br />
              Policy: {policy.paymentRule.replaceAll('_', ' ')}
              <br />
              {policy.cashInstructions}
              <br />
              {!policy.reviewed &&
                'Owner review is required before any reservation can be confirmed.'}
            </div>
          </div>
        </fieldset>
        <label className={styles.full}>
          Staff notes
          <textarea
            name="notes"
            maxLength={3000}
            defaultValue={
              inquiry ? `From inquiry ${inquiry.inquiryReference}. ${inquiry.message || ''}` : ''
            }
          />
        </label>
        <div className={styles.full}>
          <button className={styles.primary} disabled={busy}>
            Create pending request
          </button>
        </div>
      </form>
    </section>
  );
}
export function SettingsForm({
  policy: p,
  owner,
  configured,
  busy,
  mutate,
}: {
  policy: Policy;
  owner: boolean;
  configured: boolean;
  busy: boolean;
  mutate: Mutate;
}) {
  return (
    <>
      <details className={`${styles.card} ${styles.policyDisclosure}`} open={!p.reviewed}>
        <summary>
          <h2>
            Reservation & cash policy <ChevronDown size={18} aria-hidden="true" />
            <small>
              {p.reviewed ? 'Reviewed policy' : 'Owner review required before confirmation'}
            </small>
          </h2>
        </summary>
        <p>
          Policy version {p.version}.{' '}
          {owner
            ? 'Super administrator review is required.'
            : 'Read-only for administrators; ask the owner to change policy.'}{' '}
          No online payment gateway is enabled.
        </p>
        <div className={styles.notice}>
          Existing published terms list Classic {money(3000000)}, Premium {money(4000000)}, and
          Ultimate {money(5000000)} reservation fees. Verify the applicable amount with the venue
          for each booking. Changing policy requires re-review of pending bookings; it does not
          rewrite the client website.
        </div>
        <form
          key={p.version}
          className={styles.formGrid}
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              await mutate('settings', {
                op: 'settings',
                version: p.version,
                reviewed: f.get('reviewed') === 'on',
                paymentRule: f.get('paymentRule'),
                cashInstructions: f.get('cashInstructions'),
                contractTerms: f.get('contractTerms'),
              });
            } catch {}
          }}
        >
          <fieldset disabled={!owner || busy} className={styles.full}>
            <label>
              Payment required before confirmation
              <select name="paymentRule" defaultValue={p.paymentRule}>
                {paymentRules.map((v) => (
                  <option key={v} value={v}>
                    {v.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Cash payment instructions: when, where, and deadline
              <textarea
                name="cashInstructions"
                required
                minLength={20}
                maxLength={3000}
                defaultValue={p.cashInstructions}
              />
            </label>
            <label>
              Reviewed venue agreement terms
              <textarea
                className={styles.termsEditor}
                name="contractTerms"
                required
                minLength={100}
                maxLength={30000}
                defaultValue={p.contractTerms}
              />
            </label>
            <label className={styles.checkbox}>
              <input name="reviewed" type="checkbox" defaultChecked={p.reviewed} />
              The venue has reviewed this reservation rule and the cash instructions and contract
              terms are accurate.
            </label>
            {owner && <button className={styles.primary}>Save reviewed policy</button>}
          </fieldset>
        </form>
      </details>
      <section className={styles.card}>
        <h2>Notifications and automation</h2>
        <p>
          {configured
            ? 'Email delivery is configured. The outbox shows the actual result of each send.'
            : 'Email delivery is not configured. Automatically prepared messages remain queued, not sent.'}
        </p>
        <details className={styles.sectionDisclosure}>
          <summary>
            <span>How notices are processed</span>
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <p>
            Every request, decision, and cash receipt creates a standardized notice containing
            separate approval, reservation, and payment states. A protected dispatcher processes the
            queue; failed or interrupted sends are held for review.
          </p>
          <p>
            Contact verification is manual. Confirmation safeguards and contract preparation are
            automatic server checks, not automatic business approval.
          </p>
          <p className={styles.help}>
            Timezone: Asia/Manila · Currency: PHP · Payment method: Cash only. Active services are
            operationally available; client-visible controls public display. Client Panel Controls
            manage public access separately from service availability.
          </p>
        </details>
      </section>
    </>
  );
}
export function ProfileForm({
  user,
  busy,
  mutate,
}: {
  user: NonNullable<AdminData['user']>;
  busy: boolean;
  mutate: Mutate;
}) {
  const uid = useId();
  const displayName = user.fullName?.trim() || user.username;
  const roleLabel = user.role === 'SUPERADMIN' ? 'Super Administrator' : 'Administrator';
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordFormError, setPasswordFormError] = useState('');

  const passwordContext = {
    currentPassword,
    email: user.email,
    username: user.username,
    fullName: user.fullName || user.username,
  };
  const requiresPasswordChange = user.status === 'PASSWORD_RESET_REQUIRED';
  const passwordEvaluation = evaluateAdminPasswordRules(newPassword, passwordContext);
  const confirmMismatch = Boolean(confirmPassword && newPassword !== confirmPassword);
  const showChecklist = Boolean(newPassword) || requiresPasswordChange;

  return (
    <div className={styles.profileWorkspace}>
      <aside className={styles.profileSummary} aria-label="Your account details">
        <div className={styles.profileCover}>
          <Image src={BRAND.logo.src} alt="Zion Events Place" width={96} height={96} />
        </div>
        <div className={styles.profileSummaryBody}>
          <AdminAvatar user={user} size="profile" />
          <h2>{displayName}</h2>
          <span className={styles.profileRoleBadge}>
            <ShieldCheck size={13} />
            {roleLabel}
          </span>
          <dl>
            <div>
              <dt>
                <Mail size={14} />
                Email address
              </dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>
                <Phone size={14} />
                Contact number
              </dt>
              <dd>{user.contactNumber || 'Not provided'}</dd>
            </div>
            <div>
              <dt>
                <UserRound size={14} />
                Username
              </dt>
              <dd>{user.username}</dd>
            </div>
            <div>
              <dt>
                <ShieldCheck size={14} />
                Account status
              </dt>
              <dd>
                <span
                  className={`${styles.badge} ${user.status === 'ACTIVE' ? styles.good : styles.neutral}`}
                >
                  {user.status.replaceAll('_', ' ')}
                </span>
              </dd>
            </div>
          </dl>
        </div>
      </aside>
      <form
        className={styles.profileEditor}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const wantsPasswordChange = Boolean(newPassword || confirmPassword);
          if (requiresPasswordChange && !newPassword) {
            setPasswordFormError('A strong new password is required before continuing.');
            return;
          }
          if (wantsPasswordChange) {
            if (!currentPassword) {
              setPasswordFormError('Enter your current password to confirm this change.');
              return;
            }
            const validation = validateAdminNewPassword(newPassword, {
              ...passwordContext,
              fullName: String(f.get('fullName') || user.fullName || user.username),
            });
            if (!validation.ok) {
              setPasswordFormError(validation.error);
              return;
            }
            if (newPassword !== confirmPassword) {
              setPasswordFormError('New password and confirmation password do not match.');
              return;
            }
          }
          setPasswordFormError('');
          try {
            await mutate('profile', {
              op: 'profile',
              fullName: f.get('fullName'),
              contactNumber: f.get('contactNumber'),
              currentPassword,
              newPassword,
              ...(wantsPasswordChange ? { confirmPassword } : {}),
            });
          } catch {}
        }}
      >
        <section className={`${styles.card} ${styles.profileEditCard}`}>
          <div className={styles.profileSectionHeading}>
            <span>
              <UserRound size={20} strokeWidth={1.65} />
            </span>
            <div>
              <h2>Contact details</h2>
              <p>Keep your name and contact number up to date.</p>
            </div>
          </div>
          <div className={styles.formGrid}>
            <label>
              Full name
              <input
                name="fullName"
                required
                minLength={2}
                maxLength={180}
                defaultValue={user.fullName || user.username}
              />
            </label>
            <label>
              Contact number
              <input
                name="contactNumber"
                type="tel"
                maxLength={20}
                defaultValue={user.contactNumber || ''}
              />
            </label>
          </div>
        </section>
        <section className={`${styles.card} ${styles.profileEditCard}`}>
          <div className={styles.profileSectionHeading}>
            <span>
              <LockKeyhole size={20} strokeWidth={1.65} />
            </span>
            <div>
              <h2>Account security</h2>
              <p>
                Choose a strong password to protect your account. You cannot reuse your current or
                last {ADMIN_PASSWORD_HISTORY_LIMIT} passwords.
              </p>
            </div>
          </div>
          <div className={styles.formGrid}>
            <label className={styles.full}>
              Current password
              <span className={styles.profilePasswordWrap}>
                <input
                  id={`${uid}-current-password`}
                  name="currentPassword"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  maxLength={128}
                  disabled={busy}
                  value={currentPassword}
                  onChange={(event) => {
                    setCurrentPassword(event.target.value);
                    if (passwordFormError) setPasswordFormError('');
                  }}
                />
                <button
                  type="button"
                  className={styles.profilePasswordToggle}
                  disabled={busy}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  aria-pressed={showCurrent}
                  onClick={() => setShowCurrent((prev) => !prev)}
                >
                  {showCurrent ? (
                    <EyeOff size={16} aria-hidden="true" />
                  ) : (
                    <Eye size={16} aria-hidden="true" />
                  )}
                </button>
              </span>
            </label>
            <label>
              New password
              <span className={styles.profilePasswordWrap}>
                <input
                  id={`${uid}-new-password`}
                  name="newPassword"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={ADMIN_PASSWORD_MIN_LENGTH}
                  maxLength={128}
                  disabled={busy}
                  value={newPassword}
                  aria-invalid={Boolean(newPassword && !passwordEvaluation.ok)}
                  aria-describedby={showChecklist ? `${uid}-password-rules` : undefined}
                  onChange={(event) => {
                    setNewPassword(event.target.value);
                    if (passwordFormError) setPasswordFormError('');
                  }}
                />
                <button
                  type="button"
                  className={styles.profilePasswordToggle}
                  disabled={busy}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  aria-pressed={showNew}
                  onClick={() => setShowNew((prev) => !prev)}
                >
                  {showNew ? (
                    <EyeOff size={16} aria-hidden="true" />
                  ) : (
                    <Eye size={16} aria-hidden="true" />
                  )}
                </button>
              </span>
            </label>
            <label>
              Confirm new password
              <span className={styles.profilePasswordWrap}>
                <input
                  id={`${uid}-confirm-password`}
                  name="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={ADMIN_PASSWORD_MIN_LENGTH}
                  maxLength={128}
                  disabled={busy}
                  value={confirmPassword}
                  aria-invalid={confirmMismatch}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    if (passwordFormError) setPasswordFormError('');
                  }}
                />
                <button
                  type="button"
                  className={styles.profilePasswordToggle}
                  disabled={busy}
                  aria-label={
                    showConfirm ? 'Hide confirmation password' : 'Show confirmation password'
                  }
                  aria-pressed={showConfirm}
                  onClick={() => setShowConfirm((prev) => !prev)}
                >
                  {showConfirm ? (
                    <EyeOff size={16} aria-hidden="true" />
                  ) : (
                    <Eye size={16} aria-hidden="true" />
                  )}
                </button>
              </span>
            </label>

            {showChecklist ? (
              <div
                id={`${uid}-password-rules`}
                className={`${styles.full} ${styles.passwordPolicyBox}`}
              >
                <div className={styles.passwordStrengthHeader}>
                  <span>Password strength</span>
                  <strong data-strength={passwordEvaluation.score}>
                    {newPassword ? passwordEvaluation.strengthLabel : 'Not entered'}
                  </strong>
                </div>
                <div
                  className={styles.passwordStrengthTrack}
                  role="progressbar"
                  aria-label="Password strength"
                  aria-valuemin={0}
                  aria-valuemax={4}
                  aria-valuenow={newPassword ? passwordEvaluation.score : 0}
                >
                  {[1, 2, 3, 4].map((segment) => (
                    <span
                      key={segment}
                      className={`${styles.passwordStrengthBar} ${
                        newPassword && passwordEvaluation.score >= segment
                          ? styles[`passwordStrengthLevel${passwordEvaluation.score}`]
                          : ''
                      }`}
                    />
                  ))}
                </div>
                <ul className={styles.passwordRuleList}>
                  {passwordEvaluation.rules.map((rule) => (
                    <li
                      key={rule.id}
                      className={rule.passed ? styles.passwordRulePass : styles.passwordRulePending}
                    >
                      {rule.passed ? (
                        <Check size={14} aria-hidden="true" />
                      ) : (
                        <Circle size={12} aria-hidden="true" />
                      )}
                      <span>{rule.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {confirmMismatch ? (
              <p className={`${styles.full} ${styles.loginFieldError}`} role="alert">
                <AlertCircle size={14} aria-hidden="true" />
                <span>New password and confirmation password do not match.</span>
              </p>
            ) : null}

            {passwordFormError ? (
              <p className={`${styles.full} ${styles.loginFieldError}`} role="alert">
                <AlertCircle size={14} aria-hidden="true" />
                <span>{passwordFormError}</span>
              </p>
            ) : null}

            <p className={`${styles.full} ${styles.help}`}>
              Leave password fields blank to keep your current password. Changing your password
              signs out all active sessions and invalidates unused recovery tokens.
            </p>
            <div className={styles.full}>
              <button className={styles.primary} disabled={busy}>
                <Save size={15} />
                {busy ? 'Saving…' : 'Save my profile'}
              </button>
            </div>
          </div>
        </section>
      </form>
    </div>
  );
}
