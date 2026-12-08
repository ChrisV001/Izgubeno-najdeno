<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import AppIcon from '../components/AppIcon.vue';
import MatchList from '../components/MatchList.vue';
import { api, ApiError } from '../api';
import { categoryLabel, useMeta } from '../meta';
import { formatDay, kindLabel, locationText, timeAgo } from '../format';
import { tokenFor } from '../myPosts';
import type { Post } from '../types';

useMeta();
const route = useRoute();
const post = ref<Post | null>(null);
const loadError = ref('');
const activeImage = ref(0);

async function load() {
  post.value = null;
  loadError.value = '';
  activeImage.value = 0;
  try {
    post.value = (await api.getPost(String(route.params.id))).post;
    document.title = `${kindLabel(post.value.kind)}: ${post.value.title} · Изгубено-Најдено`;
  } catch (err) {
    loadError.value = err instanceof ApiError && err.status === 404 ? 'Оваа објава не постои или е избришана.' : 'Објавата не може да се вчита.';
  }
}
watch(() => route.params.id, load, { immediate: true });

const isOwner = computed(() => Boolean(post.value && tokenFor(post.value.id)));
const isLost = computed(() => post.value?.kind === 'lost');
const contact = computed(() => post.value?.contact);
const phoneHref = computed(() => `tel:${(contact.value?.phone ?? '').replace(/[^\d+]/g, '')}`);
const statusBanner = computed(() => {
  const p = post.value;
  if (!p || p.status === 'open') return null;
  if (p.status === 'resolved') {
    return {
      cls: 'alert-success',
      icon: 'check',
      text: p.kind === 'lost' ? 'Добра вест: предметот е пронајден и е вратен кај сопственикот.' : 'Предметот е вратен кај сопственикот.',
    };
  }
  return { cls: 'alert-warn', icon: 'info', text: 'Објавата е затворена.' };
});

// ---- Hover zoom: with a mouse, the photo zooms in on the spot under the pointer ----
const zoomOrigin = ref('50% 50%');
const zooming = ref(false);
function onZoomMove(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return;
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  zoomOrigin.value = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
  zooming.value = true;
}

// ---- Send a message to the poster ----
const msg = reactive({ name: '', contact: '', message: '', verificationAnswer: '' });
const sending = ref(false);
const sent = ref(false);
const sendError = ref('');

async function send() {
  if (!post.value) return;
  sending.value = true;
  sendError.value = '';
  try {
    await api.respond(post.value.id, { ...msg });
    sent.value = true;
  } catch (err) {
    sendError.value = err instanceof ApiError ? err.message : 'Пораката не може да се испрати.';
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div class="container page">
    <RouterLink to="/" class="back small"><AppIcon name="back" :size="16" /> Сите објави</RouterLink>

    <div v-if="loadError" class="card empty">
      <AppIcon name="inbox" :size="32" />
      <p>{{ loadError }}</p>
      <RouterLink to="/" class="btn btn-sm">Кон почетна</RouterLink>
    </div>

    <div v-else-if="!post" class="layout">
      <div class="skeleton" style="aspect-ratio: 1" />
      <div class="skeleton" style="height: 320px" />
    </div>

    <template v-else>
      <div v-if="isOwner" class="alert alert-info owner">
        <AppIcon name="user" />
        <span>Ова е твоја објава.</span>
        <span class="spacer" />
        <RouterLink :to="`/posts/${post.id}/manage`" class="btn btn-sm btn-primary">Управувај</RouterLink>
      </div>

      <div v-if="statusBanner" class="alert" :class="statusBanner.cls">
        <AppIcon :name="statusBanner.icon" />
        <div>
          {{ statusBanner.text }}
          <div v-if="post.resolutionNote" class="small">"{{ post.resolutionNote }}"</div>
        </div>
      </div>

      <div class="layout">
        <div class="gallery">
          <div
            class="main-image"
            :class="{ zoomable: post.images[activeImage], zooming }"
            @pointermove="onZoomMove"
            @pointerleave="zooming = false"
          >
            <Transition name="fade" mode="out-in">
              <img
                v-if="post.images[activeImage]"
                :key="activeImage"
                :src="post.images[activeImage]?.url"
                :alt="post.title"
                :style="{ transformOrigin: zoomOrigin }"
              />
              <div v-else class="no-photo">
                <AppIcon name="image" :size="40" />
                <span>Нема фотографија</span>
              </div>
            </Transition>
          </div>
          <div v-if="post.images.length > 1" class="thumbs">
            <button
              v-for="(img, i) in post.images"
              :key="img.id"
              :class="{ active: i === activeImage }"
              :aria-label="`Фотографија ${i + 1}`"
              @click="activeImage = i"
            >
              <img :src="img.thumbUrl" alt="" />
            </button>
          </div>
        </div>

        <div class="info stack stagger">
          <div>
            <div class="row">
              <span class="badge" :class="isLost ? 'badge-lost' : 'badge-found'">{{ kindLabel(post.kind) }}</span>
              <span class="badge">{{ categoryLabel(post.category) }}</span>
            </div>
            <h1 class="title">{{ post.title }}</h1>
            <p class="muted small">Објавено {{ timeAgo(post.createdAt) }} · {{ post.contact.name }}</p>
          </div>

          <dl class="facts">
            <div v-if="post.place || post.room || post.locationDetails">
              <dt><AppIcon name="pin" :size="16" /> {{ isLost ? 'Изгубено во' : 'Најдено во' }}</dt>
              <dd>
                {{ locationText(post.place, post.room) || 'Не знам точно' }}
                <div v-if="post.locationDetails" class="muted small">{{ post.locationDetails }}</div>
              </dd>
            </div>
            <div v-if="post.happenedOn">
              <dt><AppIcon name="calendar" :size="16" /> Кога</dt>
              <dd>{{ formatDay(post.happenedOn) }}</dd>
            </div>
            <div v-if="!isLost && post.whereabouts">
              <dt><AppIcon name="box" :size="16" /> Сега е</dt>
              <dd>{{ post.whereabouts }}</dd>
            </div>
          </dl>

          <p v-if="post.description" class="description">{{ post.description }}</p>

          <section class="card contact stack">
            <h2><AppIcon name="message" /> {{ isLost ? 'Го виде? Јави се на сопственикот' : 'Твое е? Јави се на тој што го најде' }}</h2>
            <ul v-if="contact && (contact.email || contact.phone || contact.other)" class="contact-list">
              <li v-if="contact.email">
                <AppIcon name="mail" :size="16" /> <a :href="`mailto:${contact.email}?subject=${encodeURIComponent(post.title)}`">{{ contact.email }}</a>
              </li>
              <li v-if="contact.phone"><AppIcon name="phone" :size="16" /> <a :href="phoneHref">{{ contact.phone }}</a></li>
              <li v-if="contact.other"><AppIcon name="at" :size="16" /> {{ contact.other }}</li>
            </ul>

            <Transition v-if="post.status === 'open'" name="slide" mode="out-in">
              <div v-if="sent" class="alert alert-success">
                <AppIcon name="check" />
                <div>Пораката е испратена. {{ post.contact.name }} ќе ти се јави преку контактот што го остави.</div>
              </div>
              <form v-else class="stack" @submit.prevent="send">
                <p class="muted small">
                  {{ contact && (contact.email || contact.phone || contact.other) ? 'Или испрати порака тука:' : 'Испрати порака:' }}
                </p>
                <div class="grid-2">
                  <label class="field">
                    <span>Твоето име *</span>
                    <input v-model="msg.name" class="input" required maxlength="80" />
                  </label>
                  <label class="field">
                    <span>Како да те контактираат *</span>
                    <input v-model="msg.contact" class="input" required maxlength="160" placeholder="Е-пошта или телефон" />
                  </label>
                </div>
                <label class="field">
                  <span>Порака *</span>
                  <textarea
                    v-model="msg.message"
                    class="textarea"
                    required
                    maxlength="1500"
                    :placeholder="isLost ? 'Каде го виде? Дали е кај тебе?' : 'Зошто мислиш дека е твое? Опиши го.'"
                  />
                </label>
                <label v-if="post.verificationQuestion" class="field">
                  <span><AppIcon name="shield" :size="15" /> {{ post.verificationQuestion }}</span>
                  <input v-model="msg.verificationAnswer" class="input" maxlength="300" placeholder="Одговорот го гледа само тој што го најде" />
                </label>
                <div v-if="sendError" class="alert alert-error">{{ sendError }}</div>
                <button class="btn btn-primary" :disabled="sending">
                  <span v-if="sending" class="spinner" />
                  <AppIcon v-else name="message" />
                  {{ isLost ? 'Го најдов' : 'Мое е' }}
                </button>
              </form>
            </Transition>
          </section>
        </div>
      </div>

      <MatchList v-if="post.status === 'open'" class="matches" :post-id="post.id" :kind="post.kind" />
    </template>
  </div>
</template>

<style scoped>
.page {
  padding-top: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  align-self: flex-start;
}
.owner {
  align-items: center;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 28px;
  align-items: start;
}
@media (max-width: 820px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }
}
.gallery {
  position: sticky;
  top: 76px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
@media (max-width: 820px) {
  .gallery {
    position: static;
  }
  .main-image {
    aspect-ratio: 4 / 3;
  }
}
.main-image {
  border-radius: var(--radius);
  overflow: hidden;
  background: var(--surface-2);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  border: 1px solid var(--border);
}
.main-image img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  transition: transform 0.35s var(--ease-out);
}
.main-image.zoomable {
  cursor: zoom-in;
}
.main-image.zoomable.zooming img {
  transform: scale(1.9);
}
@media (prefers-reduced-motion: reduce) {
  .main-image.zoomable.zooming img {
    transform: none;
  }
}
.no-photo {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  color: var(--muted);
}
.thumbs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
}
.thumbs button {
  width: 68px;
  height: 68px;
  padding: 0;
  border-radius: 10px;
  overflow: hidden;
  border: 2px solid transparent;
  background: none;
  cursor: pointer;
  flex-shrink: 0;
  transition:
    border-color 0.2s,
    transform 0.2s var(--ease-out),
    opacity 0.2s;
  opacity: 0.7;
}
.thumbs button:hover {
  transform: translateY(-2px);
  opacity: 1;
}
.thumbs button.active {
  border-color: var(--primary);
  opacity: 1;
}
.thumbs img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.main-image > img {
  animation: zoom-in 0.5s var(--ease-out) backwards;
}
@keyframes zoom-in {
  from {
    opacity: 0;
    transform: scale(0.97);
  }
}
.contact-list li {
  transition: transform 0.2s var(--ease-out);
}
.contact-list li:hover {
  transform: translateX(3px);
}
.title {
  margin: 10px 0 4px;
  word-break: break-word;
}
.facts {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}
.facts > div {
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr);
  gap: 8px;
}
@media (max-width: 420px) {
  .facts > div {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
}
.facts dt {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  font-size: 0.9rem;
}
.facts dt .icon {
  transition:
    color 0.2s,
    transform 0.3s var(--ease-spring);
}
.facts > div:hover dt .icon {
  color: var(--primary);
  transform: scale(1.2) rotate(-8deg);
}
.facts dd {
  margin: 0;
  font-weight: 500;
}
.description {
  white-space: pre-line;
  word-break: break-word;
  margin: 0;
}
.contact h2 {
  margin: 0;
  font-size: 1.15rem;
}
.contact-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.contact-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  word-break: break-all;
}
.field > span .icon {
  vertical-align: -2px;
}
.matches {
  margin-top: 16px;
}
</style>
