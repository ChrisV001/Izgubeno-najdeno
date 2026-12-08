<script setup lang="ts">
import { ref, watch } from 'vue';
import AppIcon from './AppIcon.vue';
import PostCard from './PostCard.vue';
import { api } from '../api';
import type { Kind, SearchResult } from '../types';

// "Possible matches": open posts of the opposite kind that the AI thinks look like this one.
const props = defineProps<{ postId: number; kind: Kind; refreshKey?: number }>();

const results = ref<SearchResult[]>([]);
const loading = ref(true);
const failed = ref(false);

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    results.value = (await api.matches(props.postId)).results;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}
watch(() => [props.postId, props.refreshKey], load, { immediate: true });
</script>

<template>
  <section class="stack">
    <div>
      <h2><AppIcon name="sparkles" class="sparkle" /> {{ kind === 'lost' ? 'Најдени предмети што можеби се твои' : 'Изгубени предмети што можеби се ова' }}</h2>
      <p class="muted small">Избрани со споредување на фотографии, описи и места. Прикажани се само активни објави.</p>
    </div>
    <div v-if="loading" class="post-grid">
      <div v-for="n in 3" :key="n" class="skeleton" style="aspect-ratio: 4 / 5" />
    </div>
    <div v-else-if="failed" class="alert alert-error">Сличните објави не може да се вчитаат.</div>
    <div v-else-if="!results.length" class="card empty">
      <AppIcon name="inbox" :size="32" />
      <div>Сè уште нема слични објави. Новите објави се споредуваат автоматски, па провери повторно подоцна.</div>
    </div>
    <div v-else class="post-grid">
      <PostCard v-for="(r, i) in results" :key="r.post.id" :post="r.post" :score="r.score" :reasons="r.reasons" :index="i" />
    </div>
  </section>
</template>

<style scoped>
.sparkle {
  color: var(--primary);
  animation: twinkle 2.4s ease-in-out infinite;
}
@keyframes twinkle {
  0%,
  100% {
    transform: scale(1) rotate(0);
    opacity: 1;
  }
  50% {
    transform: scale(1.18) rotate(12deg);
    opacity: 0.75;
  }
}
</style>
