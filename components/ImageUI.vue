<template>
  <img
    class="ct-ui-image"
    :src="imageUrl"
    aria-hidden="true"
  />
</template>

<script setup lang="ts">
const props = defineProps<{
  image: string;
}>();

const { public: { assetVersion } } = useRuntimeConfig();

const archiveImages = inject<Record<string, string> | null>("archiveUiImages", null);

const imageUrl = computed(() => {
  if (archiveImages) return archiveImages[props.image];
  const base = `/img/ui/${props.image}.webp`;
  if (!assetVersion) {
    return base;
  }
  return `${base}?v=${assetVersion}`;
});
</script>
