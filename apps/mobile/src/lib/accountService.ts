/**
 * Account Export, Account Deletion & Password Helpers.
 *
 * - Export: queries EVERY user table through normal RLS-scoped Supabase access
 *   (strictly filtered to the signed-in user) and shares via the built-in React Native
 *   system Share sheet (no new native module required).
 * - Delete: calls Worker DELETE /v1/account FIRST. Only if the Worker confirms deletion
 *   does it wipe SQLite, all Zustand stores, SecureStore session, and sign out.
 */

import { Share } from 'react-native';
import { supabase } from './supabase';
import { wipeLocalDatabase } from './localDb';
import { requestRemoteAccountDeletion } from './workerClient';
import { LEGAL_DOC_VERSIONS } from './legalDocs';

export const USER_EXPORT_TABLES = [
  'profiles',
  'consents',
  'user_targets',
  'food_logs',
  'water_logs',
  'daily_activity',
  'workout_sessions',
  'set_logs',
  'cardio_logs',
  'weight_logs',
  'checkins',
  'custom_meals',
  'favorites',
  'entitlements',
  'ai_usage',
] as const;

export type ExportTableName = (typeof USER_EXPORT_TABLES)[number];

export interface UserDataExportArchive {
  schemaVersion: '1.0.0';
  exportedAt: string;
  userId: string;
  legalVersions: typeof LEGAL_DOC_VERSIONS;
  tables: Record<ExportTableName, Record<string, unknown>[]>;
}

export interface SupabaseTableQueryLike {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (
        col: string,
        val: string,
      ) => Promise<{ data: unknown[] | null; error: { message?: string } | null }>;
    };
  };
}

/**
 * Builds a JSON export archive of ALL 15 user tables for the signed-in user.
 * Filters strictly by the table's owner column (`id` for profiles, `user_id` for others).
 */
export async function buildUserDataExportArchive(
  userId: string,
  client: SupabaseTableQueryLike = supabase as unknown as SupabaseTableQueryLike,
): Promise<UserDataExportArchive> {
  const tables = {} as Record<ExportTableName, Record<string, unknown>[]>;

  for (const table of USER_EXPORT_TABLES) {
    const ownerCol = table === 'profiles' ? 'id' : 'user_id';
    try {
      const { data, error } = await client.from(table).select('*').eq(ownerCol, userId);
      if (error || !Array.isArray(data)) {
        tables[table] = [];
      } else {
        // Extra defensive user-isolation filter in JS
        tables[table] = (data as Record<string, unknown>[]).filter((row) => {
          const rowOwner = row[ownerCol];
          return rowOwner === undefined || rowOwner === userId;
        });
      }
    } catch {
      tables[table] = [];
    }
  }

  return {
    schemaVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    userId,
    legalVersions: LEGAL_DOC_VERSIONS,
    tables,
  };
}

export async function exportAndShareUserData(userId: string): Promise<{ shared: boolean }> {
  const archive = await buildUserDataExportArchive(userId);
  const json = JSON.stringify(archive, null, 2);
  const result = await Share.share({
    title: `calopace-export-${archive.exportedAt.slice(0, 10)}.json`,
    message: json,
  });
  return { shared: result.action !== Share.dismissedAction };
}

export interface DeleteAccountResult {
  deleted: boolean;
  errorMessage: string | null;
}

/**
 * Permanently deletes the signed-in user's account.
 * 1. Requires explicit typed confirmation === 'DELETE'.
 * 2. Calls Worker DELETE /v1/account with the user's access token.
 * 3. Only if Worker confirms success, wipes SQLite, resets all stores, and signs out.
 * Never pretends deletion succeeded if the Worker is unreachable or returns an error.
 */
export async function executeDeleteAccountFlow(input: {
  confirmationText: string;
  accessToken: string | null | undefined;
  fetchImpl?: typeof fetch;
  onWipeLocal: () => Promise<void>;
}): Promise<DeleteAccountResult> {
  if (input.confirmationText.trim() !== 'DELETE') {
    return {
      deleted: false,
      errorMessage: 'Please type DELETE in capital letters to confirm.',
    };
  }

  const remote = await requestRemoteAccountDeletion(input.accessToken, input.fetchImpl);
  if (!remote.deleted) {
    return {
      deleted: false,
      errorMessage: remote.errorMessage ?? 'Account deletion failed. Your data was not wiped.',
    };
  }

  await wipeLocalDatabase();
  await input.onWipeLocal();
  return { deleted: true, errorMessage: null };
}

export const MIN_PASSWORD_LENGTH = 10;

export function validateNewPassword(password: string, confirmPassword: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  return null;
}
