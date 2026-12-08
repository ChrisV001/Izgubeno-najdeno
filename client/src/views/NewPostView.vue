<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PostForm from '../components/PostForm.vue';
import { api, ApiError } from '../api';
import { rememberPost } from '../myPosts';
import type { Kind, PostFormResult } from '../types';

const route = useRoute();
const router = useRouter();
const initialKind = computed<Kind>(() => (route.query.kind === 'found' ? 'found' : 'lost'));
const submitting = ref(false);
const error = ref('');

async function create({ kind, input, files }: PostFormResult) {
  submitting.value = true;
  error.value = '';
  try {
    const { post, manageToken } = await api.createPost(kind, input, files);
    rememberPost(post.id, { token: manageToken, title: post.title, kind: post.kind });
    router.push({ path: `/posts/${post.id}/manage`, query: { created: '1' } });
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Објавувањето не успеа.';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="container page">
    <h1>Објави предмет</h1>
    <p class="muted">Трае една минута. Колку повеќе детали и фотографии додадеш, толку полесно ќе се најде.</p>
    <PostForm :key="initialKind" mode="create" :initial-kind="initialKind" :submitting="submitting" :error="error" @submit="create" />
  </div>
</template>

<style scoped>
.page {
  max-width: 760px;
  padding-top: 28px;
}
</style>
