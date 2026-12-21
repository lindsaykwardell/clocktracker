<script setup lang="ts">
import GameGridCards from "../components/GameGridCards.vue";
import type { FullCharacter, GameRecord } from "../composables/useGames";
import { useGames, useUsers } from "./context";
const props = defineProps<{ games: GameRecord[]; characterFor?: (id: string) => FullCharacter }>();
const store = useGames();
const favorites = new Set(useUsers().getUserById().data.favorites.map(g => g.game_id));
const selection = { enabled: false, selectedGames: [], toggleGame() {} };

</script>
<template>
  <GameGridCards class="library" offline :games="games" :select-multiple-games="selection"
    :last-character="props.characterFor ?? store.getLastCharater" :can-view-game="() => true" :get-game-link="g => '#game/' + g.id"
    :is-my-game="() => false" :is-favorite="g => favorites.has(g.id)" :full-image-url="url => url" />
</template>
