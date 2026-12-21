<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef } from "vue";
import { friendLink, games, profile, statsRecords, type ArchiveGame } from "./context";
import { friendGame } from "./friendGame";
import GameFilter from "./GameFilter.vue";
import FolderGameEditor from "./FolderGameEditor.vue";
import GameDetail from "./GameDetail.vue";
import Achievements from "./Achievements.vue";
import defaultAvatar from "../public/img/default.png";
import storytellerIcon from "../public/img/role/48x48/storyteller.webp";
import logo from "../public/logo-ct-sm.png";
import invertedStorytellerIcon from "../public/img/role/48x48/storyteller_inv.webp";
import amnesiacIcon from "../public/img/role/48x48/amnesiac.webp";
import { isProfileStoryteller, mostPlayedRoleId } from "../shared/profileGameCounts";
import addGameIcon from "../public/img/ui/mezepheles.webp";
import achievementsIcon from "../public/img/ui/soldier.webp";
import statsIcon from "../public/img/ui/mathematician.webp";
import sidebarGamesIcon from "../public/img/ui/bureaucrat.webp";

import { useMediaQuery } from "@vueuse/core";
import Button from "../components/Button.vue";
import ThemeToggle from "../components/ThemeToggle.vue";
import GameTable from "../components/GameOverviewList.vue";
import UserProfile from "../components/UserProfile.vue";
import GameNavigationBar from "../components/GameNavigationBar.vue";
import { useGames, useGameNavigationList } from "./context";
import { gameNavigationCharacter } from "../shared/gameNavigation";
import friendsIcon from "../public/img/ui/eviltwin.webp";
import communitiesIcon from "../public/img/ui/cultleader.webp";
import CommunityCard from "../components/CommunityCard.vue";
import GameGrid from "./GameGrid.vue";

import { images } from "./context";
import WinIconSprite from "../components/WinIconSprite.vue";
import SegmentedControl from "../components/SegmentedControl.vue";
import StatsBreakdown from "../components/StatsBreakdown.vue";
import CustomChart from "../components/Chart.vue";

const playerGames = games.filter(game => !isProfileStoryteller(game, profile.username));
const storytellerCount = games.length - playerGames.length;
const favoriteRoleId = mostPlayedRoleId(playerGames);
const favoriteRole = profile.roles.find(role => role.id === favoriteRoleId);
const playerIcon = images.get(favoriteRole?.token_url || "") || amnesiacIcon;

const route = ref(location.hash.slice(1) || "profile");
const update = () => {
  if (route.value === "profile" && location.hash.startsWith("#game/")) navigation.value = null;
  route.value = location.hash.slice(1) || "profile";
  window.scrollTo(0, 0);
};
onMounted(() => addEventListener("hashchange", update));
onUnmounted(() => removeEventListener("hashchange", update));
const selected = computed(() =>
  games.find((g) => route.value === "game/" + g.id),
);
const drill = computed(() => {
  const version = route.value.match(/^script\/(-?\d+)$/);
  if (version) {
    const script = profile.scripts.find((s) => String(s.id) === version[1]);
    if (!script) return null;
    const records = games.filter((g) => g.script_id === script.id);
    return {
      title: script.name || records[0]?.script || "Script",
      role: null,
      script,
      records,
    };
  }
  const path = route.value.match(/^browse\/(roles|scripts)\/(.+)$/);
  if (!path) return null;
  let slug: string;
  try {
    slug = decodeURIComponent(path[2]);
  } catch {
    return null;
  }
  const normalize = (name: string) =>
    name.replace(/[^a-z0-9]/gi, "").toLowerCase();
  const matches = (value?: string | null) =>
    !!value && normalize(value) === normalize(slug);
  const role = profile.roles.find((r) => matches(r.name) || matches(r.id));
  const records = games.filter((g) =>
    path[1] === "scripts"
      ? matches(g.script)
      : [...g.player_characters, ...g.demon_bluffs, ...g.fabled].some(
          (c) => matches(c.role_id) || matches(c.name),
        ) ||
        g.grimoire.some((p) =>
          p.tokens.some((t) => matches(t.role_id) || matches(t.role?.name)),
        ),
  );
  return {
    title: path[1] === "roles" && role ? role.name : slug.replaceAll("_", " "),
    script: null,
    role: path[1] === "roles" ? role : null,
    records,
  };
});
const library = shallowRef<ArchiveGame[]>(games),
  filtered = shallowRef<ArchiveGame[]>(games);
const records = computed(() => statsRecords(filtered.value));
const storyteller = ref(false);
const libraryView = ref<"grid" | "table">("grid");
const store = useGames();
const displayById = new Map(store.getByPlayer().data.map(game => [game.id, game]));

const navigation = useGameNavigationList();
const dateOrder = ref<"asc" | "desc" | null>("desc");
function setNavigation(source: ArchiveGame[], backTo: string, order: typeof dateOrder.value) {
  navigation.value = {
    backTo, filtered: source.length < games.length, dateOrder: order, savedAt: Date.now(),
    games: source.map(g => ({
      id: g.id, script: g.script, date: g.date,
      ...gameNavigationCharacter(g.is_storyteller, store.getLastCharater(g.id)),
    })),
  };
}
function captureNavigation(event: MouseEvent) {
  if ((event.target as Element).closest('a[href^="#game/"]')) {
    setNavigation(library.value, location.hash || "#games", dateOrder.value);
  }
}
const byDate = [...games].sort((a,b) => b.date.localeCompare(a.date) || String(b.created_at).localeCompare(String(a.created_at)));
watchEffect(() => {
  if (selected.value && !navigation.value?.games.some(g => g.id === selected.value!.id))
    setNavigation(byDate, "#games", "desc");
});
const friends = profile.friends ?? [];

const currentFriend = computed(() => friends.find(f => friendLink(f.username) === "#" + route.value));
const friendsSection = computed(() => route.value === "friends" || !!currentFriend.value);
const sharedGames = computed(() => {
  if (!currentFriend.value) return [];
  const username = currentFriend.value.username.toLowerCase();
  return byDate.filter(g =>
    [g.storyteller, ...g.co_storytellers].some(name => name?.trim().replace(/^@/, "").toLowerCase() === username) ||
    g.grimoire.some(page => page.tokens.some(t => t.player?.username.toLowerCase() === username))
  );
});
const memberships = profile.communities ?? [];
const directory = memberships.map(c => {
  const records = games.filter(g => g.community_slug ? g.community_slug === c.slug : g.community_name.trim() === c.name.trim());
  return { ...c, description: c.description || "", location: c.location || null,
    icon: images.get(c.icon) || defaultAvatar, records };
}).sort((a,b) => a.name.localeCompare(b.name));
const currentCommunity = computed(() => directory.find(c => route.value === "community/" + c.slug));
const communitySection = computed(() => route.value === "communities" || !!currentCommunity.value);
const scope = shallowRef<typeof directory[number]>();
watchEffect(() => {
  if (currentFriend.value || currentCommunity.value || route.value === "games" || route.value.startsWith("games?") || route.value === "profile")
    scope.value = currentCommunity.value;
});
const friendScope = shallowRef<{ username: string; records: ArchiveGame[] }>();
watchEffect(() => {
  if (currentFriend.value) friendScope.value = { username: currentFriend.value.username, records: sharedGames.value };
  else if (!selected.value) friendScope.value = undefined;
});
const perspectives = computed(() => new Map(friendScope.value?.records.map(g =>
  [g.id, friendGame(displayById.get(g.id)!, friendScope.value!.username.toLowerCase())] as const
)));
const perspectiveGame = (id: string) => perspectives.value.get(id)?.game ?? displayById.get(id)!;
const perspectiveCharacter = (id: string) => perspectives.value.get(id)?.character ?? store.getLastCharater(id);
const libraryGames = computed(() => library.value.map(g => perspectiveGame(g.id)));
function webLink(url?: string | null) {
  try { const link = new URL(url || ""); return ["https:", "http:"].includes(link.protocol) ? link.href : undefined; }
  catch { return undefined; }
}
const libraryRoute = computed(
  () => route.value === "games" || route.value.startsWith("games?"),
);
const communityFilter = computed(
  () => new URLSearchParams(route.value.split("?")[1]).get("community") ?? "",
);
function selectCommunity(name: string) {
  location.hash = libraryLink(name);
}
function libraryLink(community: string) {
  return community ? "#games?" + new URLSearchParams({ community }) : "#games";
}

const mobile = useMediaQuery("(max-width: 800px)");
const drawerOpen = ref(false);
const collapsed = ref(false);
try { collapsed.value = localStorage.getItem("archive.sidebar.closed") === "true"; } catch { /* Storage is optional for file URLs. */ }
function toggleSidebar() {
  if (mobile.value) {
    drawerOpen.value = !drawerOpen.value;
    if (drawerOpen.value) nextTick(() => document.querySelector<HTMLButtonElement>("#sidebar button")?.focus());
  } else {
    collapsed.value = !collapsed.value;
    try { localStorage.setItem("archive.sidebar.closed", String(collapsed.value)); } catch { /* Keep the in-memory preference. */ }
  }
}
watch([route, mobile], () => { drawerOpen.value = false; });
function dismissDrawer() {
  drawerOpen.value = false;
  nextTick(() => document.getElementById("archive-sidebar-toggle")?.focus());
}

const dark = ref(matchMedia("(prefers-color-scheme: dark)").matches);
function setTheme() {
  document.documentElement.classList.toggle("dark", dark.value);
}
setTheme();
const editable = !!window.archiveFolder;
const nav = [
  ...(editable ? [["new-game", "Add Game", addGameIcon]] : []),
  ["profile", "Profile", images.get(profile.avatar || "") || defaultAvatar],
  ["games", "Games", sidebarGamesIcon],
  ["friends", "Friends", friendsIcon],
  ["communities", "Communities", communitiesIcon],
  ["stats", "Stats", statsIcon],
  ["achievements", "Achievements", achievementsIcon],

];
</script>
<template>
  <WinIconSprite />
  <div v-if="mobile && drawerOpen" id="overlay" class="fixed inset-0 z-30 bg-black/25" @click="dismissDrawer" />
  <nav id="sidebar" aria-label="Archive" :class="{ closed: collapsed, 'mobile-open': drawerOpen }"
    :inert="mobile && !drawerOpen" @keydown.esc="mobile && dismissDrawer()"
    @click="($event.target as Element).closest('a') && (drawerOpen = false)">
    <div class="logo">
      <a href="#profile" aria-label="ClockTracker home"><img :src="logo" class="w-12" alt="" /><span class="logo-text rail-label">ClockTracker</span></a>
      <Button v-if="mobile" icon="menu-open" iconSize="lg" display="icon-only" color="contrast" title="Close sidebar" class="ml-auto" @click="dismissDrawer">Close menu</Button>
    </div>
    <ul>
      <li v-for="[key, label, icon] in nav" :key="key">
        <a :href="'#' + key" :title="label" :aria-label="label"
          :aria-current="(friendsSection ? 'friends' : communitySection ? 'communities' : selected || libraryRoute ? 'games' : route) === key ? 'page' : undefined">
          <Avatar v-if="key === 'profile'" :value="icon" size="sidebar" alt="" /><img v-else :src="icon" class="w-6 h-6 md:w-8 md:h-8 object-contain" alt="" />
          <span class="rail-label">{{ label }}</span>
        </a>
      </li>
    </ul>
    <div class="rail-footer">
      <ThemeToggle :dark="dark" @click="dark = !dark; setTheme()" />
      <small class="rail-label text-xs text-stone-600 dark:text-stone-400">
        Exported <time :datetime="profile.exported">{{ profile.exported.slice(0, 10) }}</time>
      </small>
    </div>
  </nav>
  <div class="min-w-0" :inert="mobile && drawerOpen">
    <div class="archive-menu-control" :class="{ expanded: !mobile && !collapsed }">
      <Button id="archive-sidebar-toggle" aria-controls="sidebar" :aria-expanded="mobile ? drawerOpen : !collapsed"
        :icon="mobile ? 'menu' : 'menu-open'" iconSize="lg" display="icon-only" color="contrast"
        :title="mobile || collapsed ? 'Expand sidebar' : 'Collapse sidebar'" @click="toggleSidebar">
        {{ mobile || collapsed ? 'Expand sidebar' : 'Collapse sidebar' }}
      </Button>
    </div>
    <header
      v-if="route !== 'new-game' && !selected && !communitySection && !friendsSection"
      class="profilebar overview-header profile-overview"
    >
      <div class="profile-identity">
        <Avatar
          class="profile-avatar"
          :value="images.get(profile.avatar || '') || defaultAvatar"
          alt=""
        />
        <div>
          <strong>{{ profile.display_name || profile.username }}</strong>
          <div>
            @{{ profile.username
            }}<span v-if="profile.pronouns"> - {{ profile.pronouns }}</span>
          </div>
          <div v-if="profile.location" class="mt-2 flex items-center justify-center gap-2 md:justify-start md:text-lg dark:text-stone-400">
            <IconUI id="location" /><span class="sr-only">Location: </span><span>{{ profile.location }}</span>
          </div>
          <div class="counts">
            <div v-if="storytellerCount" class="flex items-center gap-1" :title="`Storyteller in ${storytellerCount} games`">
              <img :src="dark ? invertedStorytellerIcon : storytellerIcon" alt="Games as storyteller" />{{ storytellerCount }}
            </div>
            <div v-if="playerGames.length" class="flex items-center gap-1" :title="`Player in ${playerGames.length} games (Most played: ${favoriteRole?.name || ''})`">
              <img :src="playerIcon" alt="Games as player" />{{ playerGames.length }}
            </div>
          </div>
        </div>
      </div>
      <div v-if="route === 'profile' && memberships.length" class="col-span-full flex flex-col gap-1 md:justify-self-start">
        <h2 class="text-xs text-stone-600 dark:text-stone-400 text-center md:text-start uppercase">Communities</h2>
        <ul class="flex flex-wrap gap-[0.125rem]">
          <li v-for="community in memberships" :key="community.slug">
            <a :href="`#community/${community.slug}`" :title="community.name">
              <Avatar :value="images.get(community.icon) || defaultAvatar" size="xs" class="flex-shrink bg-stone-300 dark:bg-stone-950" :alt="community.name" />
            </a>
          </li>
        </ul>
      </div>
      <template v-if="route === 'profile' && profile.bio">
        <hr class="w-full" />
        <p class="w-full whitespace-pre-wrap break-words text-center md:text-start">{{ profile.bio }}</p>
      </template>
    </header>
    <FolderGameEditor v-if="editable && route === 'new-game'" />
    <div class="content">
    <UserProfile readonly v-if="route === 'profile'" :player="{...profile, user_id: 'owner', display_name: profile.display_name || profile.username, avatar: images.get(profile.avatar || '') || null, pronouns: profile.pronouns || null, bio: profile.bio || '', location: profile.location || null}" />
    <section v-if="route === 'friends'" class="w-full lg:max-w-[800px] mx-auto p-4">
      <h1>Friends</h1>
      <ul class="flex flex-col gap-3">
        <li v-for="friend in friends" :key="friend.username">
          <a :href="friendLink(friend.username)" class="ct-card flex items-center gap-4 hover:border-purple-700">
            <Avatar :value="images.get(friend.avatar) || defaultAvatar" size="sm" alt="" />
            <span><strong class="block font-sorts text-xl">{{ friend.display_name || friend.username }}</strong>@{{ friend.username }}</span>
          </a>
        </li>
      </ul>
      <p v-if="!friends.length" class="text-center">No friends in this archive.</p>
    </section>
    <section v-if="currentFriend">
      <header class="profilebar overview-header profile-overview">
        <div class="profile-identity">
          <Avatar :value="images.get(currentFriend.avatar) || defaultAvatar" class="profile-avatar" alt="" />
          <div>
            <h1 class="font-sorts">{{ currentFriend.display_name || currentFriend.username }}</h1>
            <p>@{{ currentFriend.username }}<span v-if="currentFriend.pronouns"> · {{ currentFriend.pronouns }}</span></p>
            <p v-if="currentFriend.location"><IconUI id="location" size="sm" /> {{ currentFriend.location }}</p>
          </div>
        </div>
        <template v-if="currentFriend.bio"><hr class="w-full" /><p class="w-full whitespace-pre-wrap break-words">{{ currentFriend.bio }}</p></template>
      </header>
    </section>
    <section v-if="route === 'communities'" class="community-directory w-full lg:w-[800px] max-w-full m-auto flex flex-col items-stretch gap-4 p-4 lg:pb-8">
      <h1 class="font-sorts text-center text-4xl lg:text-3xl">Communities</h1>
      <CommunityCard v-for="c in directory" :key="c.slug" :community="c">
        <template #counts><div><Badge color="games" size="sm">{{ c.records.length }}</Badge> {{ c.records.length === 1 ? "game" : "games" }}</div></template>
      </CommunityCard>
      <p v-if="!directory.length" class="text-center">No community memberships in this archive.</p>
    </section>
    <header v-if="currentCommunity" class="community-header bg-stone-200 dark:bg-stone-950 shadow-lg mb-8">
      <div class="flex flex-col items-center w-full lg:w-2/3 m-auto py-4 px-8 lg:px-0 gap-4">
        <div class="flex flex-col md:flex-row gap-4 items-center w-full">
          <Avatar :value="currentCommunity.icon" size="lg" class="flex-shrink" alt="" />
          <div class="flex flex-col items-center md:items-start gap-2">
            <h1 class="font-sorts text-2xl xl:text-3xl">{{ currentCommunity.name }}</h1>
            <p v-if="currentCommunity.location" class="flex items-center gap-2 dark:text-stone-400"><IconUI id="location" />{{ currentCommunity.location }}</p>
            <div class="flex gap-2 flex-wrap"><template v-for="url in currentCommunity.links" :key="url"><a v-if="webLink(url)" class="underline" :href="webLink(url)" target="_blank" rel="noreferrer">{{ url.replace(/^https?:\/\//, "") }}</a></template></div>
          </div>
        </div>
        <hr class="w-full" />
        <p v-if="currentCommunity.description" class="whitespace-pre-wrap w-full text-center md:text-start">{{ currentCommunity.description }}</p>
      </div>
    </header>
    <section v-show="libraryRoute || currentCommunity || currentFriend" class="games-library flex flex-col gap-4" @click.capture="captureNavigation">
      <h1 class="sr-only">Games</h1>
      <GameFilter
        v-if="route !== 'profile'"
        library
        :key="friendScope ? friendLink(friendScope.username) : scope?.slug || 'all'"
        :scoped-games="friendScope?.records ?? scope?.records"
        :friend-perspective="friendScope ? perspectiveGame : undefined"
        :community="communityFilter"
        @date-order="dateOrder = $event"
        @community="selectCommunity"
        @change="library = $event"
      >
        <template #view>
          <div class="flex-grow"></div>
          <div class="flex gap-2 items-center justify-end">
            <span class="text-xl dark:text-stone-200 whitespace-nowrap"
              >{{ library.length }}
              {{ library.length === 1 ? "game" : "games" }}</span
            >
            <SegmentedControl
              v-model="libraryView"
              :options="[
                { value: 'grid', label: 'Grid', icon: 'grid' },
                { value: 'table', label: 'Table', icon: 'table' },
              ]"
              label="Show games as"
            />
          </div>
        </template>
      </GameFilter>
      <GameGrid v-if="libraryView === 'grid'"  :show-community-card="!!scope" :games="libraryGames" :character-for="perspectiveCharacter" />
      <GameTable v-else  :show-community-card="!!scope" :games="libraryGames" :character-for="perspectiveCharacter" />
      <p v-if="!library.length" class="text-center text-2xl my-4 font-sorts">
        {{ currentFriend && !sharedGames.length ? "No shared games in this archive." : "No games match!" }}
      </p>
    </section>
    <section v-if="drill">
      <h1>{{ drill.title }}</h1>
      <div v-if="drill.script" class="space-y-2">
        <p>{{ [drill.script.version, drill.script.author, drill.script.type].filter(Boolean).join(" · ") }}</p>
        <p class="whitespace-pre-wrap">{{ drill.script.description }}</p>
        <a v-if="webLink(drill.script.website)" :href="webLink(drill.script.website)" target="_blank" rel="noreferrer" class="underline">Script website</a>
        <details v-if="drill.script.json"><summary>Full script JSON</summary>
          <a :href="'data:application/json;charset=utf-8,' + encodeURIComponent(drill.script.json)" :download="drill.title + '-' + (drill.script.version || 'script') + '.json'" class="underline">Download JSON</a>
          <pre class="overflow-auto max-h-96">{{ drill.script.json }}</pre>
        </details>
        <p v-else>Original script JSON unavailable at export.</p>
      </div>
      <div v-if="drill.role" class="role-summary">
        <Token size="lg" :character="{ role: drill.role }" />
        <p>{{ drill.role.ability }}</p>
      </div>
      <ul
        v-if="drill.script"
        class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 my-4"
      >
        <li
          v-for="role in drill.script.roles"
          :key="role.id"
          class="flex gap-3 items-center"
        >
          <a :href="'#browse/roles/' + encodeURIComponent(role.id)"
            ><Token size="md" :character="{ name: role.name, role }"
          /></a>
          <span>{{ role.ability }}</span>
        </li>
      </ul>
      <p>{{ drill.records.length }} matching games</p>
      <ul>
        <li v-for="game in drill.records">
          <a :href="'#game/' + game.id"
            >{{ game.date }} · {{ game.script || "Unknown script" }}</a
          >
        </li>
      </ul>
    </section>
    <template v-if="selected">
      <GameDetail :key="selected.id" :game="selected" />
      <GameNavigationBar :game-id="selected.id" :own-game="false" :username="profile.username" />
    </template>
    <section
      v-if="route === 'stats'"
      class="px-4 lg:px-8 pb-4 space-y-8 md:space-y-12 xl:space-y-16"
    >
      <h1>Stats</h1>
      <div class="stats-tools">
        <GameFilter :library="false" @change="filtered = $event" />
        <SegmentedControl
          :model-value="storyteller ? 'storyteller' : 'player'"
          label="Show stats as"
          :options="[
            { value: 'player', label: 'Player', icon: 'person' },
            { value: 'storyteller', label: 'Storyteller', icon: 'book' },
          ]"
          @update:model-value="storyteller = $event === 'storyteller'"
        />
      </div>
      <section class="w-full xl:w-3/4 xl:mx-auto">
        <component
          :is="
            storyteller ? 'StatsStorytellerHighlights' : 'StatsPlayerHighlights'
          "
          :games="records"
          :username="profile.username"
          :is-me="true"
          :as-of="profile.exported"
        />
        <Achievements v-if="!storyteller" favorites :games="filtered" />
      </section>
      <StatsBreakdown
        :as-of="profile.exported"
        :mode="storyteller ? 'storyteller' : 'player'"
        :filtered-games="records"
        :username="profile.username"
        :is-me="true"
      />
      <section
        v-if="profile.charts.some((c) => c.storyteller_only === storyteller)"
        class="w-full xl:w-3/4 xl:mx-auto"
      >
        <h2>Custom Charts</h2>
        <div
          class="flex flex-col items-center gap-12 m-auto p-4 border rounded-lg dark:border-stone-700/50 bg-stone-300/30 dark:bg-stone-900/40"
        >
          <div
            class="flex flex-col items-center justify-center sm:flex-row flex-wrap gap-y-12"
          >
            <CustomChart
              v-for="chart in profile.charts.filter(
                (c) => c.storyteller_only === storyteller,
              )"
              :key="chart.id"
              :games="records"
              :options="chart"
              :username="profile.username"
              class="m-4"
            />
          </div>
        </div>
      </section>
      <StatsStorytellerBags
        v-if="storyteller"
        :games="records"
        :username="profile.username"
        class="w-full xl:w-3/4 xl:mx-auto"
      />
      <component
        :is="storyteller ? 'StatsStorytellerRoles' : 'StatsPlayerRoles'"
        :games="{ status: 'SUCCESS', data: statsRecords(games) }"
        :username="profile.username"
      />
    </section>
    <Achievements
      v-if="route === 'achievements'"
      :favorites="false"
      :games="games"
    />
    <p
      v-if="
        !drill &&
        !selected &&
        !friendsSection &&
        !communitySection &&
        !libraryRoute &&
        !nav.some(([key]) => key === route)
      "
    >
      Page unavailable. <a href="#games">Return to games</a>
    </p>
    </div>
  </div>
</template>
