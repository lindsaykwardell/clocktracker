<script setup lang="ts">
import GameGridCards from "../components/GameGridCards.vue";
import type { FullCharacter, GameRecord } from "../composables/useGames";
import { useGames, useUsers } from "./context";
const props = defineProps<{ games: GameRecord[]; friendUsername?: string }>();
const store = useGames();
const favorites = new Set(useUsers().getUserById().data.favorites.map(g => g.game_id));
const selection = { enabled: false, selectedGames: [], toggleGame() {} };

// A friend card is a view of the owner's record. Keep that record intact for
// the detail page, statistics and the owner's own library.
const friendCards = computed(() => {
  const username = props.friendUsername?.toLowerCase();
  const cards = new Map<string, { game: GameRecord; character: FullCharacter }>();
  if (!username) return cards;
  for (const game of props.games) {
    const tagged = (t: GameRecord["grimoire"][number]["tokens"][number]) =>
      t.player?.username.toLowerCase() === username;
    const participantIds = new Set(game.grimoire.flatMap(page =>
      page.tokens.filter(tagged).map(t => t.grimoire_participant_id).filter(Boolean)
    ));
    const history: FullCharacter[] = [];
    for (const page of game.grimoire) {
      const seat = page.tokens.find(tagged) ?? page.tokens.find(t =>
        !t.player && t.grimoire_participant_id && participantIds.has(t.grimoire_participant_id)
      );
      if (seat) history.push({
        id: history.length, game_id: game.id, name: seat.role?.name || seat.role_id || "",
        role_id: seat.role_id, role: seat.role, alignment: seat.alignment ?? "NEUTRAL",
        related: null, related_role_id: seat.related_role_id, related_role: seat.related_role,
      });
    }
    const isStoryteller = !history.length && [game.storyteller, ...game.co_storytellers].some(
      name => name?.trim().replace(/^@/, "").toLowerCase() === username
    );
    const character: FullCharacter = history.at(-1) ?? {
      id: 0, game_id: game.id, name: isStoryteller ? "STORYTELLER" : "", alignment: "NEUTRAL",
      role_id: null, related_role_id: null, related: null,
      role: isStoryteller ? { token_url: "/img/role/storyteller.webp", type: "STORYTELLER", initial_alignment: "NEUTRAL" } : undefined,
    };
    cards.set(game.id, { game: { ...game, player_characters: history, is_storyteller: isStoryteller }, character });
  }
  return cards;
});
const cardGames = computed(() => props.friendUsername ? Array.from(friendCards.value.values(), c => c.game) : props.games);
const lastCharacter = (id: string) => friendCards.value.get(id)?.character ?? store.getLastCharater(id);
</script>
<template>
  <GameGridCards class="library" offline :games="cardGames" :select-multiple-games="selection"
    :last-character="lastCharacter" :can-view-game="() => true" :get-game-link="g => '#game/' + g.id"
    :is-my-game="() => false" :is-favorite="g => favorites.has(g.id)" :full-image-url="url => url" />
</template>
