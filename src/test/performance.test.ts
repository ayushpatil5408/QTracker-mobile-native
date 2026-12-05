import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';
import { seedRealisticSessions } from '@/db/seedPerformance';
import { listStudySessions } from '@/services/studySessions';
import { computeAnalytics } from '@/services/analytics';
import { evaluateAllAlerts } from '@/services/alerts';

describe('Performance & 1,000+ Sessions Benchmark (Phase 7)', () => {
  beforeEach(async () => {
    clearRepositoryCache();
    const adapter = await SqlJsMemoryAdapter.create();
    await setDatabaseForTesting(adapter);
  });

  afterEach(async () => {
    await resetDatabaseForTesting();
    clearRepositoryCache();
  });

  it('seeds, queries, and computes analytics + alerts for 1,000 sessions quickly', async () => {
    const seeded = await seedRealisticSessions(1000);
    expect(seeded).toBe(1000);

    const t0 = performance.now();
    const sessionsRes = await listStudySessions({});
    expect(sessionsRes.error).toBeNull();
    const sessions = sessionsRes.data ?? [];
    expect(sessions).toHaveLength(1000);

    const analytics = computeAnalytics(
      sessions,
      { timeWindow: 'all_time' },
      new Date('2026-12-05')
    );
    expect(analytics.summary.totalSessions).toBe(1000);

    const alerts = evaluateAllAlerts(sessions, new Date('2026-12-05'));
    expect(Array.isArray(alerts)).toBe(true);

    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(2000);
  });
});
