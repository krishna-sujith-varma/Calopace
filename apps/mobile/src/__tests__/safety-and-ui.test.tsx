import React from 'react';
import { AccessibilityInfo, Platform, Text } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import OnboardingScreen from '../../app/onboarding';
import MeScreen from '../../app/(tabs)/me';
import UiGalleryScreen from '../../app/dev/ui-gallery';
import { GlassSurface } from '../components/glass/GlassSurface';
import { Screen } from '../components/ui/Screen';
import { ThemeProvider } from '../theme';
import { useAuthStore } from '../stores/authStore';
import { useTodayStore } from '../stores/todayStore';
import { supabase } from '../lib/supabase';

describe('Onboarding Safety Paths (Under-18, Blocked, Caution)', () => {
  beforeEach(() => {
    useAuthStore.getState().signOut();
    useTodayStore.getState().resetStore();

    jest.spyOn(supabase, 'from').mockImplementation(
      () =>
        ({
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: () => ({
                  limit: () => ({
                    maybeSingle: async () => ({ data: null, error: null }),
                  }),
                }),
              }),
              maybeSingle: async () => ({ data: null, error: null }),
              then: (resolve: (val: unknown) => unknown) =>
                Promise.resolve({ data: [], error: null }).then(resolve),
            }),
          }),
          upsert: async () => ({ data: null, error: null }),
          update: () => ({
            eq: () => ({
              eq: async () => ({ data: null, error: null }),
            }),
          }),
          insert: async () => ({ data: null, error: null }),
        }) as unknown as ReturnType<typeof supabase.from>,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function advanceTryFlowToAccountStep() {
    await fireEvent.press(screen.getByText('TRY IT NOW'));
    await fireEvent.press(screen.getByText('CONTINUE')); // dob -> goal
    await fireEvent.press(screen.getByText('CONTINUE')); // goal -> weighin
    await fireEvent.press(screen.getByText('CONTINUE')); // weighin -> experience
    await fireEvent.press(screen.getByText('CONTINUE')); // experience -> days
    await fireEvent.press(screen.getByText('CONTINUE')); // days -> session
    await fireEvent.press(screen.getByText('CONTINUE')); // session -> equipment
    await fireEvent.press(screen.getByText('PREVIEW SUGGESTED PLAN')); // equipment -> split
    await fireEvent.press(screen.getByText('CREATE ACCOUNT TO SAVE IT')); // split -> account
  }

  it('blocks under-18 users and disables progression', async () => {
    await render(
      <ThemeProvider>
        <OnboardingScreen />
      </ThemeProvider>,
    );

    await fireEvent.press(screen.getByText('TRY IT NOW'));
    const yearInput = screen.getByDisplayValue('1997');
    await fireEvent.changeText(yearInput, '2012');

    expect(screen.getByText(/You must be at least 18 years old/i)).toBeTruthy();
    expect(screen.queryByText(/Age verified:/i)).toBeNull();
  });

  it('blocked path (eating disorder history): withholds all calorie, macro, and weight targets', async () => {
    useAuthStore.getState().setSession({
      access_token: 'tok-ed',
      refresh_token: 'ref-ed',
      token_type: 'bearer',
      expires_in: 3600,
      user: { id: 'user-ed-1', email: 'ed@calopace.test' },
    } as never);

    await render(
      <ThemeProvider>
        <OnboardingScreen />
      </ThemeProvider>,
    );

    await advanceTryFlowToAccountStep();
    await fireEvent.press(screen.getByText('SIGN IN & CONTINUE'));
    await waitFor(() => expect(screen.getByText('History of Eating Disorder')).toBeTruthy());

    await fireEvent(screen.getByLabelText('History of Eating Disorder'), 'valueChange', true);

    expect(screen.getByText('Supportive Guidance')).toBeTruthy();
    expect(screen.queryByText(/14416|0808\s*801/i)).toBeNull();

    await fireEvent.press(screen.getByText('REVIEW MY PLAN'));
    expect(screen.getByText('Safe Activity & Hydration Plan')).toBeTruthy();
    expect(screen.queryByText('Daily Calories')).toBeNull();
    expect(screen.queryByText('Macros (P/C/F)')).toBeNull();

    await fireEvent.press(screen.getByText('START MY PLAN'));
    await waitFor(() => {
      const authState = useAuthStore.getState();
      expect(authState.isOnboarded).toBe(true);
    });
    const authState = useAuthStore.getState();
    const todayState = useTodayStore.getState();
    expect(authState.safetyStatus).toBe('blocked');
    expect(authState.allowsCalorieTargets).toBe(false);
    expect(authState.allowsWeightTargets).toBe(false);
    expect(authState.sensitiveMode).toBe(true);
    expect(todayState.calorieTarget).toBeNull();
    expect(todayState.proteinTarget).toBeNull();
  });

  it('caution path (high BMI > 35): permits targets and marks caution status in store', async () => {
    useAuthStore.getState().setSession({
      access_token: 'tok-bmi',
      refresh_token: 'ref-bmi',
      token_type: 'bearer',
      expires_in: 3600,
      user: { id: 'user-bmi-1', email: 'bmi@calopace.test' },
    } as never);

    await render(
      <ThemeProvider>
        <OnboardingScreen />
      </ThemeProvider>,
    );

    await advanceTryFlowToAccountStep();
    await fireEvent.press(screen.getByText('SIGN IN & CONTINUE'));
    await waitFor(() => expect(screen.getByDisplayValue('82')).toBeTruthy());
    const weightInput = screen.getByDisplayValue('82');
    await fireEvent.changeText(weightInput, '125');

    await fireEvent.press(screen.getByText('REVIEW MY PLAN'));
    expect(screen.getByText('Your Instant Plan')).toBeTruthy();
    expect(screen.getByText('Daily Calories')).toBeTruthy();
    expect(screen.getByText('Macros (P/C/F)')).toBeTruthy();

    await fireEvent.press(screen.getByText('START MY PLAN'));
    await waitFor(() => {
      const authState = useAuthStore.getState();
      expect(authState.isOnboarded).toBe(true);
    });
    const authState = useAuthStore.getState();
    expect(authState.safetyStatus).toBe('caution');
    expect(authState.allowsCalorieTargets).toBe(true);
  });
});

describe('GlassSurface Platform & Accessibility Fallbacks', () => {
  const originalPlatformOs = Platform.OS;
  const originalPlatformVersion = Platform.Version;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalPlatformOs, configurable: true });
    Object.defineProperty(Platform, 'Version', {
      value: originalPlatformVersion,
      configurable: true,
    });
    jest.restoreAllMocks();
  });

  it('uses native BlurView with dimezisBlurViewSdk31Plus on Android API >= 31 inside Screen', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 33, configurable: true });
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest.spyOn(AccessibilityInfo, 'isReduceTransparencyEnabled').mockResolvedValue(false);

    await render(
      <ThemeProvider>
        <Screen scroll={false}>
          <GlassSurface tier="blur">
            <Text>Glass Hero</Text>
          </GlassSurface>
        </Screen>
      </ThemeProvider>,
    );

    const blur = screen.getByTestId('mock-blur-view');
    expect(blur.props.blurMethod).toBe('dimezisBlurViewSdk31Plus');
    expect(blur.props.blurTarget).toBeTruthy();
  });

  it('degrades GlassSurface tier="blur" to solid fallback on Android API < 31', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 29, configurable: true });
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest.spyOn(AccessibilityInfo, 'isReduceTransparencyEnabled').mockResolvedValue(false);

    await render(
      <ThemeProvider>
        <Screen scroll={false}>
          <GlassSurface tier="blur">
            <Text>Android 10 Fallback</Text>
          </GlassSurface>
        </Screen>
      </ThemeProvider>,
    );

    expect(screen.queryByTestId('mock-blur-view')).toBeNull();
    expect(screen.getByText('Android 10 Fallback')).toBeTruthy();
  });

  it('degrades GlassSurface tier="blur" to solid fallback when OS Reduce Transparency is active', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 34, configurable: true });
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest.spyOn(AccessibilityInfo, 'isReduceTransparencyEnabled').mockResolvedValue(true);

    await render(
      <ThemeProvider>
        <Screen scroll={false}>
          <GlassSurface tier="blur">
            <Text>Reduced Transparency Solid</Text>
          </GlassSurface>
        </Screen>
      </ThemeProvider>,
    );

    expect(screen.queryByTestId('mock-blur-view')).toBeNull();
    expect(screen.getByText('Reduced Transparency Solid')).toBeTruthy();
  });
});

describe('Release Build Protections (Pro Banner & /dev/ui-gallery)', () => {
  const mutableGlobal = globalThis as unknown as { __DEV__: boolean };
  const originalDev = mutableGlobal.__DEV__;

  afterEach(async () => {
    await cleanup();
    mutableGlobal.__DEV__ = originalDev;
    useAuthStore.getState().signOut();
  });

  it('hides the Pro Active banner, debug toggle, and /dev/ui-gallery when __DEV__ is false', async () => {
    mutableGlobal.__DEV__ = false;
    useAuthStore.setState({ isProDebug: true });

    await render(
      <ThemeProvider>
        <MeScreen />
      </ThemeProvider>,
    );

    expect(screen.queryByText('Calopace Pro (Debug Stub)')).toBeNull();
    expect(screen.queryByText('DEBUG PRO')).toBeNull();
    expect(screen.queryByText('Developer Tools (__DEV__)')).toBeNull();
    expect(screen.queryByText(/Open \/dev\/ui-gallery/i)).toBeNull();

    await render(
      <ThemeProvider>
        <UiGalleryScreen />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('expo-redirect').props.children).toBe('/');
    expect(screen.queryByText('UI Design System Gallery')).toBeNull();
  });
});
