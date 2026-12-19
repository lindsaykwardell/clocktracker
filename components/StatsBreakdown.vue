<script setup lang="ts">
import type { GameRecord } from "~/composables/useGames";
defineProps<{
  mode: "player" | "storyteller";
  filteredGames: GameRecord[];
  username: string;
  isMe: boolean;
  asOf?: string;
}>();
</script>
<template>
  <!-- Most played / Game Size + Scripts -->
  <section>
    <StatsPlayerMostPlayed
      v-if="mode === 'player'"
      :games="filteredGames"
      :is-me="isMe"
      class="w-full xl:w-3/4 xl:mx-auto"
    />

    <div
      v-if="mode === 'storyteller'"
      class="w-full xl:w-3/4 xl:mx-auto grid grid-cols-4 lg:grid-cols-5 gap-x-2 md:gap-x-4 gap-y-8 md:gap-y-12 xl:gap-y-16"
    >
      <div class="col-span-4 lg:col-span-2 grid grid-cols-subgrid">
        <h2
          class="font-sorts text-center text-xl lg:text-2xl mb-2 lg:mb-4 col-span-4 lg:col-span-2"
        >
          Game Size
        </h2>

        <div class="col-span-4 lg:col-span-2 grid grid-cols-subgrid">
          <StatsStorytellerPlayercount
            :games="filteredGames"
            :username="username"
            class="col-span-2 lg:col-span-1"
          />

          <StatsStorytellerMinioncount
            :games="filteredGames"
            :username="username"
            class="col-span-2 lg:col-span-1"
          />
        </div>
      </div>

      <div class="col-span-4 lg:col-span-3 grid grid-cols-subgrid">
        <h2
          class="font-sorts text-center text-xl lg:text-2xl mb-2 lg:mb-4 col-span-4 lg:col-span-3"
        >
          Scripts Storytold
        </h2>

        <div class="col-span-4 lg:col-span-3 grid grid-cols-subgrid">
          <StatsStorytellerScriptTypes
            :games="filteredGames"
            :username="username"
            class="col-span-2 lg:col-span-1"
          />

          <StatsStorytellerTopScripts
            :games="filteredGames"
            :username="username"
            class="col-span-2"
          />
        </div>
      </div>
    </div>
  </section>

  <!-- Player alignment -->
  <section>
    <StatsPlayerAlignment
      v-if="mode === 'player'"
      :games="filteredGames"
      :is-me="isMe"
      class="w-full xl:w-3/4 xl:mx-auto"
    />
  </section>

  <!-- Games over time -->
  <section>
    <StatsPlayerGamesOverTime
      :as-of="asOf"
      v-if="mode === 'player'"
      :games="filteredGames"
      :is-me="isMe"
      class="w-full xl:w-3/4 xl:mx-auto"
    />

    <StatsStorytellerGamesOverTime
      :as-of="asOf"
      v-if="mode === 'storyteller'"
      :games="filteredGames"
      :is-me="isMe"
      :username="username"
      class="w-full xl:w-3/4 xl:mx-auto"
    />
  </section>
</template>
