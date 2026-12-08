<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import AppIcon from './AppIcon.vue';
import type { PostImage } from '../types';
import { shrinkImage } from '../format';

// v-model holds the new File objects. `existing` are photos already uploaded (edit mode).
const files = defineModel<File[]>({ required: true });
const props = withDefaults(defineProps<{ max?: number; existing?: PostImage[] }>(), { max: 4, existing: () => [] });
const emit = defineEmits<{ removeExisting: [id: number] }>();

const input = ref<HTMLInputElement>();
const dragging = ref(false);
const busy = ref(false);
// One preview URL per File, kept while the file stays in the list, so each tile has a stable key
// and only added or removed photos animate.
const previewUrls = new Map<File, string>();
const previews = ref<{ key: string; src: string }[]>([]);

watch(
  files,
  (list) => {
    for (const [file, url] of previewUrls) {
      if (!list.includes(file)) {
        URL.revokeObjectURL(url);
        previewUrls.delete(file);
      }
    }
    previews.value = list.map((file) => {
      let src = previewUrls.get(file);
      if (!src) {
        src = URL.createObjectURL(file);
        previewUrls.set(file, src);
      }
      return { key: src, src };
    });
  },
  { immediate: true },
);
onBeforeUnmount(() => previewUrls.forEach((url) => URL.revokeObjectURL(url)));

const total = computed(() => props.existing.length + files.value.length);
const canAdd = computed(() => total.value < props.max);

async function add(list: FileList | File[] | null | undefined) {
  if (!list) return;
  const room = props.max - total.value;
  const picked = Array.from(list)
    .filter((f) => f.type.startsWith('image/'))
    .slice(0, room);
  if (!picked.length) return;
  busy.value = true;
  try {
    const shrunk = await Promise.all(picked.map((f) => shrinkImage(f)));
    files.value = [...files.value, ...shrunk];
  } finally {
    busy.value = false;
  }
}

function onPick(e: Event) {
  const el = e.target as HTMLInputElement;
  add(el.files);
  el.value = '';
}

function onDrop(e: DragEvent) {
  dragging.value = false;
  add(e.dataTransfer?.files);
}

function removeNew(index: number) {
  files.value = files.value.filter((_, i) => i !== index);
}
</script>

<template>
  <TransitionGroup
    tag="div"
    name="tile"
    class="picker"
    :class="{ dragging }"
    @dragover.prevent="dragging = true"
    @dragleave.prevent="dragging = false"
    @drop.prevent="onDrop"
  >
    <div v-for="img in existing" :key="`e${img.id}`" class="tile">
      <img :src="img.thumbUrl" alt="" />
      <button type="button" class="remove" aria-label="Отстрани фотографија" @click="emit('removeExisting', img.id)">
        <AppIcon name="x" :size="14" />
      </button>
    </div>
    <div v-for="(p, i) in previews" :key="p.key" class="tile">
      <img :src="p.src" alt="" />
      <button type="button" class="remove" aria-label="Отстрани фотографија" @click="removeNew(i)">
        <AppIcon name="x" :size="14" />
      </button>
    </div>
    <button v-if="canAdd" key="add" type="button" class="tile add" :disabled="busy" @click="input?.click()">
      <span v-if="busy" class="spinner" />
      <template v-else>
        <AppIcon name="camera" :size="24" />
        <span>{{ total ? 'Додај уште' : 'Додај фотографии' }}</span>
        <small>{{ total }}/{{ max }}</small>
      </template>
    </button>
    <input key="input" ref="input" type="file" accept="image/*" multiple hidden @change="onPick" />
  </TransitionGroup>
</template>

<style scoped>
.picker {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 10px;
  padding: 10px;
  border: 2px dashed var(--border);
  border-radius: var(--radius);
  transition:
    border-color 0.2s,
    background 0.2s;
}
.picker.dragging {
  border-color: var(--primary);
  background: var(--primary-soft);
}
.picker.dragging .add .icon {
  animation: bounce 0.8s ease-in-out infinite;
}
.tile-enter-active {
  transition:
    opacity 0.25s ease,
    transform 0.4s var(--ease-spring);
}
.tile-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
.tile-enter-from,
.tile-leave-to {
  opacity: 0;
  transform: scale(0.6);
}
.tile-move {
  transition: transform 0.3s var(--ease-out);
}
.tile {
  position: relative;
  aspect-ratio: 1;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--surface-2);
}
.tile img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.remove {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 0;
  display: grid;
  place-items: center;
  background: rgb(0 0 0 / 60%);
  color: #fff;
  cursor: pointer;
  transition:
    background 0.15s,
    transform 0.2s var(--ease-spring);
}
.remove:hover {
  background: var(--danger);
  transform: scale(1.12) rotate(90deg);
}
.add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border: 0;
  color: var(--primary);
  font: inherit;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  transition: background 0.2s;
}
.add:hover {
  background: var(--primary-soft);
}
.add .icon {
  transition: transform 0.3s var(--ease-spring);
}
.add:hover .icon {
  transform: scale(1.15) rotate(-8deg);
}
.add small {
  color: var(--muted);
  font-weight: 400;
}
</style>
