import type { FullCharacter, GameRecord } from "../composables/useGames";

export function friendGame(game: GameRecord, username: string) {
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
  return { game: { ...game, player_characters: history, is_storyteller: isStoryteller }, character };
}
