// Secure token & session persistence layer for React Native / Expo.
// Tokens live in expo-secure-store; larger session/scope metadata lives in AsyncStorage.
// An in-memory mirror keeps synchronous interceptor reads working seamlessly.

let SecureStoreModule = null;
let AsyncStorageModule = null;

try {
  SecureStoreModule = require('expo-secure-store');
} catch {
  SecureStoreModule = null;
}

try {
  const mod = require('@react-native-async-storage/async-storage');
  AsyncStorageModule = mod?.default || mod || null;
} catch {
  AsyncStorageModule = null;
}

export const SECURE_TOKEN_KEYS = new Set(['access_token', 'refresh_token']);

export const SESSION_STORAGE_KEYS = [
  'access_token',
  'refresh_token',
  'user',
  'role_choice_confirmed',
  'hod_active_mode',
  'teacher_active_mode',
  'hod_english_stream',
  'hod_pg_department_id',
  'hod_pg_programme',
  'hod_academic_level',
  'principal_scoped_department_id',
  'principal_hod_english_stream',
];

const ASYNC_PREFIX = '@chmm_connect:';
const SECURE_PREFIX = 'chmm_connect_';

const memoryStore = new Map();
let hydrated = false;
let hydratePromise = null;

async function secureGet(key) {
  const storeKey = `${SECURE_PREFIX}${key}`;
  if (SecureStoreModule?.getItemAsync) {
    try {
      const val = await SecureStoreModule.getItemAsync(storeKey);
      if (val !== undefined && val !== null) return val;
    } catch {
      // Fallback to AsyncStorage / memory if SecureStore native module is unavailable
    }
  }
  if (AsyncStorageModule?.getItem) {
    try {
      return await AsyncStorageModule.getItem(`${ASYNC_PREFIX}${key}`);
    } catch {
      return memoryStore.get(key) ?? null;
    }
  }
  return memoryStore.get(key) ?? null;
}

async function secureSet(key, value) {
  const storeKey = `${SECURE_PREFIX}${key}`;
  let wroteSecure = false;
  if (SecureStoreModule?.setItemAsync) {
    try {
      await SecureStoreModule.setItemAsync(storeKey, String(value));
      wroteSecure = true;
    } catch {
      wroteSecure = false;
    }
  }
  if (!wroteSecure && AsyncStorageModule?.setItem) {
    try {
      await AsyncStorageModule.setItem(`${ASYNC_PREFIX}${key}`, String(value));
    } catch {
      // Memory cache still holds the value
    }
  }
}

async function secureDelete(key) {
  const storeKey = `${SECURE_PREFIX}${key}`;
  if (SecureStoreModule?.deleteItemAsync) {
    try {
      await SecureStoreModule.deleteItemAsync(storeKey);
    } catch {
      // Ignore missing native module
    }
  }
  if (AsyncStorageModule?.removeItem) {
    try {
      await AsyncStorageModule.removeItem(`${ASYNC_PREFIX}${key}`);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export async function hydrateAuthStorage() {
  if (hydrated) return true;
  if (hydratePromise) return hydratePromise;

  hydratePromise = (async () => {
    try {
      await Promise.all(
        SESSION_STORAGE_KEYS.map(async (key) => {
          let val = null;
          if (SECURE_TOKEN_KEYS.has(key)) {
            val = await secureGet(key);
          } else if (AsyncStorageModule?.getItem) {
            try {
              val = await AsyncStorageModule.getItem(`${ASYNC_PREFIX}${key}`);
            } catch {
              val = null;
            }
          }
          if (val !== null && val !== undefined && val !== 'undefined' && val !== 'null') {
            memoryStore.set(key, val);
          }
        })
      );
    } finally {
      hydrated = true;
      hydratePromise = null;
    }
    return true;
  })();

  return hydratePromise;
}

export function getItemSync(key) {
  const val = memoryStore.get(key);
  if (val === undefined || val === null || val === 'undefined' || val === 'null') {
    return null;
  }
  return val;
}

export function setItemSync(key, value) {
  if (value === undefined || value === null) {
    removeItemSync(key);
    return;
  }
  const str = String(value);
  memoryStore.set(key, str);

  if (SECURE_TOKEN_KEYS.has(key)) {
    secureSet(key, str).catch(() => {});
  } else if (AsyncStorageModule?.setItem) {
    AsyncStorageModule.setItem(`${ASYNC_PREFIX}${key}`, str).catch(() => {});
  }
}

export function removeItemSync(key) {
  memoryStore.delete(key);
  if (SECURE_TOKEN_KEYS.has(key)) {
    secureDelete(key).catch(() => {});
  } else if (AsyncStorageModule?.removeItem) {
    AsyncStorageModule.removeItem(`${ASYNC_PREFIX}${key}`).catch(() => {});
  }
}

export async function setItemAsync(key, value) {
  if (value === undefined || value === null) {
    await removeItemAsync(key);
    return;
  }
  const str = String(value);
  memoryStore.set(key, str);
  if (SECURE_TOKEN_KEYS.has(key)) {
    await secureSet(key, str);
  } else if (AsyncStorageModule?.setItem) {
    try {
      await AsyncStorageModule.setItem(`${ASYNC_PREFIX}${key}`, str);
    } catch {
      // Memory fallback already updated
    }
  }
}

export async function getItemAsync(key) {
  await hydrateAuthStorage();
  return getItemSync(key);
}

export async function removeItemAsync(key) {
  memoryStore.delete(key);
  if (SECURE_TOKEN_KEYS.has(key)) {
    await secureDelete(key);
  } else if (AsyncStorageModule?.removeItem) {
    try {
      await AsyncStorageModule.removeItem(`${ASYNC_PREFIX}${key}`);
    } catch {
      // Ignore storage cleanup error
    }
  }
}

export function clearAllSessionSync({ includeTokens = true } = {}) {
  SESSION_STORAGE_KEYS.forEach((key) => {
    if (!includeTokens && (key === 'access_token' || key === 'refresh_token' || key === 'user')) {
      return;
    }
    removeItemSync(key);
  });
}

export async function clearAllSessionAsync({ includeTokens = true } = {}) {
  await Promise.all(
    SESSION_STORAGE_KEYS.map(async (key) => {
      if (!includeTokens && (key === 'access_token' || key === 'refresh_token' || key === 'user')) {
        return;
      }
      await removeItemAsync(key);
    })
  );
}

export const authStorage = {
  hydrate: hydrateAuthStorage,
  getItemSync,
  setItemSync,
  removeItemSync,
  getItemAsync,
  setItemAsync,
  removeItemAsync,
  clearAllSessionSync,
  clearAllSessionAsync,
};

export default authStorage;
