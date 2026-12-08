<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import AppIcon from '../AppIcon.vue';
import { api } from '../../api';
import { adminCall } from '../../admin';
import { kindLabel, timeAgo } from '../../format';
import type { AdminPostRow, Kind, Status } from '../../types';

const q = ref('');
const kind = ref<Kind | ''>('');
const status = ref<Status | 'all'>('all');
const items = ref<AdminPostRow[]>([]);
const total = ref(0);
const loading = ref(false);
const error = ref('');

// Only the newest request may update the list (typing fires several).
let latest = 0;

async function load(append = false) {
  const mine = ++latest;
  loading.value = true;
  error.value = '';
  try {
    const res = await adminCall((t) =>
      api.adminPosts(t, { q: q.value.trim(), kind: kind.value, status: status.value, offset: append ? items.value.length : 0 }),
    );
    if (mine !== latest) return;
    items.value = append ? [...items.value, ...res.items] : res.items;
    total.value = res.total;
  } catch (err) {
    if (mine === latest) error.value = (err as Error).message;
  } finally {
    if (mine === latest) loading.value = false;
  }
}

// Search while typing, once they pause for a moment.
let timer: ReturnType<typeof setTimeout> | undefined;
watch(q, () => {
  clearTimeout(timer);
  timer = setTimeout(() => load(), 300);
});
watch([kind, status], () => load());
onMounted(() => load());

async function setStatus(row: AdminPostRow, next: Status) {
  try {
    const { post } = await adminCall((t) => api.adminSetStatus(t, row.id, next));
    Object.assign(row, post);
  } catch (err) {
    error.value = (err as Error).message;
  }
}

async function remove(row: AdminPostRow) {
  if (!confirm(`Да се избрише „${row.title}“? Ова не може да се врати.`)) return;
  try {
    await adminCall((t) => api.adminDeletePost(t, row.id));
    items.value = items.value.filter((r) => r.id !== row.id);
    total.value--;
  } catch (err) {
    error.value = (err as Error).message;
  }
}
</script>

<template>
  <section class="stack">
    <div class="filters">
      <input v-model="q" class="input" type="search" placeholder="Наслов, опис, име или е-пошта" />
      <select v-model="kind" class="select">
        <option value="">Сите типови</option>
        <option value="lost">Изгубено</option>
        <option value="found">Најдено</option>
      </select>
      <select v-model="status" class="select">
        <option value="all">Сите статуси</option>
        <option value="open">Активни</option>
        <option value="resolved">Решени</option>
        <option value="closed">Затворени</option>
      </select>
    </div>

    <div v-if="error" class="alert alert-error">{{ error }}</div>
    <p class="muted small">{{ total }} објави</p>

    <div v-for="row in items" :key="row.id" class="card post-row">
      <div class="thumb">
        <img v-if="row.image" :src="row.image.thumbUrl" alt="" />
        <AppIcon v-else name="box" :size="22" />
      </div>
      <div class="info">
        <div class="row">
          <span class="badge" :class="row.kind === 'lost' ? 'badge-lost' : 'badge-found'">{{ kindLabel(row.kind) }}</span>
          <span class="muted small">#{{ row.id }} · {{ timeAgo(row.createdAt) }}</span>
        </div>
        <RouterLink :to="`/posts/${row.id}`" class="title" target="_blank">{{ row.title }}</RouterLink>
        <span class="muted small">
          {{ row.contactName }}<template v-if="row.contactEmail"> · {{ row.contactEmail }}</template>
        </span>
      </div>
      <select
        class="select status"
        :value="row.status"
        aria-label="Статус"
        @change="setStatus(row, ($event.target as HTMLSelectElement).value as Status)"
      >
        <option value="open">Активна</option>
        <option value="resolved">Решена</option>
        <option value="closed">Затворена</option>
      </select>
      <button type="button" class="btn btn-sm btn-danger btn-icon" aria-label="Избриши" title="Избриши" @click="remove(row)">
        <AppIcon name="trash" :size="16" />
      </button>
    </div>

    <div v-if="!loading && !items.length" class="card empty">
      <AppIcon name="inbox" :size="32" />
      <p>Нема објави.</p>
    </div>
    <button v-if="items.length < total" type="button" class="btn" :disabled="loading" @click="load(true)">Вчитај уште</button>
    <div v-if="loading" class="spinner" />
  </section>
</template>

<style scoped>
.filters {
  display: grid;
  grid-template-columns: 1fr 160px 160px;
  gap: 8px;
}
.post-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
}
.thumb {
  width: 52px;
  height: 52px;
  border-radius: 9px;
  overflow: hidden;
  background: var(--surface-2);
  display: grid;
  place-items: center;
  color: var(--muted);
  flex-shrink: 0;
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.title {
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.status {
  width: 140px;
  flex-shrink: 0;
}
@media (max-width: 640px) {
  .filters {
    grid-template-columns: 1fr;
  }
  .post-row {
    flex-wrap: wrap;
  }
}
</style>
