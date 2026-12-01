import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuthStore } from '../src/stores/authStore';
import { useTheme } from '../src/theme';

export default function Index() {
  const { authInitialized, session, isOnboarded } = useAuthStore();
  const { colors } = useTheme();

  if (!authInitialized) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.bgStart,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!session || !isOnboarded) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/(tabs)/today" />;
}
