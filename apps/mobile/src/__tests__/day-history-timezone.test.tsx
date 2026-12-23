import React from 'react';
import { beforeEach, describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { DayHistoryStrip, formatFriendlyDayBanner } from '../components/ui/DayHistoryStrip';
import { ThemeProvider } from '../theme';
import { useAuthStore } from '../stores/authStore';
import { useTodayStore } from '../stores/todayStore';
import { getLocalDayString, shiftDayString } from '../lib/syncTypes';
import { loadAllUserActivityFromLocalDb, logFoodOffline } from '../lib/syncEngine';
import { wipeLocalDatabase } from '../lib/localDb';

describe('Day-by-day history & local_date time-zone safety', () => {
  beforeEach(async () => {
    await wipeLocalDatabase();
    useTodayStore.getState().resetStore();
    useAuthStore.setState({
      user: { id: 'user-tz-test', email: 'tz@calopace.test' } as never,
      consents: { health_data: true, ai_processing: false, analytics: false },
    });
  });

  it('keeps 23:50 and 00:10 logs pinned to their local dates across time-zone changes', async () => {
    const lateNightLocal = new Date(2026, 11, 2, 23, 50, 0);
    const afterMidnightLocal = new Date(2026, 11, 3, 0, 10, 0);

    const dayDec2 = getLocalDayString(lateNightLocal);
    const dayDec3 = getLocalDayString(afterMidnightLocal);
    expect(dayDec2).toBe('2026-12-02');
    expect(dayDec3).toBe('2026-12-03');

    await logFoodOffline({
      userId: 'user-tz-test',
      foodId: null,
      name: 'Late Night Oats',
      servingUnit: 'g',
      servingGrams: 50,
      mealSlot: 'Snack',
      calories: 190,
      protein: 6.5,
      carbs: 34,
      fat: 3.5,
      method: 'Manual log',
      day: dayDec2,
    });

    await logFoodOffline({
      userId: 'user-tz-test',
      foodId: null,
      name: 'Midnight Curd',
      servingUnit: 'cup',
      servingGrams: 200,
      mealSlot: 'Snack',
      calories: 156,
      protein: 7.6,
      carbs: 11.2,
      fat: 9,
      method: 'Manual log',
      day: dayDec3,
    });

    // Simulate switching time-zone / querying Dec 2 vs Dec 3
    await loadAllUserActivityFromLocalDb('user-tz-test', '2026-12-02');
    expect(useTodayStore.getState().loggedFoods.map((f) => f.name)).toEqual(['Late Night Oats']);

    await loadAllUserActivityFromLocalDb('user-tz-test', '2026-12-03');
    expect(useTodayStore.getState().loggedFoods.map((f) => f.name)).toEqual(['Midnight Curd']);
    expect(useTodayStore.getState().loggedDateKeys).toContain('2026-12-02');
    expect(useTodayStore.getState().loggedDateKeys).toContain('2026-12-03');
  });

  it('shows Viewing <day> - back to today banner on past dates and returns to today on tap', async () => {
    const todayKey = getLocalDayString();
    const yesterdayKey = shiftDayString(todayKey, -1);
    useTodayStore.setState({ selectedDateKey: todayKey, loggedDateKeys: [yesterdayKey] });

    await render(
      <ThemeProvider>
        <DayHistoryStrip />
      </ThemeProvider>,
    );

    const yestLabel = formatFriendlyDayBanner(yesterdayKey);
    await fireEvent.press(screen.getByLabelText(`View logs for ${yestLabel}`));

    await waitFor(() => {
      expect(screen.getByText(`Viewing ${yestLabel} - back to today`)).toBeTruthy();
    });

    await fireEvent.press(screen.getByLabelText(`Viewing ${yestLabel} - back to today`));
    expect(useTodayStore.getState().selectedDateKey).toBe(todayKey);
  });
});
