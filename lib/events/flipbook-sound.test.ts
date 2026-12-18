import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildFlipbookSoundPlan,
  computeRiffleCount,
  createFlipbookSoundEngine,
  createFlipVariation,
  createPaperFlutterCurve,
  fillBrownBoardNoise,
  fillPaperGrainNoise,
  fillPinkNoise,
} from './flipbook-sound';

function createSeededRng(seed = 1337): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function measureRms(samples: Float32Array): number {
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    sumSq += samples[i] * samples[i];
  }
  return Math.sqrt(sumSq / samples.length);
}

function measureZeroCrossingRate(samples: Float32Array): number {
  let crossings = 0;
  for (let i = 1; i < samples.length; i += 1) {
    if ((samples[i - 1] >= 0 && samples[i] < 0) || (samples[i - 1] < 0 && samples[i] >= 0)) {
      crossings += 1;
    }
  }
  return crossings / (samples.length - 1);
}

interface RecordedParamEvent {
  readonly method: 'setValueAtTime' | 'linearRamp' | 'expRamp' | 'setValueCurve';
  readonly value: number;
  readonly time: number;
}

interface MockAudioContextHandle {
  readonly context: AudioContext;
  readonly createdSources: { startTime: number; stopTime: number; onended: (() => void) | null }[];
  readonly envelopeGains: { initialValue: number; events: RecordedParamEvent[] }[];
  readonly filterFrequencies: RecordedParamEvent[];
  readonly panEvents: RecordedParamEvent[];
  readonly disconnectCount: () => number;
  readonly resumeCount: () => number;
  readonly closeCount: () => number;
  readonly setState: (state: AudioContextState) => void;
}

function createMockAudioContext(
  initialState: AudioContextState = 'running',
  sampleRate = 48_000,
): MockAudioContextHandle {
  let state: AudioContextState = initialState;
  let resumeCalls = 0;
  let closeCalls = 0;
  let disconnects = 0;
  const createdSources: { startTime: number; stopTime: number; onended: (() => void) | null }[] =
    [];
  const envelopeGains: { initialValue: number; events: RecordedParamEvent[] }[] = [];
  const filterFrequencies: RecordedParamEvent[] = [];
  const panEvents: RecordedParamEvent[] = [];

  const makeAudioParam = (bucket: RecordedParamEvent[], defaultValue = 0) => {
    const param = {
      value: defaultValue,
      setValueAtTime(value: number, startTime: number) {
        bucket.push({ method: 'setValueAtTime', value, time: startTime });
        return param;
      },
      linearRampToValueAtTime(value: number, endTime: number) {
        bucket.push({ method: 'linearRamp', value, time: endTime });
        return param;
      },
      exponentialRampToValueAtTime(value: number, endTime: number) {
        assert.ok(value > 0, `exponentialRampToValueAtTime target must be > 0, got ${value}`);
        bucket.push({ method: 'expRamp', value, time: endTime });
        return param;
      },
      setValueCurveAtTime(values: Float32Array | number[], startTime: number, duration: number) {
        assert.ok(duration > 0, 'setValueCurveAtTime duration must be positive');
        assert.equal(values[0], 0, 'flutter curve must begin at 0 to avoid clicks');
        assert.equal(values[values.length - 1], 0, 'flutter curve must end at 0 to avoid clicks');
        bucket.push({ method: 'setValueCurve', value: values.length, time: startTime });
        return param;
      },
    };
    return param;
  };

  const makeConnectable = () => ({
    connect() {
      return undefined;
    },
    disconnect() {
      disconnects += 1;
    },
  });

  const ctx = {
    get state() {
      return state;
    },
    sampleRate,
    currentTime: 1.5,
    destination: makeConnectable(),
    async resume() {
      resumeCalls += 1;
      state = 'running';
    },
    async close() {
      closeCalls += 1;
      state = 'closed';
    },
    createBuffer(channels: number, length: number, rate: number) {
      const data = new Float32Array(length);
      return {
        numberOfChannels: channels,
        length,
        sampleRate: rate,
        duration: length / rate,
        getChannelData() {
          return data;
        },
      };
    },
    createGain() {
      const events: RecordedParamEvent[] = [];
      const record = { initialValue: 1, events };
      const param = makeAudioParam(events, 1);
      const gainWrapper = {
        ...makeConnectable(),
        gain: new Proxy(param, {
          set(target, prop, value) {
            if (prop === 'value' && events.length === 0) {
              record.initialValue = Number(value);
            }
            Reflect.set(target, prop, value);
            return true;
          },
        }),
      };
      envelopeGains.push(record);
      return gainWrapper;
    },
    createBiquadFilter() {
      return {
        ...makeConnectable(),
        type: 'bandpass',
        frequency: makeAudioParam(filterFrequencies, 350),
        Q: makeAudioParam([], 1),
        gain: makeAudioParam([], 0),
      };
    },
    createDynamicsCompressor() {
      return {
        ...makeConnectable(),
        threshold: makeAudioParam([], -24),
        knee: makeAudioParam([], 30),
        ratio: makeAudioParam([], 12),
        attack: makeAudioParam([], 0.003),
        release: makeAudioParam([], 0.25),
      };
    },
    createDelay() {
      return {
        ...makeConnectable(),
        delayTime: makeAudioParam([], 0),
      };
    },
    createStereoPanner() {
      return {
        ...makeConnectable(),
        pan: makeAudioParam(panEvents, 0),
      };
    },
    createBufferSource() {
      const record = { startTime: 0, stopTime: 0, onended: null as (() => void) | null };
      createdSources.push(record);
      return {
        ...makeConnectable(),
        buffer: null,
        loop: false,
        set onended(handler: (() => void) | null) {
          record.onended = handler;
        },
        get onended() {
          return record.onended;
        },
        start(when = 0) {
          record.startTime = when;
        },
        stop(when = 0) {
          record.stopTime = when;
        },
      };
    },
  };

  return {
    context: ctx as unknown as AudioContext,
    createdSources,
    envelopeGains,
    filterFrequencies,
    panEvents,
    disconnectCount: () => disconnects,
    resumeCount: () => resumeCalls,
    closeCount: () => closeCalls,
    setState: (next) => {
      state = next;
    },
  };
}

test('computeRiffleCount maps single turns to 1 and caps multi-page jumps at 4 leaves', () => {
  assert.equal(computeRiffleCount(undefined), 1);
  assert.equal(computeRiffleCount(0), 1);
  assert.equal(computeRiffleCount(1), 1);
  assert.equal(computeRiffleCount(-1), 1);
  assert.equal(computeRiffleCount(2), 2);
  assert.equal(computeRiffleCount(3), 3);
  assert.equal(computeRiffleCount(4), 4);
  assert.equal(computeRiffleCount(9), 4);
  assert.equal(computeRiffleCount(Number.NaN), 1);
});

test('buildFlipbookSoundPlan produces accurate directional stereo sweeps and multi-page riffles', () => {
  const openPlan = buildFlipbookSoundPlan('cover-open');
  assert.equal(openPlan.steps.length, 1);
  assert.ok(openPlan.steps[0].panStart > 0 && openPlan.steps[0].panEnd < 0);
  assert.ok(openPlan.totalDurationSeconds >= 0.5);

  const closePlan = buildFlipbookSoundPlan('cover-close');
  assert.equal(closePlan.steps.length, 1);
  assert.ok(closePlan.steps[0].panStart < 0 && closePlan.steps[0].panEnd > 0);

  const nextSingle = buildFlipbookSoundPlan('page-next', { pageDelta: 1 });
  assert.equal(nextSingle.steps.length, 1);
  assert.equal(nextSingle.steps[0].isRiffleFlick, false);
  assert.ok(nextSingle.steps[0].panStart > 0 && nextSingle.steps[0].panEnd < 0);

  const prevSingle = buildFlipbookSoundPlan('page-prev', { pageDelta: 1 });
  assert.equal(prevSingle.steps.length, 1);
  assert.ok(prevSingle.steps[0].panStart < 0 && prevSingle.steps[0].panEnd > 0);

  const jumpPlan = buildFlipbookSoundPlan('page-next', { pageDelta: 5 });
  assert.equal(jumpPlan.steps.length, 4);
  assert.deepEqual(
    jumpPlan.steps.map((s) => s.isRiffleFlick),
    [true, true, true, false],
  );
  for (let i = 1; i < jumpPlan.steps.length; i += 1) {
    assert.ok(jumpPlan.steps[i].delaySeconds > jumpPlan.steps[i - 1].delaySeconds);
  }
});

test('createFlipVariation stays within natural human bounds', () => {
  const rng = createSeededRng(42);
  for (let i = 0; i < 40; i += 1) {
    const v = createFlipVariation(rng);
    assert.ok(v.pitchRatio >= 0.93 && v.pitchRatio <= 1.071);
    assert.ok(v.durationRatio >= 0.92 && v.durationRatio <= 1.081);
    assert.ok(v.gainRatio >= 0.9 && v.gainRatio <= 1.081);
    assert.ok(v.offsetSeed >= 0 && v.offsetSeed <= 1);
  }
});

test('createPaperFlutterCurve starts and ends cleanly at zero with bounded ripple energy', () => {
  const curve = createPaperFlutterCurve(64, 0.5, 1.2, 0.25);
  assert.equal(curve.length, 64);
  assert.equal(curve[0], 0);
  assert.equal(curve[curve.length - 1], 0);
  let maxVal = 0;
  for (const sample of curve) {
    assert.ok(Number.isFinite(sample) && sample >= 0);
    if (sample > maxVal) maxVal = sample;
  }
  assert.ok(maxVal > 0.35 && maxVal < 0.75);
});

test('textured noise buffers stay bounded, audible, and ordered from deep board to crisp paper grain', () => {
  const length = 24_000;
  const brown = new Float32Array(length);
  const pink = new Float32Array(length);
  const grain = new Float32Array(length);

  fillBrownBoardNoise(brown, createSeededRng(101));
  fillPinkNoise(pink, createSeededRng(202));
  fillPaperGrainNoise(grain, 48_000, createSeededRng(303));

  for (const buffer of [brown, pink, grain]) {
    let maxAbs = 0;
    for (let i = 0; i < buffer.length; i += 1) {
      assert.ok(Number.isFinite(buffer[i]));
      const abs = Math.abs(buffer[i]);
      if (abs > maxAbs) maxAbs = abs;
    }
    assert.ok(maxAbs > 0.85 && maxAbs <= 0.95);
    assert.ok(measureRms(buffer) > 0.08);
  }

  const brownZcr = measureZeroCrossingRate(brown);
  const pinkZcr = measureZeroCrossingRate(pink);
  const grainZcr = measureZeroCrossingRate(grain);
  assert.ok(brownZcr < pinkZcr, `expected brown ZCR (${brownZcr}) < pink ZCR (${pinkZcr})`);
  assert.ok(pinkZcr < grainZcr, `expected pink ZCR (${pinkZcr}) < grain ZCR (${grainZcr})`);
});

test('FlipbookSoundEngine safely no-ops without AudioContext and respects mute & dispose', () => {
  const noCtxEngine = createFlipbookSoundEngine({ createContext: () => null });
  assert.doesNotThrow(() => {
    noCtxEngine.unlock();
    noCtxEngine.play('cover-open');
    noCtxEngine.play('page-next', { pageDelta: 3 });
    noCtxEngine.dispose();
  });

  let created = 0;
  const mutedEngine = createFlipbookSoundEngine({
    createContext: () => {
      created += 1;
      return createMockAudioContext().context;
    },
  });
  mutedEngine.setMuted(true);
  mutedEngine.play('cover-open');
  mutedEngine.play('page-next');
  assert.equal(created, 0, 'muted engine should not initialize AudioContext when playing');
});

test('FlipbookSoundEngine schedules click-free envelopes, cleans up nodes, debounces spam, and resumes suspended audio', async () => {
  let now = 1_000;
  const mock = createMockAudioContext('running', 48_000);
  const engine = createFlipbookSoundEngine({
    createContext: () => mock.context,
    nowMs: () => now,
    rng: createSeededRng(999),
  });

  // 1. Cover open & close play full multi-layered graphs
  engine.play('cover-open');
  const afterCoverOpen = mock.createdSources.length;
  assert.ok(afterCoverOpen >= 4, 'cover-open should trigger layered board + hinge + rest voices');

  engine.play('cover-close');
  assert.ok(mock.createdSources.length > afterCoverOpen, 'cover-close should play immediately');

  // 2. Single page turn schedules 6 acoustic layers + cleans up via onended
  const beforeSinglePage = mock.createdSources.length;
  engine.play('page-next', { pageDelta: 1 });
  const singlePageVoices = mock.createdSources.length - beforeSinglePage;
  assert.equal(singlePageVoices, 6);

  // Rapid duplicate within debounce window (< 38ms) is suppressed
  now += 15;
  engine.play('page-next', { pageDelta: 1 });
  assert.equal(mock.createdSources.length - beforeSinglePage, singlePageVoices);

  // Multi-page riffle after debounce schedules brisk intermediate flicks + final landing turn
  now += 80;
  const beforeRiffle = mock.createdSources.length;
  engine.play('page-prev', { pageDelta: 4 });
  assert.equal(
    mock.createdSources.length - beforeRiffle,
    12,
    '4-leaf riffle should schedule 3 brisk 2-layer flicks + 1 full 6-layer landing page',
  );

  // Every voice source stops strictly after it starts, and every animated envelope starts at 0
  for (const source of mock.createdSources) {
    assert.ok(source.stopTime > source.startTime);
    source.onended?.();
  }
  assert.ok(mock.disconnectCount() >= 4, 'step cleanup callbacks should disconnect finished nodes');

  for (const gain of mock.envelopeGains) {
    if (gain.events.length > 0) {
      assert.equal(gain.initialValue, 0, 'every animated gain envelope must initialize at 0');
    }
  }

  for (const freq of mock.filterFrequencies) {
    assert.ok(
      freq.value >= 45 && freq.value <= 18_000,
      `frequency out of safe range: ${freq.value}`,
    );
  }
  assert.ok(mock.panEvents.length >= 8, 'stereo panner trajectories should be scheduled');

  // 3. Suspended AudioContext automatically resumes and schedules once resolved
  mock.setState('suspended');
  now += 100;
  const beforeResumePlay = mock.createdSources.length;
  engine.play('page-next', { pageDelta: 1 });
  assert.equal(mock.resumeCount(), 1);
  await Promise.resolve();
  assert.ok(
    mock.createdSources.length > beforeResumePlay,
    'flip sound should schedule cleanly once suspended AudioContext resumes',
  );

  // 4. Dispose closes context and ignores subsequent play calls
  engine.dispose();
  assert.equal(mock.closeCount(), 1);
  const afterDispose = mock.createdSources.length;
  now += 100;
  engine.play('cover-open');
  assert.equal(mock.createdSources.length, afterDispose);
});
