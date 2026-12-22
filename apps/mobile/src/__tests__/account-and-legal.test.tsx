import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  USER_EXPORT_TABLES,
  buildUserDataExportArchive,
  executeDeleteAccountFlow,
  validateNewPassword,
  type SupabaseTableQueryLike,
} from '@/lib/accountService';
import { LEGAL_DOCS, LEGAL_DOC_VERSIONS } from '@/lib/legalDocs';
import { callWorkerJson } from '@/lib/workerClient';
import { getLocalDailyActivityForUser, wipeLocalDatabase } from '@/lib/localDb';
import { upsertDailyStepsOffline } from '@/lib/syncEngine';

describe('Account export, delete flow, password validation, worker client & legal docs', () => {
  const userA = '11111111-1111-4111-8111-111111111111';
  const userB = '22222222-2222-4222-8222-222222222222';
  const originalWorkerUrl = process.env.EXPO_PUBLIC_WORKER_URL;

  beforeEach(async () => {
    await wipeLocalDatabase();
    if (originalWorkerUrl === undefined) {
      delete process.env.EXPO_PUBLIC_WORKER_URL;
    } else {
      process.env.EXPO_PUBLIC_WORKER_URL = originalWorkerUrl;
    }
  });

  it('export contains every user table and filters out any other user data', async () => {
    const mockClient: SupabaseTableQueryLike = {
      from: (table: string) => ({
        select: () => ({
          eq: async (col: string, val: string) => {
            expect(val).toBe(userA);
            const expectedCol = table === 'profiles' ? 'id' : 'user_id';
            expect(col).toBe(expectedCol);
            return {
              data: [
                { [expectedCol]: userA, table },
                { [expectedCol]: userB, table }, // leaked row must be filtered out defensively
              ],
              error: null,
            };
          },
        }),
      }),
    };

    const archive = await buildUserDataExportArchive(userA, mockClient);
    expect(archive.userId).toBe(userA);
    expect(archive.legalVersions).toEqual(LEGAL_DOC_VERSIONS);
    for (const table of USER_EXPORT_TABLES) {
      expect(archive.tables[table]).toHaveLength(1);
      const ownerCol = table === 'profiles' ? 'id' : 'user_id';
      expect(archive.tables[table]![0]?.[ownerCol]).toBe(userA);
    }
  });

  it('delete flow requires DELETE, refuses to wipe when Worker is unreachable, and wipes on 200 OK', async () => {
    await upsertDailyStepsOffline({
      userId: userA,
      day: '2026-12-22',
      steps: 4200,
      source: 'manual',
    });

    const onWipeLocal = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);

    // Wrong confirmation text
    const badConfirm = await executeDeleteAccountFlow({
      confirmationText: 'delete',
      accessToken: 'tok',
      onWipeLocal,
    });
    expect(badConfirm.deleted).toBe(false);
    expect(onWipeLocal).not.toHaveBeenCalled();

    // Missing EXPO_PUBLIC_WORKER_URL -> must NOT wipe
    delete process.env.EXPO_PUBLIC_WORKER_URL;
    const unconfigured = await executeDeleteAccountFlow({
      confirmationText: 'DELETE',
      accessToken: 'tok',
      onWipeLocal,
    });
    expect(unconfigured.deleted).toBe(false);
    expect(unconfigured.errorMessage).toContain('NOT deleted');
    expect(onWipeLocal).not.toHaveBeenCalled();
    expect(await getLocalDailyActivityForUser(userA)).toHaveLength(1);

    // Unreachable Worker -> must NOT wipe
    process.env.EXPO_PUBLIC_WORKER_URL = 'https://calopace-api-dev.example.workers.dev';
    const failingFetch = jest
      .fn<() => Promise<Response>>()
      .mockRejectedValue(new Error('network offline')) as unknown as typeof fetch;
    const unreachable = await executeDeleteAccountFlow({
      confirmationText: 'DELETE',
      accessToken: 'tok',
      fetchImpl: failingFetch,
      onWipeLocal,
    });
    expect(unreachable.deleted).toBe(false);
    expect(unreachable.errorMessage).toContain('NOT deleted');
    expect(onWipeLocal).not.toHaveBeenCalled();
    expect(await getLocalDailyActivityForUser(userA)).toHaveLength(1);

    // Worker 200 OK -> wipes SQLite and calls onWipeLocal
    const okFetch = jest
      .fn<() => Promise<Response>>()
      .mockResolvedValue(
        new Response(JSON.stringify({ deleted: true }), { status: 200 }),
      ) as unknown as typeof fetch;
    const success = await executeDeleteAccountFlow({
      confirmationText: 'DELETE',
      accessToken: 'tok',
      fetchImpl: okFetch,
      onWipeLocal,
    });
    expect(success.deleted).toBe(true);
    expect(onWipeLocal).toHaveBeenCalledTimes(1);
    expect(await getLocalDailyActivityForUser(userA)).toEqual([]);
  });

  it('validates new password minimum 10 chars and confirmation match', () => {
    expect(validateNewPassword('short', 'short')).toContain('10');
    expect(validateNewPassword('longenough123', 'different123')).toContain('match');
    expect(validateNewPassword('longenough123', 'longenough123')).toBeNull();
  });

  it('handles missing or unreachable EXPO_PUBLIC_WORKER_URL gracefully', async () => {
    delete process.env.EXPO_PUBLIC_WORKER_URL;
    const missing = await callWorkerJson({ path: '/v1/coach', body: { message: 'hi' } });
    expect(missing.ok).toBe(false);
    expect(missing.reason).toBe('not_configured');
    expect(missing.errorMessage).toContain('Manual logging');

    process.env.EXPO_PUBLIC_WORKER_URL = 'https://calopace-api-dev.example.workers.dev';
    const offline = await callWorkerJson({
      path: '/v1/coach',
      body: { message: 'hi' },
      fetchImpl: jest
        .fn<() => Promise<Response>>()
        .mockRejectedValue(new Error('offline')) as unknown as typeof fetch,
    });
    expect(offline.ok).toBe(false);
    expect(offline.reason).toBe('unreachable');
    expect(offline.errorMessage).toContain('manually');
  });

  it('exposes all 4 legal documents with draft review notices and matching consent versions', () => {
    for (const key of ['privacy', 'terms', 'health', 'attributions'] as const) {
      const doc = LEGAL_DOCS[key];
      expect(doc.version).toBe(LEGAL_DOC_VERSIONS[key]);
      expect(doc.reviewNotice).toContain('NEEDS LEGAL REVIEW');
      expect(doc.sections.length).toBeGreaterThanOrEqual(3);
    }
    const attrText = LEGAL_DOCS.attributions.sections
      .map((s) => `${s.heading} ${s.body}`)
      .join(' ');
    expect(attrText).toContain('USDA');
    expect(attrText).toContain('free-exercise-db');
    expect(attrText).toContain('Open Food Facts');
    expect(attrText).toContain('Inter');
    expect(attrText).toContain('Lucide');
  });
});
