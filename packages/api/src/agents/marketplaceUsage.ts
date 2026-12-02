import { logger } from '@librechat/data-schemas';
import { getSafeErrorMetadata } from '~/utils/errors';

const DEFAULT_WINDOW_DAYS = 30;
const DEFAULT_REFRESH_MINUTES = 15;
const DAY_MS = 24 * 60 * 60 * 1000;

export type AgentUsageCache = {
  get: (key: string) => Promise<unknown>;
  set: (key: string, value: unknown, ttl?: number) => Promise<unknown>;
};

function positiveInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : fallback;
}

/**
 * Recomputes marketplace usage for one tenant when the cached stamp is missing.
 * A failed refresh is logged and swallowed so the list can still return the
 * counts already stored on the agents.
 */
export async function refreshMarketplaceAgentUsage({
  tenantId,
  cache,
  refresh,
  windowDays,
  refreshMinutes,
  now = new Date(),
}: {
  tenantId?: string | null;
  cache: AgentUsageCache;
  refresh: (params: { tenantId?: string | null; since: Date }) => Promise<void>;
  windowDays?: number;
  refreshMinutes?: number;
  now?: Date;
}): Promise<void> {
  const days = positiveInt(windowDays, DEFAULT_WINDOW_DAYS);
  const minutes = positiveInt(refreshMinutes, DEFAULT_REFRESH_MINUTES);
  const cacheKey = typeof tenantId === 'string' && tenantId !== '' ? tenantId : 'legacy';

  try {
    const cached = await cache.get(cacheKey);
    if (cached != null) {
      return;
    }
    await refresh({
      tenantId: tenantId ?? null,
      since: new Date(now.getTime() - days * DAY_MS),
    });
    await cache.set(cacheKey, now.toISOString(), minutes * 60 * 1000);
  } catch (error) {
    logger.error('[marketplaceUsage] Failed to refresh agent usage', getSafeErrorMetadata(error));
  }
}
