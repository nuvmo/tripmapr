<script setup lang="ts">
import type { RouteLocationNormalizedLoaded } from 'vue-router';
import ShareView from './views/ShareView.vue';
import { shareTargetFromQuery } from './lib/shareLinks';

/** On the home URL, `?share=…` shows that shared list instead of the dashboard. */
function shareTarget(route: RouteLocationNormalizedLoaded) {
  return route.name === 'dashboard' ? shareTargetFromQuery(route.query) : null;
}
</script>

<template>
  <!--
    Keep the map views alive while visiting a country's full-details page, so going
    back restores the open panel, selection, map zoom/pan and sidebar scroll rather
    than starting fresh. Each shared list gets its own cache key so different lists
    don't reuse one instance.
  -->
  <router-view v-slot="{ Component, route }">
    <KeepAlive :include="['Dashboard', 'ShareView']" :max="4">
      <component
        :is="ShareView"
        v-if="shareTarget(route)"
        :key="`share:${shareTarget(route)!.uid}:${shareTarget(route)!.listId ?? ''}`"
        :uid="shareTarget(route)!.uid"
        :list-id="shareTarget(route)!.listId"
      />
      <component :is="Component" v-else :key="String(route.name)" />
    </KeepAlive>
  </router-view>
</template>
