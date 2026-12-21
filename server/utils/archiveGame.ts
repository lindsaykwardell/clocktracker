import { useScripts } from "../../composables/useScripts";
import { alignmentSuffix } from "../../composables/useRoleImage";
import type { GameRecord } from "./anonymizeGame";

// Project from the visibility-checked detail record. Account IDs, storage history,
// profile relations, and editor bookkeeping do not belong in the portable file.
export function archiveGame(
  game: GameRecord,
  asset: (source: string, photo?: boolean) => string,
) {
  const role = (
    value?: {
      token_url: string;
      id?: string;
      name?: string;
      type?: string;
      initial_alignment?: string;
    } | null,
    alignment?: string,
  ) => {
    if (!value) return null;
    const { id, name, type, initial_alignment } = value;
    const suffix = alignmentSuffix(value, alignment);
    const variant =
      suffix && /^\/img\/role\/[\w-]+\.(?:webp|png)$/.test(value.token_url)
        ? {
            suffix,
            image: asset(
              value.token_url.replace(/\.(?:webp|png)$/, suffix + ".webp"),
            ),
          }
        : null;
    return {
      variant,
      id,
      name,
      type,
      initial_alignment,
      token_url: asset(value.token_url),
    };
  };
  const characters = (items: GameRecord["player_characters"]) =>
    items.map((c) => ({
      name: c.name,
      role_id: c.role_id,
      role: role(c.role, c.alignment),
      related: c.related,
      related_role_id: c.related_role_id,
      related_role: role(c.related_role),
      alignment: c.alignment,
    }));
  return {
    id: game.id,
    user_id: "owner",
    user: { username: game.user.username },
    created_at: game.created_at,
    date: game.date.toISOString().slice(0, 10),
    script: game.script,
    script_id: game.script_id,
    privacy: game.privacy,
    script_version: game.associated_script?.version,
    script_background: asset(game.associated_script?.background ?? ""),
    script_logo: asset(game.associated_script?.logo || useScripts().scriptLogo(game.script || "")),
    community_slug: game.community?.slug,
    community_name: game.community_name,
    community_icon: asset(game.community?.icon || ""),
    location: game.location,
    location_type: game.location_type,
    player_count: game.player_count,
    traveler_count: game.traveler_count,
    tags: game.tags,
    storyteller: game.storyteller,
    co_storytellers: game.co_storytellers,
    is_storyteller: game.is_storyteller,
    ignore_for_stats: game.ignore_for_stats,
    notes: game.notes,
    win_v2: game.win_v2,
    end_trigger: game.end_trigger,
    end_trigger_type: game.end_trigger_type,
    end_trigger_cause: game.end_trigger_cause,
    end_trigger_role_id: game.end_trigger_role_id,
    end_trigger_role: role(game.end_trigger_role),
    end_trigger_note: game.end_trigger_note,
    end_trigger_subtype: game.end_trigger_subtype,
    end_trigger_participant_id: game.end_trigger_participant_id,
    end_trigger_participant_alignment: game.end_trigger_participant_alignment,
    player_characters: characters(game.player_characters),
    demon_bluffs: game.demon_bluffs.map(({ name, role_id, related, role: characterRole }) => ({
      name,
      role_id,
      related,
      role: role(characterRole),
    })),
    fabled: game.fabled.map(({ name, role_id, role: characterRole }) => ({ name, role_id, role: role(characterRole) })),
    image_urls: game.image_urls.map((source) => asset(source, true)),
    grimoire_events: game.grimoire_events.map(
      ({ game_id, created_at, ...event }) => event,
    ),
    grimoire: game.grimoire.map((page) => ({
      title: page.title,
      page_type: page.page_type,
      tokens: page.tokens.map((t) => ({
        player_id:
          t.player_id === game.user_id ? "owner" : (t.player?.username ?? null),
        player_name: t.player_name,
        player: t.player_id && t.player
          ? { username: t.player.username, display_name: t.player.display_name, avatar: asset(t.player.avatar || "") }
          : null,
        grimoire_participant_id: t.grimoire_participant_id,
        order: t.order,
        role_id: t.role_id,
        role: role(t.role, t.alignment),
        related_role_id: t.related_role_id,
        related_role: role(t.related_role),
        alignment: t.alignment,
        is_dead: t.is_dead,
        used_ghost_vote: t.used_ghost_vote,
        reminders: (t.reminders ?? []).map((r) => ({
          reminder: r.reminder,
          role_reminder: r.role_reminder,
          token_url: asset(r.token_url),
          role_reminder_id: r.role_reminder_id,
          is_custom: r.is_custom,
        })),
      })),
    })),
  };
}
