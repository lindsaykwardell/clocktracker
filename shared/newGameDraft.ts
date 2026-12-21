import dayjs from "dayjs";
import {
  GameEndTrigger,
  GameEndTriggerType,
  GameEndTriggerCause,
  WinStatus_V2,
  GrimoireEventCause,
  GrimoireEventType,
} from "~/composables/useGames";

import { reactive } from "vue";
import { firstGrimoirePage } from "~/composables/useGrimoirePreferences";

export function newGameDraft(dayNight: boolean, privacy: string) {
  return reactive<{
    date: string;
    script: string;
    script_id: number | null;
    bgg_id: number | null;
    ls_game_id: number | null;
    storyteller: string;
    co_storytellers: string[];
    is_storyteller: boolean;
    location_type: "ONLINE" | "IN_PERSON";
    location: string;
    community_name: string;
    community_id: number | null;
    player_count: number | null;
    traveler_count: number | null;
    player_characters: {
      name: string;
      role_id: string | null;
      alignment: "GOOD" | "EVIL" | "NEUTRAL" | undefined;
      showRelated: boolean;
      related: string;
      related_role_id: string | null;
      role?: {
        token_url: string;
        name: string;
        type: string;
        initial_alignment: "GOOD" | "EVIL" | "NEUTRAL";
      };
      related_role?: { token_url: string };
    }[];
    demon_bluffs: {
      name: string;
      role_id: string | null;
      role?: {
        token_url: string;
        type: string;
      };
    }[];
    fabled: {
      name: string;
      role_id: string | null;
      role?: {
        token_url: string;
        type: string;
      };
    }[];
    win_v2: WinStatus_V2 | undefined;
    end_trigger: GameEndTrigger | undefined;
    end_trigger_type: GameEndTriggerType | null;
    end_trigger_cause: GameEndTriggerCause | null;
    end_trigger_role_id: string | null;
    end_trigger_subtype: string;
    end_trigger_note: string;
    end_trigger_participant_id: string | null;
    end_trigger_role?: {
      token_url: string;
      type: string;
      initial_alignment: "GOOD" | "EVIL" | "NEUTRAL";
      name: string;
    } | null;
    grimoire_events: {
      grimoire_page: number;
      participant_id: string;
      event_type: GrimoireEventType | null;
      status_source: string | null;
      cause: GrimoireEventCause | null;
      by_participant_id: string | null;
      player_name: string;
      role_id: string | null;
      by_role_id: string | null;
      old_role_id: string | null;
      new_role_id: string | null;
      old_alignment: "GOOD" | "EVIL" | "NEUTRAL" | null;
      new_alignment: "GOOD" | "EVIL" | "NEUTRAL" | null;
      source_set_by_hand?: boolean;
    }[];
    notes: string;
    image_urls: string[];
    grimoire: {
      title?: string;
      page_type?: "NONE" | "NIGHT" | "DAY";
      lifetimes_applied?: boolean;
      tokens: {
        alignment: "GOOD" | "EVIL" | "NEUTRAL" | undefined;
        order: number;
        is_dead: boolean;
        used_ghost_vote: boolean;
        grimoire_participant_id?: string | null;
        role_id: string | null;
        role?: {
          token_url: string;
          type: string;
          initial_alignment: "GOOD" | "EVIL" | "NEUTRAL";
        };
        related_role_id: string | null;
        related_role?: { token_url: string };
        player_name: string;
        player_id?: string | null;
        reminders: { reminder: string; token_url: string }[];
      }[];
    }[];
    ignore_for_stats: boolean;
    tags: string[];
    privacy: string;
  }>({
    date: dayjs().format("YYYY-MM-DD"),
    script: "",
    script_id: null,
    bgg_id: null,
    ls_game_id: null,
    storyteller: "",
    co_storytellers: [],
    is_storyteller: false,
    location_type: "ONLINE",
    location: "",
    community_name: "",
    community_id: null,
    player_count: null,
    traveler_count: null,
    player_characters: [
      {
        name: "",
        alignment: "NEUTRAL",
        related: "",
        showRelated: false,
        role_id: null,
        related_role_id: null,
        role: {
          token_url: "/1x1.png",
          name: "",
          type: "",
          initial_alignment: "NEUTRAL",
        },
        related_role: {
          token_url: "/1x1.png",
        },
      },
    ],
    demon_bluffs: [],
    fabled: [],
    win_v2: undefined,
    end_trigger: GameEndTrigger.NOT_RECORDED,
    end_trigger_type: null,
    end_trigger_cause: null,
    end_trigger_role_id: null,
    end_trigger_subtype: "",
    end_trigger_note: "",
    end_trigger_participant_id: null,
    end_trigger_role: null,
    grimoire_events: [],
    notes: "",
    image_urls: [],
    grimoire: [
      {
        ...firstGrimoirePage(dayNight),
        tokens: [],
      },
    ],
    ignore_for_stats: false,
    tags: [],
    privacy: privacy,
  });
}
