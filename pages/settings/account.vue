<template>
  <SettingsTemplate>
    <section
      class="w-full flex flex-col items-center justify-center gap-12 py-4"
    >
      <h2 class="font-sorts text-4xl text-center">Account & Data</h2>
      <div class="space-y-4 w-full xl:w-3/4">
        <h3 class="text-2xl">Export Game Data</h3>
        <div v-if="showHtmlExport" class="w-full text-left max-w-[80ch]">
          <p class="text-stone-500 dark:text-stone-400">
            The HTML archive includes games, stats, friend profiles, and attached photos for offline viewing.
            To add games offline, unzip the editable archive, open index.html in Chrome, and select the extracted folder.
            Photos can make the download large. Anyone with the file can read your private game history.
          </p>
        </div>
        <div class="flex flex-wrap gap-3">
          <Button v-if="showHtmlExport" component="a" href="/api/export/html" download color="primary">Download HTML archive</Button>
          <Button v-if="showHtmlExport" component="a" href="/api/export/html?format=folder" download>Download editable archive (.zip)</Button>
          <Button component="a" href="/api/export" download>Download CSV</Button>
        </div>
      </div>
      
    </section>
  </SettingsTemplate>
</template>

<script setup lang="ts">
const featureFlags = useFeatureFlags();
const showHtmlExport = computed(() => featureFlags.isEnabled("interactive-export"));

definePageMeta({
  middleware: "auth",
});
</script>
