<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import AppIcon from './AppIcon.vue';
import PhotoPicker from './PhotoPicker.vue';
import { useMeta } from '../meta';
import { todayIso } from '../format';
import type { Kind, Post, PostFormResult, PostInput } from '../types';

const props = defineProps<{
  mode: 'create' | 'edit';
  initialKind?: Kind;
  post?: Post;
  submitting: boolean;
  error: string;
}>();
const emit = defineEmits<{ submit: [result: PostFormResult]; cancel: [] }>();

const meta = useMeta();
const p = props.post;
const kind = ref<Kind>(p?.kind ?? props.initialKind ?? 'lost');
const form = reactive<PostInput>({
  title: p?.title ?? '',
  description: p?.description ?? '',
  category: p?.category ?? '',
  place: p?.place ?? '',
  room: p?.room ?? '',
  locationDetails: p?.locationDetails ?? '',
  happenedOn: p?.happenedOn ?? todayIso(),
  whereabouts: p?.whereabouts ?? '',
  contactName: p?.contact.name ?? '',
  contactEmail: p?.contact.email ?? '',
  contactPhone: p?.contact.phone ?? '',
  contactOther: p?.contact.other ?? '',
  verificationQuestion: p?.verificationQuestion ?? '',
  alertsEnabled: p?.alertsEnabled ?? true,
});
const files = ref<File[]>([]);
const removedImageIds = ref<number[]>([]);
const existingImages = computed(() => (p?.images ?? []).filter((img) => !removedImageIds.value.includes(img.id)));

const isLost = computed(() => kind.value === 'lost');
const hasPublicContact = computed(() => Boolean(form.contactEmail || form.contactPhone || form.contactOther));
const categoryHint = computed(() => meta.value.categories.find((c) => c.id === form.category)?.hint);

function submit() {
  emit('submit', {
    kind: kind.value,
    input: { ...form, category: form.category || 'other' },
    files: files.value,
    removedImageIds: removedImageIds.value,
  });
}
</script>

<template>
  <form class="stack stagger" @submit.prevent="submit">
    <section v-if="mode === 'create'" class="card">
      <h2>Што се случи?</h2>
      <div class="kind-picker">
        <button type="button" class="kind lost" :class="{ active: kind === 'lost' }" @click="kind = 'lost'">
          <AppIcon name="search" :size="26" />
          <strong>Изгубив нешто</strong>
          <span>Кажи им на другите што да бараат</span>
        </button>
        <button type="button" class="kind found" :class="{ active: kind === 'found' }" @click="kind = 'found'">
          <AppIcon name="heart" :size="26" />
          <strong>Најдов нешто</strong>
          <span>Помогни предметот да се врати кај сопственикот</span>
        </button>
      </div>
    </section>

    <section class="card stack">
      <h2><AppIcon name="tag" /> Предметот</h2>
      <label class="field">
        <span>Наслов *</span>
        <input
          v-model="form.title"
          class="input"
          required
          maxlength="100"
          :placeholder="isLost ? 'на пр. Црн ранец Jansport' : 'на пр. Сино шише за вода со налепници'"
        />
      </label>
      <label class="field">
        <span>Категорија</span>
        <select v-model="form.category" class="select">
          <option value="">Избери категорија</option>
          <option v-for="c in meta.categories" :key="c.id" :value="c.id">{{ c.label }}</option>
        </select>
        <span v-if="categoryHint" class="hint">{{ categoryHint }}</span>
      </label>
      <label class="field">
        <span>Опис</span>
        <textarea
          v-model="form.description"
          class="textarea"
          maxlength="2000"
          :placeholder="
            isLost
              ? 'Боја, марка, големина, налепници, што имаше внатре...'
              : 'Опиши го, но задржи еден детал во тајност за да провериш кој е вистинскиот сопственик.'
          "
        />
      </label>
      <div class="field">
        <span>Фотографии <span class="hint">до {{ meta.maxImages }}. Со фотографии AI пребарувањето работи многу подобро.</span></span>
        <PhotoPicker
          v-model="files"
          :max="meta.maxImages"
          :existing="existingImages"
          @remove-existing="(id) => removedImageIds.push(id)"
        />
        <span v-if="isLost" class="hint">Немаш фотографија од изгубениот предмет? Помага и фотографија од сличен предмет од интернет.</span>
      </div>
    </section>

    <section class="card stack">
      <h2><AppIcon name="pin" /> Каде и кога</h2>
      <div class="grid-2">
        <label class="field">
          <span>Место</span>
          <select v-model="form.place" class="select">
            <option value="">Не знам точно</option>
            <option v-for="pl in meta.places" :key="pl" :value="pl">{{ pl }}</option>
          </select>
        </label>
        <label class="field">
          <span>Училница / просторија</span>
          <input v-model="form.room" class="input" maxlength="40" placeholder="на пр. 204" />
        </label>
      </div>
      <label class="field">
        <span>Повеќе за локацијата</span>
        <input
          v-model="form.locationDetails"
          class="input"
          maxlength="300"
          :placeholder="isLost ? 'на пр. под клупата до прозорецот, на часот по математика' : 'на пр. на клупата до вратата'"
        />
      </label>
      <div class="grid-2">
        <label class="field">
          <span>{{ isLost ? 'Кога го изгуби?' : 'Кога го најде?' }}</span>
          <input v-model="form.happenedOn" class="input" type="date" :max="todayIso()" />
        </label>
        <label v-if="!isLost" class="field">
          <span>Каде е сега?</span>
          <input v-model="form.whereabouts" class="input" maxlength="200" placeholder="на пр. кај мене, или на рецепција" />
        </label>
      </div>
    </section>

    <section class="card stack">
      <h2><AppIcon name="message" /> Како можат да те контактираат?</h2>
      <div class="alert alert-info">
        <AppIcon name="info" />
        <div>
          Сè освен името е незадолжително и се гледа јавно. Секој може да ти испрати и порака преку страницата, а пораките ги читаш на
          твојата приватна страница за управување.
        </div>
      </div>
      <div class="grid-2">
        <label class="field">
          <span>Твоето име *</span>
          <input v-model="form.contactName" class="input" required maxlength="80" placeholder="на пр. Ана, II-3" />
        </label>
        <label class="field">
          <span>Е-пошта</span>
          <input v-model="form.contactEmail" class="input" type="email" maxlength="120" placeholder="ime@primer.com" />
        </label>
        <label class="field">
          <span>Телефон</span>
          <input v-model="form.contactPhone" class="input" type="tel" maxlength="40" placeholder="07x xxx xxx" />
        </label>
        <label class="field">
          <span>Друго</span>
          <input v-model="form.contactOther" class="input" maxlength="120" placeholder="Instagram, Discord или „најди ме во III-2“" />
        </label>
      </div>
      <p v-if="!hasPublicContact" class="muted small">Немаш внесено јавен контакт, па ќе можат да те контактираат само преку пораки на страницата.</p>

      <label class="check" :class="{ disabled: !form.contactEmail }">
        <input v-model="form.alertsEnabled" type="checkbox" :disabled="!form.contactEmail" />
        <span>
          <AppIcon name="mail" :size="15" /> Испрати ми е-пошта кога некој ќе објави {{ isLost ? 'најден' : 'изгубен' }} предмет што личи на
          овој
          <span v-if="!form.contactEmail" class="hint">(внеси е-пошта погоре)</span>
        </span>
      </label>

      <label v-if="!isLost" class="field">
        <span><AppIcon name="shield" :size="15" /> Прашање за сопственост</span>
        <input
          v-model="form.verificationQuestion"
          class="input"
          maxlength="200"
          placeholder="на пр. Каква налепница има одзади? Која слика е на заклучениот екран?"
        />
        <span class="hint">Незадолжително. Секој што ќе каже дека е негово мора да одговори, а одговорите ги гледаш само ти.</span>
      </label>
    </section>

    <div v-if="error" class="alert alert-error"><AppIcon name="info" /> {{ error }}</div>

    <div class="row">
      <button v-if="mode === 'edit'" type="button" class="btn" @click="emit('cancel')">Откажи</button>
      <span class="spacer" />
      <button type="submit" class="btn btn-primary" :disabled="submitting">
        <span v-if="submitting" class="spinner" />
        <AppIcon v-else :name="mode === 'create' ? 'upload' : 'check'" />
        {{ mode === 'create' ? 'Објави' : 'Зачувај промени' }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.kind-picker {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
@media (max-width: 520px) {
  .kind-picker {
    grid-template-columns: 1fr;
  }
}
.kind {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 16px;
  border-radius: var(--radius);
  border: 2px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.2s,
    background 0.2s,
    transform 0.25s var(--ease-out),
    box-shadow 0.25s;
}
.kind:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow);
}
.kind:active {
  transform: scale(0.98);
}
.kind.active .icon {
  animation: bounce 0.5s var(--ease-out);
}
.kind span {
  color: var(--muted);
  font-size: 0.88rem;
}
.kind .icon {
  margin-bottom: 4px;
}
.kind.lost .icon {
  color: var(--lost);
}
.kind.found .icon {
  color: var(--found);
}
.kind.lost.active {
  border-color: var(--lost);
  background: var(--lost-soft);
}
.kind.found.active {
  border-color: var(--found);
  background: var(--found-soft);
}
.field > span .icon,
.check .icon {
  vertical-align: -2px;
}
.check {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  cursor: pointer;
}
.check input {
  margin-top: 4px;
}
.check.disabled {
  color: var(--muted);
  cursor: default;
}
</style>
