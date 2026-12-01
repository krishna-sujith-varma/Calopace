import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export interface SecureStoreBackend {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
}

export interface AsyncStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

/**
 * Android Keystore / iOS Keychain entries through expo-secure-store enforce ~2 KB
 * per-item limits; 1800-char UTF-16 chunks keep every entry safely under 2048 bytes.
 */
export const SECURE_STORE_CHUNK_SIZE = 1800;

function sanitizeSecureStoreKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function chunksCountKey(safeKey: string): string {
  return `${safeKey}.__chunks`;
}

function chunkItemKey(safeKey: string, index: number): string {
  return `${safeKey}.__chunk_${index}`;
}

export function createChunkedSecureStoreAdapter(
  backend: SecureStoreBackend,
  chunkSize = SECURE_STORE_CHUNK_SIZE,
): AsyncStorageAdapter {
  const getExistingChunkCount = async (safeKey: string): Promise<number> => {
    const rawCount = await backend.getItemAsync(chunksCountKey(safeKey));
    if (!rawCount) return 0;
    const parsed = Number.parseInt(rawCount, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  };

  const deleteStaleChunks = async (
    safeKey: string,
    previousCount: number,
    keepCount = 0,
  ): Promise<void> => {
    for (let i = keepCount; i < previousCount; i += 1) {
      await backend.deleteItemAsync(chunkItemKey(safeKey, i));
    }
    if (keepCount === 0 && previousCount > 0) {
      await backend.deleteItemAsync(chunksCountKey(safeKey));
    }
  };

  return {
    async getItem(key: string): Promise<string | null> {
      const safeKey = sanitizeSecureStoreKey(key);
      const count = await getExistingChunkCount(safeKey);
      if (count > 0) {
        const parts: string[] = [];
        for (let i = 0; i < count; i += 1) {
          const chunk = await backend.getItemAsync(chunkItemKey(safeKey, i));
          if (chunk === null) {
            return null;
          }
          parts.push(chunk);
        }
        return parts.join('');
      }
      return backend.getItemAsync(safeKey);
    },

    async setItem(key: string, value: string): Promise<void> {
      const safeKey = sanitizeSecureStoreKey(key);
      const previousCount = await getExistingChunkCount(safeKey);

      if (value.length <= chunkSize) {
        await backend.setItemAsync(safeKey, value);
        await deleteStaleChunks(safeKey, previousCount, 0);
        return;
      }

      const chunks: string[] = [];
      for (let offset = 0; offset < value.length; offset += chunkSize) {
        chunks.push(value.slice(offset, offset + chunkSize));
      }

      for (let i = 0; i < chunks.length; i += 1) {
        await backend.setItemAsync(chunkItemKey(safeKey, i), chunks[i]!);
      }
      await backend.setItemAsync(chunksCountKey(safeKey), String(chunks.length));
      await backend.deleteItemAsync(safeKey);
      await deleteStaleChunks(safeKey, previousCount, chunks.length);
    },

    async removeItem(key: string): Promise<void> {
      const safeKey = sanitizeSecureStoreKey(key);
      const count = await getExistingChunkCount(safeKey);
      await deleteStaleChunks(safeKey, count, 0);
      await backend.deleteItemAsync(chunksCountKey(safeKey));
      await backend.deleteItemAsync(safeKey);
    },
  };
}

const nativeBackend: SecureStoreBackend = {
  getItemAsync: (key) => SecureStore.getItemAsync(key),
  setItemAsync: (key, value) => SecureStore.setItemAsync(key, value),
  deleteItemAsync: (key) => SecureStore.deleteItemAsync(key),
};

const nativeSecureStoreAdapter = createChunkedSecureStoreAdapter(nativeBackend);

export const secureStoreAdapter: AsyncStorageAdapter =
  Platform.OS === 'web'
    ? {
        async getItem(key) {
          return typeof globalThis.localStorage !== 'undefined'
            ? globalThis.localStorage.getItem(key)
            : null;
        },
        async setItem(key, value) {
          if (typeof globalThis.localStorage !== 'undefined') {
            globalThis.localStorage.setItem(key, value);
          }
        },
        async removeItem(key) {
          if (typeof globalThis.localStorage !== 'undefined') {
            globalThis.localStorage.removeItem(key);
          }
        },
      }
    : nativeSecureStoreAdapter;
