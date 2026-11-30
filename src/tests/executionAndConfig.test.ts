import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getGraftConfigSnapshot, updateGraftConfiguration } from '../core/config/graftConfig.ts';
import { ExecutionRouter } from '../core/execution/ExecutionRouter.ts';
import { closeDb, initDatabase } from '../database/db.ts';
import { BillingModule } from '../modules/billing/BillingModule.ts';

describe('GraftConfig & ExecutionRouter (Integration Tests)', () => {
  beforeEach(() => {
    initDatabase(':memory:');
  });

  afterEach(() => {
    closeDb();
  });

  it('executes business methods locally and preserves exact module return signatures', async () => {
    const direct = await BillingModule.calculateTax(1200, 'US-CA');
    const routed = await ExecutionRouter.execute('BillingModule', 'calculateTax', [1200, 'US-CA'], 'local');

    expect(routed.ok).toBe(true);
    expect(routed.meta.mode).toBe('local');
    expect(routed.result).toEqual(direct);
  });

  it('switches execution mode via GraftConfig without changing business logic', async () => {
    let config = getGraftConfigSnapshot();
    const billingInitial = config.modules.find((m) => m.moduleName === 'BillingModule');
    expect(billingInitial?.executionMode).toBe('local');

    config = updateGraftConfiguration({
      moduleName: 'BillingModule',
      extracted: true,
      executionMode: 'remote',
    });

    const billingUpdated = config.modules.find((m) => m.moduleName === 'BillingModule');
    expect(billingUpdated?.extracted).toBe(true);
    expect(billingUpdated?.executionMode).toBe('remote');

    // Switch back to local
    config = updateGraftConfiguration({
      moduleName: 'BillingModule',
      executionMode: 'local',
    });
    expect(config.modules.find((m) => m.moduleName === 'BillingModule')?.executionMode).toBe('local');
  });

  it('never fabricates remote execution success when GraftCode is not configured', async () => {
    const config = getGraftConfigSnapshot();
    if (config.readyForRemoteExecution) {
      // Live GraftCode Gateway credentials + package are present: verify parity!
      const comparison = await ExecutionRouter.compareLocalAndRemote('BillingModule', 'calculateTax', [
        1000,
        'US-CA',
      ]);
      expect(comparison.local.ok).toBe(true);
      expect(comparison.remote.ok).toBe(true);
      expect(comparison.parityVerified).toBe(true);
    } else {
      // Credentials or @graft/* dependency missing: must fail honestly with GRAFT_NOT_CONFIGURED
      const comparison = await ExecutionRouter.compareLocalAndRemote('BillingModule', 'calculateTax', [
        1000,
        'US-CA',
      ]);
      expect(comparison.local.ok).toBe(true);
      expect(comparison.remote.ok).toBe(false);
      expect(comparison.remote.errorCode).toBe('GRAFT_NOT_CONFIGURED');
      expect(comparison.parityVerified).toBeNull();
    }
  });

  it('validates gateway URL protocol and blocks unsafe metadata targets', () => {
    expect(() =>
      updateGraftConfiguration({ gatewayUrl: 'http://169.254.169.254/latest' })
    ).toThrow(/Invalid gateway URL/);
    expect(() =>
      updateGraftConfiguration({ gatewayUrl: 'ws://169.254.169.254/ws' })
    ).toThrow(/Invalid gateway URL/);

    const valid = updateGraftConfiguration({ gatewayUrl: 'wss://gateway.graftcode.example/ws' });
    expect(valid.host).toBe('wss://gateway.graftcode.example/ws');
  });
});
