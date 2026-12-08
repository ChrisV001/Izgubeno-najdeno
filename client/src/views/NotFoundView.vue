<script setup lang="ts">
import { RouterLink } from 'vue-router';
import AppIcon from '../components/AppIcon.vue';
</script>

<template>
  <div class="container" style="padding-top: 48px">
    <div class="card empty stagger">
      <AppIcon name="search" :size="36" class="looking" />
      <h1>Оваа страница се изгуби</h1>
      <p>Иронично, знаеме.</p>
      <RouterLink to="/" class="btn btn-primary">Назад кон почетна</RouterLink>
    </div>
  </div>
</template>

<style scoped>
/* The magnifying glass keeps looking around for the missing page. */
.empty .looking {
  opacity: 1;
  color: var(--primary);
  animation: look-around 3.2s ease-in-out 0.4s infinite;
}
@keyframes look-around {
  0%,
  100% {
    transform: translate(0, 0) rotate(0);
  }
  20% {
    transform: translate(-18px, -4px) rotate(-12deg);
  }
  40% {
    transform: translate(16px, -8px) rotate(10deg);
  }
  60% {
    transform: translate(8px, 6px) rotate(4deg);
  }
  80% {
    transform: translate(-10px, 2px) rotate(-6deg);
  }
}
</style>
