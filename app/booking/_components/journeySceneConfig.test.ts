import assert from 'node:assert/strict';
import test from 'node:test';

import {
  computeSceneTravelPosition,
  getJourneySceneCaption,
  resolveJourneySceneKey,
  SCENE_VIEWBOX_WIDTH,
  type JourneySceneKey,
} from './journeySceneConfig';

test('resolveJourneySceneKey assigns a unique scene to all 6 packages and excludes Venue Only', () => {
  const packages: readonly [string, JourneySceneKey][] = [
    ['Wedding', 'wedding'],
    ['Debut', 'debut'],
    ['Birthday', 'birthday'],
    ['Christening', 'christening'],
    ['Christmas Party', 'christmas-party'],
    ['Gender Reveal', 'gender-reveal'],
  ];

  const resolvedKeys = new Set<JourneySceneKey>();
  for (const [eventType, expectedKey] of packages) {
    const key = resolveJourneySceneKey(eventType);
    assert.equal(key, expectedKey);
    if (key) resolvedKeys.add(key);
  }
  assert.equal(resolvedKeys.size, 6, 'all 6 celebration packages must have unique scenes');

  // Venue Only, empty selection, and Ocular Visit retain the wavy water animation (null)
  assert.equal(resolveJourneySceneKey('Venue Only'), null);
  assert.equal(resolveJourneySceneKey(''), null);
  assert.equal(resolveJourneySceneKey('   '), null);
  assert.equal(resolveJourneySceneKey('Ocular Visit'), null);
});

test('computeSceneTravelPosition advances monotonically across 5-step and 3-step flows', () => {
  const fiveStepPositions = [1, 2, 3, 4, 5].map((step) =>
    computeSceneTravelPosition({ currentStep: step, totalSteps: 5, isComplete: false }),
  );
  for (let i = 1; i < fiveStepPositions.length; i += 1) {
    assert.ok(
      fiveStepPositions[i].travelerX > fiveStepPositions[i - 1].travelerX,
      `step ${i + 1} travelerX should exceed step ${i}`,
    );
    assert.ok(fiveStepPositions[i].pathProgress > fiveStepPositions[i - 1].pathProgress);
  }
  assert.equal(fiveStepPositions[0].isArrived, false);
  assert.equal(fiveStepPositions[3].isArrived, false);
  assert.equal(fiveStepPositions[4].isArrived, true);

  const completed = computeSceneTravelPosition({
    currentStep: 5,
    totalSteps: 5,
    isComplete: true,
  });
  assert.equal(completed.isArrived, true);
  assert.equal(completed.pathProgress, 1);
  assert.ok(completed.travelerX > fiveStepPositions[4].travelerX);
  assert.ok(completed.travelerX < SCENE_VIEWBOX_WIDTH - 100);

  // 3-step Event Inquiry flow also progresses smoothly from start to destination
  const threeStepStart = computeSceneTravelPosition({
    currentStep: 1,
    totalSteps: 3,
    isComplete: false,
  });
  const threeStepMid = computeSceneTravelPosition({
    currentStep: 2,
    totalSteps: 3,
    isComplete: false,
  });
  const threeStepEnd = computeSceneTravelPosition({
    currentStep: 3,
    totalSteps: 3,
    isComplete: false,
  });
  assert.ok(threeStepStart.travelerX < threeStepMid.travelerX);
  assert.ok(threeStepMid.travelerX < threeStepEnd.travelerX);
  assert.equal(threeStepEnd.isArrived, true);
});

test('getJourneySceneCaption returns distinct non-empty captions across all 6 package scenes', () => {
  const keys: readonly JourneySceneKey[] = [
    'wedding',
    'debut',
    'birthday',
    'christening',
    'christmas-party',
    'gender-reveal',
  ];

  const startCaptions = new Set<string>();
  const arrivedCaptions = new Set<string>();

  for (const key of keys) {
    const start = getJourneySceneCaption(key, 1, 5, false);
    const mid = getJourneySceneCaption(key, 3, 5, false);
    const arrived = getJourneySceneCaption(key, 5, 5, true);
    assert.ok(start.length > 10);
    assert.ok(mid.length > 10);
    assert.ok(arrived.length > 10);
    assert.notEqual(start, arrived);
    startCaptions.add(start);
    arrivedCaptions.add(arrived);
  }

  assert.equal(startCaptions.size, 6);
  assert.equal(arrivedCaptions.size, 6);
});
