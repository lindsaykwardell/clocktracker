<script setup lang="ts">
import Button from "../components/Button.vue";
import RoleStatCard from "../components/RoleStatCard.vue";
import SegmentedControl from "../components/SegmentedControl.vue";
import {
  groupRoleStatCards,
  normalizeSearchText,
} from "../utils/groupRoleStatCards";
import { computed, ref } from "vue";
import {
  buildRoleStatCardPreview,
  explainRoleStatCard,
  getGeneralCardDefinitions,
  getRoleCardDefinitions,
} from "../composables/useRoleStatCards";
import { profile, type ArchiveGame, statsRecords } from "./context";

const props = defineProps<{ games: ArchiveGame[]; favorites: boolean }>();
const query = ref(""),
  hideEmpty = ref(false),
  group = ref<"script" | "type" | "general">("script"),
  open = ref("");
const records = computed(() => statsRecords(props.games));
const allCards = computed(() => {
  const entries = profile.roles.flatMap((role) =>
    getRoleCardDefinitions(role.id).map((def) => ({ role, def })),
  );
  const general = profile.generalCards
    ? getGeneralCardDefinitions().map((def) => ({ role: null, def }))
    : [];
  const eligible = [...entries, ...general].flatMap(({ role, def }) => {
    const key = def.id + "/" + (role?.id ?? "");
    const favorite = profile.role_stat_cards.some(
      (c) =>
        !c.storyteller_only &&
        c.metric_key === def.id &&
        c.role_id === (role?.id ?? null),
    );
    const card = buildRoleStatCardPreview(
      def.id,
      records.value,
      true,
      role,
      profile.username,
    );
    if (
      props.favorites &&
      (def.hidden || !card?.preview.count || (!role && !favorite))
    )
      return [];
    if (!card) return [];
    return [
      {
        key,
        card,
        favorite,
      },
    ];
  });
  return props.favorites
    ? eligible
        .sort((a, b) => Number(b.favorite) - Number(a.favorite))
        .slice(0, 4)
    : eligible;
});
const sectionArt = import.meta.glob<string>(
  [
    "../public/img/{trouble-brewing,sects-and-violets,bad-moon-rising,fabled-loric,carousel}.webp",
    "../public/img/role/{townsfolk,outsider,minion,demon,traveller,fabled,loric}.webp",
  ],
  { eager: true, query: "?url", import: "default" },
);
const term = computed(() => normalizeSearchText(query.value));
function matchesSearch(card: (typeof allCards.value)[number]["card"]) {
  return (
    !term.value ||
    (!card.preview.isHiddenLocked &&
      [card.role?.name, card.preview.metricLabel].some(
        (s) => s && normalizeSearchText(s).includes(term.value),
      ))
  );
}
const sections = computed(() => {
  if (group.value === "general") {
    const cards = allCards.value
      .map((e) => e.card)
      .filter(
        (c) =>
          !c.role && matchesSearch(c) && (!hideEmpty.value || c.preview.count),
      );
    return cards.length
      ? [
          {
            key: "general",
            title: "General",
            image: "",
            achievedCount: 0,
            totalCount: 0,
            hiddenUnlockedCount: 0,
            cards,
          },
        ]
      : [];
  }
  return groupRoleStatCards(
    allCards.value.filter((e) => e.card.role).map((e) => e.card),
    {
      groupBy: group.value,
      isMe: true,
      hideEmpty: hideEmpty.value,
      matchesSearch,
    },
  );
});
const cardKey = (c: (typeof allCards.value)[number]["card"]) =>
  c.metric_key + "/" + (c.role_id ?? "");
const details = computed(() => {
  const selected = allCards.value.find((c) => c.key === open.value);
  return selected
    ? explainRoleStatCard(
        selected.card,
        records.value,
        true,
        profile.username,
      )?.rows.filter((r) => r.count)
    : [];
});
</script>
<template>
  <div v-if="favorites" class="mt-4 text-center">
    <ul class="grid gap-2 md:gap-4 grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <RoleStatCard
        v-for="entry in allCards"
        :key="entry.key"
        :card="entry.card"
        :games="records"
        :is-me="true"
        :username="profile.username"
      />
    </ul>
    <Button component="a" href="#achievements" color="primary" icon="grid" size="sm" class="mb-2 md:mb-0 inline-flex">All Cards</Button>
  </div>
  <div v-else>
    <div class="toolbar">
      <a href="#stats">← Back to Stats</a>
      <input
        aria-label="Search characters or cards"
        placeholder="Search characters or cards"
        type="search"
        v-model="query"
      />
      <label
        ><input type="checkbox" v-model="hideEmpty" /> Hide empty cards</label
      >
      <SegmentedControl
        v-model="group"
        label="Show cards"
        :options="[
          { value: 'script', label: 'By edition' },
          { value: 'type', label: 'By character type' },
          {
            value: 'general',
            label: 'General',
            disabled: !profile.generalCards,
          },
        ]"
      />
    </div>
    <h2>Statistic Cards</h2>
    <p class="text-center mb-8">
      Counts are attributed to each character’s ability based on recorded game
      data.
    </p>
    <section v-for="section in sections" :key="section.key" class="my-12">
      <div
        v-if="!term && section.image"
        class="flex flex-col items-center gap-4 mb-4"
      >
        <img
          :src="sectionArt['../public' + section.image]"
          :alt="section.title"
          class="w-64 object-contain"
        />
        <h3 class="sr-only">{{ section.title }}</h3>
        <p class="font-sorts text-2xl">
          <span class="sr-only">Completion: </span
          >{{ section.achievedCount }}/{{ section.totalCount }}
          <span v-if="section.hiddenUnlockedCount"
            >+{{ section.hiddenUnlockedCount }}</span
          >
        </p>
      </div>
      <ul class="grid gap-2 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
        <li
          v-for="card in section.cards"
          :key="cardKey(card)"
          class="flex flex-col"
        >
          <RoleStatCard
            component="div"
            :card="
              card.preview.isHiddenLocked
                ? { ...card, role_id: null, role: null }
                : card
            "
            :games="records"
            :is-me="true"
            :username="profile.username"
            :is-favorite="
              profile.role_stat_cards.some(
                (c) =>
                  !c.storyteller_only &&
                  c.metric_key === card.metric_key &&
                  c.role_id === card.role_id,
              )
            "
            show-zero-overlay
            variant="horizontal"
          />
          <button
            v-if="card.preview.count"
            class="text-sm underline"
            @click="open = open === cardKey(card) ? '' : cardKey(card)"
          >
            View contributing games
          </button>
          <ul v-if="open === cardKey(card)">
            <li v-for="row in details" :key="row.game.id">
              <a :href="'#game/' + row.game.id"
                >{{ row.game.date }} · {{ row.game.script }}</a
              >
            </li>
          </ul>
        </li>
      </ul>
    </section>
    <p v-if="!sections.length">No matching cards.</p>
  </div>
</template>
