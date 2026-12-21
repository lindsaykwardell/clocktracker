<script setup lang="ts">
import { eventTypeOptionLabel } from "../utils/grimoireEventLabel";
import MarkdownRenderer from "../components/MarkdownRenderer.vue";
import defaultAvatar from "../public/img/default.png";
import Button from "../components/Button.vue";
import WinIcon from "../components/WinIcon.vue";
import { gameResult } from "../composables/useGames";
import Grimoire from "../components/Grimoire.vue";
import { grimoireDeathTooltips } from "../utils/grimoireDeathTooltips";
import { useScripts } from "../composables/useScripts";
import { statsRecords } from "./context";
import { computed, ref } from "vue";
import { friendHref, images, profile, type ArchiveGame } from "./context";
const props = defineProps<{ game: ArchiveGame }>();
const storytellers = computed(() => {
  const names = [
    props.game.is_storyteller && "@" + profile.username,
    props.game.storyteller,
    ...props.game.co_storytellers,
  ].filter((s): s is string => !!s);
  const normalize = (name: string) => name.replace(/^@/, "").toLowerCase();
  return names.filter(
    (name, i) => names.findIndex((s) => normalize(s) === normalize(name)) === i,
  );
});
const index = ref(Math.max(0, props.game.grimoire.length - 1)),
  photo = ref("");
const photoDialog = ref<HTMLDialogElement | null>(null);
function openPhoto(id: string) {
  photo.value = id;
  photoDialog.value?.showModal();
}
const fabledLabel = computed(() => {
  const types = props.game.fabled.map(
    (f) => f.role?.type || profile.roles.find((r) => r.id === f.role_id)?.type,
  );
  return (
    [types.includes("FABLED") && "Fabled", types.includes("LORIC") && "Loric"]
      .filter(Boolean)
      .join(" & ") || "Fabled"
  );
});
const page = computed(() => props.game.grimoire[index.value]);
const { scriptBgClasses } = useScripts();
const deathTooltips = computed(() =>
  grimoireDeathTooltips(statsRecords([props.game])[0], index.value),
);
function openRole(event: MouseEvent) {
  const link = (event.target as Element).closest<HTMLAnchorElement>(
    'a[href^="/roles/"]',
  );
  if (link) {
    event.preventDefault();
    location.hash = "browse" + link.pathname;
  }
}
const eventRows = computed(() =>
  props.game.grimoire_events.filter((e) => e.grimoire_page === index.value),
);
const name = (id: string | null) =>
  profile.roles.find((r) => r.id === id)?.name ?? id;
const participant = (id: string | null) => {
  const token = page.value?.tokens.find(
    (t) => t.grimoire_participant_id === id,
  );
  return id && token ? token.player?.display_name || token.player_name : "";
};
function eventText(e: ArchiveGame["grimoire_events"][number]) {
  const actor = [participant(e.by_participant_id), name(e.by_role_id)]
    .filter(Boolean)
    .join(" / ");
  return [
    e.player_name || participant(e.participant_id) || name(e.role_id),
    eventTypeOptionLabel(e.event_type),
    e.status_source,
    name(e.old_role_id),
    name(e.new_role_id),
    e.old_alignment,
    e.new_alignment,
    e.cause && words(e.cause),
    actor && "by " + actor,
  ]
    .filter(Boolean)
    .join(" · ");
}
const words = (value: string) => value.toLowerCase().replaceAll("_", " ");
</script>
<template>
  <article class="detail">
    <a href="#games">← Games</a>
    <div
      class="grid md:grid-cols-[1fr_max-content] gap-x-4 gap-y-8 bg-stone-200 dark:bg-stone-950 px-7 py-4 shadow-lg"
    >
      <div>
        <header class="game-heading">
          <Token
            v-if="game.is_storyteller || game.player_characters.length"
            size="md"
            :character="
              game.is_storyteller
                ? {
                    name: 'STORYTELLER',
                    role: { token_url: '/img/role/storyteller.webp' },
                  }
                : game.player_characters.at(-1)
            "
            alignmentArt
          />
          <div>
            <h1>
              {{ game.script || "A game played" }} on
              {{
                new Intl.DateTimeFormat(undefined, {
                  dateStyle: "long",
                  timeZone: "UTC",
                }).format(new Date(game.date))
              }}
              <IconUI
                v-if="game.favorite"
                id="star"
                class="text-primary"
                size="lg"
              />
            </h1>
            <p class="flex items-center gap-1 justify-center md:justify-start">
              <Avatar
                size="xxs"
                :value="images.get(profile.avatar || '') || defaultAvatar"
                alt=""
              />
              {{
                game.player_characters.length || game.is_storyteller
                  ? "With"
                  : "Recorded by"
              }}
              {{ profile.display_name || profile.username }}
              {{
                game.player_characters.length || game.is_storyteller ? "as" : ""
              }}
            </p>
            <div class="history-line">
              <strong v-if="game.is_storyteller">Storyteller</strong>
              <span
                v-for="(c, i) in game.is_storyteller
                  ? []
                  : game.player_characters"
                :class="
                  c.alignment === 'GOOD'
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-red-700 dark:text-red-400'
                "
              >
                <template v-if="i"> → </template
                ><a
                  :href="
                    '#browse/roles/' + encodeURIComponent(c.role_id || c.name)
                  "
                  >{{ c.name }}</a
                ><template v-if="c.related"> ({{ c.related }})</template>
              </span>
              <WinIcon
                v-if="!game.is_storyteller"
                :result="gameResult(statsRecords([game])[0])"
              />
            </div>
          </div>
        </header>
        <div class="archive-metadata">
          <dl
            v-for="row in [
              {
                Result:
                  game.win_v2 === 'GOOD_WINS'
                    ? 'Good Won'
                    : game.win_v2 === 'EVIL_WINS'
                      ? 'Evil Won'
                      : '',
                Ending: [
                  game.end_trigger !== 'NOT_RECORDED' &&
                    words(game.end_trigger),
                  game.end_trigger_type && words(game.end_trigger_type),
                  game.end_trigger_cause && words(game.end_trigger_cause),
                  name(game.end_trigger_role_id),
                  game.end_trigger_subtype,
                  game.end_trigger_note,
                ]
                  .filter(Boolean)
                  .join(' · '),
              },
              {
                [storytellers.length > 1 ? 'Storytellers' : 'Storyteller']:
                  storytellers.length ? storytellers : null,
                Players: game.player_count,
                Travelers: game.traveler_count,
              },
              {
                Community: game.community_name,
                Location: [
                  game.location_type === 'IN_PERSON' ? 'In Person' : 'Online',
                  game.location && '(' + game.location + ')',
                ]
                  .filter(Boolean)
                  .join(' '),
              },
            ]"
          >
            <template v-for="(value, key) in row"
              ><div v-if="value">
                <dt>{{ key }}</dt>
                <dd>
                  <span v-if="Array.isArray(value)">
                    <template v-for="(name, i) in value" :key="name">{{ i ? ', ' : '' }}<NuxtLink :to="friendHref(name)" :class="{ underline: friendHref(name) }">{{ name }}</NuxtLink></template>
                  </span>
                  <template v-else><Avatar
                    v-if="
                      key === 'Community' && images.has(game.community_icon)
                    "
                    class="border-stone-800 flex-shrink" size="xs"
                    :value="images.get(game.community_icon)"
                    alt=""
                  />{{ value }}</template>
                </dd>
              </div></template
            >
          </dl>
        </div>
        <div class="flex flex-wrap gap-2 mb-4">
          <Badge v-for="tag in game.tags" variant="soft" size="sm">{{
            tag
          }}</Badge>
          <Badge
            v-if="game.ignore_for_stats"
            icon="disabled"
            color="negative"
            variant="soft"
            size="sm"
            >Ignored for Stats</Badge
          >
          <Badge
            v-if="['PRIVATE', 'FRIENDS_ONLY'].includes(game.privacy)"
            icon="eye-slash"
            color="negative"
            variant="soft"
            size="sm"
            >{{
              game.privacy === "PRIVATE" ? "Private" : "Friends Only"
            }}</Badge
          >
        </div>
        <template
          v-for="[label, entries] of [
            ['Demon Bluffs', game.demon_bluffs],
            [fabledLabel, game.fabled],
          ] as const"
        >
          <section
            v-if="entries.length"
            class="my-4 flex flex-wrap items-center gap-3"
          >
            <span class="text-sm text-stone-600 dark:text-stone-400">{{
              label
            }}</span>
            <div class="flex flex-wrap gap-2">
              <a
                v-for="entry in entries"
                :href="
                  '#browse/roles/' +
                  encodeURIComponent(entry.role_id || entry.name)
                "
              >
                <Token
                  size="sm"
                  :character="{
                    name: entry.name,
                    role:
                      entry.role ||
                      profile.roles.find((r) => r.id === entry.role_id),
                  }"
                />
              </a>
            </div>
          </section>
        </template>
      </div>
      <div class="flex flex-col items-center gap-2">
        <img
          v-if="images.has(game.script_logo)"
          :src="images.get(game.script_logo)"
          alt=""
          class="hidden md:block object-contain w-48 xl:w-64 h-48 xl:h-64"
        />
        <a
          v-if="game.script_id && game.script"
          :href="'#script/' + game.script_id"
          class="rounded border px-4 py-1"
          >View script</a
        >
      </div>
      <section
        v-if="game.notes || game.image_urls.length"
        class="md:col-span-2"
      >
        <h2 class="clear-both notes-heading">Notes and Images</h2>
        <MarkdownRenderer
          v-if="game.notes"
          class="notes"
          :source="game.notes"
          :options="{ html: false }"
        />
        <div v-if="game.image_urls.length" class="flex flex-wrap gap-5">
          <template v-for="(id, i) in game.image_urls"
            ><button
              v-if="images.has(id)"
              @click="openPhoto(id)"
              :aria-label="'View original photo ' + (i + 1)"
            >
              <img
                class="thumbnail"
                :src="images.get(id)"
                :alt="'Game photo ' + (i + 1)"
              />
            </button>
            <p v-else>Photo {{ i + 1 }} unavailable at export</p></template
          >
          <dialog
            ref="photoDialog"
            aria-label="Original game photo"
            class="archive-photo"
            @close="photo = ''"
          >
            <figure v-if="photo">
              <img :src="images.get(photo)" alt="Original game photo" /><button
                @click="photoDialog?.close()"
              >
                Close photo
              </button>
            </figure>
          </dialog>
        </div>
      </section>
    </div>
    <section v-if="page" class="board-section">
      <div
        class="grimoire script-bg relative bg-cover bg-center text-white"
        :class="[
          scriptBgClasses(game.script, images.has(game.script_background)),
          {
            'grimoire--night': page.page_type === 'NIGHT',
          },
        ]"
        :style="
          game.script_background && images.has(game.script_background)
            ? {
                backgroundImage:
                  'url(' + images.get(game.script_background) + ')',
              }
            : {}
        "
      >
        <div class="grimoire-title-wrapper">
          <h3 class="grimoire-title">
            {{ page.title?.trim() || "Page " + (index + 1) }}
          </h3>
          <div class="grimoire-pager" aria-live="polite">
            Page {{ index + 1 }} of {{ game.grimoire.length }}
          </div>
        </div>
        <div class="overflow-scroll" @click="openRole">
          <Grimoire
            v-if="page.tokens.length"
            :tokens="page.tokens as any"
            readonly
            :death-tooltips="deathTooltips"
          />
          <p v-else class="text-center p-8">No seats recorded.</p>
        </div>
        <div
          v-if="
            index === game.grimoire.length - 1 &&
            ['GOOD_WINS', 'EVIL_WINS'].includes(game.win_v2)
          "
          class="winning-team"
          :class="game.win_v2 === 'GOOD_WINS' ? 'good' : 'evil'"
        >
          <span>{{ game.win_v2 === "GOOD_WINS" ? "Good" : "Evil" }}</span>
          won!
        </div>
        <Button
          v-if="index > 0"
          icon="journal-prev"
          size="sm"
          class="absolute bottom-1 left-1 z-20"
          @click="index--"
          >Previous page</Button
        >
        <Button
          v-if="index + 1 < game.grimoire.length"
          icon="journal-next"
          size="sm"
          class="absolute bottom-1 right-1 z-20"
          @click="index++"
          >Next page</Button
        >
      </div>
      <details v-if="page.tokens.length" class="mt-3">
        <summary>Seat details</summary>
        <ol class="seats">
          <li v-for="t in page.tokens" :key="t.order">
            <strong><NuxtLink :to="friendHref(t.player?.username)" :class="{ underline: friendHref(t.player?.username) }">{{ t.player?.display_name || t.player_name || "Unnamed seat" }}</NuxtLink></strong>
            <p>
              <img
                v-if="images.has(t.role?.token_url ?? '')"
                class="icon"
                :src="images.get(t.role!.token_url)"
                alt=""
              />
              {{ t.role?.name || name(t.role_id) || "Unknown character" }} ·
              {{ words(t.alignment) }}
            </p>
            <p v-if="t.related_role_id">
              Related character · {{ name(t.related_role_id) }}
            </p>
            <p v-if="t.is_dead || t.used_ghost_vote">
              {{
                [t.is_dead && "Dead", t.used_ghost_vote && "Ghost vote used"]
                  .filter(Boolean)
                  .join(" · ")
              }}
            </p>
            <p v-for="r in t.reminders">
              <img
                v-if="images.has(r.token_url)"
                class="icon"
                :src="images.get(r.token_url)"
                alt=""
              />
              {{ r.reminder }}
            </p>
          </li>
        </ol>
      </details>
    </section>
    <section v-if="eventRows.length">
      <h3>Recorded events</h3>
      <ul>
        <li v-for="e in eventRows" :key="e.id">
          {{ eventText(e) }}
        </li>
      </ul>
    </section>
  </article>
</template>
