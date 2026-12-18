import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildConnectedWaveFrame,
  buildSmoothSplineThroughPoints,
  evaluateSurgeProgress,
  shorelineEnvelope,
  WAVE_VIEWBOX_HEIGHT,
  WAVE_VIEWBOX_WIDTH,
} from './journeyWaveGeometry';

test('shorelineEnvelope connects smoothly at full water body (1) and tapers to 0 at the ground tip', () => {
  assert.equal(shorelineEnvelope(0, 92), 0);
  assert.equal(shorelineEnvelope(-5, 92), 0);
  assert.equal(shorelineEnvelope(92, 92), 1);
  assert.equal(shorelineEnvelope(150, 92), 1);
  assert.equal(shorelineEnvelope(20, 0), 1);

  // Monotonically increasing across the taper with near-zero slope joining the body (C1 smooth)
  let previous = 0;
  for (let d = 5; d <= 90; d += 5) {
    const value = shorelineEnvelope(d, 92);
    assert.ok(value > previous, `expected envelope(${d}) > ${previous}`);
    previous = value;
  }
  const nearJoinSlope = (shorelineEnvelope(92, 92) - shorelineEnvelope(90, 92)) / 2;
  assert.ok(nearJoinSlope < 0.003, `expected smooth zero-slope join, got slope ${nearJoinSlope}`);
});

test('evaluateSurgeProgress stays bounded between start and target with smooth tide ebb', () => {
  assert.equal(evaluateSurgeProgress(0, 25, 50), 25);
  assert.equal(evaluateSurgeProgress(0.68, 25, 50), 50);
  assert.equal(evaluateSurgeProgress(0.84, 25, 50), 47.5);
  for (let i = 0; i <= 40; i += 1) {
    const val = evaluateSurgeProgress(i / 40, 25, 50);
    assert.ok(val >= 25 && val <= 50, `surge value out of bounds: ${val}`);
  }
});

test('buildSmoothSplineThroughPoints creates monotonic C1 quadratic Bezier curves without backward loops', () => {
  const path = buildSmoothSplineThroughPoints([
    { x: 0, y: 10 },
    { x: 10, y: 8 },
    { x: 20, y: 12 },
    { x: 30, y: 24 },
  ]);
  assert.ok(path.startsWith('M 0 10 Q 10 8 15 10 Q 20 12 30 24'));
  assert.equal(path.match(/Q /g)?.length, 2);
});

test('buildConnectedWaveFrame produces one seamless ground-touching curve from left edge to pointy tip', () => {
  const frame = buildConnectedWaveFrame({ tipPercent: 50, phaseSeconds: 1.2, isComplete: false });
  assert.equal(frame.tipX, 400);

  // Every fill layer closes flat along the exact ground (y = 24) straight from its leading tip back to x = 0
  for (const fillPath of [frame.backFill, frame.midFill, frame.frontFill]) {
    assert.ok(fillPath.startsWith('M 0 '), 'wave must start seamlessly at x = 0');
    assert.ok(fillPath.includes(' Q '), 'wave must use smooth quadratic Bezier splines');
    assert.ok(
      fillPath.endsWith(` ${WAVE_VIEWBOX_HEIGHT} L 0 ${WAVE_VIEWBOX_HEIGHT} Z`),
      `fill path must sit flush on the ground (y = ${WAVE_VIEWBOX_HEIGHT}): ${fillPath.slice(-40)}`,
    );
    assert.ok(!fillPath.includes('NaN'), 'path must never contain NaN');
  }

  // Front wave ends at the exact pointy ground-touching tip (400, 24)
  assert.ok(
    frame.frontFill.endsWith(
      ` 400 ${WAVE_VIEWBOX_HEIGHT} L 400 ${WAVE_VIEWBOX_HEIGHT} L 0 ${WAVE_VIEWBOX_HEIGHT} Z`,
    ),
  );

  // Single unbroken white foam crest line travels continuously all the way to x = 400 right at the ground tip
  assert.ok(frame.foamStroke.startsWith('M 0 '));
  assert.ok(frame.foamStroke.endsWith(` 400 ${WAVE_VIEWBOX_HEIGHT - 0.55}`));
  assert.equal(frame.foamStroke.match(/M /g)?.length, 1, 'foam crest must be one unbroken curve');

  // Complete phase fills full width cleanly across 0..800
  const complete = buildConnectedWaveFrame({
    tipPercent: 100,
    phaseSeconds: 0.5,
    isComplete: true,
  });
  assert.equal(complete.tipX, WAVE_VIEWBOX_WIDTH);
  assert.ok(
    complete.frontFill.endsWith(
      ` L ${WAVE_VIEWBOX_WIDTH} ${WAVE_VIEWBOX_HEIGHT} L 0 ${WAVE_VIEWBOX_HEIGHT} Z`,
    ),
  );

  // Zero progress safely returns empty paths without throwing
  const empty = buildConnectedWaveFrame({ tipPercent: 0, phaseSeconds: 0, isComplete: false });
  assert.equal(empty.frontFill, '');
  assert.equal(empty.tipX, 0);
});
