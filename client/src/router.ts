import { createRouter, createWebHistory } from 'vue-router';
import HomeView from './views/HomeView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/new', name: 'new', component: () => import('./views/NewPostView.vue') },
    { path: '/posts/:id', name: 'post', component: () => import('./views/PostView.vue') },
    { path: '/posts/:id/manage', name: 'manage', component: () => import('./views/ManageView.vue') },
    { path: '/mine', name: 'mine', component: () => import('./views/MyPostsView.vue') },
    { path: '/alerts/off', name: 'alerts-off', component: () => import('./views/AlertsOffView.vue') },
    { path: '/admin', name: 'admin', component: () => import('./views/AdminView.vue') },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('./views/NotFoundView.vue') },
  ],
  scrollBehavior(to, from, saved) {
    if (to.path === from.path) return false;
    // Wait for the old page to fade out (App.vue page transition) before jumping.
    return new Promise((resolve) => setTimeout(() => resolve(saved ?? { top: 0 }), 130));
  },
});
