<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import AppIcon from './AppIcon.vue';
import { api } from '../api';
import { useMeta } from '../meta';
import { shrinkImage } from '../format';
import type { AiStatus, Kind, SearchQuery } from '../types';

defineProps<{ loading: boolean; active: boolean }>();
const emit = defineEmits<{ search: [query: SearchQuery]; clear: [] }>();

const meta = useMeta();
const text = ref('');
const image = ref<File | null>(null);
const preview = ref('');
const place = ref('');
const room = ref('');
// Search everything by default: a filter the user didn't notice would hide exact matches.
const kind = ref<Kind | ''>('');
const includeResolved = ref(false);
const fileInput = ref<HTMLInputElement>();
const dragging = ref(false);
const hint = ref('');

watch(image, (file) => {
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = file ? URL.createObjectURL(file) : '';
});

// ---- AI status (the model may still be loading right after the server starts) ----
const ai = ref<AiStatus | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
async function pollAi() {
  try {
    ai.value = await api.aiStatus();
  } catch {
    /* ignore */
  }
  if (ai.value?.state === 'loading' || ai.value?.state === 'idle') timer = setTimeout(pollAi, 4000);
}
onMounted(pollAi);
onBeforeUnmount(() => {
  clearTimeout(timer);
  if (preview.value) URL.revokeObjectURL(preview.value);
});
const aiReady = computed(() => ai.value?.state === 'ready');

async function setImage(file: File | undefined | null) {
  if (!file || !file.type.startsWith('image/')) return;
  image.value = await shrinkImage(file, 1024);
}

function onPick(e: Event) {
  const el = e.target as HTMLInputElement;
  setImage(el.files?.[0]);
  el.value = '';
}

function onPaste(e: ClipboardEvent) {
  const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
  if (file) {
    e.preventDefault();
    setImage(file);
  }
}

function onDrop(e: DragEvent) {
  dragging.value = false;
  setImage(e.dataTransfer?.files?.[0]);
}

const hasQuery = computed(() => Boolean(text.value.trim() || image.value || place.value || room.value.trim()));

// Bumped on every empty submit so the hint shakes again.
const hintKey = ref(0);

function submit() {
  if (!hasQuery.value) {
    hint.value = 'Прво опиши го предметот, додај фотографија или избери место.';
    hintKey.value++;
    return;
  }
  hint.value = '';
  emit('search', {
    text: text.value.trim(),
    image: image.value,
    place: place.value,
    room: room.value.trim(),
    kind: kind.value,
    includeResolved: includeResolved.value,
  });
}

function clear() {
  text.value = '';
  image.value = null;
  place.value = '';
  room.value = '';
  hint.value = '';
  emit('clear');
}
</script>

<template>
  <form
    class="search card"
    :class="{ dragging }"
    @submit.prevent="submit"
    @dragover.prevent="dragging = true"
    @dragleave.prevent="dragging = false"
    @drop.prevent="onDrop"
  >
    <div class="search-head">
      <h2><AppIcon name="sparkles" :size="20" /> Паметно пребарување</h2>
      <span class="ai-state" :class="ai?.state">
        <template v-if="aiReady"><span class="dot" /> AI е подготвена</template>
        <template v-else-if="ai?.state === 'loading' || ai?.state === 'idle'"><span class="spinner" /> AI се вчитува</template>
        <template v-else-if="ai">Само клучни зборови</template>
      </span>
    </div>
    <p class="muted small intro">
      Опиши го со зборови, додај фотографија, избери каде се случило, или сè заедно. Ги споредуваме фотографиите и описите за да ги
      најдеме најсличните објави.
    </p>

    <div class="query">
      <AppIcon name="search" class="query-icon" />
      <input
        v-model="text"
        class="query-input"
        type="search"
        placeholder="на пр. сино шише за вода со налепници"
        aria-label="Опиши го предметот"
        maxlength="300"
        @paste="onPaste"
      />
      <button
        type="button"
        class="btn btn-ghost btn-icon"
        title="Пребарај со фотографија"
        aria-label="Пребарај со фотографија"
        @click="fileInput?.click()"
      >
        <AppIcon name="camera" :size="20" />
      </button>
      <input ref="fileInput" type="file" accept="image/*" hidden @change="onPick" />
    </div>

    <Transition name="slide">
      <div v-if="preview" class="image-chip">
        <img :src="preview" alt="Фотографија за пребарување" />
        <div>
          <strong>Пребаруваш со оваа фотографија</strong>
          <div class="muted small">{{ aiReady ? 'Ќе бараме објави со слични фотографии.' : 'Пребарувањето со фотографија ќе работи штом AI се вчита.' }}</div>
        </div>
        <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="Отстрани фотографија" @click="image = null">
          <AppIcon name="x" />
        </button>
      </div>
    </Transition>

    <div class="filters">
      <label class="field">
        <span>Каде</span>
        <select v-model="place" class="select">
          <option value="">Било каде</option>
          <option v-for="p in meta.places" :key="p" :value="p">{{ p }}</option>
        </select>
      </label>
      <label class="field">
        <span>Училница</span>
        <input v-model="room" class="input" placeholder="пр. 204" maxlength="40" />
      </label>
      <div class="field">
        <span>Барај во</span>
        <div class="segmented" role="radiogroup" aria-label="Кои објави да се пребаруваат">
          <button type="button" :class="{ active: kind === 'found' }" @click="kind = 'found'">Најдени</button>
          <button type="button" :class="{ active: kind === 'lost' }" @click="kind = 'lost'">Изгубени</button>
          <button type="button" :class="{ active: kind === '' }" @click="kind = ''">Сите</button>
        </div>
      </div>
    </div>

    <div class="actions">
      <label class="check small muted">
        <input v-model="includeResolved" type="checkbox" />
        Вклучи и предмети што се веќе вратени
      </label>
      <div class="buttons">
        <button v-if="active" type="button" class="btn" @click="clear">Исчисти</button>
        <button type="submit" class="btn btn-primary" :disabled="loading">
          <span v-if="loading" class="spinner" />
          <AppIcon v-else name="search" />
          Пребарај
        </button>
      </div>
    </div>
    <p v-if="hint" :key="hintKey" class="hint-text small">{{ hint }}</p>
    <p class="muted small tip">Совет: фотографија можеш и да залепиш или да ја повлечеш тука.</p>
  </form>
</template>

<style scoped>
.search {
  display: flex;
  flex-direction: column;
  gap: 14px;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.search.dragging {
  border-color: var(--primary);
  background: var(--primary-soft);
}
.search-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.search-head h2 {
  margin: 0;
  color: var(--primary);
}
.intro {
  margin: -6px 0 0;
}
.ai-state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--muted);
}
.ai-state .spinner {
  width: 12px;
  height: 12px;
}
.ai-state .dot {
  position: relative;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--found);
  animation: pop 0.4s var(--ease-spring);
}
.ai-state .dot::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: var(--found);
  animation: pulse-ring 2s ease-out infinite;
}
.query {
  display: flex;
  align-items: center;
  gap: 6px;
  border: 1.5px solid var(--border);
  border-radius: 12px;
  padding: 3px 4px 3px 14px;
  background: var(--surface);
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}
.query:focus-within {
  border-color: var(--primary);
  box-shadow: 0 0 0 4px var(--primary-soft);
}
.query-icon {
  color: var(--muted);
  transition:
    color 0.2s,
    transform 0.3s var(--ease-spring);
}
.query:focus-within .query-icon {
  color: var(--primary);
  transform: scale(1.12);
}
.search.dragging .query-icon {
  animation: bounce 0.8s ease-in-out infinite;
}
.query-input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 17px;
  padding: 10px 0;
}
.image-chip {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 12px;
  background: var(--primary-soft);
}
.image-chip img {
  width: 56px;
  height: 56px;
  object-fit: cover;
  border-radius: 8px;
}
.image-chip > div {
  flex: 1;
  min-width: 0;
}
.filters {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.7fr) auto;
  gap: 12px;
  align-items: end;
}
@media (max-width: 720px) {
  .filters {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
  .filters > .field:last-child {
    grid-column: 1 / -1;
  }
}
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.buttons {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.hint-text {
  margin: -6px 0 0;
  color: var(--warn);
  animation: shake 0.4s ease-in-out;
}
@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  20%,
  60% {
    transform: translateX(-5px);
  }
  40%,
  80% {
    transform: translateX(5px);
  }
}
.tip {
  margin: -8px 0 0;
}
@media (hover: none) {
  .tip {
    display: none;
  }
}
</style>
