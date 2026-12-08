import { ref, watch } from 'vue';
import { ApiError } from './api';

// sessionStorage: the login is forgotten when the tab is closed.
const KEY = 'admin-token';
export const adminToken = ref(sessionStorage.getItem(KEY) ?? '');
watch(adminToken, (t) => (t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY)));

/** Calls the API with the admin token. When the token has expired, logs out. */
export async function adminCall<T>(fn: (token: string) => Promise<T>): Promise<T> {
  try {
    return await fn(adminToken.value);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) adminToken.value = '';
    throw err;
  }
}

/** saving / error / saved state for a "Зачувај" button. */
export function useSaving() {
  const saving = ref(false);
  const error = ref('');
  const saved = ref(false);
  async function run(fn: () => Promise<unknown>) {
    saving.value = true;
    error.value = '';
    saved.value = false;
    try {
      await fn();
      saved.value = true;
    } catch (err) {
      error.value = (err as Error).message;
    } finally {
      saving.value = false;
    }
  }
  return { saving, error, saved, run };
}
