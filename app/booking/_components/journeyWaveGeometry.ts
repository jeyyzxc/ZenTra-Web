/**
 * Pure SVG geometry engine for the Book Now progress wave in `JourneyMountainMap`.
 *
 * Generates three parallax ocean-swell layers and one unbroken white sea-foam crest line where the
 * rolling waves flow continuously (C1-smoothly, zero seam) down a concave shoreline envelope into a
 * sharp pointy leading water tip sitting flush on the ground (y = WAVE_VIEWBOX_HEIGHT).
 */

export const WAVE_VIEWBOX_WIDTH = 800;
export const WAVE_VIEWBOX_HEIGHT = 24;
export const WAVE_SURGE_CYCLE_SECONDS = 2.8;

const DEFAULT_MAX_TAPER_UNITS = 92;

export interface WavePoint {
  readonly x: number;
  readonly y: number;
}

export interface ConnectedWaveFrame {
  readonly backFill: string;
  readonly midFill: string;
  readonly frontFill: string;
  readonly foamStroke: string;
  readonly tipX: number;
}

export interface BuildConnectedWaveFrameOptions {
  /** Leading water tip horizontal position as a percentage (0..100) of the track width. */
  readonly tipPercent: number;
  /** Elapsed time in seconds driving continuous rightward wave motion. */
  readonly phaseSeconds: number;
  /** When true, fills the full width (0..800) with continuous ocean swells and no tapered cutoff. */
  readonly isComplete: boolean;
}

interface WaveLayerConfig {
  readonly baseDepth: number;
  readonly primaryAmp: number;
  readonly primaryWavelength: number;
  readonly primarySpeed: number;
  readonly secondaryAmp: number;
  readonly secondaryWavelength: number;
  readonly secondarySpeed: number;
  readonly phaseOffset: number;
  readonly tipLagUnits: number;
  readonly taperScale: number;
}

const BACK_LAYER: WaveLayerConfig = {
  baseDepth: 15.8,
  primaryAmp: 2.5,
  primaryWavelength: 78,
  primarySpeed: 1.55,
  secondaryAmp: 0.75,
  secondaryWavelength: 47,
  secondarySpeed: 2.25,
  phaseOffset: 0.9,
  tipLagUnits: 9,
  taperScale: 0.92,
};

const MID_LAYER: WaveLayerConfig = {
  baseDepth: 14.3,
  primaryAmp: 2.4,
  primaryWavelength: 66,
  primarySpeed: 2.25,
  secondaryAmp: 0.7,
  secondaryWavelength: 39,
  secondarySpeed: 3.1,
  phaseOffset: 2.3,
  tipLagUnits: 3.5,
  taperScale: 0.96,
};

const FRONT_LAYER: WaveLayerConfig = {
  baseDepth: 12.8,
  primaryAmp: 2.25,
  primaryWavelength: 56,
  primarySpeed: 3.05,
  secondaryAmp: 0.6,
  secondaryWavelength: 34,
  secondarySpeed: 4.05,
  phaseOffset: 0,
  tipLagUnits: 0,
  taperScale: 1,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatCoord(value: number): string {
  return Number(value.toFixed(2)).toString();
}

function cosineEase(t: number): number {
  const clamped = clamp(t, 0, 1);
  return 0.5 - 0.5 * Math.cos(Math.PI * clamped);
}

/**
 * Smooth C1 shoreline envelope that equals 1 (zero slope) back in the main water body and sweeps
 * concavely down to exact 0 at the pointy leading water tip on the ground.
 */
export function shorelineEnvelope(distanceFromTip: number, taperLength: number): number {
  if (taperLength <= 0) return 1;
  if (distanceFromTip <= 0) return 0;
  if (distanceFromTip >= taperLength) return 1;
  const u = distanceFromTip / taperLength;
  return Math.pow(Math.sin(Math.PI * 0.5 * u), 1.45);
}

/**
 * Computes the smooth cosine-eased tide surge percentage across one repeating cycle [0, 1):
 * surges forward toward the current island, pauses with a slight coastal ebb, then resets smoothly.
 */
export function evaluateSurgeProgress(
  cycleProgress: number,
  startPercent: number,
  targetPercent: number,
): number {
  const safeProgress = ((cycleProgress % 1) + 1) % 1;
  const ebbPercent = Math.max(startPercent, targetPercent - 2.5);

  if (safeProgress <= 0.68) {
    const t = cosineEase(safeProgress / 0.68);
    return startPercent + (targetPercent - startPercent) * t;
  }

  if (safeProgress <= 0.84) {
    const t = cosineEase((safeProgress - 0.68) / 0.16);
    return targetPercent + (ebbPercent - targetPercent) * t;
  }

  const t = cosineEase((safeProgress - 0.84) / 0.16);
  return ebbPercent + (startPercent - ebbPercent) * t;
}

/**
 * Converts ordered wave surface points into a C1-smooth quadratic Bézier midpoint spline (`Q`),
 * eliminating straight-line polygonal facets at every zoom level.
 */
export function buildSmoothSplineThroughPoints(points: readonly WavePoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${formatCoord(points[0].x)} ${formatCoord(points[0].y)}`;
  }

  const parts: string[] = [`M ${formatCoord(points[0].x)} ${formatCoord(points[0].y)}`];

  if (points.length === 2) {
    parts.push(`L ${formatCoord(points[1].x)} ${formatCoord(points[1].y)}`);
    return parts.join(' ');
  }

  for (let i = 1; i < points.length - 2; i += 1) {
    const current = points[i];
    const next = points[i + 1];
    const midX = (current.x + next.x) * 0.5;
    const midY = (current.y + next.y) * 0.5;
    parts.push(
      `Q ${formatCoord(current.x)} ${formatCoord(current.y)} ${formatCoord(midX)} ${formatCoord(midY)}`,
    );
  }

  const penultimate = points[points.length - 2];
  const last = points[points.length - 1];
  parts.push(
    `Q ${formatCoord(penultimate.x)} ${formatCoord(penultimate.y)} ${formatCoord(last.x)} ${formatCoord(last.y)}`,
  );

  return parts.join(' ');
}

function sampleLayerPoints(
  layer: WaveLayerConfig,
  layerTipX: number,
  phaseSeconds: number,
  isComplete: boolean,
): WavePoint[] {
  const safeTipX = clamp(layerTipX, 0, WAVE_VIEWBOX_WIDTH);
  if (safeTipX <= 0.5) return [];

  const taperLength = isComplete
    ? 0
    : Math.min(DEFAULT_MAX_TAPER_UNITS * layer.taperScale, safeTipX * 0.88);
  const bodyEndX = Math.max(0, safeTipX - taperLength);
  const points: WavePoint[] = [];

  const evalPoint = (x: number): WavePoint => {
    const distance = safeTipX - x;
    const env = shorelineEnvelope(distance, taperLength);
    const waveOffset =
      layer.primaryAmp *
        Math.sin(
          (Math.PI * 2 * x) / layer.primaryWavelength -
            phaseSeconds * layer.primarySpeed +
            layer.phaseOffset,
        ) +
      layer.secondaryAmp *
        Math.sin(
          (Math.PI * 2 * x) / layer.secondaryWavelength -
            phaseSeconds * layer.secondarySpeed +
            layer.phaseOffset * 1.4,
        );
    const heightAboveGround = Math.max(0, (layer.baseDepth + waveOffset) * env);
    const y = clamp(WAVE_VIEWBOX_HEIGHT - heightAboveGround, 2, WAVE_VIEWBOX_HEIGHT);
    return { x, y };
  };

  // Sample main rolling water body cleanly (~10 units per sample, ~6-8 points per wavelength)
  if (bodyEndX > 0) {
    const bodySteps = Math.max(4, Math.ceil(bodyEndX / 10));
    for (let i = 0; i <= bodySteps; i += 1) {
      const x = (bodyEndX * i) / bodySteps;
      points.push(evalPoint(x));
    }
  } else {
    points.push(evalPoint(0));
  }

  // Sample the shoreline taper densely (finer near the pointy tip) so the curve is silk-smooth
  if (taperLength > 0) {
    const taperSteps = 18;
    for (let j = 1; j <= taperSteps; j += 1) {
      const t = j / taperSteps;
      // Slightly denser samples near the tip (t -> 1) capture the acute ground-touching point cleanly
      const easedT = 1 - Math.pow(1 - t, 1.18);
      const x = bodyEndX + taperLength * easedT;
      if (j === taperSteps) {
        points.push({ x: safeTipX, y: WAVE_VIEWBOX_HEIGHT });
      } else {
        points.push(evalPoint(x));
      }
    }
  }

  return points;
}

function buildFilledLayerPath(points: readonly WavePoint[], tipX: number): string {
  if (points.length < 2) return '';
  const spline = buildSmoothSplineThroughPoints(points);
  return `${spline} L ${formatCoord(tipX)} ${WAVE_VIEWBOX_HEIGHT} L 0 ${WAVE_VIEWBOX_HEIGHT} Z`;
}

/**
 * Builds all four unified SVG paths for a single animation frame:
 * back/mid/front parallax ocean swells plus the unbroken white sea-foam crest line,
 * all flowing smoothly without any seam into the sharp pointy tip touching the ground.
 */
export function buildConnectedWaveFrame({
  tipPercent,
  phaseSeconds,
  isComplete,
}: BuildConnectedWaveFrameOptions): ConnectedWaveFrame {
  const clampedTipX = isComplete
    ? WAVE_VIEWBOX_WIDTH
    : clamp((tipPercent / 100) * WAVE_VIEWBOX_WIDTH, 0, WAVE_VIEWBOX_WIDTH);

  if (clampedTipX <= 0.5) {
    return {
      backFill: '',
      midFill: '',
      frontFill: '',
      foamStroke: '',
      tipX: 0,
    };
  }

  const backTipX = isComplete
    ? WAVE_VIEWBOX_WIDTH
    : Math.max(0, clampedTipX - Math.min(BACK_LAYER.tipLagUnits, clampedTipX * 0.25));
  const midTipX = isComplete
    ? WAVE_VIEWBOX_WIDTH
    : Math.max(0, clampedTipX - Math.min(MID_LAYER.tipLagUnits, clampedTipX * 0.12));

  const backPoints = sampleLayerPoints(BACK_LAYER, backTipX, phaseSeconds, isComplete);
  const midPoints = sampleLayerPoints(MID_LAYER, midTipX, phaseSeconds, isComplete);
  const frontPoints = sampleLayerPoints(FRONT_LAYER, clampedTipX, phaseSeconds, isComplete);
  const foamPoints = frontPoints.map((pt) => ({
    x: pt.x,
    y: Math.min(pt.y, WAVE_VIEWBOX_HEIGHT - 0.55),
  }));

  return {
    backFill: buildFilledLayerPath(backPoints, backTipX),
    midFill: buildFilledLayerPath(midPoints, midTipX),
    frontFill: buildFilledLayerPath(frontPoints, clampedTipX),
    foamStroke: buildSmoothSplineThroughPoints(foamPoints),
    tipX: clampedTipX,
  };
}
