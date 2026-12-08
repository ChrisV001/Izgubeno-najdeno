<script setup lang="ts">
import { onActivated, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import AppIcon from '../components/AppIcon.vue';
import CountUp from '../components/CountUp.vue';
import PostCard from '../components/PostCard.vue';
import SearchPanel from '../components/SearchPanel.vue';
import { api, ApiError } from '../api';
import { useMeta } from '../meta';
import type { Kind, PostSummary, SearchQuery, SearchResult, Stats } from '../types';

const meta = useMeta();
const stats = ref<Stats | null>(null);

// ---- Browse ----
const tab = ref<Kind | ''>('');
const category = ref('');
const showResolved = ref(false);
const posts = ref<PostSummary[]>([]);
const total = ref(0);
const loadingPosts = ref(true);
const listError = ref('');

// mode 'refresh' reloads as many posts as are already shown, so returning to the page keeps the scroll position.
async function loadPosts(mode: 'reset' | 'append' | 'refresh' = 'reset') {
  const append = mode === 'append';
  loadingPosts.value = true;
  listError.value = '';
  try {
    const res = await api.listPosts({
      kind: tab.value,
      category: category.value,
      status: showResolved.value ? 'all' : 'open',
      offset: append ? posts.value.length : 0,
      limit: mode === 'refresh' ? Math.max(24, posts.value.length) : 24,
    });
    posts.value = append ? [...posts.value, ...res.items] : res.items;
    total.value = res.total;
  } catch (err) {
    listError.value = err instanceof ApiError ? err.message : 'Објавите не може да се вчитаат.';
  } finally {
    loadingPosts.value = false;
  }
}
watch([tab, category, showResolved], () => loadPosts());

// ---- Search ----
const searching = ref(false);
const searchActive = ref(false);
const results = ref<SearchResult[]>([]);
const searchError = ref('');
const searchNote = ref('');
const resultsEl = ref<HTMLElement>();

// Called right away for a repeated search, or after the results section has faded in for the first one.
function scrollToResults() {
  resultsEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function runSearch(q: SearchQuery) {
  searching.value = true;
  searchError.value = '';
  searchNote.value = '';
  try {
    const res = await api.search(q);
    const wasActive = searchActive.value;
    results.value = res.results;
    searchActive.value = true;
    if (!res.usedAi) searchNote.value = 'AI сè уште се вчитува, па овие резултати се само според клучни зборови и место.';
    if (wasActive) requestAnimationFrame(scrollToResults);
  } catch (err) {
    searchError.value = err instanceof ApiError ? err.message : 'Пребарувањето не успеа.';
  } finally {
    searching.value = false;
  }
}

function clearSearch() {
  searchActive.value = false;
  results.value = [];
  searchError.value = '';
}

async function loadStats() {
  stats.value = (await api.stats().catch(() => null)) ?? stats.value;
}

onMounted(() => {
  loadPosts();
  loadStats();
});
// App.vue keeps this page alive. Coming back from a post shows the same list, results and scroll
// position, and quietly picks up anything that changed in the meantime.
let activations = 0;
onActivated(() => {
  if (activations++ === 0) return;
  loadPosts('refresh');
  loadStats();
});
</script>

<template>
  <div class="home">
    <section class="hero">
      <div class="blob blob-a" aria-hidden="true" />
      <div class="blob blob-b" aria-hidden="true" />
      <div class="container hero-inner">
        <div class="hero-text">
          <h1 class="reveal">Изгуби нешто на училиште? <span class="accent">Ајде да го најдеме.</span></h1>
          <p class="lead muted reveal" style="--d: 80ms">
            Објави што изгуби или најде во училиштето. Пребарувај со зборови, фотографија или број на училница, а AI ќе ги најде
            најсличните објави.
          </p>
          <div class="hero-actions reveal" style="--d: 160ms">
            <RouterLink to="/new?kind=lost" class="btn btn-primary"><AppIcon name="search" /> Изгубив нешто</RouterLink>
            <RouterLink to="/new?kind=found" class="btn btn-found"><AppIcon name="heart" /> Најдов нешто</RouterLink>
          </div>
          <div v-if="stats" class="stats stagger">
            <div>
              <strong><CountUp :value="stats.openLost" /></strong><span>се бараат</span>
            </div>
            <div>
              <strong><CountUp :value="stats.openFound" /></strong><span>чекаат сопственик</span>
            </div>
            <div class="reunited">
              <strong><CountUp :value="stats.reunited" /></strong><span>вратени</span>
            </div>
          </div>
        </div>
        <SearchPanel
          class="hero-search reveal"
          style="--d: 120ms"
          :loading="searching"
          :active="searchActive"
          @search="runSearch"
          @clear="clearSearch"
        />
      </div>
    </section>

    <div class="container content">
      <div v-if="searchError" class="alert alert-error"><AppIcon name="info" /> {{ searchError }}</div>

      <Transition name="slide" mode="out-in" @after-enter="scrollToResults">
        <section v-if="searchActive" ref="resultsEl" class="stack results">
          <div class="row">
            <h2>Најслични објави</h2>
            <span class="muted small">{{ results.length }} {{ results.length === 1 ? 'резултат' : 'резултати' }}</span>
            <span class="spacer" />
            <button class="btn btn-sm" @click="clearSearch"><AppIcon name="x" :size="14" /> Назад кон сите објави</button>
          </div>
          <div v-if="searchNote" class="alert alert-warn"><AppIcon name="clock" /> {{ searchNote }}</div>
          <div v-if="results.length" class="post-grid">
            <PostCard v-for="(r, i) in results" :key="r.post.id" :post="r.post" :score="r.score" :reasons="r.reasons" :index="i" />
          </div>
          <div v-else class="card empty">
            <AppIcon name="search" :size="32" />
            <p>Сè уште нема ништо слично.</p>
            <p class="small">
              Обиди се со помалку зборови, друга фотографија или барај и во изгубени и во најдени. Можеш и да објавиш, а ние ќе ти покажеме
              слични објави кога ќе се појават.
            </p>
            <RouterLink to="/new" class="btn btn-primary btn-sm">Објави предмет</RouterLink>
          </div>
        </section>

        <section v-else class="stack">
          <div class="browse-head">
            <h2>Најнови објави</h2>
            <div class="segmented">
              <button :class="{ active: tab === '' }" @click="tab = ''">Сите</button>
              <button :class="{ active: tab === 'lost' }" @click="tab = 'lost'">Изгубени</button>
              <button :class="{ active: tab === 'found' }" @click="tab = 'found'">Најдени</button>
            </div>
            <span class="spacer" />
            <select v-model="category" class="select category" aria-label="Категорија">
              <option value="">Сите категории</option>
              <option v-for="c in meta.categories" :key="c.id" :value="c.id">{{ c.label }}</option>
            </select>
            <label class="check small muted">
              <input v-model="showResolved" type="checkbox" />
              Прикажи вратени
            </label>
          </div>

          <div v-if="listError" class="alert alert-error"><AppIcon name="info" /> {{ listError }}</div>

          <div v-if="loadingPosts && !posts.length" class="post-grid">
            <div v-for="n in 8" :key="n" class="skeleton" style="aspect-ratio: 4 / 4.6" />
          </div>
          <div v-else-if="posts.length" class="post-grid">
            <PostCard v-for="(p, i) in posts" :key="p.id" :post="p" :index="i" />
          </div>
          <div v-else-if="!listError" class="card empty">
            <AppIcon name="inbox" :size="32" />
            <p>Тука сè уште нема објави.</p>
            <RouterLink to="/new" class="btn btn-primary btn-sm">Објави прв</RouterLink>
          </div>

          <div v-if="posts.length < total" class="row" style="justify-content: center">
            <button class="btn" :disabled="loadingPosts" @click="loadPosts('append')">
              <span v-if="loadingPosts" class="spinner" />
              Вчитај уште
            </button>
          </div>
        </section>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
  padding: 36px 0 28px;
}
/* Two soft color blobs that drift slowly behind the hero. */
.blob {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  filter: blur(10px);
}
.blob-a {
  width: 780px;
  height: 460px;
  left: -220px;
  top: -260px;
  background: radial-gradient(closest-side, var(--primary-soft), transparent);
  animation: drift-a 16s ease-in-out infinite alternate;
}
.blob-b {
  width: 620px;
  height: 380px;
  right: -200px;
  top: -160px;
  background: radial-gradient(closest-side, var(--found-soft), transparent);
  animation: drift-b 20s ease-in-out infinite alternate;
}
@keyframes drift-a {
  to {
    transform: translate(140px, 70px) scale(1.15);
  }
}
@keyframes drift-b {
  to {
    transform: translate(-120px, 90px) scale(1.1);
  }
}
.hero-inner {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
  gap: 32px;
  align-items: start;
}
@media (max-width: 900px) {
  .hero-inner {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
}
.hero-text {
  padding-top: 12px;
}
.accent {
  color: var(--primary);
  /* An underline that draws itself in when the pointer is over the headline. */
  background: linear-gradient(currentColor, currentColor) left bottom / 0% 3px no-repeat;
  transition: background-size 0.5s var(--ease-out);
}
.hero-text h1:hover .accent {
  background-size: 100% 3px;
}
.lead {
  font-size: 1.08rem;
  max-width: 34em;
}
.hero-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin: 18px 0 24px;
}
.stats {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.stats div {
  display: flex;
  flex-direction: column;
  padding: 10px 16px;
  border-radius: 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  min-width: 110px;
  transition:
    transform 0.25s var(--ease-out),
    box-shadow 0.25s;
}
.stats div:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow);
}
.stats strong {
  font-size: 1.5rem;
  line-height: 1.1;
  transform-origin: left bottom;
  transition: transform 0.35s var(--ease-spring);
}
.stats div:hover strong {
  transform: scale(1.12);
}
.stats .reunited strong {
  color: var(--found);
}
.stats div > span {
  color: var(--muted);
  font-size: 0.82rem;
}
@media (max-width: 540px) {
  .stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .stats div {
    min-width: 0;
    padding: 10px 12px;
  }
}
.content {
  padding-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.results {
  scroll-margin-top: 80px;
}
.results h2,
.browse-head h2 {
  margin: 0;
}
.browse-head {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.category {
  width: auto;
  min-width: 170px;
}
.check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
@media (max-width: 540px) {
  .browse-head .spacer {
    display: none;
  }
  .category {
    flex: 1;
  }
}
</style>
