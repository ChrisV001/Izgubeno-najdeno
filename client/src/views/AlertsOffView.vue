<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import AppIcon from '../components/AppIcon.vue';
import { api, ApiError } from '../api';

// Opened from the "stop these emails" link in a match alert. Alerts are only
// switched off after a click, because mail scanners open every link in an email.
const route = useRoute();
const token = typeof route.query.token === 'string' ? route.query.token : '';
const state = ref<'ask' | 'busy' | 'done' | 'error'>(token ? 'ask' : 'error');
const title = ref('');
const error = ref(token ? '' : 'Во оваа врска недостасува дел. Отвори ја повторно од е-поштата.');

async function turnOff() {
  state.value = 'busy';
  try {
    title.value = (await api.alertsOff(token)).title;
    state.value = 'done';
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Не успеа. Обиди се повторно.';
    state.value = 'error';
  }
}
</script>

<template>
  <div class="container page">
    <div class="card empty stagger">
      <AppIcon :name="state === 'done' ? 'check' : state === 'error' ? 'info' : 'mail'" :size="32" />
      <template v-if="state === 'ask' || state === 'busy'">
        <h1>Да престанеме со пораките?</h1>
        <p>Повеќе нема да ти праќаме е-пошта кога ќе се појави објава слична на твојата. Објавата останува и можат да те контактираат.</p>
        <button class="btn btn-primary" :disabled="state === 'busy'" @click="turnOff">
          <span v-if="state === 'busy'" class="spinner" />
          Не праќај ми повеќе
        </button>
      </template>
      <template v-else-if="state === 'done'">
        <h1>Готово</h1>
        <p>Нема повеќе да добиваш пораки за слични објави на „{{ title }}“. Можеш повторно да ги вклучиш кога ја уредуваш објавата.</p>
        <RouterLink to="/" class="btn">Назад кон почетна</RouterLink>
      </template>
      <template v-else>
        <h1>Врската не работи</h1>
        <p>{{ error }}</p>
        <RouterLink to="/" class="btn">Назад кон почетна</RouterLink>
      </template>
    </div>
  </div>
</template>

<style scoped>
.page {
  max-width: 620px;
  padding-top: 48px;
}
.empty h1 {
  margin: 0;
}
</style>
