/**
 * Physically modeled Web Audio book-flipping sound engine for Zion event package booklets.
 *
 * Synthesizes realistic, zero-latency, zero-asset paper and hardcover foley directly on user
 * gestures: thumb corner lift, fibrous paper slide with organic sheet-edge flutter, stiff paper
 * bow resonance, stereo movement across the spine, soft air-cushion page settle, rapid multi-page
 * riffles on distant jumps, and deeper linen-hardcover open/close acoustics.
 */

export type FlipbookSoundKind = 'cover-open' | 'cover-close' | 'page-next' | 'page-prev';

export interface PlayFlipbookSoundOptions {
  /** Number of pages traversed in a single jump (e.g. TOC -> Page 4 yields delta 4). */
  readonly pageDelta?: number;
}

export interface FlipVariation {
  readonly pitchRatio: number;
  readonly durationRatio: number;
  readonly gainRatio: number;
  readonly offsetSeed: number;
  readonly flutterPhase: number;
}

export interface FlipbookSoundLeafStep {
  readonly delaySeconds: number;
  readonly durationSeconds: number;
  readonly isRiffleFlick: boolean;
  readonly pitchScale: number;
  readonly gainScale: number;
  readonly panStart: number;
  readonly panEnd: number;
}

export interface FlipbookSoundPlan {
  readonly kind: FlipbookSoundKind;
  readonly steps: readonly FlipbookSoundLeafStep[];
  readonly totalDurationSeconds: number;
}

export const FLIPBOOK_SOUND_STORAGE_KEY = 'zion:flipbook-sound-muted';

const FLIPBOOK_SOUND_CHANGE_EVENT = 'zion:flipbook-sound-preference-change';
const NOISE_BUFFER_SECONDS = 3;
const RAPID_PAGE_DEBOUNCE_MS = 38;

interface AudioContextConstructorLike {
  new (): AudioContext;
}

interface NoiseBuffers {
  readonly pinkPaper: AudioBuffer;
  readonly paperGrain: AudioBuffer;
  readonly brownBoard: AudioBuffer;
}

interface MasterBus {
  readonly input: GainNode;
  readonly output: GainNode;
}

interface StepOutput {
  readonly bus: GainNode;
  readonly cleanup: () => void;
}

export interface FlipbookSoundEngineOptions {
  /** Optional custom AudioContext factory (defaults to browser AudioContext). */
  readonly createContext?: () => AudioContext | null;
  /** Optional clock provider in milliseconds (defaults to Date.now). */
  readonly nowMs?: () => number;
  /** Optional random generator in [0, 1) (defaults to Math.random). */
  readonly rng?: () => number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clampFreq(hz: number, sampleRate: number): number {
  return clamp(hz, 45, Math.min(18_000, sampleRate * 0.44));
}

/**
 * Returns how many distinct paper-leaf gestures to play for a page navigation delta.
 * Single-page turns play 1 full leaf; multi-page jumps play a crisp 2-to-4 leaf thumb riffle.
 */
export function computeRiffleCount(pageDelta = 1): number {
  const normalized = Number.isFinite(pageDelta) ? Math.floor(Math.abs(pageDelta)) : 1;
  if (normalized <= 1) return 1;
  if (normalized === 2) return 2;
  if (normalized === 3) return 3;
  return 4;
}

/**
 * Produces subtle organic acoustic variation so consecutive flips never sound mechanical.
 */
export function createFlipVariation(rng: () => number = Math.random): FlipVariation {
  const sample = () => clamp(rng(), 0, 1);
  return {
    pitchRatio: 0.93 + sample() * 0.14,
    durationRatio: 0.92 + sample() * 0.16,
    gainRatio: 0.9 + sample() * 0.18,
    offsetSeed: sample(),
    flutterPhase: sample() * Math.PI * 2,
  };
}

/**
 * Builds the deterministic timing, pitch, gain, and stereo-pan schedule for a flipbook gesture.
 */
export function buildFlipbookSoundPlan(
  kind: FlipbookSoundKind,
  options: PlayFlipbookSoundOptions = {},
): FlipbookSoundPlan {
  if (kind === 'cover-open') {
    const durationSeconds = 0.56;
    return {
      kind,
      steps: [
        {
          delaySeconds: 0,
          durationSeconds,
          isRiffleFlick: false,
          pitchScale: 1,
          gainScale: 1,
          panStart: 0.28,
          panEnd: -0.36,
        },
      ],
      totalDurationSeconds: durationSeconds,
    };
  }

  if (kind === 'cover-close') {
    const durationSeconds = 0.46;
    return {
      kind,
      steps: [
        {
          delaySeconds: 0,
          durationSeconds,
          isRiffleFlick: false,
          pitchScale: 1,
          gainScale: 1,
          panStart: -0.36,
          panEnd: 0.2,
        },
      ],
      totalDurationSeconds: durationSeconds,
    };
  }

  const isForward = kind === 'page-next';
  const panStart = isForward ? 0.34 : -0.34;
  const panEnd = isForward ? -0.34 : 0.34;
  const leafCount = computeRiffleCount(options.pageDelta);

  if (leafCount === 1) {
    const durationSeconds = isForward ? 0.37 : 0.35;
    return {
      kind,
      steps: [
        {
          delaySeconds: 0,
          durationSeconds,
          isRiffleFlick: false,
          pitchScale: 1,
          gainScale: 1,
          panStart,
          panEnd,
        },
      ],
      totalDurationSeconds: durationSeconds,
    };
  }

  const steps: FlipbookSoundLeafStep[] = [];
  const spacing = leafCount === 2 ? 0.058 : leafCount === 3 ? 0.052 : 0.046;
  let totalDurationSeconds = 0;

  for (let idx = 0; idx < leafCount; idx += 1) {
    const isFinalLanding = idx === leafCount - 1;
    const delaySeconds = Number((idx * spacing).toFixed(4));
    const durationSeconds = isFinalLanding ? (isForward ? 0.36 : 0.34) : 0.155;
    const pitchScale = isFinalLanding ? 1 : Number((0.94 + idx * 0.075).toFixed(3));
    const gainScale = isFinalLanding ? 0.96 : Number((0.62 + idx * 0.05).toFixed(3));
    const stepPanStart = isFinalLanding ? panStart : Number((panStart * 0.8).toFixed(3));
    const stepPanEnd = isFinalLanding ? panEnd : Number((panEnd * 0.55).toFixed(3));

    steps.push({
      delaySeconds,
      durationSeconds,
      isRiffleFlick: !isFinalLanding,
      pitchScale,
      gainScale,
      panStart: stepPanStart,
      panEnd: stepPanEnd,
    });

    totalDurationSeconds = Math.max(totalDurationSeconds, delaySeconds + durationSeconds);
  }

  return {
    kind,
    steps,
    totalDurationSeconds: Number(totalDurationSeconds.toFixed(4)),
  };
}

/**
 * Generates an organic amplitude curve mimicking a stiff brochure page arcing through air with
 * subtle non-periodic edge flutter. Always begins and ends at exact 0 to prevent audio clicks.
 */
export function createPaperFlutterCurve(
  length: number,
  peakGain: number,
  phaseOffset: number,
  flutterDepth = 0.24,
): Float32Array<ArrayBuffer> {
  const safeLength = Math.max(8, Math.floor(length));
  const curve = new Float32Array(new ArrayBuffer(safeLength * Float32Array.BYTES_PER_ELEMENT));
  const safePeak = Math.max(0, peakGain);
  const safeFlutter = clamp(flutterDepth, 0, 0.45);

  for (let i = 0; i < safeLength; i += 1) {
    if (i === 0 || i === safeLength - 1) {
      curve[i] = 0;
      continue;
    }

    const t = i / (safeLength - 1);
    // Asymmetric paper-turn arch: quick lift off the stack, fullest air speed near t=0.42, softer release.
    const arch = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.82)), 1.32);
    // Non-harmonic flutter ripples mimic subtle paper stiffness waves along the moving page edge.
    const ripple =
      1 +
      safeFlutter *
        (0.55 * Math.sin(t * Math.PI * 7.3 + phaseOffset) +
          0.3 * Math.sin(t * Math.PI * 13.1 + phaseOffset * 1.63) +
          0.15 * Math.cos(t * Math.PI * 21.7 - phaseOffset * 0.8));

    curve[i] = Math.max(0, safePeak * arch * Math.max(0.25, ripple));
  }

  return curve;
}

/**
 * Fills a channel buffer with Paul Kellet's 7-stage Voss-McCartney pink noise (-3 dB/octave),
 * matching the natural spectral tilt of air moving over stiff paper.
 */
export function fillPinkNoise(target: Float32Array, rng: () => number = Math.random): void {
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let maxAbs = 0.0001;

  for (let i = 0; i < target.length; i += 1) {
    const white = rng() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const sample = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    target[i] = sample;
    const abs = Math.abs(sample);
    if (abs > maxAbs) maxAbs = abs;
  }

  const norm = 0.9 / maxAbs;
  for (let i = 0; i < target.length; i += 1) {
    target[i] *= norm;
  }
}

/**
 * Fills a channel buffer with micro-textured cellulose paper-grain friction noise:
 * dry pink texture layered with microscopic slip-stick fiber-release bursts and gentle high-pass
 * emphasis so moving sheets sound tactile and crisp rather than like smooth wind or static.
 */
export function fillPaperGrainNoise(
  target: Float32Array,
  sampleRate: number,
  rng: () => number = Math.random,
): void {
  const safeRate = Math.max(8000, sampleRate);
  fillPinkNoise(target, rng);

  // Sparse micro slip-stick bursts (~300 grains/sec) emulate fine dry paper fibers separating.
  const grainProbability = clamp(310 / safeRate, 0.002, 0.03);
  const grainDecay = Math.exp(-1 / (safeRate * 0.00065));
  let grainEnvelope = 0;
  let grainPolarity = 1;
  let prevSample = 0;
  let maxAbs = 0.0001;

  for (let i = 0; i < target.length; i += 1) {
    if (rng() < grainProbability) {
      grainEnvelope = 0.55 + rng() * 0.75;
      grainPolarity = rng() > 0.5 ? 1 : -1;
    } else {
      grainEnvelope *= grainDecay;
    }

    const dryMicroBurst = (rng() * 2 - 1) * grainEnvelope * grainPolarity;
    const blended = target[i] * 0.62 + dryMicroBurst * 0.78;
    // First-order pre-emphasis lifts crisp paper texture and suppresses muddy low rumble.
    const textured = Math.tanh((blended - 0.68 * prevSample) * 1.45);
    prevSample = blended;
    target[i] = textured;

    const abs = Math.abs(textured);
    if (abs > maxAbs) maxAbs = abs;
  }

  const norm = 0.9 / maxAbs;
  for (let i = 0; i < target.length; i += 1) {
    target[i] *= norm;
  }
}

/**
 * Fills a channel buffer with warm low-weighted brown/red noise for hardcover board air movement
 * and soft damped page-stack landing cushions.
 */
export function fillBrownBoardNoise(target: Float32Array, rng: () => number = Math.random): void {
  let state = 0;
  let maxAbs = 0.0001;

  for (let i = 0; i < target.length; i += 1) {
    const white = rng() * 2 - 1;
    state = (state + 0.032 * white) / 1.032;
    // Slight pink warmth mixed in keeps damped board settles defined instead of dull rumble.
    const sample = state * 2.8 + white * 0.06;
    target[i] = sample;
    const abs = Math.abs(sample);
    if (abs > maxAbs) maxAbs = abs;
  }

  const norm = 0.9 / maxAbs;
  for (let i = 0; i < target.length; i += 1) {
    target[i] *= norm;
  }
}

function resolveAudioContextConstructor(): AudioContextConstructorLike | null {
  if (typeof window === 'undefined') return null;
  const globalWithWebkit = window as Window & {
    webkitAudioContext?: AudioContextConstructorLike;
  };
  return window.AudioContext ?? globalWithWebkit.webkitAudioContext ?? null;
}

export function readFlipbookSoundMutedPreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(FLIPBOOK_SOUND_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeFlipbookSoundMutedPreference(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(FLIPBOOK_SOUND_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage quota or private-mode restrictions; runtime mute state still applies.
  }
  window.dispatchEvent(new Event(FLIPBOOK_SOUND_CHANGE_EVENT));
}

export function subscribeFlipbookSoundPreference(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === FLIPBOOK_SOUND_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener(FLIPBOOK_SOUND_CHANGE_EVENT, listener);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(FLIPBOOK_SOUND_CHANGE_EVENT, listener);
    window.removeEventListener('storage', handleStorage);
  };
}

export class FlipbookSoundEngine {
  private context: AudioContext | null = null;
  private buffers: NoiseBuffers | null = null;
  private masterBus: MasterBus | null = null;
  private muted = false;
  private disposed = false;
  private lastPageTriggerAtMs = Number.NEGATIVE_INFINITY;
  private readonly createContextFn: (() => AudioContext | null) | null;
  private readonly nowMsFn: () => number;
  private readonly rngFn: () => number;

  public constructor(options: FlipbookSoundEngineOptions = {}) {
    this.createContextFn = options.createContext ?? null;
    this.nowMsFn = options.nowMs ?? Date.now;
    this.rngFn = options.rng ?? Math.random;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Lazily prepares and resumes the browser AudioContext inside a user gesture so the very next
   * flip plays with zero warm-up delay.
   */
  public unlock(): void {
    if (this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
  }

  public play(kind: FlipbookSoundKind, options: PlayFlipbookSoundOptions = {}): void {
    if (this.muted || this.disposed) return;

    const nowMs = this.nowMsFn();
    if (kind === 'page-next' || kind === 'page-prev') {
      if (nowMs - this.lastPageTriggerAtMs < RAPID_PAGE_DEBOUNCE_MS) {
        return;
      }
      this.lastPageTriggerAtMs = nowMs;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (!this.muted && !this.disposed && this.context === ctx) {
            this.schedulePlan(ctx, kind, options);
          }
        })
        .catch(() => undefined);
      return;
    }

    this.schedulePlan(ctx, kind, options);
  }

  public dispose(): void {
    this.disposed = true;
    const ctx = this.context;
    this.context = null;
    this.buffers = null;
    this.masterBus = null;
    if (ctx && ctx.state !== 'closed') {
      void ctx.close().catch(() => undefined);
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (this.context) return this.context;

    try {
      const ctx = this.createContextFn
        ? this.createContextFn()
        : (() => {
            const AudioCtx = resolveAudioContextConstructor();
            return AudioCtx ? new AudioCtx() : null;
          })();
      if (!ctx) return null;
      this.context = ctx;
      this.buffers = this.createNoiseBuffers(ctx);
      this.masterBus = this.createMasterBus(ctx);
      return ctx;
    } catch {
      return null;
    }
  }

  private createNoiseBuffers(ctx: AudioContext): NoiseBuffers {
    const frameCount = Math.max(4096, Math.floor(ctx.sampleRate * NOISE_BUFFER_SECONDS));

    const pinkPaper = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    fillPinkNoise(pinkPaper.getChannelData(0), this.rngFn);

    const paperGrain = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    fillPaperGrainNoise(paperGrain.getChannelData(0), ctx.sampleRate, this.rngFn);

    const brownBoard = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    fillBrownBoardNoise(brownBoard.getChannelData(0), this.rngFn);

    return { pinkPaper, paperGrain, brownBoard };
  }

  /**
   * Shapes all paper foley through a gentle room-mic studio bus: sub-rumble cut, warm paper
   * midrange presence, upper-treble air roll-off, subtle tabletop early reflections, and soft
   * dynamics compression so rapid flips never clip.
   */
  private createMasterBus(ctx: AudioContext): MasterBus {
    const input = ctx.createGain();
    input.gain.value = 1;

    const rumbleCut = ctx.createBiquadFilter();
    rumbleCut.type = 'highpass';
    rumbleCut.frequency.value = clampFreq(72, ctx.sampleRate);
    rumbleCut.Q.value = 0.7;

    const paperPresence = ctx.createBiquadFilter();
    paperPresence.type = 'peaking';
    paperPresence.frequency.value = clampFreq(1950, ctx.sampleRate);
    paperPresence.Q.value = 0.85;
    paperPresence.gain.value = 2.6;

    const airSoftener = ctx.createBiquadFilter();
    airSoftener.type = 'highshelf';
    airSoftener.frequency.value = clampFreq(5600, ctx.sampleRate);
    airSoftener.gain.value = -4.8;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -11;
    compressor.knee.value = 12;
    compressor.ratio.value = 3.2;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.12;

    const output = ctx.createGain();
    output.gain.value = 0.88;

    // Subtle tabletop / quiet-room early reflections (11ms & 23ms damped taps).
    const roomTone = ctx.createBiquadFilter();
    roomTone.type = 'lowpass';
    roomTone.frequency.value = clampFreq(2150, ctx.sampleRate);

    const earlyTapA = ctx.createDelay(0.05);
    earlyTapA.delayTime.value = 0.011;
    const earlyGainA = ctx.createGain();
    earlyGainA.gain.value = 0.13;

    const earlyTapB = ctx.createDelay(0.05);
    earlyTapB.delayTime.value = 0.023;
    const earlyGainB = ctx.createGain();
    earlyGainB.gain.value = 0.08;

    input.connect(rumbleCut);
    rumbleCut.connect(paperPresence);
    paperPresence.connect(airSoftener);

    // Dry direct signal
    airSoftener.connect(compressor);

    // Subtle acoustic room reflection blend
    airSoftener.connect(roomTone);
    roomTone.connect(earlyTapA);
    earlyTapA.connect(earlyGainA);
    earlyGainA.connect(compressor);

    roomTone.connect(earlyTapB);
    earlyTapB.connect(earlyGainB);
    earlyGainB.connect(compressor);

    compressor.connect(output);
    output.connect(ctx.destination);

    return { input, output };
  }

  private schedulePlan(
    ctx: AudioContext,
    kind: FlipbookSoundKind,
    options: PlayFlipbookSoundOptions,
  ): void {
    const buffers = this.buffers;
    const masterBus = this.masterBus;
    if (!buffers || !masterBus) return;

    const plan = buildFlipbookSoundPlan(kind, options);
    const baseStart = ctx.currentTime + 0.004;

    for (const step of plan.steps) {
      const variation = createFlipVariation(this.rngFn);
      const startTime = baseStart + step.delaySeconds;

      if (kind === 'cover-open') {
        this.scheduleCoverOpen(ctx, buffers, masterBus.input, startTime, step, variation);
      } else if (kind === 'cover-close') {
        this.scheduleCoverClose(ctx, buffers, masterBus.input, startTime, step, variation);
      } else if (step.isRiffleFlick) {
        this.scheduleRiffleFlick(
          ctx,
          buffers,
          masterBus.input,
          startTime,
          step,
          variation,
          kind === 'page-next',
        );
      } else {
        this.scheduleSinglePageTurn(
          ctx,
          buffers,
          masterBus.input,
          startTime,
          step,
          variation,
          kind === 'page-next',
        );
      }
    }
  }

  private createStepOutput(
    ctx: AudioContext,
    destination: AudioNode,
    startTime: number,
    duration: number,
    panStart: number,
    panEnd: number,
  ): StepOutput {
    const bus = ctx.createGain();
    bus.gain.value = 1;

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(clamp(panStart, -1, 1), startTime);
      panner.pan.linearRampToValueAtTime(
        clamp(panEnd, -1, 1),
        startTime + Math.max(0.05, duration),
      );
      bus.connect(panner);
      panner.connect(destination);
      return {
        bus,
        cleanup: () => {
          try {
            bus.disconnect();
            panner.disconnect();
          } catch {
            // Ignore disconnect after context close.
          }
        },
      };
    }

    bus.connect(destination);
    return {
      bus,
      cleanup: () => {
        try {
          bus.disconnect();
        } catch {
          // Ignore disconnect after context close.
        }
      },
    };
  }

  private createZeroedGain(ctx: AudioContext): GainNode {
    const node = ctx.createGain();
    node.gain.value = 0;
    return node;
  }

  private createLoopedSource(
    ctx: AudioContext,
    buffer: AudioBuffer,
    startTime: number,
    stopTime: number,
    offsetSeed: number,
    onCleanup?: () => void,
  ): AudioBufferSourceNode {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const offset = clamp(offsetSeed, 0, 0.99) * Math.max(0.1, buffer.duration - 0.05);
    source.start(startTime, offset);
    source.stop(stopTime + 0.035);
    if (onCleanup) {
      source.onended = onCleanup;
    }
    return source;
  }

  /**
   * Full single page turn: thumb corner lift -> sweeping sheet-arc airflow & fibrous grain with
   * micro-flutter -> stiff paper-bow resonance -> gentle page-stack air pat & dry settle brush.
   */
  private scheduleSinglePageTurn(
    ctx: AudioContext,
    buffers: NoiseBuffers,
    destination: AudioNode,
    startTime: number,
    step: FlipbookSoundLeafStep,
    variation: FlipVariation,
    isForward: boolean,
  ): void {
    const sr = ctx.sampleRate;
    const dur = step.durationSeconds * variation.durationRatio;
    const pitch = step.pitchScale * variation.pitchRatio;
    const gain = step.gainScale * variation.gainRatio;
    const stepOut = this.createStepOutput(
      ctx,
      destination,
      startTime,
      dur * 0.85,
      step.panStart,
      step.panEnd,
    );

    // 1. Thumb catch & dry corner release (0% -> 21% of turn)
    {
      const liftStart = startTime;
      const liftDur = dur * 0.21;
      const liftEnd = liftStart + liftDur;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.38;
      filter.frequency.setValueAtTime(clampFreq((isForward ? 3150 : 2800) * pitch, sr), liftStart);
      filter.frequency.exponentialRampToValueAtTime(
        clampFreq((isForward ? 4250 : 3780) * pitch, sr),
        liftEnd,
      );

      const env = this.createZeroedGain(ctx);
      env.gain.setValueAtTime(0.0001, liftStart);
      env.gain.linearRampToValueAtTime(0.28 * gain, liftStart + liftDur * 0.14);
      env.gain.linearRampToValueAtTime(0.13 * gain, liftStart + liftDur * 0.38);
      env.gain.linearRampToValueAtTime(0.35 * gain, liftStart + liftDur * 0.62);
      env.gain.exponentialRampToValueAtTime(0.0001, liftEnd);
      env.gain.linearRampToValueAtTime(0, liftEnd + 0.004);

      const src = this.createLoopedSource(
        ctx,
        buffers.paperGrain,
        liftStart,
        liftEnd + 0.01,
        variation.offsetSeed,
      );
      src.connect(filter);
      filter.connect(env);
      env.connect(stepOut.bus);
    }

    // 2. Primary sheet-arc air sweep with subtle paper-edge micro-flutter (8% -> 80% of turn)
    {
      const arcStart = startTime + dur * 0.08;
      const arcDur = dur * 0.72;
      const arcEnd = arcStart + arcDur;

      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'bandpass';
      bodyFilter.Q.value = 1.32;
      bodyFilter.frequency.setValueAtTime(clampFreq((isForward ? 760 : 700) * pitch, sr), arcStart);
      bodyFilter.frequency.exponentialRampToValueAtTime(
        clampFreq((isForward ? 1820 : 1620) * pitch, sr),
        arcStart + arcDur * 0.44,
      );
      bodyFilter.frequency.exponentialRampToValueAtTime(
        clampFreq((isForward ? 870 : 810) * pitch, sr),
        arcEnd,
      );

      const bodyEnv = this.createZeroedGain(ctx);
      bodyEnv.gain.setValueCurveAtTime(
        createPaperFlutterCurve(64, 0.56 * gain, variation.flutterPhase, 0.22),
        arcStart,
        arcDur,
      );

      const bodySrc = this.createLoopedSource(
        ctx,
        buffers.pinkPaper,
        arcStart,
        arcEnd + 0.01,
        (variation.offsetSeed + 0.27) % 1,
      );
      bodySrc.connect(bodyFilter);
      bodyFilter.connect(bodyEnv);
      bodyEnv.connect(stepOut.bus);

      // Fibrous dry brochure sheen sweeping in parallel across the page surface
      const sheenStart = arcStart + arcDur * 0.05;
      const sheenDur = arcDur * 0.9;
      const sheenEnd = sheenStart + sheenDur;

      const sheenFilter = ctx.createBiquadFilter();
      sheenFilter.type = 'bandpass';
      sheenFilter.Q.value = 1.15;
      sheenFilter.frequency.setValueAtTime(
        clampFreq((isForward ? 2380 : 2140) * pitch, sr),
        sheenStart,
      );
      sheenFilter.frequency.exponentialRampToValueAtTime(
        clampFreq((isForward ? 3750 : 3380) * pitch, sr),
        sheenStart + sheenDur * 0.46,
      );
      sheenFilter.frequency.exponentialRampToValueAtTime(
        clampFreq((isForward ? 1920 : 1760) * pitch, sr),
        sheenEnd,
      );

      const sheenEnv = this.createZeroedGain(ctx);
      sheenEnv.gain.setValueCurveAtTime(
        createPaperFlutterCurve(48, 0.34 * gain, variation.flutterPhase + 1.65, 0.3),
        sheenStart,
        sheenDur,
      );

      const sheenSrc = this.createLoopedSource(
        ctx,
        buffers.paperGrain,
        sheenStart,
        sheenEnd + 0.01,
        (variation.offsetSeed + 0.53) % 1,
      );
      sheenSrc.connect(sheenFilter);
      sheenFilter.connect(sheenEnv);
      sheenEnv.connect(stepOut.bus);
    }

    // 3. Stiff brochure-stock bow resonance past the spine crease (18% -> 70% of turn)
    {
      const bowStart = startTime + dur * 0.18;
      const bowDur = dur * 0.52;
      const bowEnd = bowStart + bowDur;

      const bowFilter = ctx.createBiquadFilter();
      bowFilter.type = 'bandpass';
      bowFilter.Q.value = 2.05;
      bowFilter.frequency.setValueAtTime(clampFreq(425 * pitch, sr), bowStart);
      bowFilter.frequency.exponentialRampToValueAtTime(
        clampFreq(535 * pitch, sr),
        bowStart + bowDur * 0.45,
      );
      bowFilter.frequency.exponentialRampToValueAtTime(clampFreq(365 * pitch, sr), bowEnd);

      const bowEnv = this.createZeroedGain(ctx);
      bowEnv.gain.setValueAtTime(0.0001, bowStart);
      bowEnv.gain.linearRampToValueAtTime(0.24 * gain, bowStart + bowDur * 0.42);
      bowEnv.gain.exponentialRampToValueAtTime(0.0001, bowEnd);
      bowEnv.gain.linearRampToValueAtTime(0, bowEnd + 0.004);

      const bowSrc = this.createLoopedSource(
        ctx,
        buffers.pinkPaper,
        bowStart,
        bowEnd + 0.01,
        (variation.offsetSeed + 0.71) % 1,
      );
      bowSrc.connect(bowFilter);
      bowFilter.connect(bowEnv);
      bowEnv.connect(stepOut.bus);
    }

    // 4. Page landing air-cushion pat & trailing dry flatten brush (65% -> 100% of turn)
    {
      const landStart = startTime + dur * 0.65;
      const patDur = dur * 0.28;
      const patEnd = landStart + patDur;

      const patFilter = ctx.createBiquadFilter();
      patFilter.type = 'bandpass';
      patFilter.Q.value = 1.45;
      patFilter.frequency.setValueAtTime(clampFreq(235 * pitch, sr), landStart);
      patFilter.frequency.exponentialRampToValueAtTime(clampFreq(165 * pitch, sr), patEnd);

      const patEnv = this.createZeroedGain(ctx);
      patEnv.gain.setValueAtTime(0.0001, landStart);
      patEnv.gain.linearRampToValueAtTime(0.35 * gain, landStart + patDur * 0.14);
      patEnv.gain.exponentialRampToValueAtTime(0.0001, patEnd);
      patEnv.gain.linearRampToValueAtTime(0, patEnd + 0.004);

      const patSrc = this.createLoopedSource(
        ctx,
        buffers.brownBoard,
        landStart,
        patEnd + 0.01,
        (variation.offsetSeed + 0.14) % 1,
      );
      patSrc.connect(patFilter);
      patFilter.connect(patEnv);
      patEnv.connect(stepOut.bus);

      // Trailing dry paper settle brush (cleans up step bus on completion)
      const brushStart = landStart + 0.008;
      const brushEnd = startTime + dur;
      const brushDur = Math.max(0.045, brushEnd - brushStart);

      const brushFilter = ctx.createBiquadFilter();
      brushFilter.type = 'bandpass';
      brushFilter.Q.value = 1.05;
      brushFilter.frequency.setValueAtTime(clampFreq(1680 * pitch, sr), brushStart);
      brushFilter.frequency.exponentialRampToValueAtTime(clampFreq(1060 * pitch, sr), brushEnd);

      const brushEnv = this.createZeroedGain(ctx);
      brushEnv.gain.setValueAtTime(0.0001, brushStart);
      brushEnv.gain.linearRampToValueAtTime(0.22 * gain, brushStart + brushDur * 0.18);
      brushEnv.gain.exponentialRampToValueAtTime(0.0001, brushEnd);
      brushEnv.gain.linearRampToValueAtTime(0, brushEnd + 0.004);

      const brushSrc = this.createLoopedSource(
        ctx,
        buffers.paperGrain,
        brushStart,
        brushEnd + 0.015,
        (variation.offsetSeed + 0.84) % 1,
        stepOut.cleanup,
      );
      brushSrc.connect(brushFilter);
      brushFilter.connect(brushEnv);
      brushEnv.connect(stepOut.bus);
    }
  }

  /**
   * Brisk intermediate leaf flick used when jumping across multiple pages (e.g. TOC -> Page 4).
   */
  private scheduleRiffleFlick(
    ctx: AudioContext,
    buffers: NoiseBuffers,
    destination: AudioNode,
    startTime: number,
    step: FlipbookSoundLeafStep,
    variation: FlipVariation,
    isForward: boolean,
  ): void {
    const sr = ctx.sampleRate;
    const dur = step.durationSeconds * variation.durationRatio;
    const endTime = startTime + dur;
    const pitch = step.pitchScale * variation.pitchRatio;
    const gain = step.gainScale * variation.gainRatio;
    const stepOut = this.createStepOutput(
      ctx,
      destination,
      startTime,
      dur,
      step.panStart,
      step.panEnd,
    );

    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'bandpass';
    bodyFilter.Q.value = 1.4;
    bodyFilter.frequency.setValueAtTime(clampFreq((isForward ? 1120 : 980) * pitch, sr), startTime);
    bodyFilter.frequency.exponentialRampToValueAtTime(
      clampFreq((isForward ? 2650 : 2350) * pitch, sr),
      startTime + dur * 0.45,
    );
    bodyFilter.frequency.exponentialRampToValueAtTime(clampFreq(1380 * pitch, sr), endTime);

    const bodyEnv = this.createZeroedGain(ctx);
    bodyEnv.gain.setValueCurveAtTime(
      createPaperFlutterCurve(32, 0.46 * gain, variation.flutterPhase, 0.2),
      startTime,
      dur,
    );

    const bodySrc = this.createLoopedSource(
      ctx,
      buffers.pinkPaper,
      startTime,
      endTime + 0.01,
      variation.offsetSeed,
    );
    bodySrc.connect(bodyFilter);
    bodyFilter.connect(bodyEnv);
    bodyEnv.connect(stepOut.bus);

    const grainFilter = ctx.createBiquadFilter();
    grainFilter.type = 'bandpass';
    grainFilter.Q.value = 1.25;
    grainFilter.frequency.setValueAtTime(clampFreq(2750 * pitch, sr), startTime);
    grainFilter.frequency.exponentialRampToValueAtTime(
      clampFreq(4150 * pitch, sr),
      startTime + dur * 0.4,
    );
    grainFilter.frequency.exponentialRampToValueAtTime(clampFreq(2150 * pitch, sr), endTime);

    const grainEnv = this.createZeroedGain(ctx);
    grainEnv.gain.setValueAtTime(0.0001, startTime);
    grainEnv.gain.linearRampToValueAtTime(0.32 * gain, startTime + dur * 0.22);
    grainEnv.gain.exponentialRampToValueAtTime(0.0001, endTime);
    grainEnv.gain.linearRampToValueAtTime(0, endTime + 0.004);

    const grainSrc = this.createLoopedSource(
      ctx,
      buffers.paperGrain,
      startTime,
      endTime + 0.015,
      (variation.offsetSeed + 0.41) % 1,
      stepOut.cleanup,
    );
    grainSrc.connect(grainFilter);
    grainFilter.connect(grainEnv);
    grainEnv.connect(stepOut.bus);
  }

  /**
   * Weighty linen-hardcover open: spine-hinge release -> broad board air sweep + heavy endpaper
   * rustle -> warm muted hardcover rest on the table.
   */
  private scheduleCoverOpen(
    ctx: AudioContext,
    buffers: NoiseBuffers,
    destination: AudioNode,
    startTime: number,
    step: FlipbookSoundLeafStep,
    variation: FlipVariation,
  ): void {
    const sr = ctx.sampleRate;
    const dur = step.durationSeconds * variation.durationRatio;
    const pitch = step.pitchScale * variation.pitchRatio;
    const gain = step.gainScale * variation.gainRatio;
    const stepOut = this.createStepOutput(
      ctx,
      destination,
      startTime,
      dur * 0.85,
      step.panStart,
      step.panEnd,
    );

    // 1. Linen hardcover lift & subtle spine-hinge release (0% -> 28%)
    {
      const liftEnd = startTime + dur * 0.28;
      const hingeFilter = ctx.createBiquadFilter();
      hingeFilter.type = 'bandpass';
      hingeFilter.Q.value = 1.65;
      hingeFilter.frequency.setValueAtTime(clampFreq(1480 * pitch, sr), startTime);
      hingeFilter.frequency.exponentialRampToValueAtTime(clampFreq(2350 * pitch, sr), liftEnd);

      const hingeEnv = this.createZeroedGain(ctx);
      hingeEnv.gain.setValueAtTime(0.0001, startTime);
      hingeEnv.gain.linearRampToValueAtTime(0.24 * gain, startTime + dur * 0.06);
      hingeEnv.gain.linearRampToValueAtTime(0.14 * gain, startTime + dur * 0.14);
      hingeEnv.gain.linearRampToValueAtTime(0.26 * gain, startTime + dur * 0.2);
      hingeEnv.gain.exponentialRampToValueAtTime(0.0001, liftEnd);
      hingeEnv.gain.linearRampToValueAtTime(0, liftEnd + 0.004);

      const hingeSrc = this.createLoopedSource(
        ctx,
        buffers.paperGrain,
        startTime,
        liftEnd + 0.01,
        variation.offsetSeed,
      );
      hingeSrc.connect(hingeFilter);
      hingeFilter.connect(hingeEnv);
      hingeEnv.connect(stepOut.bus);
    }

    // 2. Broad hardcover board air sweep & heavy endpaper rustle (12% -> 76%)
    {
      const sweepStart = startTime + dur * 0.12;
      const sweepDur = dur * 0.64;
      const sweepEnd = sweepStart + sweepDur;

      const boardFilter = ctx.createBiquadFilter();
      boardFilter.type = 'bandpass';
      boardFilter.Q.value = 1.1;
      boardFilter.frequency.setValueAtTime(clampFreq(440 * pitch, sr), sweepStart);
      boardFilter.frequency.exponentialRampToValueAtTime(
        clampFreq(1180 * pitch, sr),
        sweepStart + sweepDur * 0.45,
      );
      boardFilter.frequency.exponentialRampToValueAtTime(clampFreq(520 * pitch, sr), sweepEnd);

      const boardEnv = this.createZeroedGain(ctx);
      boardEnv.gain.setValueCurveAtTime(
        createPaperFlutterCurve(64, 0.58 * gain, variation.flutterPhase, 0.16),
        sweepStart,
        sweepDur,
      );

      const boardSrc = this.createLoopedSource(
        ctx,
        buffers.pinkPaper,
        sweepStart,
        sweepEnd + 0.01,
        (variation.offsetSeed + 0.23) % 1,
      );
      boardSrc.connect(boardFilter);
      boardFilter.connect(boardEnv);
      boardEnv.connect(stepOut.bus);

      const endpaperStart = sweepStart + sweepDur * 0.08;
      const endpaperDur = sweepDur * 0.86;
      const endpaperEnd = endpaperStart + endpaperDur;

      const endpaperFilter = ctx.createBiquadFilter();
      endpaperFilter.type = 'bandpass';
      endpaperFilter.Q.value = 1.25;
      endpaperFilter.frequency.setValueAtTime(clampFreq(1850 * pitch, sr), endpaperStart);
      endpaperFilter.frequency.exponentialRampToValueAtTime(
        clampFreq(2880 * pitch, sr),
        endpaperStart + endpaperDur * 0.5,
      );
      endpaperFilter.frequency.exponentialRampToValueAtTime(
        clampFreq(1480 * pitch, sr),
        endpaperEnd,
      );

      const endpaperEnv = this.createZeroedGain(ctx);
      endpaperEnv.gain.setValueCurveAtTime(
        createPaperFlutterCurve(48, 0.28 * gain, variation.flutterPhase + 1.2, 0.26),
        endpaperStart,
        endpaperDur,
      );

      const endpaperSrc = this.createLoopedSource(
        ctx,
        buffers.paperGrain,
        endpaperStart,
        endpaperEnd + 0.01,
        (variation.offsetSeed + 0.61) % 1,
      );
      endpaperSrc.connect(endpaperFilter);
      endpaperFilter.connect(endpaperEnv);
      endpaperEnv.connect(stepOut.bus);
    }

    // 3. Soft muted hardcover board rest + first-page reveal whisper (66% -> 100%)
    {
      const restStart = startTime + dur * 0.66;
      const restEnd = startTime + dur;
      const restDur = restEnd - restStart;

      const restFilter = ctx.createBiquadFilter();
      restFilter.type = 'bandpass';
      restFilter.Q.value = 1.25;
      restFilter.frequency.setValueAtTime(clampFreq(175 * pitch, sr), restStart);
      restFilter.frequency.exponentialRampToValueAtTime(clampFreq(118 * pitch, sr), restEnd);

      const restEnv = this.createZeroedGain(ctx);
      restEnv.gain.setValueAtTime(0.0001, restStart);
      restEnv.gain.linearRampToValueAtTime(0.46 * gain, restStart + restDur * 0.14);
      restEnv.gain.exponentialRampToValueAtTime(0.0001, restEnd);
      restEnv.gain.linearRampToValueAtTime(0, restEnd + 0.004);

      const restSrc = this.createLoopedSource(
        ctx,
        buffers.brownBoard,
        restStart,
        restEnd + 0.015,
        (variation.offsetSeed + 0.82) % 1,
        stepOut.cleanup,
      );
      restSrc.connect(restFilter);
      restFilter.connect(restEnv);
      restEnv.connect(stepOut.bus);
    }
  }

  /**
   * Satisfying hardcover close: broad closing board whoosh -> quick page-block air puff -> warm
   * damped hardcover closing thud and subtle settle rub.
   */
  private scheduleCoverClose(
    ctx: AudioContext,
    buffers: NoiseBuffers,
    destination: AudioNode,
    startTime: number,
    step: FlipbookSoundLeafStep,
    variation: FlipVariation,
  ): void {
    const sr = ctx.sampleRate;
    const dur = step.durationSeconds * variation.durationRatio;
    const pitch = step.pitchScale * variation.pitchRatio;
    const gain = step.gainScale * variation.gainRatio;
    const stepOut = this.createStepOutput(
      ctx,
      destination,
      startTime,
      dur * 0.72,
      step.panStart,
      step.panEnd,
    );

    // 1. Broad closing cover arc whoosh (0% -> 58%)
    {
      const arcDur = dur * 0.58;
      const arcEnd = startTime + arcDur;

      const boardFilter = ctx.createBiquadFilter();
      boardFilter.type = 'bandpass';
      boardFilter.Q.value = 1.15;
      boardFilter.frequency.setValueAtTime(clampFreq(560 * pitch, sr), startTime);
      boardFilter.frequency.exponentialRampToValueAtTime(
        clampFreq(1240 * pitch, sr),
        startTime + arcDur * 0.54,
      );
      boardFilter.frequency.exponentialRampToValueAtTime(clampFreq(420 * pitch, sr), arcEnd);

      const boardEnv = this.createZeroedGain(ctx);
      boardEnv.gain.setValueCurveAtTime(
        createPaperFlutterCurve(48, 0.52 * gain, variation.flutterPhase, 0.14),
        startTime,
        arcDur,
      );

      const boardSrc = this.createLoopedSource(
        ctx,
        buffers.pinkPaper,
        startTime,
        arcEnd + 0.01,
        variation.offsetSeed,
      );
      boardSrc.connect(boardFilter);
      boardFilter.connect(boardEnv);
      boardEnv.connect(stepOut.bus);

      // Endpaper friction trailing the closing board
      const rubFilter = ctx.createBiquadFilter();
      rubFilter.type = 'bandpass';
      rubFilter.Q.value = 1.15;
      rubFilter.frequency.setValueAtTime(clampFreq(1780 * pitch, sr), startTime);
      rubFilter.frequency.exponentialRampToValueAtTime(
        clampFreq(2550 * pitch, sr),
        startTime + arcDur * 0.52,
      );
      rubFilter.frequency.exponentialRampToValueAtTime(clampFreq(1250 * pitch, sr), arcEnd);

      const rubEnv = this.createZeroedGain(ctx);
      rubEnv.gain.setValueAtTime(0.0001, startTime);
      rubEnv.gain.linearRampToValueAtTime(0.24 * gain, startTime + arcDur * 0.45);
      rubEnv.gain.exponentialRampToValueAtTime(0.0001, arcEnd);
      rubEnv.gain.linearRampToValueAtTime(0, arcEnd + 0.004);

      const rubSrc = this.createLoopedSource(
        ctx,
        buffers.paperGrain,
        startTime,
        arcEnd + 0.01,
        (variation.offsetSeed + 0.35) % 1,
      );
      rubSrc.connect(rubFilter);
      rubFilter.connect(rubEnv);
      rubEnv.connect(stepOut.bus);
    }

    // 2. Page-block air expulsion puff right as the cover meets the stack (49% -> 68%)
    {
      const puffStart = startTime + dur * 0.49;
      const puffEnd = startTime + dur * 0.68;
      const puffDur = puffEnd - puffStart;

      const puffFilter = ctx.createBiquadFilter();
      puffFilter.type = 'bandpass';
      puffFilter.Q.value = 1.25;
      puffFilter.frequency.setValueAtTime(clampFreq(980 * pitch, sr), puffStart);
      puffFilter.frequency.exponentialRampToValueAtTime(clampFreq(560 * pitch, sr), puffEnd);

      const puffEnv = this.createZeroedGain(ctx);
      puffEnv.gain.setValueAtTime(0.0001, puffStart);
      puffEnv.gain.linearRampToValueAtTime(0.38 * gain, puffStart + puffDur * 0.28);
      puffEnv.gain.exponentialRampToValueAtTime(0.0001, puffEnd);
      puffEnv.gain.linearRampToValueAtTime(0, puffEnd + 0.004);

      const puffSrc = this.createLoopedSource(
        ctx,
        buffers.pinkPaper,
        puffStart,
        puffEnd + 0.01,
        (variation.offsetSeed + 0.57) % 1,
      );
      puffSrc.connect(puffFilter);
      puffFilter.connect(puffEnv);
      puffEnv.connect(stepOut.bus);
    }

    // 3. Warm damped hardcover closing thud & brief paper settle (54% -> 100%)
    {
      const thudStart = startTime + dur * 0.54;
      const thudEnd = startTime + dur;
      const thudDur = thudEnd - thudStart;

      const lowThudFilter = ctx.createBiquadFilter();
      lowThudFilter.type = 'bandpass';
      lowThudFilter.Q.value = 1.5;
      lowThudFilter.frequency.setValueAtTime(clampFreq(155 * pitch, sr), thudStart);
      lowThudFilter.frequency.exponentialRampToValueAtTime(clampFreq(98 * pitch, sr), thudEnd);

      const lowThudEnv = this.createZeroedGain(ctx);
      lowThudEnv.gain.setValueAtTime(0.0001, thudStart);
      lowThudEnv.gain.linearRampToValueAtTime(0.68 * gain, thudStart + 0.011);
      lowThudEnv.gain.exponentialRampToValueAtTime(0.0001, thudEnd);
      lowThudEnv.gain.linearRampToValueAtTime(0, thudEnd + 0.004);

      const lowThudSrc = this.createLoopedSource(
        ctx,
        buffers.brownBoard,
        thudStart,
        thudEnd + 0.015,
        (variation.offsetSeed + 0.77) % 1,
        stepOut.cleanup,
      );
      lowThudSrc.connect(lowThudFilter);
      lowThudFilter.connect(lowThudEnv);
      lowThudEnv.connect(stepOut.bus);

      // Crisp upper-body cover snap layered gently over the low thud
      const snapEnd = thudStart + thudDur * 0.45;
      const snapFilter = ctx.createBiquadFilter();
      snapFilter.type = 'bandpass';
      snapFilter.Q.value = 1.3;
      snapFilter.frequency.setValueAtTime(clampFreq(540 * pitch, sr), thudStart);
      snapFilter.frequency.exponentialRampToValueAtTime(clampFreq(290 * pitch, sr), snapEnd);

      const snapEnv = this.createZeroedGain(ctx);
      snapEnv.gain.setValueAtTime(0.0001, thudStart);
      snapEnv.gain.linearRampToValueAtTime(0.32 * gain, thudStart + 0.009);
      snapEnv.gain.exponentialRampToValueAtTime(0.0001, snapEnd);
      snapEnv.gain.linearRampToValueAtTime(0, snapEnd + 0.004);

      const snapSrc = this.createLoopedSource(
        ctx,
        buffers.paperGrain,
        thudStart,
        snapEnd + 0.01,
        (variation.offsetSeed + 0.91) % 1,
      );
      snapSrc.connect(snapFilter);
      snapFilter.connect(snapEnv);
      snapEnv.connect(stepOut.bus);
    }
  }
}

export function createFlipbookSoundEngine(
  options?: FlipbookSoundEngineOptions,
): FlipbookSoundEngine {
  return new FlipbookSoundEngine(options);
}
