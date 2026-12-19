<script setup lang="ts"></script>

<template>
  <!--
    Keep the map views alive while visiting a country's full-details page, so going
    back restores the open panel, selection, map zoom/pan and sidebar scroll rather
    than starting fresh. Share pages are keyed by path so different shared lists
    don't reuse one cached instance.
  -->
  <router-view v-slot="{ Component, route }">
    <KeepAlive :include="['Dashboard', 'ShareView']" :max="4">
      <component :is="Component" :key="route.name === 'share' ? route.path : String(route.name)" />
    </KeepAlive>
  </router-view>
</template>
