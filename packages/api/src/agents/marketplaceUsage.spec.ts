import { refreshMarketplaceAgentUsage } from './marketplaceUsage';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('refreshMarketplaceAgentUsage', () => {
  const now = new Date('2026-11-30T12:00:00.000Z');

  it('refreshes a stale tenant and remembers it for the configured interval', async () => {
    const refresh = jest.fn().mockResolvedValue(undefined);
    const cache = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
    };

    await refreshMarketplaceAgentUsage({
      tenantId: 'tenant-a',
      cache,
      refresh,
      windowDays: 14,
      refreshMinutes: 5,
      now,
    });

    expect(refresh).toHaveBeenCalledWith({
      tenantId: 'tenant-a',
      since: new Date(now.getTime() - 14 * DAY_MS),
    });
    expect(cache.set).toHaveBeenCalledWith('tenant-a', now.toISOString(), 5 * 60 * 1000);
  });

  it('skips the recount while the tenant stamp is fresh', async () => {
    const refresh = jest.fn();
    const cache = {
      get: jest.fn().mockResolvedValue(now.toISOString()),
      set: jest.fn(),
    };

    await refreshMarketplaceAgentUsage({
      tenantId: null,
      cache,
      refresh,
      now,
    });

    expect(cache.get).toHaveBeenCalledWith('legacy');
    expect(refresh).not.toHaveBeenCalled();
    expect(cache.set).not.toHaveBeenCalled();
  });

  it('uses a 30 day window and 15 minute refresh when config is missing', async () => {
    const refresh = jest.fn().mockResolvedValue(undefined);
    const cache = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
    };

    await refreshMarketplaceAgentUsage({ tenantId: 'tenant-a', cache, refresh, now });

    expect(refresh).toHaveBeenCalledWith({
      tenantId: 'tenant-a',
      since: new Date(now.getTime() - 30 * DAY_MS),
    });
    expect(cache.set).toHaveBeenCalledWith('tenant-a', now.toISOString(), 15 * 60 * 1000);
  });

  it('logs a failed refresh and still resolves', async () => {
    const refresh = jest.fn().mockRejectedValue(new Error('database down'));
    const cache = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn(),
    };

    await expect(
      refreshMarketplaceAgentUsage({ tenantId: 'tenant-a', cache, refresh, now }),
    ).resolves.toBeUndefined();
    expect(cache.set).not.toHaveBeenCalled();
  });
});
