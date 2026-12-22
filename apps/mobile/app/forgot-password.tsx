import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { Screen } from '@/components/ui/Screen';
import { GlassCard } from '@/components/glass';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colors, typography, radius } = useTheme();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleRequestReset = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMessage('Enter a valid email address.');
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: 'calopace://reset-password',
      });
      if (error) {
        setErrorMessage(error.message || 'Could not send reset email right now.');
      } else {
        setStatusMessage(
          'If an account exists for that email, a password reset link has been sent. Open it on this phone to set a new password.',
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to send reset email right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            { backgroundColor: colors.surfaceHigh, borderRadius: radius.pill },
          ]}
        >
          <ArrowLeft color={colors.textPrimary} size={20} />
        </TouchableOpacity>
        <Text style={[typography.headlineMd, { color: colors.textPrimary }]}>Reset password</Text>
      </View>

      <GlassCard tier="translucent" title="Request reset link">
        <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
          Enter your account email and we’ll send a reset link that opens Calopace (`calopace://reset-password`).
        </Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@example.com"
          placeholderTextColor={colors.outline}
          accessibilityLabel="Reset email address"
          style={[
            styles.input,
            typography.bodyMd,
            {
              color: colors.textPrimary,
              backgroundColor: colors.surfaceHigh,
              borderColor: colors.glassBorder,
              borderRadius: radius.md,
            },
          ]}
        />
        {errorMessage && (
          <Text style={[typography.labelSm, { color: colors.error }]}>{errorMessage}</Text>
        )}
        {statusMessage && (
          <Text style={[typography.bodySm, { color: colors.primary }]}>{statusMessage}</Text>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Send password reset email"
          disabled={submitting}
          onPress={() => void handleRequestReset()}
          style={[
            styles.primaryBtn,
            { backgroundColor: colors.primary, borderRadius: radius.pill },
          ]}
        >
          <Text style={[typography.labelMd, { color: colors.bgStart, fontWeight: '700' }]}>
            {submitting ? 'Sending...' : 'Send Reset Link'}
          </Text>
        </TouchableOpacity>
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12 },
  primaryBtn: { paddingVertical: 14, alignItems: 'center', marginTop: 4 },
});
