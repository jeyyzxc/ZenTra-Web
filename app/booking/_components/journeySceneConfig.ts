/**
 * Configuration and layout math for package-specific Booking Journey progress scenes.
 *
 * Every celebration package receives its own bespoke storytelling animation; Venue Only (and the
 * initial unselected / Ocular Visit modes) intentionally return `null` so they keep the signature
 * connected golden ocean wave indicator.
 */

export type JourneySceneKey =
  'wedding' | 'debut' | 'birthday' | 'christening' | 'christmas-party' | 'gender-reveal';

export const SCENE_VIEWBOX_WIDTH = 800;
export const SCENE_VIEWBOX_HEIGHT = 128;

export interface SceneTravelPosition {
  /** Horizontal center x-coordinate of the animated hero traveler inside the 800-wide scene. */
  readonly travelerX: number;
  /** Progress fraction [0..1] along the scenic pathway (used to bloom/illuminate the path behind). */
  readonly pathProgress: number;
  /** X-coordinate where the illuminated completed pathway meets the traveler. */
  readonly illuminatedEndX: number;
  /** True when the traveler has arrived at the celebration destination (final step or complete). */
  readonly isArrived: boolean;
}

const EVENT_TYPE_TO_SCENE: Record<string, JourneySceneKey> = {
  Wedding: 'wedding',
  Debut: 'debut',
  Birthday: 'birthday',
  Christening: 'christening',
  'Christmas Party': 'christmas-party',
  'Gender Reveal': 'gender-reveal',
};

const SCENE_CAPTIONS: Record<
  JourneySceneKey,
  {
    readonly start: string;
    readonly early: string;
    readonly middle: string;
    readonly approaching: string;
    readonly arrived: string;
  }
> = {
  wedding: {
    start: 'Stepping onto the floral bridal aisle',
    early: 'Walking down the petal-lined aisle',
    middle: 'Gliding toward the draped ceremony arch',
    approaching: 'Approaching the church altar & groom',
    arrived: 'United beneath the ceremony arch',
  },
  debut: {
    start: 'Entering the grand 18th ballroom carpet',
    early: 'Passing the blooming 18 roses',
    middle: 'Gliding beneath the ballroom chandeliers',
    approaching: 'Approaching the illuminated 18th stage',
    arrived: 'Crowned on the grand debut stage',
  },
  birthday: {
    start: 'Starting the birthday celebration parade',
    early: 'Floating balloons along the party lane',
    middle: 'Gathering confetti & wrapped surprises',
    approaching: 'Reaching the glowing birthday cake',
    arrived: 'Ready to make a birthday wish',
  },
  christening: {
    start: 'Peace dove taking flight in morning light',
    early: 'Gliding past olive sprigs & gentle candles',
    middle: 'Following the sunlit sanctuary path',
    approaching: 'Approaching the baptismal chapel',
    arrived: 'Arrived in grace at the chapel font',
  },
  'christmas-party': {
    start: 'Holiday sleigh departing on the snowy trail',
    early: 'Gliding beneath twinkling pine garlands',
    middle: 'Carrying festive gifts through gentle snow',
    approaching: 'Approaching the glowing Christmas tree',
    arrived: 'Home beside the shining Christmas star',
  },
  'gender-reveal': {
    start: 'Mystery balloon drifting into pastel clouds',
    early: 'Floating along pink & blue celebration ribbons',
    middle: 'Building anticipation across the sky',
    approaching: 'Reaching the pastel balloon reveal arch',
    arrived: 'Ready for the big reveal moment',
  },
};

/**
 * Resolves the dedicated animated progress scene for a selected event type.
 * Returns `null` for `Venue Only`, empty selection, or unrecognized types so they retain the wave.
 */
export function resolveJourneySceneKey(selectedEventType: string): JourneySceneKey | null {
  const trimmed = selectedEventType.trim();
  if (!trimmed || trimmed === 'Venue Only') return null;
  return EVENT_TYPE_TO_SCENE[trimmed] ?? null;
}

/**
 * Computes the hero traveler's horizontal placement along the 800×128 panoramic progress stage.
 * - Starts clearly visible on the left walkway on Step 1 (x = 112)
 * - Advances smoothly through intermediate steps up to x = 590 before the destination landmark
 * - Arrives warmly beside the destination landmark (x = 642) at Final Review / Complete
 */
export function computeSceneTravelPosition({
  currentStep,
  totalSteps,
  isComplete,
}: {
  readonly currentStep: number;
  readonly totalSteps: number;
  readonly isComplete: boolean;
}): SceneTravelPosition {
  const safeTotal = Math.max(2, Math.floor(totalSteps));
  const clampedStep = Math.max(1, Math.min(safeTotal, Math.floor(currentStep)));
  const segments = safeTotal - 1;

  const startX = 112;
  const finalStepX = 616;
  const completeX = 644;

  if (isComplete) {
    return {
      travelerX: completeX,
      pathProgress: 1,
      illuminatedEndX: completeX,
      isArrived: true,
    };
  }

  const ratio = (clampedStep - 1) / segments;
  const travelerX = Math.round(startX + (finalStepX - startX) * ratio);
  const pathProgress = Number(ratio.toFixed(4));

  return {
    travelerX,
    pathProgress,
    illuminatedEndX: travelerX,
    isArrived: clampedStep === safeTotal,
  };
}

/**
 * Returns a concise, poetic progress caption matched to the chosen package and current milestone.
 */
export function getJourneySceneCaption(
  sceneKey: JourneySceneKey,
  currentStep: number,
  totalSteps: number,
  isComplete: boolean,
): string {
  const copy = SCENE_CAPTIONS[sceneKey];
  if (isComplete) return copy.arrived;

  const safeTotal = Math.max(2, Math.floor(totalSteps));
  const clampedStep = Math.max(1, Math.min(safeTotal, Math.floor(currentStep)));
  const ratio = (clampedStep - 1) / (safeTotal - 1);

  if (ratio <= 0.05) return copy.start;
  if (ratio < 0.45) return copy.early;
  if (ratio < 0.72) return copy.middle;
  if (ratio < 0.99) return copy.approaching;
  return copy.arrived;
}
