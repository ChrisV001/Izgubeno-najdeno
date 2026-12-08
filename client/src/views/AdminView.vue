<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppIcon from '../components/AppIcon.vue';
import AdminPosts from '../components/admin/AdminPosts.vue';
import AdminCategories from '../components/admin/AdminCategories.vue';
import AdminPlaces from '../components/admin/AdminPlaces.vue';
import { api } from '../api';
import { adminCall, adminToken, useSaving } from '../admin';
import { patchMeta } from '../meta';
import type { AdminSettings, Meta } from '../types';

type Tab = 'posts' | 'categories' | 'places' | 'announcement';
const TABS: { id: Tab; label: string }[] = [
  { id: 'posts', label: 'Објави' },
  { id: 'categories', label: 'Категории' },
  { id: 'places', label: 'Места' },
  { id: 'announcement', label: 'Известување' },
];
const tab = ref<Tab>('posts');
const loggedIn = computed(() => !!adminToken.value);

// ---- Login ----
const password = ref('');
const loginError = ref('');
const loggingIn = ref(false);

async function logIn() {
  loggingIn.value = true;
  loginError.value = '';
  try {
    adminToken.value = (await api.adminLogin(password.value)).token;
    password.value = '';
  } catch (err) {
    loginError.value = (err as Error).message;
  } finally {
    loggingIn.value = false;
  }
}

function logOut() {
  adminToken.value = '';
}

// ---- Settings ----
const settings = ref<AdminSettings | null>(null);
const loadError = ref('');

async function loadSettings() {
  loadError.value = '';
  try {
    settings.value = await adminCall((t) => api.adminSettings(t));
  } catch (err) {
    loadError.value = (err as Error).message;
  }
}

watch(adminToken, (t) => (t ? loadSettings() : (settings.value = null)), { immediate: true });

/** Saves one setting and updates the rest of the site right away. */
async function save<K extends keyof AdminSettings>(key: K, value: AdminSettings[K]) {
  const res = await adminCall((t) => api.adminSaveSetting(t, key, value));
  settings.value = { ...settings.value!, [key]: res.value } as AdminSettings;
  patchMeta({ [key]: res.value } as Partial<Meta>);
}

// ---- Announcement ----
const announcement = ref('');
watch(settings, (s) => {
  if (s) announcement.value = s.announcement;
});
const { saving, error, saved, run } = useSaving();
</script>

<template>
  <div class="container page">
    <form v-if="!loggedIn" class="card stack login" @submit.prevent="logIn">
      <div class="row">
        <AppIcon name="shield" :size="22" />
        <h1>Админ панел</h1>
      </div>
      <label class="field">
        <span>Лозинка</span>
        <input v-model="password" type="password" class="input" autocomplete="current-password" required autofocus />
      </label>
      <div v-if="loginError" class="alert alert-error">{{ loginError }}</div>
      <button class="btn btn-primary" :disabled="loggingIn">{{ loggingIn ? 'Се најавувам...' : 'Најави се' }}</button>
    </form>

    <div v-else class="stack">
      <div class="row head">
        <h1>Админ панел</h1>
        <span class="spacer" />
        <button type="button" class="btn btn-sm btn-ghost" @click="logOut">Одјави се</button>
      </div>

      <div class="segmented" role="tablist">
        <button
          v-for="t in TABS"
          :key="t.id"
          type="button"
          role="tab"
          :aria-selected="tab === t.id"
          :class="{ active: tab === t.id }"
          @click="tab = t.id"
        >
          {{ t.label }}
        </button>
      </div>

      <div v-if="loadError" class="alert alert-error">{{ loadError }}</div>

      <AdminPosts v-if="tab === 'posts'" />
      <template v-else-if="settings">
        <AdminCategories v-if="tab === 'categories'" :initial="settings.categories" :save="(v) => save('categories', v)" />
        <AdminPlaces v-else-if="tab === 'places'" :initial="settings.places" :save="(v) => save('places', v)" />
        <section v-else class="card stack">
          <div>
            <h2>Известување</h2>
            <p class="muted small">Се прикажува најгоре на секоја страница. Остави празно за да го тргнеш.</p>
          </div>
          <textarea v-model="announcement" class="textarea" maxlength="300" placeholder="пр. Бирото е затворено до понеделник." />
          <div class="row">
            <span class="spacer" />
            <span v-if="saved" class="muted small">Зачувано</span>
            <button type="button" class="btn btn-primary" :disabled="saving" @click="run(() => save('announcement', announcement))">
              {{ saving ? 'Се зачувува...' : 'Зачувај' }}
            </button>
          </div>
          <div v-if="error" class="alert alert-error">{{ error }}</div>
        </section>
      </template>
      <div v-else-if="!loadError" class="spinner" />
    </div>
  </div>
</template>

<style scoped>
.page {
  max-width: 900px;
  padding-top: 28px;
}
.login {
  max-width: 380px;
  margin: 40px auto;
}
h1 {
  margin: 0;
}
</style>
