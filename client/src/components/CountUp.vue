<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { prefersReducedMotion } from '../motion';

// Shows a number that counts up to `value` (and animates again when it changes).
const props = withDefaults(defineProps<{ value: number; duration?: number }>(), { duration: 1000 });

const shown = ref(0);
let frame = 0;

watch(
  () => props.value,
  (to) => {
    cancelAnimationFrame(frame);
    if (prefersReducedMotion()) {
      shown.value = to;
      return;
    }
    const from = shown.value;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / props.duration);
      const eased = 1 - Math.pow(1 - t, 3);
      shown.value = Math.round(from + (to - from) * eased);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  },
  { immediate: true },
);
onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>

<template>
  <span class="count-up">{{ shown }}</span>
</template>

<style scoped>
.count-up {
  font-variant-numeric: tabular-nums;
}
</style>
