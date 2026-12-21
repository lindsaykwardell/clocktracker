<script setup lang="ts">
import { computed, reactive, ref, watchEffect } from "vue";
import { MenuItem } from "@headlessui/vue";
import GameFilterMenu from "../components/GameFilterMenu.vue";
import GameSortControls from "../components/GameSortControls.vue";
import Button from "../components/Button.vue";
import Input from "../components/Input.vue";
import { games, profile, type ArchiveGame } from "./context";

const props = defineProps<{
  library: boolean;
  community?: string;
  scopedGames?: ArchiveGame[];
  friendPerspective?: (id: string) => import("../composables/useGames").GameRecord;

}>();
const emit = defineEmits<{ change: [ArchiveGame[]]; community: [string]; dateOrder: ["asc" | "desc" | null] }>();
const sort = ref("date"),
  order = ref("desc");
const from = ref(""),
  to = ref(""),
  min = ref(""),
  max = ref("");
const perspective = (g: ArchiveGame) => props.friendPerspective?.(g.id) ?? g;
const fields = {
  Community: (g: ArchiveGame) => [g.community_name.trim()],
  Location: (g: ArchiveGame) => [g.location.trim()],
  Tags: (g: ArchiveGame) => g.tags,
  Players: (g: ArchiveGame) => [
    ...g.co_storytellers,
    g.is_storyteller ? profile.username : (g.storyteller ?? ""),
    ...g.grimoire.flatMap((p) =>
      p.tokens.map((t) => t.player?.display_name || t.player_name),
    ),
  ],
  Character: (g: ArchiveGame) =>
    perspective(g).is_storyteller ? ["Storyteller"] : perspective(g).player_characters.map((c) => c.name),
  Alignment: (g: ArchiveGame) => perspective(g).player_characters.map((c) => c.alignment),
  Script: (g: ArchiveGame) => [g.script],
  Outcome: (g: ArchiveGame) => [g.win_v2],
  Ending: (g: ArchiveGame) => [g.end_trigger],
} satisfies Record<string, (game: ArchiveGame) => string[]>;
type Field = keyof typeof fields;
const source = props.scopedGames ?? games;
const keys: Field[] = props.library
  ? [
      "Character",
      "Alignment",
      "Script",
      "Location",
      ...(props.scopedGames && !props.friendPerspective ? [] : ["Community" as const]),
      "Outcome",
      "Ending",
      "Tags",
      "Players",
    ]
  : ["Community", "Location", "Tags"];
const labels: Record<Field, string> = {
  Character: "character",
  Alignment: "alignment",
  Script: "script",
  Location: "location",
  Community: "community",
  Outcome: "win/loss",
  Ending: "end trigger",
  Tags: "tag",
  Players: "player",
};
function display(key: Field, value: string) {
  if (!["Alignment", "Outcome", "Ending"].includes(key)) return value;
  return value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ");
}
const selected = reactive<Record<string, string[]>>({});
const choices: Record<string, string[]> = Object.fromEntries(
  keys.map((k) => [
    k,
    [...new Set(source.flatMap((g) => fields[k](g)).filter(Boolean))].sort(),
  ]),
);
choices.Alignment = ["GOOD", "EVIL"];
choices.Outcome = ["GOOD_WINS", "EVIL_WINS", "NOT_RECORDED"];
choices.Ending = [
  "NOT_RECORDED",
  "NO_LIVING_DEMON",
  "ADDITIONAL_WIN_CONDITION",
  "TWO_PLAYERS_LEFT_ALIVE",
  "GAME_ENDED_EARLY",
  "OTHER",
];
const sortValue = (g: ArchiveGame) => {
  switch (sort.value) {
    case "players":
      return (g.player_count ?? 0) + (g.traveler_count ?? 0);
    case "favorite":
      return Number(!g.favorite);
    case "character":
      return fields.Character(g).at(-1) ?? "";
    case "alignment":
      return fields.Alignment(g).at(-1) ?? "";
    case "location":
      return g.location_type + g.location;
    case "community_name":
      return g.community_name;
    case "script":
      return g.script;
    default:
      return g.date;
  }
};
function values(key: Field) {
  return key === "Community" && props.library && !props.friendPerspective
    ? props.community
      ? [props.community]
      : []
    : (selected[key] ?? []);
}
function choose(key: Field, select: HTMLSelectElement) {
  const value = select.value;
  if (props.library && !props.friendPerspective && key === "Community") emit("community", value);
  else if (key === "Tags" || key === "Players") {
    if (value && !values(key).includes(value))
      selected[key] = [...values(key), value];
    select.value = "";
  } else selected[key] = value ? [value] : [];
}
const ranges = [
  { label: "From", model: from },
  { label: "Through", model: to },
  { label: "Min players", model: min },
  { label: "Max players", model: max },
];
const chips = computed(() => [
  ...ranges
    .filter((r) => r.model.value !== "")
    .map((r) => ({
      label: r.label + " · " + r.model.value,
      remove: () => {
        r.model.value = "";
      },
    })),
  ...keys.flatMap((key) =>
    values(key).map((value) => ({
      label: key + " · " + display(key, value),
      remove: () => {
        if (props.library && !props.friendPerspective && key === "Community") emit("community", "");
        else selected[key] = values(key).filter((v) => v !== value);
      },
    })),
  ),
]);
const result = computed(() => {

  const matches = source.filter(
    (g) =>
      (!props.community || fields.Community(g).includes(props.community)) &&
      (!from.value || g.date >= from.value) &&
      (!to.value || g.date <= to.value) &&
      (!min.value || (g.player_count ?? 0) >= Number(min.value)) &&
      (!max.value || (g.player_count ?? 0) <= Number(max.value)) &&
      keys.every((k) =>
        (selected[k] ?? []).every((value) =>
          fields[k](g).some((option) => option === value),
        ),
      ),
  );
  if (props.library)
    matches.sort(
      (a, b) =>
        (order.value === "desc" ? -1 : 1) *
        (String(sortValue(a)).localeCompare(String(sortValue(b)), undefined, {
          numeric: true,
        }) ||
          a.date.localeCompare(b.date) ||
          String(a.created_at).localeCompare(String(b.created_at))),
    );
  return matches;
});
watchEffect(() => emit("change", result.value));
watchEffect(() => emit("dateOrder", sort.value === "date" ? (order.value === "asc" ? "asc" : "desc") : null));
</script>
<template>
  <div class="flex flex-col gap-3 min-w-0" :class="library && 'px-8 lg:px-12'">
    <div class="flex flex-col lg:flex-row gap-3">
      <div class="flex flex-col md:flex-row md:flex-wrap gap-3 items-center">
        <GameSortControls
          v-if="library"
          v-model:sort-by="sort"
          v-model:order-by="order"
        />
        <GameFilterMenu
          :label="library ? 'Filter Games' : 'Filter Stats'"
          :count="chips.length"
        >
          <MenuItem as="div" class="flex gap-2 items-center">
            <span>Dates</span>
            <Input
              v-model="from"
              type="date"
              aria-label="After Date"
              class="h-[32px] text-sm flex-grow text-black dark:text-white"
              @click.stop
            />
            <Input
              v-model="to"
              type="date"
              aria-label="Before Date"
              class="h-[32px] text-sm flex-grow text-black dark:text-white"
              @click.stop
            />
          </MenuItem>
          <MenuItem as="div" class="flex gap-2 items-center">
            <span class="whitespace-nowrap">Player Count</span>
            <Input
              v-model="min"
              type="number"
              min="0"
              placeholder="Min"
              aria-label="Min Players"
              class="h-[32px] text-sm flex-grow text-black dark:text-white"
              @click.stop
            />
            <Input
              v-model="max"
              type="number"
              min="0"
              placeholder="Max"
              aria-label="Max Players"
              class="h-[32px] text-sm flex-grow text-black dark:text-white"
              @click.stop
            />
          </MenuItem>
          <template v-for="key in keys" :key="key">
            <MenuItem v-if="choices[key].length" as="label" class="w-full"
              ><select
                @click.stop
                :aria-label="key"
                class="w-full rounded p-1 text-lg bg-stone-200 dark:bg-stone-600"
                :value="
                  key === 'Tags' || key === 'Players'
                    ? ''
                    : values(key)[0] || ''
                "
                @change="choose(key, $event.target as HTMLSelectElement)"
              >
                <option value="">Filter by {{ labels[key] }}</option>
                <option
                  v-for="v in choices[key].filter(
                    (v) =>
                      !(key === 'Tags' || key === 'Players') ||
                      !values(key).includes(v),
                  )"
                  :key="v"
                  :value="v"
                >
                  {{ display(key, v) }}
                </option>
              </select></MenuItem
            >
          </template>
        </GameFilterMenu>
      </div>
      <slot name="view" />
    </div>
    <div
      v-if="library || chips.length"
      class="flex flex-wrap gap-2 items-center"
    >
      <Button
        v-for="chip in chips"
        :key="chip.label"
        removableTag
        size="sm"
        :aria-label="'Remove ' + chip.label"
        @click="chip.remove"
        >{{ chip.label }}</Button
      >
      <Button
        v-if="chips.length > 1"
        variant="link"
        size="sm"
        @click="chips.forEach((c) => c.remove())"
        >Clear all</Button
      >
    </div>
  </div>
</template>
