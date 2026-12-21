<script setup lang="ts">
import Button from "./Button.vue";

defineProps<{ dark: boolean }>();
</script>

<template>
  <Button
    id="theme-toggle"
    :icon="dark ? 'sun' : 'moon'"
    :active="dark"
    iconSize="lg"
    display="icon-only"
    :title="`Switch to ${dark ? 'light' : 'dark'} theme`"
    color="contrast"
  >
    Switch theme
  </Button>
</template>
