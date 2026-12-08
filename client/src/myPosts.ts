// Posts created in this browser, with their secret manage tokens.
// There are no accounts: the token is what proves you made the post.
import { reactive, watch } from 'vue';
import type { Kind } from './types';

export interface SavedPost {
  token: string;
  title: string;
  kind: Kind;
  savedAt: string;
}

const KEY = 'izgubeno-najdeno.my-posts';

function load(): Record<string, SavedPost> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

export const myPosts = reactive<Record<string, SavedPost>>(load());

watch(myPosts, (value) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Private mode or storage full: the manage link still works.
  }
});

export function rememberPost(id: number, info: Omit<SavedPost, 'savedAt'>) {
  myPosts[id] = { ...info, savedAt: new Date().toISOString() };
}

export const tokenFor = (id: number | string) => myPosts[String(id)]?.token;

export function forgetPost(id: number | string) {
  delete myPosts[String(id)];
}

export const manageLink = (id: number, token: string) => `${location.origin}/posts/${id}/manage?token=${encodeURIComponent(token)}`;
