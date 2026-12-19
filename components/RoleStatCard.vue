<template>
  <component :is="component"
    class="relative flex gap-3 rounded-lg"
    :class="{
      'bg-stone-300/30 dark:bg-stone-900/40': !isDimmed,
      'bg-stone-300/15 dark:bg-stone-900/20': isDimmed,
      'flex-col p-4 pt-6' : variant == 'vertical',
      'items-center p-3 pr-8' : variant == 'horizontal',
      'border dark:border-stone-700/50' : !isFavorite,
      'border border-primary' : isFavorite,
      'is-hidden-card': isConfiguredAsHidden && showHiddenStyling,
      'text-[#716a65] dark:text-[#928b86]': isDimmed,
    }"
    >
    <Button
      v-if="showFavoriteControl"
      @click="emit('toggleFavorite')"
      :title="isFavorite ? 'Remove from favorites' : 'Add to favorites'"
      variant="filled"
      :color="isFavorite ? 'primary' : 'contrast'"
      icon="star"
      display="icon-only"
      circular
      size="xs"
      class="absolute"
      :class="{
        'top-1 right-1' : variant == 'vertical',
        'top-2 right-2' : variant == 'horizontal',
      }"
    >
      {{ isFavorite ? "Remove from favorites" : "Add to favorites" }}
    </Button>

    <template v-if="variant == 'vertical'">
      <h3 
        class="font-sorts text-center text-balance text-lg lg:text-xl"
      >
        {{ result.metricLabel }}
      </h3>
    </template>

    <div 
      v-if="showRoleImage"
      class="flex flex-col items-center gap-3 transition-[opacity,filter]"
      :class="[
        variant == 'horizontal' ? 'card-token' : '',
        isDimmed ? 'opacity-30' : '',
      ]"
    >
      <Token
        :character="character"
        :size="variant == 'horizontal' ? 'md' : 'lg'"
      />
    </div>

    <div 
      class="flex flex-col"
      :class="variant == 'vertical' ? 'text-center gap-3 max-w-56 mx-auto' : ''"
    >
      <template v-if="variant == 'horizontal'">
        <h3 
          class="font-sorts text-balance lg:text-lg"
        >
          {{ result.metricLabel }}
        </h3>
      </template>

      <p 
        class="text-sm"
        :class="variant == 'vertical' ? 'text-balance' : 'text-pretty'"
      >
        {{ result.sentence }}
      </p>

      <p
        v-if="result.subtitle"
        class="text-xs"
        :class="[
          variant == 'vertical' ? 'text-balance' : 'text-pretty',
          isDimmed ? '' : 'text-stone-500 dark:text-stone-400',
        ]"
      >
        {{ result.subtitle }}
      </p>

    </div>

    <!-- Character pages pass global previews without games: nothing to explain there. -->
    <template v-if="statsDebug.enabled.value && games.length">
      <Button
        @click="showDebug = true"
        title="Debug: which games feed this card"
        variant="filled"
        color="positive"
        icon="bug"
        display="icon-only"
        circular
        size="xs"
        class="absolute top-1 left-1 z-10"
      >
        Debug: {{ result.metricLabel }}
      </Button>
      <StatsDebugDialog
        v-model:visible="showDebug"
        :title="`${result.metricLabel}: games`"
        :summary="debugSummary"
        :warning="debugWarning"
        :rows="debugRows"
      />
    </template>
  </component>
</template>

<script setup lang="ts">
import type { GameRecord } from "~/composables/useGames";
import type { RoleStatCardRecord } from "~/composables/useRoleStatCards";
import {
  buildRoleStatCardResult,
  explainRoleStatCard,
  getRoleStatCardDefinition,
} from "~/composables/useRoleStatCards";
import { useStatsDebug } from "~/composables/useStatsDebug";

const props = withDefaults(
  defineProps<{
    component?: "li" | "div";
    card: RoleStatCardRecord & {
      preview?: {
        count: number;
        metricLabel: string;
        sentence: string;
        subtitle?: string | null;
        isHiddenLocked?: boolean;
        displayRole?: {
          id: string;
          name: string;
          token_url: string;
          type: string;
          initial_alignment: "GOOD" | "EVIL" | "NEUTRAL";
        } | null;
      };
    };
    games: GameRecord[];
    isMe: boolean;
    username?: string;
    showFavoriteControl?: boolean;
    isFavorite?: boolean;
    showZeroOverlay?: boolean;
    showHiddenStyling?: boolean;
    showRoleImage?: boolean;
    tokenSize?: "md" | "lg";
    variant?: "vertical" | "horizontal";
}>(),
  { 
    component:"li",
    variant:"vertical",
    showHiddenStyling: true,
    showRoleImage: true,
  }
);

const emit = defineEmits(["toggleFavorite"]);

const result = computed(() => {
  if (props.card.preview) return props.card.preview;
  return buildRoleStatCardResult(
    props.card,
    props.games,
    props.isMe,
    props.username
  );
});

// A card the player hasn't reached yet, on pages that show those (the cards page).
// Its background is lighter (half the card tint), so it reads as empty.
// The token fades (it's decoration); the text keeps the lightest
// colour that still passes 4.5:1 on that lighter card (#716a65 on #f5f4f3,
// 4.8:1; #928b86 on #262321 in dark mode, 4.65:1), instead of fading the
// whole card.
const isDimmed = computed(() => !!props.showZeroOverlay && result.value.count === 0);

const isConfiguredAsHidden = computed(() => {
  const definition = getRoleStatCardDefinition(props.card.metric_key);
  return !!definition?.hidden;
});

const character = computed(() => {
  if (result.value.isHiddenLocked) {
    return {
      name: "",
      role: {
        id: "",
        name: "",
        token_url: "",
        type: "",
        initial_alignment: "NEUTRAL" as const,
      },
    };
  }

  const role = props.card.role ?? result.value.displayRole;
  if (!role) return null;

  return {
    name: role.name,
    alignment: role.initial_alignment,
    role: {
      id: role.id,
      name: role.name,
      token_url: role.token_url,
      type: role.type,
      initial_alignment: role.initial_alignment,
    },
  };
});

const statsDebug = useStatsDebug();
const showDebug = ref(false);

// Only worked out while the dialog is open: it runs the card once per game.
const debugResult = computed(() =>
  showDebug.value
    ? explainRoleStatCard(props.card, props.games, props.isMe, props.username)
    : null
);

const debugSummary = computed(() => {
  const debug = debugResult.value;
  if (!debug) return "";
  const counting = debug.rows.filter((row) => row.count > 0).length;
  return `Count ${debug.total}, from ${counting} of ${debug.rows.length} games.`;
});

const debugWarning = computed(() => {
  const debug = debugResult.value;
  if (!debug || debug.sum === debug.total) return null;
  return `The per-game counts add up to ${debug.sum}, not ${debug.total}: this card doesn't add up game by game.`;
});

const debugRows = computed(() =>
  (debugResult.value?.rows ?? []).map((row) => ({
    id: row.game.id,
    date: new Date(row.game.date).toLocaleDateString(),
    script: row.game.script,
    value: row.count > 0 ? `+${row.count}` : "0",
    counts: row.count > 0,
    reason: row.reason,
    details: row.events,
  }))
);

const roleLink = computed(() => {
  const role = props.card.role ?? result.value.displayRole;
  if (!role?.name) return null;
  return `/roles/${role.name.toLowerCase().replace(/ /g, "_")}`;
});

</script>

<style>
  /* Any token, also the empty placeholder (no character, so no .token class). */
  .card-token > * {
    inline-size: 5.5rem;
    block-size: 5.5rem;
  }

  .is-hidden-card {
    background: repeating-linear-gradient(
      -55deg,
      theme(colors.stone.50),
      theme(colors.stone.50) 10px,
      theme(colors.stone.100) 10px,
      theme(colors.stone.100) 20px
    );
  }

  .dark .is-hidden-card {
    background: repeating-linear-gradient(
      -55deg,
      theme(colors.stone.900 / 40%),
      theme(colors.stone.900 / 40%) 10px,
      theme(colors.stone.800 / 40%) 10px,
      theme(colors.stone.800 / 40%) 20px
    );
  }
</style>
