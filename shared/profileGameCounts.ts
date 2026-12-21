type ProfileGame = {
  is_storyteller: boolean;
  co_storytellers: string[];
  ignore_for_stats: boolean;
  player_characters: { role_id: string | null; role: { type?: string } | null }[];
};

export function isProfileStoryteller(game: Pick<ProfileGame, "is_storyteller" | "co_storytellers">, username: string) {
  return game.is_storyteller || game.co_storytellers.includes(username);
}

export function mostPlayedRoleId(games: Pick<ProfileGame, "ignore_for_stats" | "player_characters">[]) {
  const characterCounts = games
    .filter((game) => !game.ignore_for_stats)
    .reduce((acc, game) => {
      // Count each distinct playable role_id once per game to avoid double-counting swaps.
      const roleIds = new Set(
        game.player_characters
          .filter(
            (character) =>
              character?.role_id &&
              character.role?.type !== "FABLED" &&
              character.role?.type !== "LORIC"
          )
          .map((character) => character.role_id as string)
      );

      for (const roleId of roleIds) {
        acc[roleId] = (acc[roleId] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);

  const sortedCharacters = Object.entries(characterCounts).sort(
    (a, b) => b[1] - a[1]
  );

  return sortedCharacters[0]?.[0];
}
