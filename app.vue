<template>
    <div
        v-if="staging"
        role="status"
        class="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center"
    >
        <span class="rounded-b bg-amber-200 px-2 text-[10px] leading-4 font-semibold text-stone-900 shadow-sm">
            Staging environment. Administrator access only.
        </span>
    </div>
    <WinIconSprite />
    <NuxtPage />
    <RateLimitNotice />
    <AnnouncementDialog
        v-if="announcement"
        :id="`announcement-${announcement.threadId}`"
    >
        <template #title>
            <h1 class="text-2xl font-bold font-sorts">
                {{ announcement.title }}
            </h1>
            <div class="text-lg text-stone-400">
                {{ formatAnnouncementDate(announcement.createdAt) }}
            </div>
        </template>
        <template v-slot="{ close }">
            <div class="p-2">
                <MarkdownRenderer
                    class="post text-lg max-w-[80ch]"
                    :source="announcement.body"
                    :options="{ html: false }"
                />
                <div
                    v-if="featureFlags.isEnabled('forum')"
                    class="flex justify-center mt-4"
                >
                    <nuxt-link
                        :to="`/forum/${announcement.categorySlug}/${announcement.threadId}`"
                        class="text-sm text-primary hover:underline"
                        @click="close"
                    >
                        View full thread &rarr;
                    </nuxt-link>
                </div>
            </div>
        </template>
    </AnnouncementDialog>
    <VitePwaManifest v-if="!staging" />
</template>

<script setup lang="ts">
import "@fontsource/sorts-mill-goudy";

import {
    Chart as ChartJS,
    Title,
    Tooltip,
    Legend,
    BarElement,
    CategoryScale,
    LinearScale,
    ArcElement,
    PointElement,
    LineElement,
    Colors,
    PolarAreaController,
    RadialLinearScale,
    Filler,
} from "chart.js";
import ChartDataLabels from "chartjs-plugin-datalabels";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import type { User } from "~/composables/useUsers";
import { nanoid } from "nanoid";

dayjs.extend(utc);
dayjs.extend(timezone);

const staging = useRuntimeConfig().public.staging;
const users = useUsers();
const user = useUser();
const featureFlags = useFeatureFlags();

if (!staging || user.value) {
    await featureFlags.init();
    await featureFlags.fetchScheduledMaintenance();
}

// Fetch user settings during SSR
const { data: userSettings, error: userSettingsError } = await useAsyncData(
    "userSettings",
    async () => {
        if (!user.value?.id) {
            // console.log('useAsyncData handler: No user ID');
            return null;
        }
        try {
            let headers = {};
            if (process.server) {
                const event = useRequestEvent();
                const cookieHeader = event?.node.req.headers.cookie;
                if (cookieHeader) {
                    headers = { cookie: cookieHeader };
                }
            }
            // console.log('useAsyncData handler: Fetching /api/settings with headers:', headers);
            const settings = await $fetch<User>("/api/settings", { headers });
            // console.log('useAsyncData handler: Fetched settings:', settings);
            return settings || null; // Ensure we return null if settings is falsy for any reason
        } catch (e: any) {
            console.error(
                "Error fetching user settings in useAsyncData handler:",
                e.message,
                e.data || "",
            );
            return null;
        }
    },
    {
        server: true,
        watch: [() => user.value?.id],
        default: () => null, // Provide a default value for userSettings, ensuring it's not undefined
    },
);

// Watch for fetched/updated userSettings to store them in Pinia
watch(
    userSettings,
    (newSettings, oldSettings) => {
        // console.log('userSettings watcher: newSettings:', newSettings, 'oldSettings:', oldSettings);
        if (newSettings) {
            // console.log('userSettings watcher: Storing new settings in Pinia');
            users.storeUser(newSettings);
            // Re-register push subscription on this browser if user has notifications enabled
            if (import.meta.client && !staging) {
                syncPushSubscription(!!newSettings.push_notifications_enabled);
            }
        } else if (oldSettings && !newSettings) {
            // Handle user logging out or settings becoming null after being populated
            // You might want to clear the specific user from Pinia store or reset to an initial state.
            // For now, this just logs. Depending on your Pinia store logic for 'storeUser' with null or
            // how you handle user logout, this part might need adjustment.
            // console.log('userSettings watcher: newSettings is null, user might have logged out or fetch failed.');
        }
    },
    { immediate: true },
);

// Watch for user ID changes (e.g., login/logout), primarily for client-side scenarios
// or if useAsyncData initially fails to load data for an authenticated user.
watch(
    () => user.value?.id,
    async (currentId, previousId) => {
        // console.log(`User ID watcher: currentId=${currentId}, previousId=${previousId}, userSettings.value exists=${!!userSettings.value}`);
        if (featureFlags.isEnabled("maintenance")) {
            return;
        }

        if (currentId) {
            // If userSettings is null (or doesn't match currentId) and we have a currentId,
            // it means useAsyncData hasn't loaded it for this user yet, or failed.
            if (
                !userSettings.value ||
                userSettings.value.user_id !== currentId
            ) {
                // console.log(`User ID watcher: Settings not loaded for ${currentId} or mismatch, attempting fetchMe.`);
                try {
                    await users.fetchMe(currentId);
                } catch (e: any) {
                    console.error(
                        "Error in user ID watch calling fetchMe:",
                        e.message,
                    );
                }
            }
        } else if (!currentId && userSettings.value) {
            // User logged out and we still have old userSettings. `useAsyncData` should re-run due to its watch
            // and return null, which will then trigger the userSettings watcher to clear things if needed.
            // console.log('User ID watcher: User logged out, useAsyncData should clear userSettings.');
        }
    },
    {
        immediate: true,
        deep: false,
    },
);

// Forum announcement
const announcement = ref<{
    threadId: string;
    title: string;
    body: string;
    postId: string;
    author: { display_name: string };
    createdAt: string;
    categorySlug: string;
} | null>(null);

onMounted(async () => {
    if (staging && !user.value) return;
    try {
        const data = await $fetch("/api/forum/announcement");
        if (data) {
            announcement.value = data;
        }
    } catch {}
});

function formatAnnouncementDate(date: string) {
    return new Intl.DateTimeFormat(navigator.language, {
        dateStyle: "medium",
    }).format(new Date(date));
}

const announcementDate = dayjs.tz("2025-12-01", "America/Los_Angeles");
const maintenanceMode = featureFlags.maintenanceIsScheduled;

const formattedAnnouncementDate = computed(() => {
    return new Intl.DateTimeFormat(navigator.language, {
        dateStyle: "full",
    }).format(announcementDate.toDate());
});

const formattedMaintenceDayAndMonth = computed(() => {
    if (!maintenanceMode) return "";

    return new Intl.DateTimeFormat(navigator.language, {
        dateStyle: "full",
    }).format(maintenanceMode);
});

const formattedMaintenanceStart = computed(() => {
    if (!maintenanceMode) return "";

    return new Intl.DateTimeFormat(navigator.language, {
        dateStyle: "full",
        timeStyle: "short",
    }).format(maintenanceMode);
});

const shouldShowAnnouncement = computed(() => {
    return dayjs().isAfter(announcementDate);
});

useHead({
    titleTemplate: (titleChunk) => {
        return titleChunk ? `${titleChunk} | ClockTracker` : "ClockTracker";
    },
});

ChartJS.register(
    Title,
    Tooltip,
    Legend,
    BarElement,
    CategoryScale,
    RadialLinearScale,
    LinearScale,
    ArcElement,
    PointElement,
    LineElement,
    PolarAreaController,
    Filler,
    Colors,
    ChartDataLabels,
);

// Datalabels off by default.
ChartJS.defaults.set("plugins.datalabels", {
    display: false,
});

// Disable animations to prevent requestAnimationFrame stutter when many
// charts render or re-render simultaneously.
ChartJS.defaults.set("animation", false as unknown as Record<string, unknown>);
</script>

<style>
/* Keep room for the scrollbar on every page, so content doesn't shift
   sideways between pages (or tabs) that do and don't scroll. */
html {
    scrollbar-gutter: stable;
}

body {
    @apply bg-stone-50 dark:bg-stone-800 font-gothic dark:text-stone-100;
}

/* iOS Safari draws date and time fields its own way: wider than the form
   (they ignore width: 100%), taller than the other fields, with the value
   centred. Only on iOS (the only browser with -webkit-touch-callout). */
@supports (-webkit-touch-callout: none) {
    input[type="date"],
    input[type="datetime-local"],
    input[type="time"] {
        -webkit-appearance: none;
        appearance: none;
        min-inline-size: 0;
    }

    input::-webkit-date-and-time-value {
        text-align: start;
        /* An empty field would otherwise collapse to no height. */
        min-block-size: 1lh;
    }
}

/*
 * Games at the top of a profile: whole rows only. The game grid fits
 * floor(width / 360px) tiles per row (260px below md), so the grid's own width
 * says how many columns there are. Show one row from three columns up, three
 * rows of two, two rows of one, and hide the rest. Used by UserProfile and
 * ProfileSkeleton.
 */
.profile-games {
    container-type: inline-size;
}

@media (max-width: 767.98px) {
    @container (max-width: 519.98px) {
        .profile-games > ul > li:nth-child(n + 3) { display: none; }
    }
    @container (min-width: 520px) {
        .profile-games > ul > li:nth-child(n + 7) { display: none; }
    }
}

@media (min-width: 768px) {
    @container (max-width: 719.98px) {
        .profile-games > ul > li:nth-child(n + 3) { display: none; }
    }
    @container (min-width: 720px) and (max-width: 1079.98px) {
        .profile-games > ul > li:nth-child(n + 7) { display: none; }
    }
    @container (min-width: 1080px) and (max-width: 1439.98px) {
        .profile-games > ul > li:nth-child(n + 4) { display: none; }
    }
    @container (min-width: 1440px) and (max-width: 1799.98px) {
        .profile-games > ul > li:nth-child(n + 5) { display: none; }
    }
    @container (min-width: 1800px) and (max-width: 2159.98px) {
        .profile-games > ul > li:nth-child(n + 6) { display: none; }
    }
    @container (min-width: 2160px) and (max-width: 2519.98px) {
        .profile-games > ul > li:nth-child(n + 7) { display: none; }
    }
    @container (min-width: 2520px) and (max-width: 2879.98px) {
        .profile-games > ul > li:nth-child(n + 8) { display: none; }
    }
    @container (min-width: 2880px) and (max-width: 3239.98px) {
        .profile-games > ul > li:nth-child(n + 9) { display: none; }
    }
    @container (min-width: 3240px) {
        .profile-games > ul > li:nth-child(n + 10) { display: none; }
    }
}

/*
 * Skeleton placeholders: a soft highlight sweeping left to right. The
 * gradient is fixed to the viewport, so every block on the page shows the
 * same sweep at once instead of each block shimmering on its own.
 */
.skeleton-block {
    background-color: rgb(214 211 209 / 0.55); /* stone-300 */
    background-image: linear-gradient(
        100deg,
        transparent 30%,
        rgb(255 255 255 / 0.55) 50%,
        transparent 70%
    );
    background-size: 200vw 100%;
    background-attachment: fixed;
    background-repeat: no-repeat;
    animation: skeleton-sweep 1.6s linear infinite;
}

.dark .skeleton-block {
    background-color: rgb(41 37 36 / 0.9); /* stone-800 */
    background-image: linear-gradient(
        100deg,
        transparent 30%,
        rgb(255 255 255 / 0.06) 50%,
        transparent 70%
    );
}

@keyframes skeleton-sweep {
    /* Moving the background to the right moves the light band to the right. */
    from {
        background-position: -100vw 0;
    }
    to {
        background-position: 100vw 0;
    }
}

@media (prefers-reduced-motion: reduce) {
    .skeleton-block {
        animation: none;
        background-image: none;
    }
}

.ct-card {
    @apply p-4 relative rounded border dark:border-stone-700/50 bg-stone-300/30 dark:bg-stone-900/40 overflow-hidden;

    &--event {
        @apply p-0;
    }

    &__title {
        @apply font-sorts text-xl lg:text-2xl;
    }

    &__subline {
        @apply text-sm text-stone-500 dark:text-stone-400;
    }

    &__tags {
        @apply flex gap-6 mt-2 text-stone-600;
    }

    a:not(.overlay-link),
    button:not(.overlay-link) {
        position: relative;
        z-index: 1;
    }

    .overlay-link::after {
        content: "";
        inset: 0;
        position: absolute;

        @apply transition duration-150 rounded border border-transparent hover:border-purple-700;
    }
}

.ct-contextual-links,
.ct-contextual-links-compact {
  @apply absolute right-0 z-10;
  @apply flex flex-col items-start;
  @apply overflow-hidden whitespace-nowrap;
  @apply bg-stone-100 dark:bg-stone-900 rounded shadow-md;
  @apply rounded shadow-md;
  @apply divide-y divide-stone-100 dark:divide-stone-900;
}

.ct-contextual-links {
  @apply min-w-[150px] z-10;
}

:root {
    --vs-controls-color: #664cc3;
    --vs-border-color: #664cc3;

    --vs-dropdown-bg: #282c34;
    --vs-dropdown-color: #cc99cd;
    --vs-dropdown-option-color: #cc99cd;

    --vs-selected-bg: #664cc3;
    --vs-selected-color: #eeeeee;

    --vs-search-input-color: #eeeeee;

    --vs-dropdown-option--active-bg: #664cc3;
    --vs-dropdown-option--active-color: #eeeeee;

    --color-base-100: theme(colors.stone.100);
    --color-base-200: theme(colors.stone.200);
    --color-base-300: theme(colors.stone.300);
    --color-base-content: theme(colors.zinc.900);

    --tailwind-spacing: 0.25rem;
    --border: 1px;
    --depth: 1;
    --noise: 0;
}

.dark {
    --color-base-100: theme(colors.stone.800);
    --color-base-200: theme(colors.stone.900);
    --color-base-300: theme(colors.stone.950);
    --color-base-content: theme(colors.stone.100);
}

.post img {
    @apply max-w-full rounded mx-auto block;
}

.post blockquote {
    @apply border-l-2 border-stone-400 dark:border-stone-600 pl-4 py-1 my-2 opacity-75;
}

.v-select {
    white-space: nowrap;
    position: relative;
}

/* Grimoire chrome shared by the game page and GameEditor (add/edit game).
   Kept global so it is present no matter which page is loaded first. */
.grimoire {
  &::before,
  &::after {
    content: "";
    position: absolute;
    display: block;
    inset: 0;
    transition: opacity 0.3s;
    pointer-events: none;
  }

  &::before {
    background: url("/img/ui/cloud-pattern.webp");
    opacity: 0;
  }

  &::after {
    background-color: theme(colors.indigo.950);
    opacity: 0;
  }

  &--night {
    &::before {
      opacity: .2;
    }

    &::after {
      opacity: .4;
    }
  }

  .overflow-scroll {
    /* Compensate scrollbars (and page count) so tokens are centered */
    padding-inline-start: 1rem;
    padding-block-start: 5rem;
    padding-block-end: 5rem;

    scrollbar-width: thin;
    scrollbar-color: oklch(44.4% 0.011 73.639) transparent;
    scrollbar-gutter: stable;
  }
}

.grimoire-title-wrapper {
  @apply absolute w-full flex flex-col justify-center items-center;

  inset-block-start: 1rem;
  z-index: 10;
}

.grimoire-title {
  @apply font-sorts font-semibold text-lg text-stone-800;

  position: relative;
  min-inline-size: 12rem;
  margin-inline: 16px;
  padding: .825rem 1rem .75rem;
  text-align: center;
  line-height: 1.25rem;
  background-color: theme(colors.amber.50);
  border: 2px solid theme(colors.grimtitle);
  outline: 1px solid theme(colors.grimtitle);
  outline-offset: -5px;

  &::before,
  &::after {
    content: "";
    background-image: url('/img/ui/vector.svg');
    width: 16px;
    height: 27px;
    background-size: 16px;
    background-position: center;
    background-repeat: no-repeat;
    position: absolute;
    right: -18px;
    top: 0;
    bottom: 0;
    margin-block: auto;
  }

  &::before {
    right: auto;
    left: -18px;
    transform: rotate(-180deg);
  }
}

.grimoire-pager {
  @apply text-xs text-black;

  position: relative;
  z-index: 1;
  padding: .125rem .25rem;
  background: theme(colors.amber.50);
  border: 1px solid theme(colors.grimtitle);
  border-block-start: none;
  border-end-start-radius: 0.375rem;
  border-end-end-radius: 0.375rem;
}
</style>
