import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  createAndroidHealthConnectAdapter,
  type HealthConnectSdkLike,
} from '@/lib/healthSteps.android';
import { getLocalDayRangeBounds } from '@/lib/healthSteps.types';
import { saveBatchMeasuredStepsOffline, upsertDailyStepsOffline } from '@/lib/syncEngine';
import { getLocalDailyActivityForUser, wipeLocalDatabase } from '@/lib/localDb';

const SDK_STATUS = {
  SDK_AVAILABLE: 3,
  SDK_UNAVAILABLE: 1,
  SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: 2,
};

function makeMockSdk(overrides: Partial<HealthConnectSdkLike> = {}): HealthConnectSdkLike {
  return {
    SdkAvailabilityStatus: SDK_STATUS,
    getSdkStatus: jest.fn<() => Promise<number>>().mockResolvedValue(SDK_STATUS.SDK_AVAILABLE),
    initialize: jest.fn<() => Promise<boolean>>().mockResolvedValue(true),
    getGrantedPermissions: jest
      .fn<() => Promise<Array<{ accessType?: string; recordType?: string }>>>()
      .mockResolvedValue([{ accessType: 'read', recordType: 'Steps' }]),
    requestPermission: jest
      .fn<() => Promise<Array<{ accessType?: string; recordType?: string }>>>()
      .mockResolvedValue([{ accessType: 'read', recordType: 'Steps' }]),
    aggregateRecord: jest
      .fn<
        (req: {
          recordType: 'Steps';
          timeRangeFilter: { operator: 'between'; startTime: string; endTime: string };
        }) => Promise<{ COUNT_TOTAL?: number }>
      >()
      .mockResolvedValue({ COUNT_TOTAL: 7420 }),
    ...overrides,
  };
}

describe('Steps tracking: Health Connect, local dates, dedupe, overwrite guard & user isolation', () => {
  beforeEach(async () => {
    await wipeLocalDatabase();
  });

  it('reads daily totals with AGGREGATE API (never summing raw records to avoid phone+watch double counting)', async () => {
    const aggregateRecord = jest
      .fn<HealthConnectSdkLike['aggregateRecord']>()
      .mockResolvedValueOnce({ COUNT_TOTAL: 6100 })
      .mockResolvedValueOnce({ COUNT_TOTAL: 8450 });

    const sdk = makeMockSdk({ aggregateRecord });
    const adapter = createAndroidHealthConnectAdapter(async () => sdk, 34);

    const result = await adapter.readDailyStepsAggregate({
      daysCount: 2,
      referenceDate: new Date('2026-12-20T10:00:00.000Z'),
      timeZone: 'Asia/Kolkata',
    });

    expect(result.status).toBe('ready');
    expect(aggregateRecord).toHaveBeenCalledTimes(2);
    expect(result.days).toEqual([
      { day: '2026-12-19', steps: 6100 },
      { day: '2026-12-20', steps: 8450 },
    ]);
  });

  it('distinguishes Android 13 (not installed) vs Android 14+ (built-in OS needs update)', async () => {
    const sdkNeedsUpdate = makeMockSdk({
      getSdkStatus: jest
        .fn<() => Promise<number>>()
        .mockResolvedValue(SDK_STATUS.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED),
    });

    const android13 = createAndroidHealthConnectAdapter(async () => sdkNeedsUpdate, 33);
    const a13 = await android13.getAvailability();
    expect(a13.available).toBe(false);
    expect(a13.builtInOs).toBe(false);
    expect(a13.status).toBe('not_installed');

    const android14 = createAndroidHealthConnectAdapter(async () => sdkNeedsUpdate, 34);
    const a14 = await android14.getAvailability();
    expect(a14.available).toBe(false);
    expect(a14.builtInOs).toBe(true);
    expect(a14.status).toBe('needs_update');
  });

  it('handles permission denied, permission revoked later, and no data cleanly', async () => {
    const deniedSdk = makeMockSdk({
      requestPermission: jest
        .fn<() => Promise<Array<{ accessType?: string; recordType?: string }>>>()
        .mockResolvedValue([]),
    });
    const deniedAdapter = createAndroidHealthConnectAdapter(async () => deniedSdk, 34);
    const perm = await deniedAdapter.requestStepsPermission();
    expect(perm.granted).toBe(false);
    expect(perm.status).toBe('permission_denied');

    const revokedSdk = makeMockSdk({
      getGrantedPermissions: jest
        .fn<() => Promise<Array<{ accessType?: string; recordType?: string }>>>()
        .mockResolvedValue([]),
    });
    const revokedAdapter = createAndroidHealthConnectAdapter(async () => revokedSdk, 34);
    const revokedRead = await revokedAdapter.readDailyStepsAggregate({ daysCount: 3 });
    expect(revokedRead.status).toBe('permission_revoked');
    expect(revokedRead.days).toEqual([]);

    const emptySdk = makeMockSdk({
      aggregateRecord: jest
        .fn<HealthConnectSdkLike['aggregateRecord']>()
        .mockResolvedValue({ COUNT_TOTAL: 0 }),
    });
    const emptyAdapter = createAndroidHealthConnectAdapter(async () => emptySdk, 34);
    const emptyRead = await emptyAdapter.readDailyStepsAggregate({ daysCount: 2 });
    expect(emptyRead.status).toBe('no_data');
    expect(emptyRead.days).toEqual([]);
  });

  it('uses local-date midnight boundaries so 23:50 and 00:10 stay on their own day', () => {
    const { start, end } = getLocalDayRangeBounds('2026-12-20');
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(11);
    expect(start.getDate()).toBe(20);
    expect(start.getHours()).toBe(0);
    expect(start.getMinutes()).toBe(0);
    expect(end.getDate()).toBe(20);
    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
  });

  it('stores strictly ONE row per day, never silently overwrites measured with manual, and isolates users', async () => {
    const userA = '11111111-1111-4111-8111-111111111111';
    const userB = '22222222-2222-4222-8222-222222222222';

    await saveBatchMeasuredStepsOffline({
      userId: userA,
      source: 'health_connect',
      days: [
        { day: '2026-12-20', steps: 5000 },
        { day: '2026-12-20', steps: 8800 },
      ],
    });

    const rowsAfterBatch = await getLocalDailyActivityForUser(userA);
    expect(rowsAfterBatch).toHaveLength(1);
    expect(rowsAfterBatch[0]?.steps).toBe(8800);
    expect(rowsAfterBatch[0]?.source).toBe('health_connect');

    // Manual entry without confirmation must NOT overwrite measured value
    const blocked = await upsertDailyStepsOffline({
      userId: userA,
      day: '2026-12-20',
      steps: 3000,
      source: 'manual',
      allowOverwriteMeasured: false,
    });
    expect(blocked.saved).toBe(false);
    expect(blocked.needsConfirmation).toBe(true);

    const rowsAfterBlocked = await getLocalDailyActivityForUser(userA);
    expect(rowsAfterBlocked[0]?.steps).toBe(8800);
    expect(rowsAfterBlocked[0]?.source).toBe('health_connect');

    // With explicit confirmation, manual replaces measured and STILL keeps 1 row
    const confirmed = await upsertDailyStepsOffline({
      userId: userA,
      day: '2026-12-20',
      steps: 9100,
      source: 'manual',
      allowOverwriteMeasured: true,
    });
    expect(confirmed.saved).toBe(true);

    const rowsAfterConfirm = await getLocalDailyActivityForUser(userA);
    expect(rowsAfterConfirm).toHaveLength(1);
    expect(rowsAfterConfirm[0]?.steps).toBe(9100);
    expect(rowsAfterConfirm[0]?.source).toBe('manual');

    // User isolation: User B sees zero rows from User A
    const userBRows = await getLocalDailyActivityForUser(userB);
    expect(userBRows).toEqual([]);
  });
});
