'use client';

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { signIn } from 'next-auth/react';
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Loader2, Lock, User } from 'lucide-react';
import { useReducedMotion } from '@/components/shared/useReducedMotion';
import { BRAND } from '@/config/brand';
import {
  ADMIN_EMAIL_MAX_LENGTH,
  validateAdminLoginIdentifier,
  validateAdminLoginPassword,
} from '@/lib/admin/domain';
import styles from './admin.module.css';

const LOGIN_VIDEO_SRC = '/videos/hero/about-hero.mp4';
const LOGIN_VIDEO_POSTER = '/images/events/debuts-birthdays/birthday-2.webp';
const LOGIN_VIDEO_CROSSFADE_SECONDS = 1.6;
const LOGIN_VIDEO_CROSSFADE_MS = LOGIN_VIDEO_CROSSFADE_SECONDS * 1000;
const REMEMBERED_EMAIL_KEY = 'zion:admin-remembered-email:v1';

type VideoLayer = 0 | 1;
const rememberedEmailListeners = new Set<() => void>();

function subscribeRememberedEmail(callback: () => void) {
  rememberedEmailListeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === REMEMBERED_EMAIL_KEY) callback();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    rememberedEmailListeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function readRememberedEmailSnapshot(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
    return raw.trim().slice(0, 255);
  } catch {
    return '';
  }
}

function readRememberedEmailServerSnapshot(): string {
  return '';
}

function writeRememberedEmail(identifier: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (identifier && identifier.trim()) {
      window.localStorage.setItem(REMEMBERED_EMAIL_KEY, identifier.trim().slice(0, 255));
    } else {
      window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    }
  } catch {
    // Ignore storage quota or private-browsing failures cleanly.
  }
  rememberedEmailListeners.forEach((listener) => listener());
}

function LoginVideoBackdrop({ prefersReducedMotion }: { prefersReducedMotion: boolean }) {
  const firstVideoRef = useRef<HTMLVideoElement>(null);
  const secondVideoRef = useRef<HTMLVideoElement>(null);
  const activeLayerRef = useRef<VideoLayer>(0);
  const transitioningRef = useRef(false);
  const recycleTimerRef = useRef<number | null>(null);
  const [activeLayer, setActiveLayer] = useState<VideoLayer>(0);
  const [outgoingLayer, setOutgoingLayer] = useState<VideoLayer | null>(null);

  const clearRecycleTimer = useCallback(() => {
    if (recycleTimerRef.current !== null) {
      window.clearTimeout(recycleTimerRef.current);
      recycleTimerRef.current = null;
    }
  }, []);

  const triggerCrossfade = useCallback(() => {
    if (prefersReducedMotion || document.hidden || transitioningRef.current) {
      return;
    }

    const firstVideo = firstVideoRef.current;
    const secondVideo = secondVideoRef.current;
    if (!firstVideo || !secondVideo) return;

    const videos = [firstVideo, secondVideo] as const;
    const previousLayer = activeLayerRef.current;
    const nextLayer: VideoLayer = previousLayer === 0 ? 1 : 0;
    const previousVideo = videos[previousLayer];
    const nextVideo = videos[nextLayer];

    transitioningRef.current = true;
    clearRecycleTimer();

    nextVideo.currentTime = 0;
    void nextVideo.play().catch(() => {
      // Keep the active layer visible if playback cannot start.
    });

    activeLayerRef.current = nextLayer;
    setOutgoingLayer(previousLayer);
    setActiveLayer(nextLayer);

    recycleTimerRef.current = window.setTimeout(() => {
      recycleTimerRef.current = null;
      previousVideo.pause();
      previousVideo.currentTime = 0;
      setOutgoingLayer(null);
      transitioningRef.current = false;
    }, LOGIN_VIDEO_CROSSFADE_MS + 140);
  }, [clearRecycleTimer, prefersReducedMotion]);

  useEffect(() => {
    const firstVideo = firstVideoRef.current;
    const secondVideo = secondVideoRef.current;
    if (!firstVideo || !secondVideo) return;

    const videos = [firstVideo, secondVideo] as const;

    const syncPlayback = () => {
      if (prefersReducedMotion || document.hidden) {
        clearRecycleTimer();
        transitioningRef.current = false;
        videos.forEach((video) => video.pause());
        const standbyLayer: VideoLayer = activeLayerRef.current === 0 ? 1 : 0;
        videos[standbyLayer].currentTime = 0;
        setOutgoingLayer(null);
        return;
      }

      const activeVideo = videos[activeLayerRef.current];
      if (activeVideo.ended) {
        activeVideo.currentTime = 0;
      }
      void activeVideo.play().catch(() => {
        // Poster frame remains visible if browser blocks autoplay.
      });
    };

    if (prefersReducedMotion || document.hidden) {
      clearRecycleTimer();
      transitioningRef.current = false;
      videos.forEach((video) => video.pause());
    } else {
      const activeVideo = videos[activeLayerRef.current];
      if (activeVideo.ended) {
        activeVideo.currentTime = 0;
      }
      void activeVideo.play().catch(() => {
        // Poster frame remains visible if browser blocks autoplay.
      });
    }

    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      document.removeEventListener('visibilitychange', syncPlayback);
      clearRecycleTimer();
      transitioningRef.current = false;
      videos.forEach((video) => video.pause());
    };
  }, [clearRecycleTimer, prefersReducedMotion]);

  const handleTimeUpdate = (layer: VideoLayer) => {
    if (prefersReducedMotion || document.hidden || transitioningRef.current) {
      return;
    }
    if (activeLayerRef.current !== layer) return;

    const video = layer === 0 ? firstVideoRef.current : secondVideoRef.current;
    if (!video) return;

    if (
      Number.isFinite(video.duration) &&
      video.duration > LOGIN_VIDEO_CROSSFADE_SECONDS + 0.5 &&
      video.currentTime >= video.duration - LOGIN_VIDEO_CROSSFADE_SECONDS
    ) {
      triggerCrossfade();
    }
  };

  const handleEnded = (layer: VideoLayer) => {
    if (activeLayerRef.current !== layer) return;
    triggerCrossfade();
  };

  const getVideoClassName = (layer: VideoLayer) => {
    if (prefersReducedMotion) {
      return `${styles.loginVideo} ${layer === 0 ? styles.loginVideoActive : ''}`;
    }
    if (activeLayer === layer) {
      return `${styles.loginVideo} ${styles.loginVideoActive}`;
    }
    if (outgoingLayer === layer) {
      return `${styles.loginVideo} ${styles.loginVideoOutgoing}`;
    }
    return styles.loginVideo;
  };

  return (
    <div className={styles.loginVideoStage} aria-hidden="true">
      <div className={styles.loginVideoMotionTrack}>
        <video
          ref={firstVideoRef}
          src={LOGIN_VIDEO_SRC}
          poster={LOGIN_VIDEO_POSTER}
          aria-hidden="true"
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
          onTimeUpdate={() => handleTimeUpdate(0)}
          onEnded={() => handleEnded(0)}
          className={getVideoClassName(0)}
        />
        <video
          ref={secondVideoRef}
          src={LOGIN_VIDEO_SRC}
          poster={LOGIN_VIDEO_POSTER}
          aria-hidden="true"
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
          onTimeUpdate={() => handleTimeUpdate(1)}
          onEnded={() => handleEnded(1)}
          className={getVideoClassName(1)}
        />
      </div>
      <div className={styles.loginVideoScrim} />
      <div className={styles.loginRightBlur} />
      <div className={styles.loginAmbientSheen} />
    </div>
  );
}

function LoginBrandPane() {
  return (
    <div className={styles.loginBrandPane}>
      <div className={styles.loginBrandShowcase}>
        <div className={styles.loginBrandHalo} aria-hidden="true" />
        <Image
          src={BRAND.logo.src}
          alt="Zion Events Place"
          width={1254}
          height={1254}
          priority
          unoptimized
          className={styles.loginShowcaseLogo}
        />
      </div>
    </div>
  );
}

export default function LoginForm({
  localAccessToken = null,
}: {
  localAccessToken?: string | null;
}) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const uid = useId();
  const emailId = `${uid}-email`;
  const identifierErrorId = `${uid}-identifier-error`;
  const passwordId = `${uid}-password`;
  const passwordErrorId = `${uid}-password-error`;
  const capsLockId = `${uid}-caps-lock`;
  const rememberId = `${uid}-remember`;
  const errorId = `${uid}-error`;
  const identifierInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const storedRememberedEmail = useSyncExternalStore(
    subscribeRememberedEmail,
    readRememberedEmailSnapshot,
    readRememberedEmailServerSnapshot,
  );

  const [emailOverride, setEmailOverride] = useState<string | null>(null);
  const [identifierError, setIdentifierError] = useState('');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberOverride, setRememberOverride] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const localAccessStarted = useRef(false);

  const email = emailOverride ?? storedRememberedEmail;
  const rememberMe = rememberOverride ?? Boolean(storedRememberedEmail);

  useEffect(() => {
    function openLocalWorkspace() {
      const match = /^#local-access=([\w-]{43})$/.exec(window.location.hash);
      const token = match?.[1] || localAccessToken;
      if (!token || localAccessStarted.current) return;
      localAccessStarted.current = true;
      // The fragment keeps the temporary access token out of server URL logs.
      window.history.replaceState(null, '', window.location.pathname);
      void signIn('credentials', {
        localAccessToken: token,
        redirect: false,
      })
        .then((result) => {
          if (result?.error) {
            setError('Temporary local access is unavailable or has expired.');
            return;
          }
          router.replace('/admin/dashboard');
          router.refresh();
        })
        .catch(() => {
          setError('Unable to open the local workspace. Check the development server.');
        });
    }
    openLocalWorkspace();
    window.addEventListener('hashchange', openLocalWorkspace);
    return () => window.removeEventListener('hashchange', openLocalWorkspace);
  }, [router, localAccessToken]);

  if (localAccessToken) {
    return (
      <main id="main-content" tabIndex={-1} className={`${styles.root} ${styles.login}`}>
        <LoginVideoBackdrop prefersReducedMotion={prefersReducedMotion} />
        <div className={styles.loginSplitStage}>
          <LoginBrandPane />
          <div className={styles.loginSplitSeam} aria-hidden="true" />
          <div className={styles.loginFormPane}>
            <section className={styles.loginCard} aria-live="polite">
              <div className={`${styles.loginCardBody} ${styles.localOpeningBody}`}>
                <h1 className={`${styles.loginHeading} ${styles.loginStagger1}`}>
                  {error ? 'Unable to open workspace' : 'Opening workspace…'}
                </h1>
                <p
                  className={`${styles.loginSubtitle} ${styles.loginStagger2}`}
                  role={error ? 'alert' : 'status'}
                >
                  {error || 'Your workspace will be ready in a moment.'}
                </p>
                {error ? (
                  <button
                    type="button"
                    className={`${styles.loginSubmit} ${styles.loginStagger3}`}
                    onClick={() => window.location.reload()}
                  >
                    <span className={styles.loginSubmitContent}>
                      <span>Try again</span>
                      <ArrowRight
                        size={17}
                        className={styles.loginSubmitArrow}
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                ) : null}
                <footer className={`${styles.loginPoweredBy} ${styles.loginStagger3}`}>
                  <span>{BRAND.poweredBy.label}</span>
                  <strong className={styles.loginPoweredBrand}>{BRAND.poweredBy.name}</strong>
                </footer>
              </div>
            </section>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className={`${styles.root} ${styles.login}`}>
      <LoginVideoBackdrop prefersReducedMotion={prefersReducedMotion} />

      <div className={styles.loginSplitStage}>
        <LoginBrandPane />
        <div className={styles.loginSplitSeam} aria-hidden="true" />
        <div className={styles.loginFormPane}>
          <section className={styles.loginCard} aria-labelledby={`${uid}-heading`}>
            <div className={styles.loginCardBody}>
              <header className={`${styles.loginHeader} ${styles.loginStagger1}`}>
                <h1 id={`${uid}-heading`} className={styles.loginHeading}>
                  Welcome back
                </h1>
                <p className={styles.loginSubtitle}>
                  Sign in to continue to your Zion Events Place workspace.
                </p>
              </header>

              <form
                className={`${styles.loginForm} ${styles.loginStagger2}`}
                onSubmit={async (event) => {
                  event.preventDefault();
                  const validation = validateAdminLoginIdentifier(email);
                  const passwordCheck = validateAdminLoginPassword(password);
                  if (!validation.ok || !passwordCheck.ok) {
                    setIdentifierError(validation.ok ? '' : validation.error);
                    setPasswordError(passwordCheck.ok ? '' : passwordCheck.error);
                    setError('');
                    if (!validation.ok) {
                      identifierInputRef.current?.focus();
                    } else {
                      passwordInputRef.current?.focus();
                    }
                    return;
                  }
                  setIdentifierError('');
                  setPasswordError('');
                  setBusy(true);
                  setError('');
                  const rememberedValue =
                    validation.kind === 'email' ? validation.value : email.trim();
                  try {
                    const result = await signIn('credentials', {
                      identifier: validation.value,
                      email: validation.value,
                      password: passwordCheck.value,
                      rememberMe: rememberMe ? 'true' : 'false',
                      redirect: false,
                    });
                    if (result?.error) {
                      setError(
                        'Unable to sign in. Check your credentials or contact the account owner. Too many attempts are temporarily limited.',
                      );
                    } else {
                      writeRememberedEmail(rememberMe ? rememberedValue : null);
                      setShowPassword(false);
                      router.replace('/admin/dashboard');
                      router.refresh();
                    }
                  } catch {
                    setError('Sign-in is unavailable. Check authentication and database setup.');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <div className={styles.loginFloatField}>
                  <div className={styles.loginInputWrap}>
                    <input
                      ref={identifierInputRef}
                      id={emailId}
                      name="identifier"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder=" "
                      required
                      maxLength={ADMIN_EMAIL_MAX_LENGTH}
                      disabled={busy}
                      value={email}
                      aria-invalid={Boolean(identifierError || error)}
                      aria-describedby={
                        [identifierError ? identifierErrorId : null, error ? errorId : null]
                          .filter(Boolean)
                          .join(' ') || undefined
                      }
                      onChange={(event) => {
                        const nextValue = event.target.value;
                        setEmailOverride(nextValue);
                        if (error) setError('');
                        if (identifierError) {
                          const nextCheck = validateAdminLoginIdentifier(nextValue);
                          setIdentifierError(nextCheck.ok ? '' : nextCheck.error);
                        }
                      }}
                      onBlur={() => {
                        if (!email.trim()) {
                          setIdentifierError('');
                          return;
                        }
                        const check = validateAdminLoginIdentifier(email);
                        setIdentifierError(check.ok ? '' : check.error);
                      }}
                      className={`${styles.loginInput} ${email ? styles.loginInputFilled : ''} ${
                        identifierError ? styles.loginInputInvalid : ''
                      }`}
                    />
                    <User size={18} className={styles.loginInputIcon} aria-hidden="true" />
                    <label htmlFor={emailId} className={styles.loginFloatLabel}>
                      Email or username
                    </label>
                  </div>
                  {identifierError ? (
                    <p id={identifierErrorId} className={styles.loginFieldError} role="alert">
                      <AlertCircle size={14} aria-hidden="true" />
                      <span>{identifierError}</span>
                    </p>
                  ) : null}
                </div>

                <div className={styles.loginFloatField}>
                  <div className={styles.loginInputWrap}>
                    <input
                      ref={passwordInputRef}
                      id={passwordId}
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder=" "
                      required
                      maxLength={128}
                      disabled={busy}
                      value={password}
                      aria-invalid={Boolean(passwordError || error)}
                      aria-describedby={
                        [
                          passwordError ? passwordErrorId : null,
                          capsLockOn ? capsLockId : null,
                          error ? errorId : null,
                        ]
                          .filter(Boolean)
                          .join(' ') || undefined
                      }
                      onKeyDown={(event) => {
                        setCapsLockOn(Boolean(event.getModifierState?.('CapsLock')));
                      }}
                      onKeyUp={(event) => {
                        setCapsLockOn(Boolean(event.getModifierState?.('CapsLock')));
                      }}
                      onChange={(event) => {
                        const nextValue = event.target.value;
                        setPassword(nextValue);
                        if (error) setError('');
                        if (passwordError) {
                          const nextCheck = validateAdminLoginPassword(nextValue);
                          setPasswordError(nextCheck.ok ? '' : nextCheck.error);
                        }
                      }}
                      onBlur={() => {
                        setCapsLockOn(false);
                        if (!password) {
                          setPasswordError('');
                          return;
                        }
                        const check = validateAdminLoginPassword(password);
                        setPasswordError(check.ok ? '' : check.error);
                      }}
                      className={`${styles.loginInput} ${styles.loginPasswordInput} ${
                        password ? styles.loginInputFilled : ''
                      } ${passwordError ? styles.loginInputInvalid : ''}`}
                    />
                    <Lock size={18} className={styles.loginInputIcon} aria-hidden="true" />
                    <label htmlFor={passwordId} className={styles.loginFloatLabel}>
                      Password
                    </label>
                    <button
                      type="button"
                      className={styles.loginPasswordToggle}
                      disabled={busy}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? (
                        <EyeOff size={18} aria-hidden="true" />
                      ) : (
                        <Eye size={18} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {capsLockOn ? (
                    <p id={capsLockId} className={styles.loginCapsLockHint} role="status">
                      <AlertCircle size={13} aria-hidden="true" />
                      <span>Caps Lock is on</span>
                    </p>
                  ) : null}
                  {passwordError ? (
                    <p id={passwordErrorId} className={styles.loginFieldError} role="alert">
                      <AlertCircle size={14} aria-hidden="true" />
                      <span>{passwordError}</span>
                    </p>
                  ) : null}
                </div>

                <div className={styles.loginRememberRow}>
                  <label htmlFor={rememberId} className={styles.loginRememberLabel}>
                    <span className={styles.loginCheckboxWrap}>
                      <input
                        id={rememberId}
                        name="rememberMe"
                        type="checkbox"
                        disabled={busy}
                        checked={rememberMe}
                        onChange={(event) => {
                          const checked = event.target.checked;
                          setRememberOverride(checked);
                          if (!checked) {
                            writeRememberedEmail(null);
                          }
                        }}
                        className={styles.loginCheckboxInput}
                      />
                      <span
                        className={`${styles.loginCheckboxBox} ${rememberMe ? styles.loginCheckboxBoxChecked : ''}`}
                        aria-hidden="true"
                      >
                        <Check size={11} strokeWidth={3} className={styles.loginCheckboxIcon} />
                      </span>
                    </span>
                    <span>Remember me</span>
                  </label>
                </div>

                {error ? (
                  <p id={errorId} className={styles.loginError} role="alert">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                ) : null}

                <button
                  type="submit"
                  className={`${styles.loginSubmit} ${styles.loginStagger3}`}
                  data-submitting={busy ? 'true' : 'false'}
                  disabled={busy}
                >
                  <span className={styles.loginSubmitContent}>
                    <span>{busy ? 'Signing in…' : 'Sign in'}</span>
                    {busy ? (
                      <Loader2 size={17} className={styles.loginSpinner} aria-hidden="true" />
                    ) : (
                      <ArrowRight
                        size={17}
                        className={styles.loginSubmitArrow}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </button>
              </form>

              <footer className={`${styles.loginPoweredBy} ${styles.loginStagger3}`}>
                <span>{BRAND.poweredBy.label}</span>
                <strong className={styles.loginPoweredBrand}>{BRAND.poweredBy.name}</strong>
              </footer>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
