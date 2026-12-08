<script setup lang="ts">
import { ref } from 'vue';
import AppIcon from '../AppIcon.vue';
import { useSaving } from '../../admin';
import type { Category } from '../../types';

const props = defineProps<{ initial: Category[]; save: (value: Category[]) => Promise<void> }>();

// uid: a stable :key while rows move around. isNew: only new rows can set their code.
interface Row {
  uid: number;
  id: string;
  label: string;
  hint: string;
  isNew: boolean;
}
let uid = 0;
const rows = ref<Row[]>(props.initial.map((c) => ({ uid: uid++, id: c.id, label: c.label, hint: c.hint ?? '', isNew: false })));
const { saving, error, saved, run } = useSaving();

function add() {
  rows.value.push({ uid: uid++, id: '', label: '', hint: '', isNew: true });
}
function remove(i: number) {
  rows.value.splice(i, 1);
}
function move(i: number, by: number) {
  const [row] = rows.value.splice(i, 1);
  rows.value.splice(i + by, 0, row!);
}

function submit() {
  run(async () => {
    await props.save(rows.value.map((r) => ({ id: r.id.trim(), label: r.label.trim(), hint: r.hint.trim() })));
    for (const r of rows.value) r.isNew = false;
  });
}
</script>

<template>
  <section class="card stack">
    <div>
      <h2>Категории</h2>
      <p class="muted small">
        Кодот се зачувува во базата и не може да се смени подоцна (мали латински букви, пр. <code>umbrellas</code>). Ако избришеш
        категорија, нејзините објави се префрлаат во „Друго“.
      </p>
    </div>

    <div v-for="(row, i) in rows" :key="row.uid" class="cat-row">
      <input v-model="row.id" class="input" placeholder="код" aria-label="Код" :disabled="!row.isNew" />
      <input v-model="row.label" class="input" placeholder="Име" aria-label="Име" />
      <input v-model="row.hint" class="input" placeholder="Примери (по избор)" aria-label="Примери" />
      <div class="actions">
        <button type="button" class="btn btn-sm btn-ghost" aria-label="Нагоре" :disabled="i === 0" @click="move(i, -1)">↑</button>
        <button type="button" class="btn btn-sm btn-ghost" aria-label="Надолу" :disabled="i === rows.length - 1" @click="move(i, 1)">↓</button>
        <button
          type="button"
          class="btn btn-sm btn-ghost btn-icon"
          aria-label="Избриши"
          :disabled="row.id === 'other' && !row.isNew"
          @click="remove(i)"
        >
          <AppIcon name="trash" :size="16" />
        </button>
      </div>
    </div>

    <div class="row">
      <button type="button" class="btn btn-sm" @click="add"><AppIcon name="plus" :size="16" /> Додај категорија</button>
      <span class="spacer" />
      <span v-if="saved" class="muted small">Зачувано</span>
      <button type="button" class="btn btn-primary" :disabled="saving" @click="submit">{{ saving ? 'Се зачувува...' : 'Зачувај' }}</button>
    </div>
    <div v-if="error" class="alert alert-error">{{ error }}</div>
  </section>
</template>

<style scoped>
.cat-row {
  display: grid;
  grid-template-columns: 130px 1fr 1.4fr auto;
  gap: 8px;
  align-items: center;
}
.actions {
  display: flex;
  gap: 2px;
}
@media (max-width: 640px) {
  .cat-row {
    grid-template-columns: 1fr;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--border);
  }
}
</style>
