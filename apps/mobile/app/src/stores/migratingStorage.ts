import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StateStorage } from 'zustand/middleware';

/**
 * Wraps AsyncStorage so reads under a renamed key silently migrate any value
 * stored under the legacy key and delete the legacy entry.
 */
export function createMigratingAsyncStorage(legacyKey: string): StateStorage {
  return {
    getItem: async (name: string): Promise<string | null> => {
      const current = await AsyncStorage.getItem(name);
      if (current !== null) return current;
      const legacy = await AsyncStorage.getItem(legacyKey);
      if (legacy !== null) {
        await AsyncStorage.setItem(name, legacy);
        await AsyncStorage.removeItem(legacyKey);
        return legacy;
      }
      return null;
    },
    setItem: async (name: string, value: string): Promise<void> => {
      await AsyncStorage.setItem(name, value);
    },
    removeItem: async (name: string): Promise<void> => {
      await AsyncStorage.removeItem(name);
    },
  };
}
