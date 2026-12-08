<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, RouterView } from 'vue-router';
import AppIcon from './components/AppIcon.vue';
import { myPosts } from './myPosts';
import { useMeta } from './meta';

const myCount = computed(() => Object.keys(myPosts).length);
const meta = useMeta();
</script>

<template>
  <header class="topbar">
    <div class="container topbar-inner">
      <RouterLink to="/" class="brand" aria-label="Изгубено-Најдено, почетна">
        <span class="brand-mark"><AppIcon name="search" :size="18" /></span>
        <span class="brand-text">Изгубено<span class="brand-dot">·</span>Најдено</span>
      </RouterLink>
      <nav class="nav">
        <RouterLink to="/mine" class="nav-link" aria-label="Мои објави">
          <AppIcon name="user" :size="16" />
          <span>Мои објави</span>
          <Transition name="pop" mode="out-in">
            <span v-if="myCount" :key="myCount" class="count">{{ myCount }}</span>
          </Transition>
        </RouterLink>
        <RouterLink to="/new" class="btn btn-primary btn-sm">
          <AppIcon name="plus" :size="16" />
          <span>Објави</span>
        </RouterLink>
      </nav>
    </div>
  </header>

  <div v-if="meta.announcement" class="announcement">
    <div class="container">{{ meta.announcement }}</div>
  </div>

  <main>
    <!-- Pages fade between each other. The home page stays alive so going back keeps its list, results and scroll. -->
    <RouterView v-slot="{ Component, route }">
      <Transition name="page" mode="out-in">
        <KeepAlive include="HomeView">
          <component :is="Component" :key="route.path" />
        </KeepAlive>
      </Transition>
    </RouterView>
  </main>

  <footer class="footer container muted small">
    Изгубено-Најдено · училишно биро за изгубени предмети. Не објавувај туѓи лични податоци.
  </footer>
</template>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  background: color-mix(in srgb, var(--bg) 85%, transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border);
}
.topbar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 60px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--text);
  font-weight: 800;
  font-size: 1.1rem;
  text-decoration: none !important;
  min-width: 0;
}
.brand-mark {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: var(--primary);
  color: var(--on-primary);
  transition: transform 0.3s var(--ease-spring);
}
.brand:hover .brand-mark {
  animation: wiggle 0.6s ease-in-out;
}
.brand-dot {
  color: var(--primary);
  margin: 0 1px;
}
.nav {
  display: flex;
  align-items: center;
  gap: 6px;
}
.nav-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  color: var(--muted);
  font-weight: 600;
  font-size: 0.92rem;
  text-decoration: none !important;
  transition:
    background 0.18s,
    color 0.18s;
}
.nav-link:hover,
.nav-link.router-link-active {
  color: var(--text);
  background: var(--surface-2);
}
.count {
  background: var(--primary);
  color: var(--on-primary);
  border-radius: 999px;
  font-size: 0.72rem;
  padding: 0 6px;
  line-height: 1.5;
  display: inline-block;
}
.announcement {
  background: var(--primary-soft);
  color: var(--primary);
  font-weight: 600;
  font-size: 0.92rem;
  padding: 10px 0;
  text-align: center;
  white-space: pre-line;
}
main {
  min-height: calc(100vh - 140px);
}
.footer {
  padding: 32px 16px 40px;
  text-align: center;
}
@media (max-width: 480px) {
  .brand-text {
    font-size: 0.95rem;
  }
  .nav-link span:not(.count) {
    display: none;
  }
}
</style>
