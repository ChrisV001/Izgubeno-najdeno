<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import AppIcon from '../components/AppIcon.vue';
import MatchList from '../components/MatchList.vue';
import PostForm from '../components/PostForm.vue';
import { api, ApiError } from '../api';
import { forgetPost, manageLink, rememberPost, tokenFor } from '../myPosts';
import { kindLabel, timeAgo } from '../format';
import { celebrate } from '../motion';
import type { Post, PostFormResult, ResponseMessage, Status } from '../types';

const route = useRoute();
const router = useRouter();
const postId = computed(() => Number(route.params.id));

const token = ref('');
const post = ref<Post | null>(null);
const responses = ref<ResponseMessage[]>([]);
const state = ref<'loading' | 'ready' | 'no-token' | 'invalid' | 'missing'>('loading');
const justCreated = ref(route.query.created === '1');
const matchesKey = ref(0);
const createdEl = ref<HTMLElement>();
const statusEl = ref<HTMLElement>();
let celebratedCreate = false;

async function load() {
  const fromLink = typeof route.query.token === 'string' ? route.query.token : '';
  token.value = fromLink || tokenFor(postId.value) || '';
  if (!token.value) {
    state.value = 'no-token';
    return;
  }
  state.value = 'loading';
  try {
    const res = await api.manage(postId.value, token.value);
    post.value = res.post;
    responses.value = res.responses;
    state.value = 'ready';
    rememberPost(res.post.id, { token: token.value, title: res.post.title, kind: res.post.kind });
    // Don't leave the secret token in the address bar or browser history.
    if (fromLink) router.replace({ path: route.path, query: { ...route.query, token: undefined } });
    if (justCreated.value && !celebratedCreate) {
      celebratedCreate = true;
      // Let the page fade in first.
      nextTick(() => setTimeout(() => celebrate(createdEl.value), 250));
    }
  } catch (err) {
    state.value = err instanceof ApiError && err.status === 403 ? 'invalid' : 'missing';
  }
}
watch(postId, load, { immediate: true });

const link = computed(() => (post.value ? manageLink(post.value.id, token.value) : ''));
const copied = ref(false);
async function copyLink() {
  try {
    await navigator.clipboard.writeText(link.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    window.prompt('Копирај ја твојата приватна врска:', link.value);
  }
}

// ---- Status ----
const isLost = computed(() => post.value?.kind === 'lost');
const note = ref('');
const confirming = ref<Status | null>(null);
const busy = ref(false);
const actionError = ref('');

async function setStatus(status: Status) {
  if (!post.value) return;
  busy.value = true;
  actionError.value = '';
  try {
    post.value = (await api.setStatus(post.value.id, token.value, status, note.value)).post;
    confirming.value = null;
    note.value = '';
    justCreated.value = false;
    if (status === 'resolved') nextTick(() => celebrate(statusEl.value));
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.message : 'Статусот не може да се промени.';
  } finally {
    busy.value = false;
  }
}

// ---- Edit ----
const editing = ref(false);
const saving = ref(false);
const editError = ref('');

async function saveEdit({ input, files, removedImageIds }: PostFormResult) {
  if (!post.value) return;
  saving.value = true;
  editError.value = '';
  const id = post.value.id;
  try {
    let updated = (await api.updatePost(id, token.value, input)).post;
    for (const imageId of removedImageIds) updated = (await api.deleteImage(id, token.value, imageId)).post;
    if (files.length) updated = (await api.addImages(id, token.value, files)).post;
    post.value = updated;
    rememberPost(id, { token: token.value, title: updated.title, kind: updated.kind });
    editing.value = false;
    matchesKey.value++;
  } catch (err) {
    editError.value = err instanceof ApiError ? err.message : 'Промените не може да се зачуваат.';
  } finally {
    saving.value = false;
  }
}

async function remove() {
  if (!post.value || !window.confirm('Да ја избришам објавата засекогаш? Ова не може да се врати.')) return;
  busy.value = true;
  try {
    await api.deletePost(post.value.id, token.value);
    forgetPost(post.value.id);
    router.push('/mine');
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.message : 'Објавата не може да се избрише.';
    busy.value = false;
  }
}

const resolveLabel = computed(() => (isLost.value ? 'Си го вратив' : 'Вратено на сопственикот'));
</script>

<template>
  <div class="container page stagger">
    <RouterLink to="/mine" class="back small"><AppIcon name="back" :size="16" /> Мои објави</RouterLink>

    <div v-if="state === 'loading'" class="skeleton" style="height: 300px" />

    <div v-else-if="state === 'no-token' || state === 'invalid'" class="card empty">
      <AppIcon name="shield" :size="32" />
      <p v-if="state === 'no-token'">За да управуваш со оваа објава, отвори ја приватната врска што ја доби кога ја објави.</p>
      <p v-else>Оваа приватна врска не важи за оваа објава.</p>
      <RouterLink :to="`/posts/${postId}`" class="btn btn-sm">Види ја објавата</RouterLink>
    </div>

    <div v-else-if="state === 'missing'" class="card empty">
      <AppIcon name="inbox" :size="32" />
      <p>Оваа објава повеќе не постои.</p>
      <button class="btn btn-sm" @click="forgetPost(postId); router.push('/mine')">Отстрани ја од моите објави</button>
    </div>

    <template v-else-if="post">
      <div v-if="justCreated" ref="createdEl" class="card created stack">
        <h2><AppIcon name="check" /> Објавата е објавена!</h2>
        <p>
          Зачувај ја оваа приватна врска. Само со неа можеш да ги читаш пораките и да го означиш предметот како
          {{ isLost ? 'пронајден' : 'вратен' }}, на пример од друг уред. Овој прелистувач ја памти за тебе.
        </p>
        <div class="link-box">
          <input class="input" :value="link" readonly @focus="($event.target as HTMLInputElement).select()" />
          <button class="btn btn-primary" @click="copyLink">
            <Transition name="pop" mode="out-in"><AppIcon :key="String(copied)" :name="copied ? 'check' : 'copy'" /></Transition>
            {{ copied ? 'Копирано' : 'Копирај' }}
          </button>
        </div>
      </div>

      <div class="head">
        <div class="head-title">
          <span class="badge" :class="isLost ? 'badge-lost' : 'badge-found'">{{ kindLabel(post.kind) }}</span>
          <h1>{{ post.title }}</h1>
        </div>
        <div class="row">
          <RouterLink :to="`/posts/${post.id}`" class="btn btn-sm"><AppIcon name="link" :size="15" /> Јавна страница</RouterLink>
          <button class="btn btn-sm" @click="editing = !editing">
            <AppIcon name="edit" :size="15" /> {{ editing ? 'Затвори уредување' : 'Уреди' }}
          </button>
          <button class="btn btn-sm btn-danger" :disabled="busy" @click="remove"><AppIcon name="trash" :size="15" /> Избриши</button>
        </div>
      </div>

      <div v-if="actionError" class="alert alert-error"><AppIcon name="info" /> {{ actionError }}</div>

      <PostForm
        v-if="editing"
        :key="post.updatedAt"
        mode="edit"
        :post="post"
        :submitting="saving"
        :error="editError"
        @submit="saveEdit"
        @cancel="editing = false"
      />

      <template v-else>
        <!-- Status -->
        <section ref="statusEl" class="card stack">
          <h2><AppIcon name="tag" /> Статус</h2>
          <template v-if="post.status === 'open'">
            <p class="muted">
              {{ isLost ? 'Сè уште се бара.' : 'Се чека сопственикот.' }} Кога предметот ќе се врати кај сопственикот, означи го, за другите
              да престанат да бараат.
            </p>
            <Transition name="slide" mode="out-in">
              <div v-if="confirming" class="stack confirm">
                <label class="field">
                  <span>{{ confirming === 'resolved' ? 'Додај белешка (незадолжително)' : 'Зошто ја затвораш? (незадолжително)' }}</span>
                  <input
                    v-model="note"
                    class="input"
                    maxlength="300"
                    :placeholder="
                      confirming === 'resolved'
                        ? isLost
                          ? 'на пр. Марко го најде во салата, благодарам!'
                          : 'на пр. Го зеде Ана од I-1'
                        : 'на пр. Го најдов дома'
                    "
                  />
                </label>
                <div class="row">
                  <button class="btn" @click="confirming = null">Откажи</button>
                  <button
                    class="btn"
                    :class="confirming === 'resolved' ? 'btn-found' : 'btn-primary'"
                    :disabled="busy"
                    @click="setStatus(confirming)"
                  >
                    <span v-if="busy" class="spinner" />
                    {{ confirming === 'resolved' ? resolveLabel : 'Затвори ја објавата' }}
                  </button>
                </div>
              </div>
              <div v-else class="row">
                <button class="btn btn-found" @click="confirming = 'resolved'"><AppIcon name="check" /> {{ resolveLabel }}</button>
                <button class="btn" @click="confirming = 'closed'">{{ isLost ? 'Престанав да барам' : 'Затвори без враќање' }}</button>
              </div>
            </Transition>
          </template>
          <template v-else>
            <div class="alert" :class="post.status === 'resolved' ? 'alert-success' : 'alert-warn'">
              <AppIcon :name="post.status === 'resolved' ? 'check' : 'info'" />
              <div>
                <strong>{{ post.status === 'resolved' ? (isLost ? 'Пронајдено!' : 'Вратено на сопственикот') : 'Затворено' }}</strong>
                <span v-if="post.resolvedAt" class="small"> · {{ timeAgo(post.resolvedAt) }}</span>
                <div v-if="post.resolutionNote" class="small">„{{ post.resolutionNote }}“</div>
              </div>
            </div>
            <div class="row">
              <button class="btn" :disabled="busy" @click="setStatus('open')">Отвори повторно</button>
            </div>
          </template>
        </section>

        <!-- Messages -->
        <section class="card stack stagger">
          <h2><AppIcon name="inbox" /> Пораки <span class="badge">{{ responses.length }}</span></h2>
          <p v-if="!responses.length" class="muted">
            Сè уште нема пораки. Кога некој {{ isLost ? 'ќе го најде твојот предмет' : 'ќе мисли дека предметот е негов' }}, пораката ќе се
            појави тука.
          </p>
          <article v-for="r in responses" :key="r.id" class="message">
            <div class="row">
              <strong>{{ r.name }}</strong>
              <span class="muted small">{{ timeAgo(r.createdAt) }}</span>
            </div>
            <p class="message-text">{{ r.message }}</p>
            <div v-if="post.verificationQuestion" class="answer small">
              <AppIcon name="shield" :size="14" />
              <span><span class="muted">{{ post.verificationQuestion }}</span> <strong>{{ r.verificationAnswer || 'Нема одговор' }}</strong></span>
            </div>
            <div class="reach small"><AppIcon name="message" :size="14" /> Контакт: <strong>{{ r.contact }}</strong></div>
          </article>
        </section>

        <section v-if="!justCreated" class="card stack">
          <h2><AppIcon name="link" /> Твојата приватна врска</h2>
          <p class="muted small">Секој што ја има оваа врска може да ја уреди или избрише објавата, затоа не ја споделувај.</p>
          <div class="link-box">
            <input class="input" :value="link" readonly @focus="($event.target as HTMLInputElement).select()" />
            <button class="btn" @click="copyLink">
              <Transition name="pop" mode="out-in"><AppIcon :key="String(copied)" :name="copied ? 'check' : 'copy'" /></Transition>
              {{ copied ? 'Копирано' : 'Копирај' }}
            </button>
          </div>
        </section>

        <MatchList v-if="post.status === 'open'" :post-id="post.id" :kind="post.kind" :refresh-key="matchesKey" />
      </template>
    </template>
  </div>
</template>

<style scoped>
.page {
  max-width: 860px;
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
.created {
  border-color: var(--found);
  background: var(--found-soft);
}
.created h2 {
  color: var(--found);
  margin: 0;
}
.created h2 .icon {
  animation: pop 0.6s var(--ease-spring) 0.25s backwards;
}
.created p {
  margin: 0;
}
.link-box {
  display: flex;
  gap: 8px;
}
.link-box .input {
  font-family: ui-monospace, monospace;
  font-size: 0.85rem;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}
.head-title {
  min-width: 0;
}
.head h1 {
  margin: 6px 0 0;
  word-break: break-word;
}
.card h2 {
  margin: 0;
}
.card > p {
  margin: 0;
}
.confirm {
  padding: 14px;
  border-radius: var(--radius-sm);
  background: var(--surface-2);
}
.message {
  padding: 14px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}
.message:hover {
  border-color: color-mix(in srgb, var(--primary) 40%, var(--border));
  box-shadow: var(--shadow);
}
.message-text {
  margin: 0;
  white-space: pre-line;
  word-break: break-word;
}
.answer,
.reach {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  word-break: break-word;
}
.answer .icon,
.reach .icon {
  margin-top: 3px;
}
.answer {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--primary-soft);
}
</style>
