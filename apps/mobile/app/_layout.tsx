import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppState, StyleSheet } from 'react-native';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { ThemeProvider, useTheme } from '../src/theme';
import { supabase } from '../src/lib/supabase';
import { hydrateUserSession } from '../src/lib/sessionData';
import { syncUserActivity } from '../src/lib/syncEngine';
import { hasStepsReadPermission, syncLast30DaysSteps } from '../src/lib/stepsService';
import { useAuthStore } from '../src/stores/authStore';
import { useSyncStore } from '../src/stores/syncStore';

function RootNavigator() {
  const { colors, isDark, reduceMotion } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bgStart },
          animation: reduceMotion ? 'none' : 'fade',
        }}
      />
    </>
  );
}

export default function RootLayout() {
  useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    let active = true;

    void supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        await hydrateUserSession(data.session ?? null);
        if (active) {
          useAuthStore.getState().setAuthInitialized(true);
        }
      })
      .catch(() => {
        if (active) {
          useAuthStore.getState().setAuthInitialized(true);
        }
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      void hydrateUserSession(session ?? null);
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (!active || nextState !== 'active') return;
      const uid = useAuthStore.getState().user?.id;
      if (uid) {
        void syncUserActivity(uid);
        void hasStepsReadPermission().then((granted) => {
          if (active && granted) {
            void syncLast30DaysSteps({ userId: uid });
          }
        });
      }
    });

    const retryTimer = setInterval(() => {
      if (!active) return;
      const uid = useAuthStore.getState().user?.id;
      const pending = useSyncStore.getState().pendingCount;
      if (uid && pending > 0) {
        void syncUserActivity(uid);
      }
    }, 25_000);

    return () => {
      active = false;
      listener.subscription.unsubscribe();
      appStateSub.remove();
      clearInterval(retryTimer);
    };
  }, []);

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <ThemeProvider>
          <RootNavigator />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
