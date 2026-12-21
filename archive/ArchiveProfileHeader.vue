<script setup lang="ts">
import Avatar from "../components/Avatar.vue";
import IconUI from "../components/IconUI.vue";
import defaultAvatar from "../public/img/default.png";
import { images } from "./context";

defineProps<{
  profile: { username: string; display_name?: string; avatar?: string; pronouns?: string | null; location?: string | null; bio?: string };
  showBio: boolean;
}>();
</script>

<template>
<header
  class="profilebar overview-header profile-overview"
>
  <div class="profile-identity">
    <Avatar
      class="profile-avatar"
      :value="images.get(profile.avatar || '') || defaultAvatar"
      alt=""
    />
    <div>
      <h1 class="font-sorts text-3xl font-bold">{{ profile.display_name || profile.username }}</h1>
      <div>
        @{{ profile.username
        }}<span v-if="profile.pronouns"> - {{ profile.pronouns }}</span>
      </div>
      <div v-if="profile.location" class="mt-2 flex items-center justify-center gap-2 md:justify-start md:text-lg dark:text-stone-400">
        <IconUI id="location" /><span class="sr-only">Location: </span><span>{{ profile.location }}</span>
      </div>
      <slot name="counts" />
    </div>
  </div>
  <slot />
  <template v-if="showBio && profile.bio">
    <hr class="w-full" />
    <p class="w-full whitespace-pre-wrap break-words text-center md:text-start">{{ profile.bio }}</p>
  </template>
</header>
</template>
