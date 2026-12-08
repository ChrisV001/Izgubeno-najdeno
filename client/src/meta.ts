import { ref } from 'vue';
import { api } from './api';
import type { Meta } from './types';

// Categories and places come from the server (server/config.js), loaded once.
const meta = ref<Meta>({ categories: [], places: [], announcement: '', maxImages: 4, maxImageBytes: 12 * 1024 * 1024 });
let loading: Promise<void> | null = null;

export function useMeta() {
  if (!loading) {
    loading = api
      .meta()
      .then((m) => {
        meta.value = m;
      })
      .catch(() => {
        loading = null;
      });
  }
  return meta;
}

/** Lets the admin panel show its changes on the site right away, without a reload. */
export function patchMeta(changes: Partial<Meta>) {
  meta.value = { ...meta.value, ...changes };
}

export function categoryLabel(id: string) {
  return meta.value.categories.find((c) => c.id === id)?.label ?? 'Друго';
}
