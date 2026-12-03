'use client';

import type { CSSProperties } from 'react';

import {
  computeSceneTravelPosition,
  SCENE_VIEWBOX_HEIGHT,
  SCENE_VIEWBOX_WIDTH,
  type JourneySceneKey,
  type SceneTravelPosition,
} from './journeySceneConfig';
import styles from './PackageJourneyScene.module.css';

interface PackageJourneySceneProps {
  readonly sceneKey: JourneySceneKey;
  readonly currentStep: number;
  readonly totalSteps: number;
  readonly isComplete: boolean;
}

interface SceneRenderProps {
  readonly position: SceneTravelPosition;
}

function travelerTransform(x: number): CSSProperties {
  return { transform: `translateX(${x}px)` };
}

/**
 * 1. Wedding — Golden-hour bridal processional down a floral-lined petal aisle toward a romantic
 * church chapel & draped floral ceremony arch where the groom awaits.
 */
function WeddingAisleScene({ position }: SceneRenderProps) {
  const { travelerX, illuminatedEndX, isArrived } = position;
  // On completion, the bride steps inside the draped floral arch right beside her waiting groom.
  const brideX = travelerX >= 640 ? 680 : travelerX;
  const hedgeClusters = [42, 108, 174, 240, 306, 372, 438, 504, 570, 622];
  const aislePetals = [
    { x: 64, y: 97, r: 2.3, tone: 'var(--palette-danger-light)' },
    { x: 118, y: 105, r: 2.0, tone: 'var(--palette-white)' },
    { x: 162, y: 94, r: 2.1, tone: 'var(--palette-danger-soft)' },
    { x: 214, y: 103, r: 2.4, tone: 'var(--palette-danger-light)' },
    { x: 268, y: 95, r: 1.9, tone: 'var(--palette-white)' },
    { x: 318, y: 106, r: 2.2, tone: 'var(--palette-danger-light)' },
    { x: 374, y: 96, r: 2.0, tone: 'var(--palette-white)' },
    { x: 426, y: 104, r: 2.3, tone: 'var(--palette-danger-soft)' },
    { x: 482, y: 95, r: 2.1, tone: 'var(--palette-danger-light)' },
    { x: 538, y: 105, r: 2.2, tone: 'var(--palette-white)' },
    { x: 592, y: 97, r: 2.3, tone: 'var(--palette-danger-light)' },
  ];

  return (
    <svg
      viewBox={`0 0 ${SCENE_VIEWBOX_WIDTH} ${SCENE_VIEWBOX_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      className={styles.sceneSvg}
    >
      <defs>
        <linearGradient id="weddingSunsetSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--palette-gold-soft)" />
          <stop offset="52%" stopColor="var(--palette-cream)" />
          <stop offset="100%" stopColor="var(--palette-paper)" />
        </linearGradient>
        <radialGradient id="weddingSunGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--palette-white)" stopOpacity="0.95" />
          <stop offset="45%" stopColor="var(--palette-booklet-cover)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--palette-cream)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="weddingAisleLit" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--palette-cream)" />
          <stop offset="75%" stopColor="var(--palette-gold-soft)" />
          <stop offset="100%" stopColor="var(--palette-booklet-cover)" stopOpacity="0.58" />
        </linearGradient>
        <linearGradient id="weddingCurtainGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--palette-white)" stopOpacity="0.96" />
          <stop offset="100%" stopColor="var(--palette-cream)" stopOpacity="0.86" />
        </linearGradient>
      </defs>

      {/* Golden-hour sunset sky & horizon glow */}
      <rect width="800" height="128" fill="url(#weddingSunsetSky)" />
      <circle cx="566" cy="52" r="46" fill="url(#weddingSunGlow)" />
      <circle cx="566" cy="52" r="14" fill="var(--palette-white)" opacity="0.72" />

      {/* Soft drifting sunset clouds */}
      <g className={styles.cloudDrift} opacity="0.62">
        <path
          d="M 88 28 Q 102 18 118 25 Q 132 19 144 28 Q 152 33 140 35 L 86 35 Q 78 33 88 28 Z"
          fill="var(--palette-white)"
        />
        <path
          d="M 332 22 Q 348 13 366 20 Q 380 15 394 23 Q 402 28 388 30 L 330 30 Q 322 28 332 22 Z"
          fill="var(--palette-white)"
        />
      </g>

      {/* Soft garden meadow ground */}
      <rect x="0" y="78" width="800" height="50" fill="var(--palette-sage)" opacity="0.34" />

      {/* Romantic Church / Chapel Sanctuary behind the draped ceremony arch */}
      <g>
        {/* Steeple & golden cross */}
        <path
          d="M 718 14 L 732 14 M 725 8 L 725 22"
          stroke="var(--palette-gold-ink)"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <polygon points="725,20 711,42 739,42" fill="var(--palette-gold)" opacity="0.72" />
        {/* Chapel façade & warm glowing stained-glass window */}
        <rect
          x="694"
          y="42"
          width="62"
          height="58"
          rx="2"
          fill="var(--palette-paper)"
          stroke="var(--palette-gold)"
          strokeWidth="1.2"
          opacity="0.92"
        />
        <polygon points="688,44 725,26 762,44" fill="var(--palette-gold)" opacity="0.58" />
        <path
          d="M 717 68 L 717 56 A 8 8 0 0 1 733 56 L 733 68 Z"
          fill="var(--palette-booklet-cover)"
          opacity="0.58"
        />
        <circle cx="725" cy="40" r="3.4" fill="var(--palette-booklet-cover)" opacity="0.75" />
      </g>

      {/* White ivory bridal aisle runner stretching cleanly to the ceremony platform */}
      <path
        d="M 18 89 L 664 89 L 664 114 L 18 114 Z"
        fill="var(--palette-white)"
        stroke="var(--palette-gold)"
        strokeOpacity="0.28"
        strokeWidth="1"
      />
      {/* Sunlit champagne progress trail illuminating the aisle behind the bride */}
      <rect
        x="18"
        y="90"
        width={Math.max(24, illuminatedEndX - 18)}
        height="23"
        fill="url(#weddingAisleLit)"
        className={styles.scenePathGlow}
      />

      {/* Upper & lower lush white-hydrangea & botanical greenery aisle hedges */}
      {hedgeClusters.map((cx, idx) => (
        <g key={`hedge-${cx}`}>
          {/* Back floral border */}
          <ellipse cx={cx} cy="86" rx="22" ry="6.5" fill="var(--palette-success)" opacity="0.46" />
          <ellipse cx={cx + 12} cy="85" rx="14" ry="5" fill="var(--palette-sage)" opacity="0.78" />
          <circle cx={cx - 8} cy="84" r="3.5" fill="var(--palette-white)" />
          <circle cx={cx + 4} cy="82.5" r="4" fill="var(--palette-paper)" />
          <circle
            cx={cx + 15}
            cy="84.5"
            r="3.2"
            fill={idx % 2 === 0 ? 'var(--palette-white)' : 'var(--palette-danger-soft)'}
          />
          {/* Foreground floral border */}
          <ellipse
            cx={cx + 6}
            cy="118"
            rx="24"
            ry="7"
            fill="var(--palette-success)"
            opacity="0.5"
          />
          <circle cx={cx - 6} cy="116" r="3.6" fill="var(--palette-white)" />
          <circle cx={cx + 8} cy="115" r="4.1" fill="var(--palette-paper)" />
          <circle
            cx={cx + 19}
            cy="117"
            r="3.3"
            fill={idx % 2 === 0 ? 'var(--palette-danger-soft)' : 'var(--palette-white)'}
          />
        </g>
      ))}

      {/* Scattered rose petals along the bridal runner */}
      {aislePetals.map((petal) => (
        <ellipse
          key={`petal-${petal.x}`}
          cx={petal.x}
          cy={petal.y}
          rx={petal.r}
          ry={petal.r * 0.6}
          fill={petal.tone}
          opacity={petal.x <= illuminatedEndX ? 0.96 : 0.65}
        />
      ))}

      {/* Draped Floral Ceremony Arch / Pavilion (matching both uploaded reference photos) */}
      <g>
        {/* Elevated white ceremony dais */}
        <rect
          x="648"
          y="102"
          width="118"
          height="10"
          rx="3"
          fill="var(--palette-white)"
          stroke="var(--palette-gold)"
          strokeOpacity="0.42"
          strokeWidth="1"
        />
        <rect x="644" y="111" width="126" height="5" rx="2" fill="var(--palette-cream)" />

        {/* Arch frame posts */}
        <rect x="656" y="34" width="3.5" height="69" fill="var(--palette-gold)" opacity="0.65" />
        <rect x="752" y="34" width="3.5" height="69" fill="var(--palette-gold)" opacity="0.65" />
        <rect
          x="652"
          y="32"
          width="108"
          height="4"
          rx="2"
          fill="var(--palette-gold)"
          opacity="0.7"
        />

        {/* Sweeping parted white sheer ceremony curtains */}
        <path
          d="M 658 36 Q 674 62 664 102 L 652 102 Q 659 68 656 36 Z"
          fill="url(#weddingCurtainGrad)"
        />
        <path
          d="M 754 36 Q 738 62 748 102 L 760 102 Q 753 68 756 36 Z"
          fill="url(#weddingCurtainGrad)"
        />

        {/* Delicate crystal chandelier hanging inside the arch */}
        <line x1="706" y1="36" x2="706" y2="46" stroke="var(--palette-gold-ink)" strokeWidth="1" />
        <path
          d="M 698 48 Q 706 54 714 48"
          fill="none"
          stroke="var(--palette-booklet-cover)"
          strokeWidth="1.4"
        />
        <circle cx="706" cy="49" r="3" fill="var(--palette-white)" opacity="0.9" />
        <circle cx="700" cy="48" r="1.4" fill="var(--palette-booklet-cover)" />
        <circle cx="712" cy="48" r="1.4" fill="var(--palette-booklet-cover)" />

        {/* Overhead lush white hydrangea & greenery arch crown */}
        <ellipse cx="706" cy="33" rx="58" ry="8" fill="var(--palette-success)" opacity="0.58" />
        <ellipse cx="706" cy="31" rx="50" ry="6.5" fill="var(--palette-sage)" opacity="0.82" />
        {[664, 678, 692, 706, 720, 734, 748].map((fx, idx) => (
          <circle
            key={`arch-flower-${fx}`}
            cx={fx}
            cy={idx % 2 === 0 ? 31 : 34}
            r={idx === 3 ? 5.2 : 4.2}
            fill={idx % 3 === 1 ? 'var(--palette-danger-soft)' : 'var(--palette-white)'}
          />
        ))}
        {/* Side floral clusters on pillars */}
        <circle cx="658" cy="64" r="4.5" fill="var(--palette-success)" opacity="0.58" />
        <circle cx="659" cy="63" r="3.2" fill="var(--palette-white)" />
        <circle cx="754" cy="64" r="4.5" fill="var(--palette-success)" opacity="0.58" />
        <circle cx="753" cy="63" r="3.2" fill="var(--palette-white)" />
      </g>

      {/* The Groom waiting warmly beneath the ceremony arch (facing left toward his bride) */}
      <g transform="translate(718, 0)">
        {/* Soft shadow on dais */}
        <ellipse cx="0" cy="102" rx="9" ry="2.2" fill="var(--palette-ink)" opacity="0.16" />
        {/* Formal trousers & shoes */}
        <path
          d="M -4 83 L -5 101 L -1 101 L 0 88 L 1 101 L 5 101 L 4 83 Z"
          fill="var(--palette-ink)"
        />
        {/* Tailored tuxedo jacket */}
        <path d="M -6.5 64 Q 0 62 6.5 64 L 7.5 84 L -7.5 84 Z" fill="var(--palette-forest)" />
        {/* Crisp white shirt V-front & bow tie */}
        <polygon points="-2.6,64 2.6,64 0,74" fill="var(--palette-white)" />
        <rect x="-2" y="64.5" width="4" height="1.8" rx="0.8" fill="var(--palette-ink)" />
        {/* Boutonniere blossom on lapel */}
        <circle cx="-3.6" cy="70" r="1.4" fill="var(--palette-white)" />
        {/* Welcoming arm reaching slightly toward bride */}
        <path
          d="M -6 66 Q -10 73 -8 79"
          fill="none"
          stroke="var(--palette-forest)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* Head & neat hair */}
        <circle cx="0" cy="56.5" r="5.2" fill="var(--palette-gold-soft)" />
        <path
          d="M -5.2 55.5 Q -3 49.5 3.5 51.2 Q 6 53 4.8 56.5 Q 2 53 -2.5 53.6 Z"
          fill="var(--palette-ink)"
        />
      </g>

      {/* The Bride walking gracefully down the floral aisle toward her groom & church */}
      <g style={travelerTransform(brideX)} className={styles.sceneTraveler}>
        <g className={styles.brideWalk}>
          {/* Ground shadow */}
          <ellipse cx="-2" cy="104.5" rx="17" ry="3" fill="var(--palette-ink)" opacity="0.14" />

          {/* Long billowing sheer cathedral bridal veil */}
          <path
            d="M -3 55 C -14 58, -26 74, -38 96 C -26 98, -14 96, -6 88 Z"
            fill="var(--palette-white)"
            opacity="0.68"
            className={styles.veilBillow}
          />

          {/* Flowing white wedding ballgown & sweeping train */}
          <path
            d="M -4 72 C -14 84, -24 96, -30 103 L 14 103 C 12 91, 8 81, 4.5 72 Z"
            fill="var(--palette-white)"
            stroke="var(--palette-gold)"
            strokeOpacity="0.28"
            strokeWidth="0.9"
          />
          {/* Subtle silk gown folds */}
          <path
            d="M -2 76 C -8 87, -14 96, -18 102 M 2 76 C 3 88, 5 96, 7 102"
            fill="none"
            stroke="var(--palette-cream)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Fitted ivory bodice & satin waist sash */}
          <path d="M -4.2 63.5 Q 0.5 62 4.5 64 L 4.5 73 L -4 73 Z" fill="var(--palette-white)" />
          <line
            x1="-4.2"
            y1="72.5"
            x2="4.6"
            y2="72.5"
            stroke="var(--palette-booklet-cover)"
            strokeWidth="1.6"
          />

          {/* Arm holding delicate floral bridal bouquet */}
          <path
            d="M 3.5 66 Q 9 71 10.5 76"
            fill="none"
            stroke="var(--palette-gold-soft)"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="12.5" cy="76.5" r="4.2" fill="var(--palette-sage)" />
          <circle cx="11.2" cy="75.2" r="2.2" fill="var(--palette-white)" />
          <circle cx="14.2" cy="75.8" r="2.1" fill="var(--palette-danger-soft)" />
          <circle cx="12.8" cy="78" r="2.0" fill="var(--palette-white)" />

          {/* Bride head, elegant chignon updo & floral hairpiece */}
          <circle cx="0.5" cy="56.5" r="4.9" fill="var(--palette-gold-soft)" />
          <path
            d="M -4.4 56 Q -3.5 50.5 2 51 Q 5.2 52 4.8 55.2 Q 1.5 53 -2.5 55.5 Z"
            fill="var(--palette-forest)"
          />
          <circle cx="-4.6" cy="55.5" r="2.8" fill="var(--palette-forest)" />
          <circle cx="-2.6" cy="53.6" r="1.4" fill="var(--palette-white)" />
        </g>
      </g>

      {/* Gently drifting sunset rose petals */}
      <g className={styles.petalDriftA}>
        <ellipse cx="188" cy="48" rx="3" ry="1.6" fill="var(--palette-danger-light)" />
        <ellipse cx="412" cy="42" rx="2.6" ry="1.4" fill="var(--palette-white)" />
      </g>
      <g className={styles.petalDriftB}>
        <ellipse cx="302" cy="50" rx="2.8" ry="1.5" fill="var(--palette-danger-soft)" />
        <ellipse cx="526" cy="44" rx="2.8" ry="1.5" fill="var(--palette-danger-light)" />
      </g>

      {/* Celebratory golden hearts & sparkles when the bride reaches the ceremony arch */}
      {isArrived ? (
        <g className={styles.celebrationFloat}>
          <path
            d="M 692 44 C 692 41, 687 40, 687 43.5 C 687 46.2, 692 49, 692 49 C 692 49, 697 46.2, 697 43.5 C 697 40, 692 41, 692 44 Z"
            fill="var(--palette-admin-rose)"
          />
          <path
            d="M 676 54 C 676 52, 673 51.5, 673 53.8 C 673 55.5, 676 57.4, 676 57.4 C 676 57.4, 679 55.5, 679 53.8 C 679 51.5, 676 52, 676 54 Z"
            fill="var(--palette-booklet-cover)"
          />
          <circle cx="708" cy="42" r="2" fill="var(--palette-white)" />
        </g>
      ) : null}
    </svg>
  );
}

/**
 * 2. Debut — Debutante gliding along a rose-gold grand carpet lined with blooming 18 Roses toward
 * her illuminated "18" ballroom chandelier stage.
 */
function DebutBallroomScene({ position }: SceneRenderProps) {
  const { travelerX, illuminatedEndX, isArrived } = position;
  const rosePosts = [132, 212, 292, 372, 452, 532, 600];

  return (
    <svg
      viewBox={`0 0 ${SCENE_VIEWBOX_WIDTH} ${SCENE_VIEWBOX_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      className={styles.sceneSvg}
    >
      <defs>
        <linearGradient id="debutSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--palette-cream)" />
          <stop offset="55%" stopColor="var(--palette-paper)" />
          <stop offset="100%" stopColor="var(--palette-gold-soft)" />
        </linearGradient>
        <linearGradient id="debutCarpetLit" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--palette-admin-rose)" stopOpacity="0.65" />
          <stop offset="100%" stopColor="var(--palette-danger-light)" stopOpacity="0.88" />
        </linearGradient>
      </defs>

      <rect width="800" height="128" fill="url(#debutSky)" />

      {/* Ballroom arched windows & overhead glowing chandeliers */}
      {[180, 360, 540].map((cx) => (
        <g key={`chandelier-${cx}`}>
          <path
            d={`M ${cx - 32} 84 L ${cx - 32} 36 A 32 32 0 0 1 ${cx + 32} 36 L ${cx + 32} 84 Z`}
            fill="var(--palette-white)"
            opacity="0.45"
          />
          <line x1={cx} y1="0" x2={cx} y2="18" stroke="var(--palette-gold)" strokeWidth="1.2" />
          <path
            d={`M ${cx - 16} 21 Q ${cx} 29 ${cx + 16} 21`}
            fill="none"
            stroke="var(--palette-booklet-cover)"
            strokeWidth="1.6"
          />
          <circle
            cx={cx}
            cy="22"
            r="3.2"
            fill="var(--palette-booklet-cover)"
            className={styles.starTwinkle}
          />
          <circle cx={cx - 12} cy="20" r="1.8" fill="var(--palette-white)" />
          <circle cx={cx + 12} cy="20" r="1.8" fill="var(--palette-white)" />
        </g>
      ))}

      {/* Ballroom floor & grand rose-gold carpet */}
      <rect x="0" y="84" width="800" height="44" fill="var(--palette-cream)" opacity="0.72" />
      <rect
        x="18"
        y="91"
        width="642"
        height="22"
        rx="4"
        fill="var(--palette-danger-soft)"
        stroke="var(--palette-booklet-cover)"
        strokeWidth="1.5"
      />
      <rect
        x="20"
        y="93"
        width={Math.max(20, illuminatedEndX - 20)}
        height="18"
        rx="3"
        fill="url(#debutCarpetLit)"
        className={styles.scenePathGlow}
      />

      {/* 18 Roses pedestals that bloom warmly as the debutante passes */}
      {rosePosts.map((rx) => {
        const bloomed = rx <= illuminatedEndX + 12;
        return (
          <g key={`rose-${rx}`} opacity={bloomed ? 1 : 0.55}>
            <line x1={rx} y1="74" x2={rx} y2="90" stroke="var(--palette-gold)" strokeWidth="1.6" />
            <ellipse cx={rx - 3.5} cy="81" rx="3" ry="1.4" fill="var(--palette-success)" />
            <ellipse cx={rx + 3.5} cy="83" rx="3" ry="1.4" fill="var(--palette-success)" />
            <circle
              cx={rx}
              cy="72"
              r={bloomed ? 4.8 : 3.6}
              fill="var(--palette-danger)"
              opacity={bloomed ? 0.92 : 0.72}
            />
            <circle cx={rx - 1} cy="71" r="2" fill="var(--palette-danger-light)" />
          </g>
        );
      })}

      {/* Grand Debut Stage Arch & Illuminated "18" Marquee */}
      <g>
        <rect
          x="656"
          y="98"
          width="120"
          height="16"
          rx="4"
          fill="var(--palette-white)"
          stroke="var(--palette-booklet-cover)"
          strokeWidth="1.5"
        />
        <path
          d="M 668 98 L 668 42 A 48 48 0 0 1 764 42 L 764 98"
          fill="var(--palette-paper)"
          stroke="var(--palette-booklet-cover)"
          strokeWidth="3.5"
        />
        {/* Golden crown atop the grand debut arch */}
        <path
          d="M 704 22 L 707 12 L 713 18 L 716 9 L 719 18 L 725 12 L 728 22 Z"
          fill="var(--palette-booklet-cover)"
          stroke="var(--palette-gold-ink)"
          strokeWidth="0.9"
        />
        {/* Glowing "18" emblem */}
        <circle
          cx="716"
          cy="64"
          r="21"
          fill="var(--palette-cream)"
          stroke="var(--palette-booklet-cover)"
          strokeWidth="1.6"
        />
        <text
          x="716"
          y="70"
          textAnchor="middle"
          fontFamily="var(--font-zion-serif)"
          fontSize={20}
          fontWeight="700"
          fill="var(--palette-gold-ink)"
        >
          18
        </text>
        {/* Rose clusters flanking the debut stage */}
        <circle cx="670" cy="94" r="5" fill="var(--palette-admin-rose)" />
        <circle cx="677" cy="96" r="4" fill="var(--palette-danger-light)" />
        <circle cx="762" cy="94" r="5" fill="var(--palette-admin-rose)" />
        <circle cx="755" cy="96" r="4" fill="var(--palette-danger-light)" />
      </g>

      {/* The Debutante in a flowing rose-champagne ballgown & golden tiara */}
      <g style={travelerTransform(travelerX)} className={styles.sceneTraveler}>
        <g className={styles.debutGlide}>
          <ellipse cx="0" cy="105" rx="16" ry="3" fill="var(--palette-ink)" opacity="0.14" />
          {/* Tiered royal ballgown */}
          <path
            d="M -4.5 72 C -14 82, -21 94, -22 104 L 18 104 C 17 93, 12 82, 4.5 72 Z"
            fill="var(--palette-danger-light)"
            stroke="var(--palette-admin-rose)"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <path
            d="M -3 74 C -10 85, -14 96, -14 103 L 12 103 C 11 94, 8 84, 3 74 Z"
            fill="var(--palette-danger-soft)"
            opacity="0.72"
          />
          {/* Bodice & golden sash */}
          <path
            d="M -4 63 Q 0 61.5 4 63 L 4.5 72.5 L -4.5 72.5 Z"
            fill="var(--palette-admin-rose)"
          />
          <line
            x1="-4.8"
            y1="72.5"
            x2="4.8"
            y2="72.5"
            stroke="var(--palette-booklet-cover)"
            strokeWidth="2"
          />
          {/* Holding a single blooming debut rose */}
          <line x1="8" y1="71" x2="11" y2="80" stroke="var(--palette-success)" strokeWidth="1.4" />
          <circle cx="8" cy="70" r="2.6" fill="var(--palette-danger)" />
          {/* Head, flowing hair & golden tiara */}
          <circle cx="0" cy="56" r="4.9" fill="var(--palette-gold-soft)" />
          <path
            d="M -5 56 Q -5 49.5 1 50 Q 5.5 51 5 56 Q 2 52.5 -3 55.5 Z"
            fill="var(--palette-ink)"
          />
          <path
            d="M -4 51 L -2.5 47.5 L 0 49.8 L 2.5 47.5 L 4 51 Z"
            fill="var(--palette-booklet-cover)"
          />
        </g>
      </g>

      {isArrived ? (
        <g className={styles.starTwinkle}>
          <circle cx="688" cy="36" r="2.4" fill="var(--palette-booklet-cover)" />
          <circle cx="744" cy="34" r="2.2" fill="var(--palette-white)" />
          <circle cx="716" cy="28" r="2.6" fill="var(--palette-booklet-cover)" />
        </g>
      ) : null}
    </svg>
  );
}

/**
 * 3. Birthday — Festive bunting parade with a celebrant carrying bobbing helium balloons toward a
 * three-tier frosted birthday cake with flickering candles & wrapped gifts.
 */
function BirthdayParadeScene({ position }: SceneRenderProps) {
  const { travelerX, illuminatedEndX, isArrived } = position;
  const pennantColors = [
    'var(--palette-booklet-cover)',
    'var(--palette-danger-light)',
    'var(--palette-info-light)',
    'var(--palette-mint)',
  ];

  return (
    <svg
      viewBox={`0 0 ${SCENE_VIEWBOX_WIDTH} ${SCENE_VIEWBOX_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      className={styles.sceneSvg}
    >
      <defs>
        <linearGradient id="birthdaySky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--palette-cream)" />
          <stop offset="100%" stopColor="var(--palette-paper)" />
        </linearGradient>
        <linearGradient id="birthdayLaneLit" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--palette-gold-soft)" />
          <stop offset="100%" stopColor="var(--palette-booklet-cover)" stopOpacity="0.82" />
        </linearGradient>
      </defs>

      <rect width="800" height="128" fill="url(#birthdaySky)" />

      {/* Festive swaying bunting pennants strung across the top */}
      <g className={styles.buntingSway}>
        <path
          d="M 10 12 Q 200 32 400 14 Q 600 32 790 12"
          fill="none"
          stroke="var(--palette-gold)"
          strokeWidth="1.2"
        />
        {Array.from({ length: 16 }, (_, idx) => {
          const x = 34 + idx * 48;
          const sag = Math.sin(((x % 400) / 400) * Math.PI) * 11;
          const topY = 13 + sag;
          return (
            <polygon
              key={`pennant-${x}`}
              points={`${x - 10},${topY} ${x + 10},${topY} ${x},${topY + 14}`}
              fill={pennantColors[idx % pennantColors.length]}
              opacity="0.9"
            />
          );
        })}
      </g>

      {/* Party floor & celebration walkway */}
      <rect x="0" y="88" width="800" height="40" fill="var(--palette-cream)" opacity="0.65" />
      <rect
        x="18"
        y="94"
        width="646"
        height="18"
        rx="9"
        fill="var(--palette-white)"
        stroke="var(--palette-gold)"
        strokeOpacity="0.3"
      />
      <rect
        x="20"
        y="96"
        width={Math.max(20, illuminatedEndX - 20)}
        height="14"
        rx="7"
        fill="url(#birthdayLaneLit)"
        className={styles.scenePathGlow}
      />

      {/* Confetti accents scattered cheerfully along the celebration lane */}
      {[84, 166, 254, 342, 428, 514, 596].map((cx, idx) => (
        <g key={`confetti-${cx}`}>
          <circle
            cx={cx}
            cy={idx % 2 === 0 ? 78 : 84}
            r="2.4"
            fill={pennantColors[idx % pennantColors.length]}
          />
          <rect
            x={cx + 22}
            y={idx % 2 === 0 ? 116 : 114}
            width="6"
            height="2.5"
            rx="1"
            fill={pennantColors[(idx + 1) % pennantColors.length]}
          />
        </g>
      ))}

      {/* Three-Tier Frosted Birthday Cake & Ribboned Gift Boxes */}
      <g>
        {/* Celebration pedestal table */}
        <rect
          x="656"
          y="102"
          width="118"
          height="9"
          rx="3"
          fill="var(--palette-white)"
          stroke="var(--palette-gold)"
          strokeWidth="1.2"
        />
        <rect x="664" y="111" width="102" height="6" rx="2" fill="var(--palette-gold-soft)" />

        {/* Wrapped gifts beside the cake */}
        <rect x="668" y="86" width="18" height="16" rx="2" fill="var(--palette-info-light)" />
        <rect x="675.5" y="86" width="3" height="16" fill="var(--palette-white)" />
        <rect x="668" y="92.5" width="18" height="3" fill="var(--palette-white)" />

        <rect x="748" y="88" width="16" height="14" rx="2" fill="var(--palette-danger-light)" />
        <rect x="754.5" y="88" width="3" height="14" fill="var(--palette-booklet-cover)" />

        {/* 3-Tier Frosted Birthday Cake */}
        <rect
          x="693"
          y="84"
          width="48"
          height="18"
          rx="3"
          fill="var(--palette-white)"
          stroke="var(--palette-gold)"
          strokeOpacity="0.4"
        />
        <rect
          x="700"
          y="69"
          width="34"
          height="15"
          rx="3"
          fill="var(--palette-danger-soft)"
          stroke="var(--palette-admin-rose)"
          strokeOpacity="0.38"
        />
        <rect
          x="707"
          y="56"
          width="20"
          height="13"
          rx="3"
          fill="var(--palette-white)"
          stroke="var(--palette-booklet-cover)"
          strokeWidth="1"
        />
        {/* Golden icing trim */}
        <line
          x1="695"
          y1="88"
          x2="739"
          y2="88"
          stroke="var(--palette-booklet-cover)"
          strokeWidth="2.2"
          strokeDasharray="4 3"
        />
        {/* Birthday candles with gently flickering golden flames */}
        {[711, 717, 723].map((kx) => (
          <g key={`candle-${kx}`}>
            <rect
              x={kx - 1.2}
              y="46"
              width="2.4"
              height="10"
              rx="1"
              fill="var(--palette-info-light)"
            />
            <path
              d={`M ${kx} 38 Q ${kx + 2.8} 43 ${kx} 46 Q ${kx - 2.8} 43 ${kx} 38 Z`}
              fill="var(--palette-booklet-cover)"
              className={styles.flameFlicker}
            />
          </g>
        ))}
      </g>

      {/* Celebrant carrying floating helium balloons */}
      <g style={travelerTransform(travelerX)} className={styles.sceneTraveler}>
        <g className={styles.brideWalk}>
          <ellipse cx="0" cy="105" rx="12" ry="2.6" fill="var(--palette-ink)" opacity="0.14" />
          {/* Bobbing balloon bouquet held aloft */}
          <g className={styles.balloonBob}>
            <path
              d="M 10 74 Q 14 58 8 44 M 10 74 Q 20 60 22 48 M 10 74 Q 8 54 17 36"
              fill="none"
              stroke="var(--palette-gold)"
              strokeWidth="1"
            />
            <ellipse cx="7" cy="40" rx="7.5" ry="9" fill="var(--palette-danger-light)" />
            <ellipse cx="23" cy="44" rx="7" ry="8.5" fill="var(--palette-info-light)" />
            <ellipse cx="16" cy="31" rx="8" ry="9.5" fill="var(--palette-booklet-cover)" />
            <ellipse cx="13.5" cy="28" rx="2" ry="3.2" fill="var(--palette-white)" opacity="0.65" />
          </g>
          {/* Celebrant figure with festive party hat */}
          <path
            d="M -3.5 85 L -4.5 103 L -1 103 L 0 91 L 1.5 103 L 5 103 L 4 85 Z"
            fill="var(--palette-forest)"
          />
          <path
            d="M -6.5 67 Q 0 65 6.5 67 L 7.5 86 L -7.5 86 Z"
            fill="var(--palette-client-button)"
          />
          <path
            d="M 5 70 L 10.5 74.5"
            fill="none"
            stroke="var(--palette-gold-soft)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="0" cy="60" r="5" fill="var(--palette-gold-soft)" />
          {/* Striped cone party hat */}
          <polygon points="-4.5,56 4.5,56 0,44" fill="var(--palette-admin-rose)" />
          <circle cx="0" cy="43.5" r="1.8" fill="var(--palette-booklet-cover)" />
        </g>
      </g>

      {isArrived ? (
        <g className={styles.celebrationFloat}>
          <circle cx="696" cy="42" r="2.6" fill="var(--palette-danger-light)" />
          <circle cx="738" cy="40" r="2.4" fill="var(--palette-info-light)" />
          <circle cx="717" cy="30" r="2.8" fill="var(--palette-booklet-cover)" />
        </g>
      ) : null}
    </svg>
  );
}

/**
 * 4. Christening — Pure white peace dove carrying an olive sprig through soft morning sunbeams
 * past botanical greenery & baptismal candles toward a sunlit sanctuary chapel & font.
 */
function ChristeningDoveScene({ position }: SceneRenderProps) {
  const { travelerX, illuminatedEndX, isArrived } = position;
  const candlePositions = [148, 258, 368, 478, 582];

  return (
    <svg
      viewBox={`0 0 ${SCENE_VIEWBOX_WIDTH} ${SCENE_VIEWBOX_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      className={styles.sceneSvg}
    >
      <defs>
        <linearGradient id="christeningSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--palette-info-soft)" />
          <stop offset="58%" stopColor="var(--palette-paper)" />
          <stop offset="100%" stopColor="var(--palette-cream)" />
        </linearGradient>
        <linearGradient id="christeningRay" x1="1" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stopColor="var(--palette-white)" stopOpacity="0.82" />
          <stop offset="100%" stopColor="var(--palette-booklet-cover)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="christeningRibbon" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--palette-booklet-cover)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--palette-booklet-cover)" stopOpacity="0.72" />
        </linearGradient>
      </defs>

      <rect width="800" height="128" fill="url(#christeningSky)" />

      {/* Gentle diagonal morning sunbeams */}
      <polygon points="730,0 800,0 640,128 520,128" fill="url(#christeningRay)" />
      <polygon points="620,0 690,0 500,128 420,128" fill="url(#christeningRay)" opacity="0.65" />

      {/* Soft airy clouds */}
      <g className={styles.cloudDrift} opacity="0.78">
        <path
          d="M 74 30 Q 88 18 108 24 Q 124 16 140 28 Q 148 34 134 36 L 74 36 Q 64 34 74 30 Z"
          fill="var(--palette-white)"
        />
        <path
          d="M 380 26 Q 396 14 416 22 Q 432 16 446 26 Q 452 32 440 34 L 380 34 Q 370 32 380 26 Z"
          fill="var(--palette-white)"
        />
      </g>

      {/* Serene ivory & olive-leaf sanctuary walkway */}
      <rect x="0" y="92" width="800" height="36" fill="var(--palette-sage)" opacity="0.26" />
      <rect
        x="18"
        y="98"
        width="644"
        height="14"
        rx="7"
        fill="var(--palette-white)"
        stroke="var(--palette-sage)"
      />
      {/* Soft luminous golden ribbon trailing behind the dove */}
      <rect
        x="20"
        y="101"
        width={Math.max(20, illuminatedEndX - 20)}
        height="8"
        rx="4"
        fill="url(#christeningRibbon)"
        className={styles.scenePathGlow}
      />

      {/* Botanical olive sprigs & slender baptismal candles lighting up as the dove passes */}
      {candlePositions.map((cx) => {
        const lit = cx <= illuminatedEndX + 14;
        return (
          <g key={`taper-${cx}`}>
            <ellipse cx={cx - 12} cy="96" rx="7" ry="2.6" fill="var(--palette-sage)" />
            <ellipse cx={cx + 12} cy="96" rx="7" ry="2.6" fill="var(--palette-success-light)" />
            <rect
              x={cx - 2.5}
              y="76"
              width="5"
              height="21"
              rx="1.5"
              fill="var(--palette-white)"
              stroke="var(--palette-gold)"
              strokeOpacity="0.38"
            />
            {lit ? (
              <g>
                <circle cx={cx} cy="71" r="7" fill="var(--palette-booklet-cover)" opacity="0.26" />
                <path
                  d={`M ${cx} 65 Q ${cx + 3} 70 ${cx} 74.5 Q ${cx - 3} 70 ${cx} 65 Z`}
                  fill="var(--palette-booklet-cover)"
                  className={styles.flameFlicker}
                />
              </g>
            ) : null}
          </g>
        );
      })}

      {/* Sunlit Baptismal Chapel & Stone Font */}
      <g>
        <path
          d="M 716 14 L 728 14 M 722 9 L 722 22"
          stroke="var(--palette-gold-ink)"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <polygon
          points="722,20 680,48 764,48"
          fill="var(--palette-gold-soft)"
          stroke="var(--palette-gold)"
          strokeWidth="1.2"
        />
        <rect
          x="686"
          y="48"
          width="72"
          height="58"
          fill="var(--palette-white)"
          stroke="var(--palette-gold)"
          strokeOpacity="0.45"
        />
        {/* Sky-blue sanctuary arched window */}
        <path
          d="M 712 80 L 712 62 A 10 10 0 0 1 732 62 L 732 80 Z"
          fill="var(--palette-info-light)"
          opacity="0.72"
        />
        {/* Sculpted Baptismal Font in front of the chapel */}
        <path
          d="M 676 86 L 700 86 Q 698 94 691 96 L 693 108 L 683 108 L 685 96 Q 678 94 676 86 Z"
          fill="var(--palette-paper)"
          stroke="var(--palette-gold)"
          strokeWidth="1.2"
        />
        <ellipse cx="688" cy="86" rx="11" ry="2.8" fill="var(--palette-info-light)" />
      </g>

      {/* Peaceful White Dove gliding gracefully with an olive sprig */}
      <g style={travelerTransform(travelerX)} className={styles.sceneTraveler}>
        <g className={styles.doveGlide}>
          {/* Trailing soft light ribbon behind wings */}
          <path
            d="M -38 68 Q -24 62 -14 66"
            fill="none"
            stroke="var(--palette-booklet-cover)"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.55"
          />
          {/* Tail & sleek dove body */}
          <path
            d="M -18 65 L -26 60 L -22 69 L -26 73 L -15 70 C -6 74, 8 73, 14 64 C 16 61, 14 57, 10 58 C 6 59, 2 62, -6 62 Z"
            fill="var(--palette-white)"
            stroke="var(--palette-gold)"
            strokeOpacity="0.35"
            strokeWidth="0.9"
          />
          {/* Animated flapping wing */}
          <path
            d="M -4 62 C -12 46, -2 40, 8 54 C 4 59, 0 62, -4 62 Z"
            fill="var(--palette-paper)"
            stroke="var(--palette-gold)"
            strokeOpacity="0.35"
            strokeWidth="0.9"
            className={styles.doveWing}
          />
          {/* Beak & green olive leaf sprig */}
          <polygon points="14,61 19,62.5 14,64" fill="var(--palette-booklet-cover)" />
          <path
            d="M 18 63 Q 23 66 27 62"
            fill="none"
            stroke="var(--palette-success)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <ellipse cx="23" cy="62" rx="2.4" ry="1.2" fill="var(--palette-success-light)" />
          <ellipse cx="26" cy="64" rx="2.2" ry="1.1" fill="var(--palette-success)" />
          <circle cx="11.5" cy="60.5" r="1" fill="var(--palette-ink)" />
        </g>
      </g>

      {isArrived ? (
        <g className={styles.starTwinkle}>
          <circle cx="688" cy="76" r="2.2" fill="var(--palette-white)" />
          <circle cx="722" cy="36" r="2.6" fill="var(--palette-booklet-cover)" />
          <circle cx="702" cy="48" r="2" fill="var(--palette-white)" />
        </g>
      ) : null}
    </svg>
  );
}

/**
 * 5. Christmas Party — Crimson-and-gold holiday gift sleigh gliding along a snowy pine trail
 * toward a glowing evergreen Christmas tree crowned by a twinkling golden North Star.
 */
function ChristmasSleighScene({ position }: SceneRenderProps) {
  const { travelerX, illuminatedEndX, isArrived } = position;

  return (
    <svg
      viewBox={`0 0 ${SCENE_VIEWBOX_WIDTH} ${SCENE_VIEWBOX_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      className={styles.sceneSvg}
    >
      <defs>
        <linearGradient id="christmasSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--palette-info-soft)" />
          <stop offset="60%" stopColor="var(--palette-paper)" />
          <stop offset="100%" stopColor="var(--palette-white)" />
        </linearGradient>
        <linearGradient id="christmasTrailGlow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--palette-booklet-cover)" stopOpacity="0.25" />
          <stop offset="100%" stopColor="var(--palette-booklet-cover)" stopOpacity="0.82" />
        </linearGradient>
      </defs>

      <rect width="800" height="128" fill="url(#christmasSky)" />

      {/* Distant snow-dusted pines along the horizon */}
      {[72, 168, 286, 408, 526, 616].map((px, idx) => (
        <g key={`pine-${px}`} opacity="0.48">
          <polygon
            points={`${px},${62 + (idx % 2) * 6} ${px - 16},96 ${px + 16},96`}
            fill="var(--palette-success)"
          />
          <polygon
            points={`${px},${62 + (idx % 2) * 6} ${px - 7},76 ${px + 7},76`}
            fill="var(--palette-white)"
            opacity="0.82"
          />
        </g>
      ))}

      {/* Soft gently falling snowflakes */}
      <g className={styles.snowDriftA} fill="var(--palette-white)">
        <circle cx="96" cy="24" r="2.2" />
        <circle cx="242" cy="18" r="1.8" />
        <circle cx="388" cy="28" r="2.4" />
        <circle cx="534" cy="20" r="2.0" />
        <circle cx="656" cy="26" r="1.9" />
      </g>
      <g className={styles.snowDriftB} fill="var(--palette-white)">
        <circle cx="154" cy="36" r="1.7" />
        <circle cx="312" cy="32" r="2.1" />
        <circle cx="468" cy="38" r="1.8" />
        <circle cx="612" cy="34" r="2.2" />
      </g>

      {/* Rolling snowy trail & golden fairy-light sleigh track */}
      <path
        d="M 0 96 Q 200 88 400 95 Q 600 101 800 94 L 800 128 L 0 128 Z"
        fill="var(--palette-white)"
      />
      <rect
        x="18"
        y="102"
        width={Math.max(22, illuminatedEndX - 18)}
        height="7"
        rx="3.5"
        fill="url(#christmasTrailGlow)"
        className={styles.scenePathGlow}
      />

      {/* Grand Decorated Christmas Tree & Wrapped Gifts */}
      <g>
        <rect x="717" y="96" width="12" height="14" rx="2" fill="var(--palette-gold-ink)" />
        <polygon points="723,22 686,98 760,98" fill="var(--palette-success)" />
        <polygon points="723,36 692,82 754,82" fill="var(--palette-success-dark)" opacity="0.28" />
        <polygon points="723,22 700,58 746,58" fill="var(--palette-success)" />
        {/* Golden tinsel drape */}
        <path
          d="M 706 48 Q 723 56 740 48 M 698 68 Q 723 78 748 68 M 691 88 Q 723 96 755 88"
          fill="none"
          stroke="var(--palette-booklet-cover)"
          strokeWidth="1.6"
        />
        {/* Baubles */}
        <circle cx="714" cy="54" r="2.8" fill="var(--palette-danger)" />
        <circle cx="732" cy="62" r="2.8" fill="var(--palette-booklet-cover)" />
        <circle cx="708" cy="76" r="3" fill="var(--palette-white)" />
        <circle cx="736" cy="82" r="3" fill="var(--palette-danger)" />
        <circle cx="722" cy="90" r="2.8" fill="var(--palette-booklet-cover)" />
        {/* Twinkling golden North Star */}
        <polygon
          points="723,8 726,15 733,15.5 727.5,20 729.5,27 723,23 716.5,27 718.5,20 713,15.5 720,15"
          fill="var(--palette-booklet-cover)"
          className={styles.starTwinkle}
        />
        {/* Gifts beneath the tree */}
        <rect x="688" y="98" width="16" height="12" rx="2" fill="var(--palette-danger)" />
        <rect x="694.5" y="98" width="3" height="12" fill="var(--palette-booklet-cover)" />
        <rect x="742" y="97" width="17" height="13" rx="2" fill="var(--palette-booklet-cover)" />
        <rect x="749" y="97" width="3" height="13" fill="var(--palette-danger)" />
      </g>

      {/* Festive Crimson & Gold Holiday Gift Sleigh */}
      <g style={travelerTransform(travelerX)} className={styles.sceneTraveler}>
        <g className={styles.sleighGlide}>
          {/* Trailing holiday stardust */}
          <circle cx="-32" cy="95" r="2" fill="var(--palette-booklet-cover)" opacity="0.65" />
          <circle cx="-42" cy="99" r="1.4" fill="var(--palette-booklet-cover)" opacity="0.45" />
          {/* Wrapped gifts stacked inside the sleigh */}
          <rect x="-15" y="72" width="13" height="13" rx="2" fill="var(--palette-success)" />
          <rect x="-10" y="72" width="2.6" height="13" fill="var(--palette-white)" />
          <rect x="-3" y="68" width="12" height="16" rx="2" fill="var(--palette-booklet-cover)" />
          <rect x="1.8" y="68" width="2.6" height="16" fill="var(--palette-danger)" />
          {/* Curved crimson sleigh body */}
          <path
            d="M -22 80 C -22 92, -14 98, 4 98 L 16 98 C 22 98, 25 91, 21 85 C 18 89, 12 89, 8 83 L -15 83 Q -18 78 -22 80 Z"
            fill="var(--palette-danger)"
            stroke="var(--palette-booklet-cover)"
            strokeWidth="1.4"
          />
          {/* Gleaming golden curled sleigh runners */}
          <path
            d="M -22 104 L 22 104 Q 29 104 29 97 M -12 98 L -12 104 M 10 98 L 10 104"
            fill="none"
            stroke="var(--palette-booklet-cover)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>
      </g>

      {isArrived ? (
        <g className={styles.starTwinkle}>
          <circle cx="702" cy="24" r="2.3" fill="var(--palette-booklet-cover)" />
          <circle cx="744" cy="26" r="2.2" fill="var(--palette-white)" />
        </g>
      ) : null}
    </svg>
  );
}

/**
 * 6. Gender Reveal — Golden "?" mystery reveal balloon trailing pink & blue ribbons floating across
 * pastel clouds toward an asymmetrical blush-pink & baby-blue balloon reveal arch.
 */
function GenderRevealScene({ position }: SceneRenderProps) {
  const { travelerX, illuminatedEndX, isArrived } = position;

  return (
    <svg
      viewBox={`0 0 ${SCENE_VIEWBOX_WIDTH} ${SCENE_VIEWBOX_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      className={styles.sceneSvg}
    >
      <defs>
        <linearGradient id="revealPastelSky" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--palette-danger-soft)" />
          <stop offset="50%" stopColor="var(--palette-paper)" />
          <stop offset="100%" stopColor="var(--palette-info-soft)" />
        </linearGradient>
        <linearGradient id="revealRibbonLit" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--palette-danger-light)" />
          <stop offset="50%" stopColor="var(--palette-booklet-cover)" />
          <stop offset="100%" stopColor="var(--palette-info-light)" />
        </linearGradient>
      </defs>

      <rect width="800" height="128" fill="url(#revealPastelSky)" />

      {/* Fluffy pastel clouds */}
      <g className={styles.cloudDrift} opacity="0.86">
        <path
          d="M 52 94 Q 68 78 94 84 Q 116 74 140 86 Q 160 80 176 96 L 176 128 L 52 128 Z"
          fill="var(--palette-white)"
        />
        <path
          d="M 272 98 Q 294 82 322 88 Q 344 76 372 90 Q 394 84 410 98 L 410 128 L 272 128 Z"
          fill="var(--palette-white)"
        />
        <path
          d="M 488 96 Q 512 80 540 86 Q 564 76 592 90 Q 612 84 628 98 L 628 128 L 488 128 Z"
          fill="var(--palette-white)"
        />
      </g>

      {/* Soft cloud horizon & intertwining pink/blue celebration ribbon track */}
      <rect x="0" y="98" width="800" height="30" fill="var(--palette-white)" opacity="0.88" />
      <rect
        x="18"
        y="102"
        width="642"
        height="10"
        rx="5"
        fill="var(--palette-paper)"
        stroke="var(--palette-gold)"
        strokeOpacity="0.28"
      />
      <rect
        x="20"
        y="103.5"
        width={Math.max(20, illuminatedEndX - 20)}
        height="7"
        rx="3.5"
        fill="url(#revealRibbonLit)"
        className={styles.scenePathGlow}
      />

      {/* Pastel Pink & Baby Blue Balloon Reveal Arch */}
      <g>
        {/* Podium */}
        <rect
          x="664"
          y="100"
          width="104"
          height="10"
          rx="3"
          fill="var(--palette-white)"
          stroke="var(--palette-gold)"
          strokeOpacity="0.4"
        />
        {/* Left Pink Balloon Arch Cluster */}
        <circle cx="672" cy="92" r="9.5" fill="var(--palette-danger-light)" />
        <circle
          cx="668"
          cy="76"
          r="10.5"
          fill="var(--palette-danger-soft)"
          stroke="var(--palette-danger-light)"
        />
        <circle cx="675" cy="60" r="10" fill="var(--palette-danger-light)" />
        <circle
          cx="686"
          cy="46"
          r="10.5"
          fill="var(--palette-danger-soft)"
          stroke="var(--palette-danger-light)"
        />
        <circle cx="702" cy="36" r="10" fill="var(--palette-danger-light)" />
        {/* Center Golden Pearl Accents */}
        <circle cx="716" cy="33" r="8.5" fill="var(--palette-booklet-cover)" />
        <circle cx="696" cy="44" r="5" fill="var(--palette-booklet-cover)" />
        <circle cx="736" cy="44" r="5" fill="var(--palette-booklet-cover)" />
        {/* Right Baby-Blue Balloon Arch Cluster */}
        <circle cx="730" cy="36" r="10" fill="var(--palette-info-light)" />
        <circle
          cx="746"
          cy="46"
          r="10.5"
          fill="var(--palette-info-soft)"
          stroke="var(--palette-info-light)"
        />
        <circle cx="757" cy="60" r="10" fill="var(--palette-info-light)" />
        <circle
          cx="764"
          cy="76"
          r="10.5"
          fill="var(--palette-info-soft)"
          stroke="var(--palette-info-light)"
        />
        <circle cx="760" cy="92" r="9.5" fill="var(--palette-info-light)" />
        {/* Cute mini reveal cake / cupcake stand in center */}
        <rect
          x="708"
          y="88"
          width="16"
          height="12"
          rx="3"
          fill="var(--palette-paper)"
          stroke="var(--palette-gold)"
          strokeOpacity="0.45"
        />
        <path d="M 708 88 Q 716 78 724 88 Z" fill="var(--palette-danger-light)" />
      </g>

      {/* Floating Golden "?" Mystery Reveal Balloon trailing pink & blue ribbons */}
      <g style={travelerTransform(travelerX)} className={styles.sceneTraveler}>
        <g className={styles.balloonBob}>
          {/* Trailing pink & blue ribbons */}
          <path
            d="M -2 75 Q -12 86 -20 96"
            fill="none"
            stroke="var(--palette-danger-light)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M 2 75 Q 8 88 2 98"
            fill="none"
            stroke="var(--palette-info-light)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Small accompanying pink & blue side mini balloons */}
          <ellipse cx="-18" cy="54" rx="7" ry="8.5" fill="var(--palette-danger-light)" />
          <ellipse cx="18" cy="54" rx="7" ry="8.5" fill="var(--palette-info-light)" />
          <line x1="-15" y1="62" x2="-2" y2="75" stroke="var(--palette-gold)" strokeWidth="0.9" />
          <line x1="15" y1="62" x2="2" y2="75" stroke="var(--palette-gold)" strokeWidth="0.9" />
          {/* Hero Golden Mystery Balloon */}
          <ellipse
            cx="0"
            cy="46"
            rx="16.5"
            ry="20"
            fill="var(--palette-booklet-cover)"
            stroke="var(--palette-gold-ink)"
            strokeOpacity="0.32"
            strokeWidth="1.2"
          />
          <polygon points="-3,66 3,66 0,71" fill="var(--palette-gold)" />
          <ellipse cx="-6.5" cy="39" rx="3" ry="5.5" fill="var(--palette-white)" opacity="0.52" />
          <text
            x="0"
            y="53"
            textAnchor="middle"
            fontFamily="var(--font-zion-serif)"
            fontSize={20}
            fontWeight="700"
            fill="var(--palette-ink)"
          >
            ?
          </text>
        </g>
      </g>

      {isArrived ? (
        <g className={styles.celebrationFloat}>
          <circle cx="694" cy="24" r="2.6" fill="var(--palette-danger-light)" />
          <circle cx="738" cy="24" r="2.6" fill="var(--palette-info-light)" />
          <circle cx="716" cy="18" r="2.8" fill="var(--palette-booklet-cover)" />
        </g>
      ) : null}
    </svg>
  );
}

export default function PackageJourneyScene({
  sceneKey,
  currentStep,
  totalSteps,
  isComplete,
}: PackageJourneySceneProps) {
  const position = computeSceneTravelPosition({ currentStep, totalSteps, isComplete });

  return (
    <div key={sceneKey} className={styles.sceneStage}>
      {sceneKey === 'wedding' ? <WeddingAisleScene position={position} /> : null}
      {sceneKey === 'debut' ? <DebutBallroomScene position={position} /> : null}
      {sceneKey === 'birthday' ? <BirthdayParadeScene position={position} /> : null}
      {sceneKey === 'christening' ? <ChristeningDoveScene position={position} /> : null}
      {sceneKey === 'christmas-party' ? <ChristmasSleighScene position={position} /> : null}
      {sceneKey === 'gender-reveal' ? <GenderRevealScene position={position} /> : null}
    </div>
  );
}
