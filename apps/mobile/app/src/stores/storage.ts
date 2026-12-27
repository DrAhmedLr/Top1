import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export const ACCESS_TOKEN_KEY = 'top1_access_token';
export const REFRESH_TOKEN_KEY = 'top1_refresh_token';
export const TOKEN_EXPIRY_KEY = 'top1_token_expiry';
export const LOGOUT_PENDING_KEY = 'top1_logout_pending';

// Keep web access tokens strictly in memory (never localStorage);
// long-lived refresh tokens live in HttpOnly cookies set by /api/trpc.
const memoryStore = new Map<string, string>();

export async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return memoryStore.get(key) ?? null;
  }
  return SecureStore.getItemAsync(key);
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    // Never persist refresh tokens in JS-accessible web storage
    if (key === REFRESH_TOKEN_KEY) return;
    memoryStore.set(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export { createMigratingAsyncStorage } from './migratingStorage';

export async function deleteSecureItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    memoryStore.delete(key);
    try {
      // Clean up any legacy localStorage tokens from older builds
      window.localStorage.removeItem(key);
    } catch {}
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
