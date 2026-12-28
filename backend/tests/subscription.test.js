// Plan/trial logic: pure date math, no DB. The gate that consumes
// planOf() is exercised live (expired garage -> 402) via the admin API
// tests + manual device checks.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  TRIAL_DAYS,
  DAY_MS,
  planOf,
  applyPlanAction,
  subscriptionPayload,
} = require('../src/services/subscriptionService');

const NOW = new Date('2026-12-24T00:00:00.000Z');
const days = (n) => new Date(NOW.getTime() + n * DAY_MS);

test('new garages get a 15-day trial', () => {
  assert.equal(TRIAL_DAYS, 15);
  const p = planOf({ trialEndsAt: days(15) }, NOW);
  assert.equal(p.plan, 'trial');
  assert.equal(p.locked, false);
  assert.equal(p.daysLeft, 15);
});

test('expired trial locks', () => {
  const p = planOf({ trialEndsAt: days(-1) }, NOW);
  assert.equal(p.plan, 'expired');
  assert.equal(p.locked, true);
});

test('live paid subscription wins over an ended trial', () => {
  const p = planOf({ trialEndsAt: days(-5), subscriptionEndsAt: days(30) }, NOW);
  assert.equal(p.plan, 'active');
  assert.equal(p.locked, false);
  assert.equal(p.daysLeft, 30);
});

test('suspended locks even with a live subscription', () => {
  const p = planOf({ suspended: true, subscriptionEndsAt: days(30) }, NOW);
  assert.equal(p.plan, 'expired');
  assert.equal(p.locked, true);
  assert.equal(p.suspended, true);
});

test('legacy garage without dates is not locked by accident', () => {
  const p = planOf({}, NOW);
  assert.equal(p.locked, false);
  assert.equal(p.planEndsAt, null);
});

test('extend stacks onto a live subscription and unsuspends', () => {
  const patch = applyPlanAction({ subscriptionEndsAt: days(10) }, 'extend', 30, NOW);
  assert.equal(patch.suspended, false);
  assert.equal(patch.subscriptionEndsAt.getTime(), days(40).getTime());
});

test('extend from an expired trial starts now', () => {
  const patch = applyPlanAction({ trialEndsAt: days(-2) }, 'extend', 15, NOW);
  assert.equal(patch.subscriptionEndsAt.getTime(), days(15).getTime());
});

test('trial action sets a fresh trial and clears paid time', () => {
  const patch = applyPlanAction({ subscriptionEndsAt: days(90) }, 'trial', 15, NOW);
  assert.equal(patch.trialEndsAt.getTime(), days(15).getTime());
  assert.equal(patch.subscriptionEndsAt, null);
  assert.equal(patch.suspended, false);
});

test('end-trial ends the trial now', () => {
  const patch = applyPlanAction({ trialEndsAt: days(7) }, 'end-trial', undefined, NOW);
  assert.equal(patch.trialEndsAt.getTime(), NOW.getTime());
});

test('resume on a locked garage grants a fresh trial', () => {
  const patch = applyPlanAction({ suspended: true, trialEndsAt: days(-1) }, 'resume', undefined, NOW);
  assert.equal(patch.suspended, false);
  assert.equal(patch.trialEndsAt.getTime(), days(15).getTime());
});

test('lifetime sets a far-future subscription', () => {
  const patch = applyPlanAction({}, 'lifetime', undefined, NOW);
  assert.equal(patch.subscriptionEndsAt.getUTCFullYear(), 2100);
});

test('set-end sets a custom subscription end date', () => {
  const patch = applyPlanAction({ trialEndsAt: days(-1) }, 'set-end', undefined, NOW, days(60));
  assert.equal(patch.subscriptionEndsAt.getTime(), days(60).getTime());
  assert.equal(patch.suspended, false);
  assert.throws(() => applyPlanAction({}, 'set-end', undefined, NOW, 'not-a-date'), /valid end date/);
});

test('unknown action and bad days are rejected', () => {
  assert.throws(() => applyPlanAction({}, 'nope', 10, NOW), /Unknown plan action/);
  assert.throws(() => applyPlanAction({}, 'extend', 0, NOW), /Days must be/);
});

test('terms version constant is 1 and exposed for the gate', () => {
  const { CURRENT_TERMS_VERSION } = require('../src/services/subscriptionService');
  assert.equal(CURRENT_TERMS_VERSION, 1);
});

test('grace days surface in the plan payload', () => {
  const p = planOf({ trialEndsAt: days(-1), subscriptionEndsAt: days(1), graceDaysUsed: 2 }, NOW);
  assert.equal(p.onGrace, true);
  assert.equal(p.graceDaysUsed, 2);
  assert.equal(p.graceRemaining, 1);
  assert.equal(p.locked, false);
});

test('admin extend resets grace usage', () => {
  const patch = applyPlanAction({ subscriptionEndsAt: days(1), graceDaysUsed: 2 }, 'extend', 30, NOW);
  assert.equal(patch.graceDaysUsed, 0);
});

test('admin clerk bypasses the lock in the payload', () => {
  const prev = process.env.ADMIN_CLERK_IDS;
  process.env.ADMIN_CLERK_IDS = 'user_admin_1';
  try {
    const locked = subscriptionPayload(
      { suspended: true, trialEndsAt: days(-1) },
      { clerkId: 'user_admin_1' }
    );
    assert.equal(locked.isAdmin, true);
    assert.equal(locked.locked, false);
    const normal = subscriptionPayload(
      { suspended: true, trialEndsAt: days(-1) },
      { clerkId: 'user_someone_else' }
    );
    assert.equal(normal.locked, true);
  } finally {
    if (prev === undefined) delete process.env.ADMIN_CLERK_IDS;
    else process.env.ADMIN_CLERK_IDS = prev;
  }
});
