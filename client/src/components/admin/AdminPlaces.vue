<script setup lang="ts">
import { ref } from 'vue';
import AppIcon from '../AppIcon.vue';
import { useSaving } from '../../admin';

const props = defineProps<{ initial: string[]; save: (value: string[]) => Promise<void> }>();

// The server always adds this one at the end (OTHER_PLACE in server/config.js).
const OTHER = 'Друго';

let uid = 0;
const rows = ref(props.initial.filter((p) => p !== OTHER).map((name) => ({ uid: uid++, name })));
const { saving, error, saved, run } = useSaving();

function add() {
  rows.value.push({ uid: uid++, name: '' });
}
function remove(i: number) {
  rows.value.splice(i, 1);
}
function move(i: number, by: number) {
  const [row] = rows.value.splice(i, 1);
  rows.value.splice(i + by, 0, row!);
}
function submit() {
  run(() => props.save(rows.value.map((r) => r.name.trim()).filter(Boolean)));
}
</script>

<template>
  <section class="card stack">
    <div>
      <h2>Места</h2>
      <p class="muted small">„{{ OTHER }}“ е секогаш последно. Ако преименуваш место, старите објави го задржуваат старото име.</p>
    </div>

    <div v-for="(row, i) in rows" :key="row.uid" class="place-row">
      <input v-model="row.name" class="input" placeholder="пр. Библиотека" aria-label="Место" maxlength="80" />
      <button type="button" class="btn btn-sm btn-ghost" aria-label="Нагоре" :disabled="i === 0" @click="move(i, -1)">↑</button>
      <button type="button" class="btn btn-sm btn-ghost" aria-label="Надолу" :disabled="i === rows.length - 1" @click="move(i, 1)">↓</button>
      <button type="button" class="btn btn-sm btn-ghost btn-icon" aria-label="Избриши" @click="remove(i)">
        <AppIcon name="trash" :size="16" />
      </button>
    </div>

    <div class="row">
      <button type="button" class="btn btn-sm" @click="add"><AppIcon name="plus" :size="16" /> Додај место</button>
      <span class="spacer" />
      <span v-if="saved" class="muted small">Зачувано</span>
      <button type="button" class="btn btn-primary" :disabled="saving" @click="submit">{{ saving ? 'Се зачувува...' : 'Зачувај' }}</button>
    </div>
    <div v-if="error" class="alert alert-error">{{ error }}</div>
  </section>
</template>

<style scoped>
.place-row {
  display: flex;
  gap: 4px;
  align-items: center;
}
.place-row .input {
  flex: 1;
}
</style>
