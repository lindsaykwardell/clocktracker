import { useRoles as createRoleStore, type RoleRecord } from "../composables/useRoles";
import { createPinia } from "pinia";
import { useGames as createGameStore } from "../composables/useGames";
import type { GameNavigationList } from "../composables/useGameNavigation";
import defaultAvatar from "../public/img/default.png";
import defaultScript from "../public/img/custom-script.webp";
import { ref, shallowRef, markRaw } from "vue";
import { Status } from "../composables/useFetchStatus";
import type { GameRecord } from "../composables/useGames";
import type { RoleStatCardRecord } from "../composables/useRoleStatCards";
import type { archiveGame } from "../server/utils/archiveGame";

type Role = NonNullable<RoleStatCardRecord["role"]> & {
  reminders?: { id: number; reminder: string; role_id: string; type?: string }[];
};
export type ArchiveGame = ReturnType<typeof archiveGame> & {
  local_script?: Profile["scripts"][number];
  favorite: boolean;
};
type Profile = {
  version: number;
  exported: string;
  privacy?: string;
  username: string;
  avatar?: string;
  display_name?: string;
  bio?: string;
  pronouns?: string | null;
  location?: string | null;
  roles: Role[];
  friends?: { username: string; display_name: string; avatar: string; pronouns?: string | null; bio?: string; location?: string | null }[];
  communities?: { name: string; slug: string; description?: string; location?: string; time_zone?: string; links?: string[]; icon: string }[];
  scripts: { id: number; background?: string; logo?: string; roles: Role[]; name?: string; version?: string; author?: string; type?: string; description?: string; website?: string; json?: string | null }[];
  charts: import("../server/generated/prisma/client").Chart[];
  role_stat_cards: RoleStatCardRecord[];
  generalCards: boolean;
};

function readBlocks<T>(kind: string): T[] {
  return Array.from(
    document.querySelectorAll(`script[data-kind="${kind}"]`),
    (node) => {
      const value = JSON.parse(node.textContent!);
      node.remove();
      return value;
    },
  );
}
export const [profile] = readBlocks<Profile>("profile");
profile.scripts.push(...readBlocks<Profile["scripts"][number]>("script"));
export const friendLink = (username: string) => "#friend/" + encodeURIComponent(username);
const friendLinks = new Map((profile.friends ?? []).map(f => [f.username.toLowerCase(), friendLink(f.username)]));
export function friendHref(name?: string | null) {
  return name ? friendLinks.get(name.trim().replace(/^@/, "").toLowerCase()) : undefined;
}
const archivedGames = readBlocks<ArchiveGame>("game");
const scripts = new Map(profile.scripts.map((s) => [s.id, s]));
for (const { local_script } of archivedGames) {
  if (local_script && !scripts.has(local_script.id)) {
    scripts.set(local_script.id, local_script);
    profile.scripts.push(local_script);
  }
}
export const games = archivedGames.map((game) => {
  const script = game.script_id ? scripts.get(game.script_id) : null;
  return {
    ...game,
    associated_script: script,
    script_id: script?.id ?? null,
  };
});
export const images = new Map(readBlocks<[string, string]>("image"));

for (const game of games) {
  for (const image of game.image_urls) {
    if (image.startsWith("data:image/")) images.set(image, image);
  }
}

// The shared stats components consume the same JSON representation as the live
// client. Archive records omit the mutation and account fields of that API.
export function statsRecords(records: ArchiveGame[]) {
  return records as unknown as GameRecord[];
}
const roleStore = createRoleStore(createPinia());
for (const role of profile.roles) {
  roleStore.roles.set(role.id.toLowerCase(), { ...role, reminders: role.reminders ?? [] } as RoleRecord);
}
export const useRoles = () => ({
  getRole: roleStore.getRole,
  getAllRoles: roleStore.getAllRoles,
  getRoleByType: roleStore.getRoleByType,
  getRemindersForRoles: roleStore.getRemindersForRoles,
  fetchRoles: () => Promise.resolve(),
});
export const useMe = () =>
  ref({ status: Status.SUCCESS, data: { username: profile.username, user_id: "owner", display_name: profile.display_name, avatar: images.get(profile.avatar || "") || defaultAvatar, communities: (profile.communities ?? []).map((c,i) => ({ ...c, id: i+1, icon: images.get(c.icon) || defaultAvatar })) } });
export const useStatsDebug = () => ({ enabled: ref(false) });

export const useFriends = () => ({
  getFriends: (profile.friends ?? []).map(f => ({ ...f, user_id: f.username, avatar: images.get(f.avatar) || defaultAvatar })),
  getCommunityMembers: [], friends: { status: Status.SUCCESS }, fetchCommunityMembers() {},
});
const displayGames = statsRecords(games.map(game => ({
  ...game,
  image_urls: game.image_urls.map(id => images.get(id) || ""),
  community: game.community_icon ? { icon: images.get(game.community_icon) || defaultAvatar } : null,
  associated_script: {
    ...game.associated_script,
    version: game.script_version,
    background: images.get(game.script_background),
    logo: images.get(game.script_logo) || defaultScript,
  },
  grimoire: game.grimoire.map(page => ({
    ...page,
    tokens: page.tokens.map(token => ({
      ...token,
      player: token.player && { ...token.player, avatar: images.get(token.player.avatar) || defaultAvatar },
    })),
  })),
})));
const store = createGameStore(createPinia());
store.players.set(profile.username, { status: Status.SUCCESS, data: games.length });
for (const game of displayGames) store.games.set(game.id, { status: Status.SUCCESS, data: markRaw(game) });
export const useGames = () => ({
  getTagsByPlayer: store.getTagsByPlayer,
  getLocationsByPlayer: store.getLocationsByPlayer,
  getCommunityNamesByPlayer: store.getCommunityNamesByPlayer,
  getRecentScripts: store.getRecentScripts,
  fetchPlayerGames() {},
  getGame: store.getGame,
  getLastCharater: store.getLastCharater,
  getPreviouslyTaggedByPlayer: store.getPreviouslyTaggedByPlayer,
  getByPlayer: () => ({ status: Status.SUCCESS, data: displayGames }),
});
const favorites = games.filter(g => g.favorite).map(g => ({ game_id: g.id }));
export const useUsers = () => ({
  getUser: () => ({ status: Status.SUCCESS, data: { user_id: "owner" } }),
  getUserById: () => ({ status: Status.SUCCESS, data: { favorites } }),
});
export const useUser = () => ref(window.archiveFolder ? { id: "owner" } : null);
export const useSelectMultipleGames = () => ({ enabled: false, selectedGames: [] });
export const useGameLinks = () => ({
  canViewGame: () => true,
  getGameLink: (game: GameRecord) => "/game/" + game.id,
});
const navigation = shallowRef<GameNavigationList | null>(null);
export const useGameNavigationList = () => navigation;
