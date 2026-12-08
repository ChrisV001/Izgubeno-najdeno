<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import AppIcon from '../components/AppIcon.vue';
import { api, ApiError } from '../api';
import { forgetPost, myPosts } from '../myPosts';
import { kindLabel, timeAgo } from '../format';
import type { Kind, Post } from '../types';

interface Row {
  id: string;
  title: string;
  kind: Kind;
  post?: Post;
  messages?: number;
  problem?: string;
}

const rows = ref<Row[]>([]);
const loading = ref(true);
const ids = computed(() => Object.keys(myPosts).sort((a, b) => Number(b) - Number(a)));

onMounted(async () => {
  rows.value = await Promise.all(
    ids.value.map(async (id): Promise<Row> => {
      const saved = myPosts[id]!;
      try {
        const res = await api.manage(id, saved.token);
        return { id, title: res.post.title, kind: res.post.kind, post: res.post, messages: res.responses.length };
      } catch (err) {
        const problem = err instanceof ApiError && err.status === 404 ? 'Избришана' : 'Не може да се вчита';
        return { id, title: saved.title, kind: saved.kind, problem };
      }
    }),
  );
  loading.value = false;
});

function forget(id: string) {
  forgetPost(id);
  rows.value = rows.value.filter((r) => r.id !== id);
}

const statusText = (p: Post) =>
  p.status === 'open'
    ? p.kind === 'lost'
      ? 'Се бара'
      : 'Чека сопственик'
    : p.status === 'resolved'
      ? p.kind === 'lost'
        ? 'Пронајдено'
        : 'Вратено'
      : 'Затворено';
</script>

<template>
  <div class="container page">
    <h1>Мои објави</h1>
    <p class="muted">Објави што ги направи од овој прелистувач. На друг уред, отвори ја приватната врска што ја зачува при објавувањето.</p>

    <div v-if="loading && ids.length" class="stack">
      <div v-for="n in Math.min(ids.length, 3)" :key="n" class="skeleton" style="height: 88px" />
    </div>

    <div v-else-if="!rows.length" class="card empty">
      <AppIcon name="inbox" :size="32" />
      <p>Сè уште немаш објавено ништо од овој прелистувач.</p>
      <RouterLink to="/new" class="btn btn-primary btn-sm">Објави предмет</RouterLink>
    </div>

    <div v-else class="stack stagger">
      <component
        :is="row.post ? RouterLink : 'div'"
        v-for="row in rows"
        :key="row.id"
        :to="row.post ? `/posts/${row.id}/manage` : undefined"
        class="card mine"
      >
        <div class="thumb">
          <img v-if="row.post?.images[0]" :src="row.post.images[0].thumbUrl" alt="" />
          <AppIcon v-else name="box" :size="26" />
        </div>
        <div class="info">
          <div class="row">
            <span class="badge" :class="row.kind === 'lost' ? 'badge-lost' : 'badge-found'">{{ kindLabel(row.kind) }}</span>
            <span v-if="row.post" class="badge" :class="{ 'badge-resolved': row.post.status === 'resolved' }">{{ statusText(row.post) }}</span>
            <span v-if="row.problem" class="badge">{{ row.problem }}</span>
          </div>
          <strong class="title">{{ row.title }}</strong>
          <span v-if="row.post" class="muted small">Објавено {{ timeAgo(row.post.createdAt) }}</span>
        </div>
        <div v-if="row.post" class="messages" :class="{ has: row.messages }">
          <AppIcon name="message" :size="16" />
          {{ row.messages }}
        </div>
        <button v-else class="btn btn-sm" @click="forget(row.id)">Отстрани</button>
      </component>
    </div>
  </div>
</template>

<style scoped>
.page {
  max-width: 760px;
  padding-top: 28px;
}
.mine {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px;
  color: var(--text);
  text-decoration: none !important;
  transition:
    border-color 0.2s,
    transform 0.25s var(--ease-out),
    box-shadow 0.25s;
}
a.mine:hover {
  border-color: var(--primary);
  transform: translateX(4px);
  box-shadow: var(--shadow-lg);
}
.thumb img {
  transition: transform 0.4s var(--ease-out);
}
a.mine:hover .thumb img {
  transform: scale(1.08);
}
.messages.has {
  animation: pop 0.5s var(--ease-spring) 0.3s backwards;
}
.thumb {
  width: 64px;
  height: 64px;
  border-radius: 10px;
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
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.messages {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--muted);
  font-weight: 700;
  font-size: 0.85rem;
}
.messages.has {
  background: var(--primary);
  color: var(--on-primary);
}
</style>
