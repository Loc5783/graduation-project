import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizeNotificationTarget,
  resolveAuthTransitionState,
  createNotificationResponseRouter,
  createNotificationSubscriptionGuard
} from '../src/navigation/navigationState.js';
import { deriveSafetySummary } from '../src/utils/safetySummary.js';
import { getEnvironmentStatus } from '../src/utils/environmentStatus.js';
import { isValidExpoProjectId } from '../src/utils/expoProjectValidator.js';

test('normalizeNotificationTarget maps notification destinations consistently', () => {
  assert.equal(normalizeNotificationTarget('Alerts'), 'alerts');
  assert.equal(normalizeNotificationTarget('Notifications'), 'notifications');
  assert.equal(normalizeNotificationTarget('Settings'), 'settings');
  assert.equal(normalizeNotificationTarget('DeviceDetail', { deviceId: 'smart-door-lock' }), 'alerts');
  assert.equal(normalizeNotificationTarget('UnknownTarget'), 'alerts');
});

test('resolveAuthTransitionState resets navigation and pending state on logout or account switch without clobbering Register flow', () => {
  const whileUnauthenticated = resolveAuthTransitionState({
    prevAuthenticated: false,
    nextAuthenticated: false,
    prevUserId: null,
    nextUserId: null
  });
  assert.equal(whileUnauthenticated.shouldReset, false);
  assert.equal(whileUnauthenticated.clearPendingNotification, false);

  const onLogin = resolveAuthTransitionState({
    prevAuthenticated: false,
    nextAuthenticated: true,
    prevUserId: null,
    nextUserId: 'user-a'
  });
  assert.equal(onLogin.shouldReset, false);

  const onLogout = resolveAuthTransitionState({
    prevAuthenticated: true,
    nextAuthenticated: false,
    prevUserId: 'user-a',
    nextUserId: null
  });
  assert.deepEqual(onLogout, {
    shouldReset: true,
    nextScreen: 'dashboard',
    nextSelectedDevice: null,
    nextVerificationEmail: '',
    clearPendingNotification: true
  });

  const onSwitchAccount = resolveAuthTransitionState({
    prevAuthenticated: true,
    nextAuthenticated: true,
    prevUserId: 'user-a',
    nextUserId: 'user-b'
  });
  assert.equal(onSwitchAccount.shouldReset, true);
  assert.equal(onSwitchAccount.nextSelectedDevice, null);
  assert.equal(onSwitchAccount.clearPendingNotification, true);
});

test('createNotificationResponseRouter stores pending destination when logged out, deduplicates IDs, consumes on login, and clears on logout', () => {
  let authed = false;
  const navigated = [];
  let pending = null;
  const handledIds = new Set();

  const router = createNotificationResponseRouter({
    handledIds,
    isAuthenticated: () => authed,
    onNavigate: (screen, data) => navigated.push({ screen, data }),
    onSetPending: (nextPending) => { pending = nextPending; }
  });

  const res1 = router.handleIncomingNotification({
    notifId: 'inc-101',
    targetScreen: 'Notifications',
    data: { incidentId: 'inc-101' }
  });
  assert.deepEqual(res1, { handled: true, immediate: false, target: 'notifications' });
  assert.equal(navigated.length, 0);
  assert.equal(pending.target, 'notifications');

  const dup = router.handleIncomingNotification({
    notifId: 'inc-101',
    targetScreen: 'Notifications',
    data: { incidentId: 'inc-101' }
  });
  assert.deepEqual(dup, { handled: false, reason: 'DUPLICATE' });

  authed = true;
  assert.equal(router.consumePending(pending), true);
  assert.equal(navigated.length, 1);
  assert.equal(navigated[0].screen, 'notifications');

  const res2 = router.handleIncomingNotification({
    notifId: 'inc-102',
    targetScreen: 'Alerts',
    data: { incidentId: 'inc-102' }
  });
  assert.deepEqual(res2, { handled: true, immediate: true, target: 'alerts' });
  assert.equal(navigated.length, 2);

  router.clearAll();
  assert.equal(handledIds.size, 0);
});

test('createNotificationSubscriptionGuard attaches once without duplicates and detaches idempotently', () => {
  let registrations = 0;
  let unsubscriptions = 0;
  const guard = createNotificationSubscriptionGuard();

  const setup = () => {
    registrations += 1;
    return () => {
      unsubscriptions += 1;
    };
  };

  assert.equal(guard.attach(setup, () => {}), true);
  assert.equal(guard.attach(setup, () => {}), false);
  assert.equal(registrations, 1);
  assert.equal(guard.isActive(), true);

  assert.equal(guard.detach(), true);
  assert.equal(guard.detach(), false);
  assert.equal(unsubscriptions, 1);
  assert.equal(guard.isActive(), false);
});

test('deriveSafetySummary never marks offline Hub as safe and elevates CRITICAL and WARNING states properly', () => {
  const offlineSummary = deriveSafetySummary({
    hubConnected: false,
    loading: false,
    devices: [{ deviceId: 'environment-sensor' }],
    activeAlerts: [],
    liveData: {}
  });
  assert.equal(offlineSummary.status, 'offline');
  assert.notEqual(offlineSummary.severity, 'SAFE');

  const dangerSummary = deriveSafetySummary({
    hubConnected: true,
    loading: false,
    devices: [{ deviceId: 'environment-sensor' }],
    activeAlerts: [{ severity: 'CRITICAL', title: 'Gas danger' }],
    liveData: { 'environment-sensor': { fresh: true, telemetryAgeSeconds: 2 } }
  });
  assert.equal(dangerSummary.status, 'danger');
  assert.equal(dangerSummary.counts.criticalAlerts, 1);

  const warningSummary = deriveSafetySummary({
    hubConnected: true,
    loading: false,
    devices: [{ deviceId: 'smart-door-lock' }],
    activeAlerts: [{ severity: 'WARNING', title: 'Door held open' }],
    liveData: { 'smart-door-lock': { fresh: true, telemetryAgeSeconds: 3 } }
  });
  assert.equal(warningSummary.status, 'warning');
  assert.equal(warningSummary.counts.warningAlerts, 1);
});

test('getEnvironmentStatus & isValidExpoProjectId enforce fail-closed validation', () => {
  assert.equal(getEnvironmentStatus({ fresh: false, brokerConnected: true }).code, 'UNKNOWN');
  assert.equal(
    getEnvironmentStatus({
      fresh: true,
      brokerConnected: true,
      data: { alertLevel: 0, isWarmingUp: true }
    }).code,
    'WARMUP'
  );
  assert.equal(
    getEnvironmentStatus({
      fresh: true,
      brokerConnected: true,
      data: { alertLevel: 3, gasRaw: 900 }
    }).code,
    'DANGER'
  );
  assert.equal(
    getEnvironmentStatus({
      fresh: true,
      brokerConnected: true,
      data: { alertLevel: 1, gasRaw: 120 }
    }).code,
    'SAFE'
  );

  assert.equal(isValidExpoProjectId('f501e48a-c9c1-45b3-9d23-59c2eeff839f'), true);
  assert.equal(isValidExpoProjectId('not-a-uuid'), false);
  assert.equal(isValidExpoProjectId(null), false);
});

import { evaluateHomeCheck } from '../src/utils/homeCheck.js';

test('home check matches web rules for doors and gas', () => {
  const fresh = { brokerConnected: true, homeCheckSource: 'sample', fresh: true, ageSeconds: 2 };
  const win = { id: 'window-sensor' };
  const door = { id: 'smart-door-lock' };
  const env = { id: 'environment-sensor' };
  assert.deepEqual(evaluateHomeCheck(win, { ...fresh, data: { doorOpen: false, alarm: false } }), { group: 'normal', reason: 'closed' });
  assert.deepEqual(evaluateHomeCheck(win, { ...fresh, data: { doorOpen: true, alarm: false } }), { group: 'action', reason: 'open' });
  assert.deepEqual(evaluateHomeCheck(door, { ...fresh, data: { doorOpen: false, tamper: true } }), { group: 'urgent', reason: 'alarm' });
  assert.deepEqual(evaluateHomeCheck(door, { ...fresh, data: { doorOpen: false, alarm: false } }), { group: 'unknown', reason: 'bolt' });
  assert.deepEqual(evaluateHomeCheck(env, { ...fresh, data: { alertLevel: 3, alertLevelText: 'DANGER', isWarmingUp: false } }), { group: 'urgent', reason: 'gasDanger' });
  assert.deepEqual(evaluateHomeCheck(win, { ...fresh, ageSeconds: 20, data: { doorOpen: false } }).reason, 'stale');
  assert.equal(evaluateHomeCheck(win, { ...fresh, homeCheckSource: 'offline', data: {} }).reason, 'offline');
  assert.equal(evaluateHomeCheck({ ...win, collectionEnabled: false }, undefined).reason, 'paused');
});
