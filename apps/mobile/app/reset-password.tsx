import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { Screen } from '@/components/ui/Screen';
import { GlassCard } from '@/components/glass';
import { MIN_PASSWORD_LENGTH, validateNewPassword } from '@/lib/accountService';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { colors, typography, radius } = useTheme();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSavePassword = async () => {
    const validationError = validateNewPassword(newPassword, confirmPassword);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setErrorMessage(error.message || 'Could not update password.');
      } else {
        setNewPassword('');
        setConfirmPassword('');
        setStatusMessage('Password updated successfully.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update password right now.');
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
        <Text style={[typography.headlineMd, { color: colors.textPrimary }]}>
          Set new password
        </Text>
      </View>

      <GlassCard tier="translucent" title="Choose a strong password">
        <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
          Use at least {MIN_PASSWORD_LENGTH} characters.
        </Text>
        <TextInput
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
          placeholder={`New password (min ${MIN_PASSWORD_LENGTH} chars)`}
          placeholderTextColor={colors.outline}
          accessibilityLabel="New password"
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
        <TextInput
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          placeholder="Confirm new password"
          placeholderTextColor={colors.outline}
          accessibilityLabel="Confirm new password"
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
          accessibilityLabel="Save new password"
          disabled={submitting}
          onPress={() => void handleSavePassword()}
          style={[
            styles.primaryBtn,
            { backgroundColor: colors.primary, borderRadius: radius.pill },
          ]}
        >
          <Text style={[typography.labelMd, { color: colors.bgStart, fontWeight: '700' }]}>
            {submitting ? 'Saving...' : 'Update Password'}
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
