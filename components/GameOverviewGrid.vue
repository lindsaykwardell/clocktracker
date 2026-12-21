<template>
  <GameGridCards v-bind="props" :select-multiple-games="selectMultipleGames"
    :last-character="lastCharacter" :can-view-game="canViewGame" :get-game-link="getGameLink"
    :is-my-game="isMyGame" :is-favorite="isFavorite" :full-image-url="fullImageUrl" />
</template>
<script setup lang="ts">

const gamesStore = useGames();
const users = useUsers();
const me = useMe();
const friends = useFriends();
const user = useUser();

const config = useRuntimeConfig();

const selectMultipleGames = useSelectMultipleGames();

const props = withDefaults(
  defineProps<{
    games: GameRecord[];
    onCardClick?: (game: GameRecord) => void;
    showCommunityCard?: boolean;
    showSingleGame?: boolean;
  }>(),
  {
    showCommunityCard: false,
    showSingleGame: false,
  }
);

const { getGameLink, canViewGame } = useGameLinks();

const lastCharacters = computed<
  Record<string, ReturnType<typeof gamesStore.getLastCharater>>
>(() => {
  const entries: Record<
    string,
    ReturnType<typeof gamesStore.getLastCharater>
  > = {};
  for (const game of props.games) {
    entries[game.id] = gamesStore.getLastCharater(game.id);
  }
  return entries;
});

const lastCharacter = (gameId: string) => lastCharacters.value[gameId];

function fullImageUrl(file: string) {
  if (file.startsWith("http")) return file;
  return `${config.public.supabase.url}/storage/v1/object/public/game-attachments/${file}`;
}

function isFavorite(game: GameRecord) {
  const user = users.getUserById(game.user_id);

  if (user.status !== Status.SUCCESS) return false;

  return user.data.favorites.some((f) => f.game_id === game.id);
}

function isMyGame(game: GameRecord) {
  if (me.value.status !== Status.SUCCESS) return false;

  return me.value?.data.user_id === game.user_id;
}

onMounted(() => {
  if (user.value?.id && friends.friends.status !== Status.SUCCESS) {
    friends.fetchFriends();
  }
});
</script>
