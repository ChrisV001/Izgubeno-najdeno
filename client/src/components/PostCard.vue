<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import AppIcon from './AppIcon.vue';
import type { PostSummary } from '../types';
import { categoryLabel } from '../meta';
import { kindLabel, locationText, matchLabel, timeAgo } from '../format';
import { prefersReducedMotion } from '../motion';

// `index` is the card's position in its grid. It staggers the entrance animation.
const props = defineProps<{ post: PostSummary; score?: number; reasons?: string[]; index?: number }>();

const delayStep = computed(() => Math.min((props.index ?? 0) % 24, 12));
const percent = computed(() => (props.score == null ? 0 : Math.round(props.score * 100)));
const statusText = computed(() => {
  if (props.post.status === 'resolved') return props.post.kind === 'lost' ? 'Пронајдено' : 'Вратено';
  if (props.post.status === 'closed') return 'Затворено';
  return '';
});

// With a mouse, the card tilts a little toward the pointer and a soft light follows it.
const MAX_TILT = 5; // degrees
function onPointerMove(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
  const el = e.currentTarget as HTMLElement;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width; // 0..1
  const y = (e.clientY - r.top) / r.height;
  el.style.setProperty('--mx', `${x * 100}%`);
  el.style.setProperty('--my', `${y * 100}%`);
  el.style.setProperty('--rx', `${(0.5 - y) * MAX_TILT}deg`);
  el.style.setProperty('--ry', `${(x - 0.5) * MAX_TILT}deg`);
}
function onPointerLeave(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement;
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
}
</script>

<template>
  <RouterLink
    :to="`/posts/${post.id}`"
    class="post-card"
    :class="{ inactive: post.status !== 'open' }"
    :style="{ '--i': delayStep }"
    @pointermove="onPointerMove"
    @pointerleave="onPointerLeave"
  >
    <span class="spotlight" aria-hidden="true" />
    <div class="thumb">
      <img v-if="post.image" :src="post.image.thumbUrl" :alt="post.title" loading="lazy" />
      <div v-else class="placeholder">
        <AppIcon name="box" :size="34" />
        <span>{{ categoryLabel(post.category) }}</span>
      </div>
      <div class="badges">
        <span class="badge" :class="post.kind === 'lost' ? 'badge-lost' : 'badge-found'">{{ kindLabel(post.kind) }}</span>
        <span v-if="statusText" class="badge badge-resolved"><AppIcon name="check" :size="12" />{{ statusText }}</span>
      </div>
      <span v-if="post.imageCount > 1" class="photo-count"><AppIcon name="image" :size="12" />{{ post.imageCount }}</span>
    </div>

    <div class="body">
      <h3 class="title">{{ post.title }}</h3>
      <div class="meta">
        <span v-if="post.place || post.room"><AppIcon name="pin" :size="13" />{{ locationText(post.place, post.room) }}</span>
        <span><AppIcon name="clock" :size="13" />{{ timeAgo(post.createdAt) }}</span>
      </div>

      <div v-if="score != null" class="match">
        <div class="match-head">
          <strong>{{ percent }}%</strong>
          <span>{{ matchLabel(score) }}</span>
        </div>
        <div class="meter"><div :style="{ width: `${percent}%` }" /></div>
        <div v-if="reasons?.length" class="reasons">
          <span v-for="r in reasons.slice(0, 3)" :key="r" class="chip">{{ r }}</span>
        </div>
      </div>
    </div>
  </RouterLink>
</template>

<style scoped>
.post-card {
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  color: var(--text);
  text-decoration: none !important;
  box-shadow: var(--shadow);
  transition:
    transform 0.25s var(--ease-out),
    box-shadow 0.25s,
    border-color 0.25s;
  min-width: 0;
  animation: rise 0.5s var(--ease-out) backwards;
  animation-delay: calc(var(--i, 0) * 45ms);
}
.post-card {
  position: relative;
}
.post-card:hover {
  transform: perspective(900px) translateY(-4px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
  box-shadow: var(--shadow-lg);
  border-color: color-mix(in srgb, var(--primary) 35%, var(--border));
}
.post-card:active {
  transform: perspective(900px) translateY(-1px) scale(0.99);
}
/* Soft light under the pointer. --mx/--my are set in onPointerMove. */
.spotlight {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  border-radius: inherit;
  background: radial-gradient(
    320px circle at var(--mx, 50%) var(--my, 0%),
    color-mix(in srgb, var(--primary) 14%, transparent),
    transparent 60%
  );
  opacity: 0;
  transition: opacity 0.3s;
}
.post-card:hover .spotlight {
  opacity: 1;
}
.title {
  transition: color 0.2s;
}
.post-card:hover .title {
  color: var(--primary);
}
.badges .badge {
  transition: transform 0.3s var(--ease-spring);
}
.post-card:hover .badges .badge:first-child {
  transform: translateY(-1px) scale(1.06);
}
.meta .icon {
  transition:
    color 0.2s,
    transform 0.3s var(--ease-spring);
}
.post-card:hover .meta .icon-pin {
  color: var(--lost);
  transform: translateY(-2px);
}
.post-card:hover .thumb img {
  transform: scale(1.06);
}
.post-card.inactive .thumb img {
  filter: grayscale(0.6);
  opacity: 0.8;
}
.thumb {
  position: relative;
  aspect-ratio: 4 / 3;
  background: var(--surface-2);
  overflow: hidden;
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition:
    transform 0.5s var(--ease-out),
    filter 0.3s,
    opacity 0.3s;
  animation: fade-in 0.4s ease backwards;
}
.post-card:hover .placeholder .icon {
  animation: wiggle 0.6s ease-in-out;
}
.placeholder {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--muted);
  font-size: 0.8rem;
  opacity: 0.8;
}
.badges {
  position: absolute;
  top: 8px;
  left: 8px;
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.badges .badge {
  box-shadow: 0 1px 4px rgb(0 0 0 / 15%);
}
.photo-count {
  position: absolute;
  bottom: 8px;
  right: 8px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 7px;
  font-size: 0.75rem;
  border-radius: 999px;
  background: rgb(0 0 0 / 55%);
  color: #fff;
}
.body {
  padding: 12px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}
.title {
  margin: 0;
  font-size: 1rem;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  color: var(--muted);
  font-size: 0.82rem;
}
.meta span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.match {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px dashed var(--border);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.match-head {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 0.85rem;
  color: var(--muted);
}
.match-head strong {
  color: var(--primary);
  font-size: 1.05rem;
}
.meter {
  height: 5px;
  border-radius: 999px;
  background: var(--surface-2);
  overflow: hidden;
}
.meter div {
  height: 100%;
  background: linear-gradient(90deg, color-mix(in srgb, var(--primary) 60%, var(--found)), var(--primary));
  border-radius: inherit;
  transform-origin: left;
  animation: grow-x 0.9s var(--ease-out) backwards;
  animation-delay: calc(var(--i, 0) * 45ms + 250ms);
}
.reasons {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
@media (max-width: 540px) {
  .body {
    padding: 10px;
  }
  .title {
    font-size: 0.92rem;
  }
  .reasons {
    display: none;
  }
}
</style>
