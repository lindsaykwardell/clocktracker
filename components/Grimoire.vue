<template>
  <div
    id="grimoire"
    class="container m-auto"
    :class="{ 'sparse-board': orderedTokens.length < 4 }"
    :style="`--m: ${orderedTokens.length}`"
  >
    <div v-for="(token, index) in orderedTokens" :style="`--i: ${index}`">
      <div
        class="token-seat relative flex flex-col"
        :class="{
          'z-50': token.order === focusedToken?.order,
          'opacity-65': !token.role && !token.player_name,
        }"
      >
        <div class="reminder-tokens">
          <div
            v-for="(reminderToken, tokenIndex) in (token.reminders ?? [])"
            class="reminder-token"
            :style="`--ti: ${tokenIndex}`"
          >
            <button
              v-if="!props.readonly"
              type="button"
              class="text-white z-50 absolute w-full h-full flex justify-center items-center rounded-full bg-black/50 opacity-0 hover:opacity-100 transition duration-200 cursor-pointer"
              @click="removeReminder(token, reminderToken)"
            >
              <IconUI id="x-lg" size="lg"/>
            </button>
            <ReminderToken :reminder="reminderToken"> </ReminderToken>
          </div>
          <Token
            v-if="!props.readonly"
            class="reminder-token opacity-0 hover:opacity-100 transition duration-200 cursor-pointer"
            :character="{ role: { token_url: '/1x1.png', type: '' } }"
            size="reminder"
            :style="`--ti: ${token.reminders?.length ?? 0}`"
            @click="openReminderDialog(token)"
          >
          </Token>
        </div>
        <template v-if="!props.readonly">
          <button
            type="button"
            v-if="token.is_dead || token.used_ghost_vote"
            class="absolute top-0 left-[50%] translate-x-[-50%] z-20 duration-200"
            :class="{
              'cursor-default': readonly,
              'opacity-0': !token.used_ghost_vote,
              'hover:opacity-50 transition hover:-translate-y-2':
                !props.readonly && token.is_dead && !token.used_ghost_vote,
            }"
            @click.prevent="toggleUsedGhostVote(token)"
          >
            <img src="/img/token-bg-dead.webp" class="w-4 md:w-8" />
          </button>
          <button
            type="button"
            @click.prevent="toggleIsDead(token)"
            class="absolute top-0 left-0 left-[50%] translate-x-[-50%] z-10 duration-200"
            :class="{
              'cursor-default': props.readonly,
              'opacity-0': !token.is_dead,
              'hover:opacity-50 transition hover:-translate-y-2':
                !props.readonly && !token.is_dead,
            }"
          >
            <img src="/img/shroud.png" class="w-8 md:w-10" />
          </button>
        </template>
        <template v-else>
          <img
            v-if="token.used_ghost_vote"
            src="/img/token-bg-dead.webp"
            class="absolute top-0 left-[50%] translate-x-[-50%] z-20 w-4 md:w-8"
          />
          <img
            v-if="token.is_dead"
            src="/img/shroud.png"
            class="absolute top-0 left-[50%] translate-x-[-50%] z-10 w-8 md:w-10 cursor-help"
            v-tooltip="props.deathTooltips?.[index]"
          />
        </template>
        <a
          v-if="props.readonly && token.role_id"
          :href="`/roles/${token.role_id}`"
          target="_blank"
          class="hover:underline flex flex-col items-center text-black font-extrabold"
        >
          <Token
            @clickRole="
              !props.readonly ? openRoleSelectionDialog(token, 'role') : null
            "
            @clickRelated="
              !props.readonly
                ? openRoleSelectionDialog(token, 'related_role')
                : null
            "
            @clickAlignment="toggleAlignment(token)"
            :character="token"
            size="md"
            :class="{ 'cursor-pointer': !props.readonly }"
            :alwaysShowAlignment="
              !props.readonly && (!!token.role || !!token.player_name)
            "
            :tokenTooltip="token.role?.name"
          />
        </a>
        <Token
          v-else
          alignmentArt
          @clickRole="
            !props.readonly ? openRoleSelectionDialog(token, 'role') : null
          "
          @clickRelated="
            !props.readonly
              ? openRoleSelectionDialog(token, 'related_role')
              : null
          "
          @clickAlignment="toggleAlignment(token)"
          :character="token"
          size="md"
          :class="{
            'cursor-pointer': !props.readonly,
          }"
          :alwaysShowAlignment="
            !props.readonly &&
            (!!token.role || !!token.player_name || !!token.alignment)
          "
        />
        <div v-if="!props.readonly" class="relative z-50">
          <ClientOnly>
            <GrimoireTaggedUserInput
              :users="filteredTaggablePlayers"
              @inputFocused="focusedToken = token"
              @inputBlurred="focusedToken = null"
              :highlightTagged="!!token.player_id"
              v-model:value="token.player_name"
            />
          </ClientOnly>
        </div>
        <nuxt-link
          v-else-if="token.player_id"
          :to="`/${
            token.player?.username
              ? `@${token.player.username}`
              : token.player_name
          }`"
          class="bg-purple-800 rounded p-1 border-2 border-purple-700 text-center text-ellipsis text-xs md:text-sm max-w-[5rem] md:max-w-[7rem] overflow-hidden whitespace-nowrap hover:bg-blue-800 hover:border-blue-700 transition duration-150 hover:underline"
        >
          {{ token.player?.display_name || token.player_name }}
        </nuxt-link>
        <div
          v-else-if="token.player_name"
          class="relative bg-stone-600 rounded p-1 border-2 border-stone-500 text-center text-ellipsis text-xs md:text-sm max-w-[150px] overflow-hidden whitespace-nowrap"
        >
          <!-- @todo Apply Button? -->
          <button
            v-if="me.status === Status.SUCCESS && canClaimSeat"
            class="absolute top-0 left-0 w-full h-full bg-stone-600 flex items-center justify-center opacity-0 hover:opacity-100 transition duration-300 gap-2"
            @click="emit('claimSeat', token)"
          >
            <IconUI id="chair" />
            Claim Seat
          </button>
          {{ token.player_name }}
        </div>
        <div
          v-if="!props.readonly"
          class="text-xs text-stone-300 text-center"
        >
          Seat {{ token.order + 1 }}
        </div>
      </div>
    </div>
  </div>
  <TokenDialog
    v-if="!props.readonly && availableRoles"
    v-model:visible="showRoleSelectionDialog"
    :availableRoles="availableRoles as any"
    @selectRole="selectRoleForToken"
  />
  <ReminderDialog
    v-if="!props.readonly && reminders.length > 0"
    v-model:visible="showReminderDialog"
    :reminders="reminders"
    :inPlayRoleIds="reminderDialogInPlayRoleIds"
    :hasScript="!!hasScript"
    @selectReminder="selectReminder"
  />
  <ShroudReminderDialog
    v-if="!props.readonly"
    v-model:visible="showShroudDialog"
    :mode="shroudPrompt?.mode ?? 'death'"
    :playerName="shroudPrompt?.token.player_name ?? ''"
    :suggestions="shroudSuggestions"
    @selectReminder="selectShroudReminder"
    :isTraveller="shroudPrompt?.token.role?.type === 'TRAVELER'"
    @executed="markShroudDeathAsExecution"
    @exiled="markShroudDeathAsExile"
    @otherReminders="openReminderDialogFromShroud"
  />
</template>

<script setup lang="ts">
import type { GameReminder, ReminderTypeName } from "~/utils/reminderType";
import { useRoleImage } from "~/composables/useRoleImage";
import { RoleType } from "~/composables/useRoles";
import { Status } from "~/composables/useFetchStatus";
import { GrimoireEventType } from "~/composables/useGames";
import { GRIMOIRE_REMINDER_EVENT_CONFIG } from "~/composables/grimoireReminderEventConfig";
import { SHOW_TRACKING_REMINDERS_KEY } from "~/composables/reminderDialogTracking";

type Token = {
  alignment: "GOOD" | "EVIL" | "NEUTRAL" | undefined;
  order: number;
  is_dead: boolean;
  used_ghost_vote: boolean;
  grimoire_participant_id?: string | null;
  role_id: string | null;
  role?: {
    id?: string;
    token_url: string;
    alternate_token_urls?: string[];
    type: string;
    initial_alignment: "GOOD" | "EVIL" | "NEUTRAL";
    ability?: string;
    name?: string;
    custom_role?: boolean;
  };
  related_role_id: string | null;
  related_role?: { token_url: string; name?: string };
  reminders?: (GameReminder & { [key: string]: unknown })[];
  player_name: string;
  player_id?: string | null;
  player?: {
    username: string;
    display_name: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

const friends = useFriends();
const games = useGames();
const roles = useRoles();
const { roleBaseUrlFromId, roleBaseUrlFromRole } = useRoleImage();

const me = useMe();

const communityMembersWhoArentFriends = computed(() =>
  friends.getCommunityMembers.filter(
    (member) =>
      !friends.getFriends.find((friend) => friend.user_id === member.user_id)
  )
);

const potentiallyTaggedPlayers = computed(() => {
  if (me.value.status !== Status.SUCCESS) {
    return [];
  }

  return [
    me.value.data,
    ...friends.getFriends,
    ...communityMembersWhoArentFriends.value,
  ].map((player) => ({
    ...player,
    username: `@${player?.username}`,
  }));
});

const filteredTaggablePlayers = computed(() => {
  return allTaggablePlayers.value.filter(
    (player) =>
      !player ||
      (!props.tokens.find(
        (token) => token.player_name === player.username.slice(1)
      ) &&
        !props.excludePlayers?.includes(player.username))
  );
});

const previouslyTaggedPlayers = computed(() => {
  if (me.value.status !== Status.SUCCESS) {
    return [];
  }

  return games
    .getPreviouslyTaggedByPlayer(me.value.data.username)
    .map((player) => ({
      username: player,
      display_name: "",
      user_id: null,
      avatar: "/img/default.png",
    }));
});

const allTaggablePlayers = computed(() => {
  return [
    ...potentiallyTaggedPlayers.value,
    ...previouslyTaggedPlayers.value,
  ].filter(
    (player, index, array) =>
      player &&
      array.findIndex(
        (p) => p.user_id === player.user_id && p.username === player.username
      ) === index
  );
});

const props = defineProps<{
  tokens: Token[];
  previousTokens?: Token[];
  availableRoles?: {
    type: RoleType;
    id: string;
    token_url: string;
    name: string;
    initial_alignment: "GOOD" | "EVIL" | "NEUTRAL" | undefined;
    reminders: {
      id: number;
      reminder: string;
      role_id: string;
      type: "OFFICIAL" | "TRACKING" | "IMPORTED" | "LEGACY" | "CUSTOM";
    }[];
  }[];
  readonly?: boolean;
  excludePlayers?: string[];
  canClaimSeat?: boolean;
  pageIndex?: number;
  deathTooltips?: Record<number, string>;
  /**
   * More characters in play besides this page's (Fabled and Loric, and the
   * characters on the game's other pages); their reminders count too.
   */
  inPlayRoleIds?: string[];
  /** The game has a script (for the reminder dialog's "In play only"). */
  hasScript?: boolean;
}>();

const emit = defineEmits(["selectedMe", "claimSeat", "deathToggled"]);

const orderedTokens = computed(() =>
  props.tokens
    .slice()
    .sort((a, b) => a.order - b.order)
);

function normalizeName(name?: string | null) {
  return (name || "").trim().toLowerCase();
}

function debugMatchScore(token: Token) {
  if (!props.previousTokens?.length) return null;
  const scored = props.previousTokens.map((candidate) => {
    let score = 0;
    if (
      token.grimoire_participant_id &&
      candidate.grimoire_participant_id &&
      token.grimoire_participant_id === candidate.grimoire_participant_id
    ) {
      score += 100;
    }
    if (token.player_id && candidate.player_id && token.player_id === candidate.player_id) {
      score += 100;
    }
    const tokenName = normalizeName(token.player_name);
    const candidateName = normalizeName(candidate.player_name);
    if (tokenName && candidateName && tokenName === candidateName) {
      score += 60;
    }
    if (token.role_id && candidate.role_id && token.role_id === candidate.role_id) {
      score += 40;
    }
    if (token.order === candidate.order) {
      score += 20;
    }
    return score;
  });

  return scored.length ? Math.max(...scored) : null;
}

const tokenUrlForRoleId = (roleId: string) => {
  const role = roles.getRole(roleId);
  return (
    roleBaseUrlFromRole(role) ??
    roleBaseUrlFromId(roleId) ??
    ""
  );
};

const reminders = computed(() => {
  const fabled = [
    ...roles.getRoleByType(RoleType.FABLED),
    ...roles.getRoleByType(RoleType.LORIC),
  ];

  const travelers = roles.getRoleByType(RoleType.TRAVELER);

  const fabledTypeByRoleId = new Map(fabled.map((role) => [role.id, role.type]));
  const travelerTypeByRoleId = new Map(
    travelers.map((role) => [role.id, role.type])
  );

  const fabledReminders =
    (roles.getRemindersForRoles(fabled.map((r) => r.id)) ?? []).map(
      (reminder) => ({
        ...reminder,
        role_type: fabledTypeByRoleId.get(reminder.role_id) ?? null,
      })
    );
  const travelersReminders =
    (roles.getRemindersForRoles(travelers.map((r) => r.id)) ?? []).map(
      (reminder) => ({
        ...reminder,
        role_type: travelerTypeByRoleId.get(reminder.role_id) ?? null,
      })
    );

  for (const role of props.availableRoles ?? []) {
    if (role.type === RoleType.FABLED || role.type === RoleType.LORIC) {
      fabledReminders.push(
        ...role.reminders.map((m) => ({
          ...m,
          token_url: role.token_url,
          role_type: role.type,
        }))
      );
    } else if (role.type === RoleType.TRAVELER) {
      travelersReminders.push(
        ...role.reminders.map((m) => ({
          ...m,
          token_url: role.token_url,
          role_type: role.type,
        }))
      );
    }
  }

  const roleIdsInGrimoire = orderedTokens.value
    .map((t) => t.role_id)
    .filter((r) => !!r) as string[];

  const rolesInGrimoire = roles
    .getAllRoles()
    .filter((r) => roleIdsInGrimoire.includes(r.id));

  const otherReminders =
    [...(props.availableRoles ?? []), ...rolesInGrimoire]
      .filter(
        (r) => [RoleType.FABLED, RoleType.LORIC, RoleType.TRAVELER].includes(r.type) === false
      )
      .toSorted((a, b) => {
        // First sort by type
        // Order: Townsfolk, Outsider, Minion, Demon, Traveler, Fabled, Loric

        // Then, sort by name ascending
        // If the names are the same, sort by id ascending

        const typeOrder = {
          [RoleType.TOWNSFOLK]: 0,
          [RoleType.OUTSIDER]: 1,
          [RoleType.MINION]: 2,
          [RoleType.DEMON]: 3,
          [RoleType.TRAVELER]: 4,
          [RoleType.FABLED]: 5,
          [RoleType.LORIC]: 6,
        };
        const aTypeOrder = typeOrder[a.type];
        const bTypeOrder = typeOrder[b.type];
        if (aTypeOrder !== bTypeOrder) {
          return aTypeOrder - bTypeOrder;
        }
        return a.name.localeCompare(b.name);
      })
      .flatMap((r) =>
        r.reminders.map((m) => ({
          ...m,
          token_url: r.token_url,
          role_type: r.type,
        }))
      ) ?? [];

  return [
    ...otherReminders,
    ...travelersReminders.toSorted((a, b) =>
      a.role_id.localeCompare(b.role_id)
    ),
    ...fabledReminders.toSorted((a, b) => a.role_id.localeCompare(b.role_id)),
  ]
    .map((reminder) => ({
      ...reminder,
      token_url:
        reminder.token_url || tokenUrlForRoleId(reminder.role_id),
    }))
    .filter(
    (r, i, a) =>
      a.findIndex(
        (r2) => r2.role_id === r.role_id && r2.reminder === r.reminder
      ) === i
  );
});

const showRoleSelectionDialog = ref(false);
const showReminderDialog = ref(false);
const focusedToken = ref<Token | null>(null);
const tokenMode = ref<"role" | "related_role">("role");

function openRoleSelectionDialog(token: Token, mode: "role" | "related_role") {
  focusedToken.value = token;
  tokenMode.value = mode;
  showRoleSelectionDialog.value = true;
}

function selectRoleForToken(role: {
  type: RoleType;
  id: string;
  token_url: string;
  alternate_token_urls?: string[];
  name: string;
  initial_alignment: "GOOD" | "EVIL" | "NEUTRAL";
  custom_role?: boolean;
}) {
  if (focusedToken.value) {
    if (tokenMode.value === "role") {
      if (role.id) {
        focusedToken.value.role = {
          id: role.id,
          token_url: role.token_url,
          alternate_token_urls: role.alternate_token_urls,
          initial_alignment: role.initial_alignment,
          type: role.type,
          name: role.name,
          custom_role: role.custom_role,
        };
        focusedToken.value.role_id = role.id;
        focusedToken.value.alignment = role.initial_alignment;
        focusedToken.value.related_role = {
          token_url: "/1x1.png",
        };
        focusedToken.value.related_role_id = null;
      } else {
        focusedToken.value.role = undefined;
        focusedToken.value.role_id = null;
        focusedToken.value.alignment = "NEUTRAL";
        focusedToken.value.related_role = undefined;
        focusedToken.value.related_role_id = null;
      }
    } else {
      if (role.id) {
        focusedToken.value.related_role = {
          token_url: role.token_url,
          name: role.name,
        };
        focusedToken.value.related_role_id = role.id;
      } else {
        focusedToken.value.related_role = {
          token_url: "/1x1.png",
        };
        focusedToken.value.related_role_id = null;
      }
    }
  }
  showRoleSelectionDialog.value = false;
}

function toggleAlignment(token: Token) {
  if (props.readonly) return;
  switch (token.alignment) {
    case "GOOD":
      token.alignment = "EVIL";
      break;
    case "EVIL":
      if (!token.role || token.role?.initial_alignment === "NEUTRAL") {
        token.alignment = "NEUTRAL";
      } else {
        token.alignment = "GOOD";
      }
      break;
    case "NEUTRAL":
      token.alignment = "GOOD";
      break;
    case undefined:
    default:
      // If no alignment is set, start with GOOD
      token.alignment = "GOOD";
      break;
  }
}

// watch the tokens, and when it changes check if each of them is a friend
watch(
  () => props.tokens,
  (tokens) => {
    tokens.forEach((token) => {
      checkIfPlayerNameIsFriend(token);
    });
  },
  { immediate: true, deep: true }
);

function checkIfPlayerNameIsFriend(token: Token) {
  if (props.readonly) {
    return;
  }

  if (token.player_name === null || token.player_name === undefined) {
    token.player_name = "";
  }

  if (token.player_name.startsWith("@")) {
    const player = potentiallyTaggedPlayers.value.find(
      (player) => player?.username.slice(1) === token.player_name.slice(1)
    );
    if (player) {
      if (token.player_id !== player.user_id) {
        token.player_name = player.display_name || token.player_name;
        token.player_id = player.user_id;
      }
    } else {
      if (token.player_id) {
        token.player_id = undefined;
      }
    }
  } else {
    const trimmedName = token.player_name.trim();

    if (!trimmedName && token.player_id) {
      token.player_id = undefined;
      return;
    }

    if (token.player_id) {
      const player = potentiallyTaggedPlayers.value.find(
        (player) => player?.user_id === token.player_id
      );

      if (focusedToken.value === token) {
        if (player?.display_name && player.display_name !== token.player_name) {
          token.player_id = undefined;
        }
        return;
      }

      if (player?.display_name && player.display_name !== token.player_name) {
        token.player_name = player.display_name;
      }
    }
  }
}

function openReminderDialog(token: Token) {
  focusedToken.value = token;
  showReminderDialog.value = true;
}

function normalizeReminderRoleHint(value?: string | null) {
  return (value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normalizeReminderName(value?: string | null) {
  return (value ?? "").trim().toLowerCase();
}

function reminderRoleHintMatchesToken(
  reminderTokenUrl: string | null | undefined,
  token: Token
) {
  const reminderUrlHint = normalizeReminderRoleHint(reminderTokenUrl);
  if (!reminderUrlHint) return true;

  const tokenRoleIdHint = normalizeReminderRoleHint(token.role_id);
  const tokenRoleNameHint = normalizeReminderRoleHint(token.role?.name);

  if (tokenRoleIdHint && reminderUrlHint.includes(tokenRoleIdHint)) return true;
  if (tokenRoleNameHint && reminderUrlHint.includes(tokenRoleNameHint)) return true;
  return false;
}

function isSelfOnlyDeathReminder(reminder: {
  reminder: string;
  token_url: string;
}) {
  const normalizedReminder = normalizeReminderName(reminder.reminder);
  const reminderUrlHint = normalizeReminderRoleHint(reminder.token_url);
  if (!reminderUrlHint) return false;
  return GRIMOIRE_REMINDER_EVENT_CONFIG.some((config) => {
    if (normalizeReminderName(config.reminder) !== normalizedReminder) return false;
    if (config.targetScope !== "self") return false;
    if (
      config.eventType !== GrimoireEventType.DEATH &&
      config.eventType !== GrimoireEventType.EXECUTION
    ) {
      return false;
    }
    return config.sourceRoleIds.some((roleId) =>
      reminderUrlHint.includes(normalizeReminderRoleHint(roleId))
    );
  });
}

function shouldApplyShroudFromReminder(
  reminder: {
    reminder: string;
    token_url: string;
  },
  token: Token
) {
  const normalized = (reminder.reminder ?? "").trim().toLowerCase();
  const isDeathStyleReminder =
    normalized === "dead" ||
    normalized === "executed" ||
    normalized === "jumped";
  if (!isDeathStyleReminder) return false;
  if (!isSelfOnlyDeathReminder(reminder)) return true;
  return reminderRoleHintMatchesToken(reminder.token_url, token);
}

function shouldRemoveShroudFromReminder(reminderName?: string | null) {
  const normalized = (reminderName ?? "").trim().toLowerCase();
  return normalized === "alive" || normalized === "reincarnated";
}

function emitDeathToggled(
  token: Token,
  isDead: boolean,
  deathType?: "EXECUTION" | "EXILE"
) {
  if (props.readonly) return;
  emit("deathToggled", {
    token: {
      order: token.order,
      player_name: token.player_name,
      role_id: token.role_id,
      player_id: token.player_id,
      grimoire_participant_id: token.grimoire_participant_id,
    },
    isDead,
    deathType,
    pageIndex: props.pageIndex ?? 0,
  });
}

function selectReminder(reminder: {
  /** Catalog (RoleReminder) id; missing for a custom reminder. */
  id?: number;
  reminder: string;
  token_url: string;
  type?: ReminderTypeName | null;
}) {
  if (focusedToken.value) {
    if (!focusedToken.value.reminders) {
      focusedToken.value.reminders = [];
    }
    const roleReminderId =
      typeof reminder.id === "number" ? reminder.id : null;
    focusedToken.value.reminders.push({
      reminder: reminder.reminder,
      token_url: reminder.token_url,
      role_reminder_id: roleReminderId,
      is_custom: roleReminderId === null,
      type: reminder.type ?? "CUSTOM",
    });

    // Adding a death-style reminder (e.g. Dead/Executed/Jumped) should apply shroud if not already active.
    // Removing the reminder must not auto-revive.
    if (
      shouldApplyShroudFromReminder(reminder, focusedToken.value) &&
      !focusedToken.value.is_dead
    ) {
      focusedToken.value.is_dead = true;
      focusedToken.value.used_ghost_vote = false;
      emitDeathToggled(focusedToken.value, true);
    }
    if (
      shouldRemoveShroudFromReminder(reminder.reminder) &&
      focusedToken.value.is_dead
    ) {
      focusedToken.value.is_dead = false;
      focusedToken.value.used_ghost_vote = false;
      emitDeathToggled(focusedToken.value, false);
    }
  }
  showReminderDialog.value = false;
}

function removeReminder(
  token: Token,
  reminder: GameReminder
) {
  token.reminders = (token.reminders ?? []).filter(
    (r) =>
      !(
        r.reminder === reminder.reminder && r.token_url === reminder.token_url
      )
  );
}

function toggleIsDead(token: Token) {
  const nextIsDead = !token.is_dead;
  token.is_dead = nextIsDead;
  token.used_ghost_vote = false;
  emitDeathToggled(token, nextIsDead);
  promptForShroudReminder(token, nextIsDead ? "death" : "revive");
}

// Placing or removing a shroud by hand suggests the reminders that could
// explain it, from the characters in play (like the official app).
const showTrackingReminders = inject(
  SHOW_TRACKING_REMINDERS_KEY,
  () => ref(true),
  true
);
const shroudPrompt = ref<{ mode: "death" | "revive"; token: Token } | null>(
  null
);
const showShroudDialog = ref(false);

const inPlayRoleIds = computed(() => {
  const ids = new Set(props.inPlayRoleIds ?? []);
  for (const token of props.tokens) {
    if (token.role_id) ids.add(token.role_id);
  }
  return ids;
});

// For the reminder dialog's "In play only": the characters on
// this page, their small tokens (a Drunk's Townsfolk, a Philosopher's choice)
// and the ones passed in (Fabled, Loric, other pages). Undefined while no seat has a character, so
// an empty grimoire still lists every reminder.
const reminderDialogInPlayRoleIds = computed(() => {
  if (!props.tokens.some((token) => token.role_id)) return undefined;
  const ids = new Set(inPlayRoleIds.value);
  for (const token of props.tokens) {
    if (token.related_role_id) ids.add(token.related_role_id);
  }
  return [...ids];
});

function shroudSuggestionsFor(token: Token, mode: "death" | "revive") {
  return reminders.value.filter((reminder) => {
    if (!inPlayRoleIds.value.has(reminder.role_id)) return false;
    if (reminder.type === "LEGACY") return false;
    if (!showTrackingReminders.value && reminder.type === "TRACKING") {
      return false;
    }
    return mode === "death"
      ? shouldApplyShroudFromReminder(reminder, token)
      : shouldRemoveShroudFromReminder(reminder.reminder);
  });
}

const shroudSuggestions = computed(() =>
  shroudPrompt.value
    ? shroudSuggestionsFor(shroudPrompt.value.token, shroudPrompt.value.mode)
    : []
);

function promptForShroudReminder(token: Token, mode: "death" | "revive") {
  if (props.readonly) return;
  // A death can always be a plain execution; a return needs a reminder.
  if (mode === "revive" && shroudSuggestionsFor(token, mode).length === 0) {
    return;
  }
  shroudPrompt.value = { mode, token };
  showShroudDialog.value = true;
}

function selectShroudReminder(reminder: (typeof reminders.value)[number]) {
  if (!shroudPrompt.value) return;
  focusedToken.value = shroudPrompt.value.token;
  selectReminder(reminder);
  showShroudDialog.value = false;
}

function markShroudDeathAsExecution() {
  if (!shroudPrompt.value) return;
  emitDeathToggled(shroudPrompt.value.token, true, "EXECUTION");
  showShroudDialog.value = false;
}

function markShroudDeathAsExile() {
  if (!shroudPrompt.value) return;
  emitDeathToggled(shroudPrompt.value.token, true, "EXILE");
  showShroudDialog.value = false;
}

function openReminderDialogFromShroud() {
  if (!shroudPrompt.value) return;
  const token = shroudPrompt.value.token;
  showShroudDialog.value = false;
  openReminderDialog(token);
}

function toggleUsedGhostVote(token: Token) {
  token.used_ghost_vote = !token.used_ghost_vote;
  if (!token.used_ghost_vote) {
    token.is_dead = false;
  }
}

onMounted(() => {
  roles.fetchRoles();
});

</script>

<style scoped>
.container {
  --d: 7rem;
  --rel: calc(
    8 / (var(--m) * 2 - 5)
  ); /* how much extra space we want between images, 1 = one image size */
  --r: calc(
    0.5 * (1 + var(--rel)) * var(--d) / tan(pi / var(--m))
  ); /* circle radius */
  --s: calc(2 * var(--r) + var(--d) + 75px); /* container size */
  position: relative;
  z-index: 10;
  width: var(--s);
  height: var(--s);

  @media (max-width: 768px) {
    --d: 5rem;
  }
}

.container.sparse-board {
  --r: 5rem;
  --s: 19rem;
}

.container div.token-seat {
  position: absolute;
  top: 50%;
  left: 50%;
  margin: calc(-0.5 * var(--d));
  --offset: calc(1.25 + (0.25 * (var(--m) - 5)));
  width: var(--d);
  --az: calc((var(--i) - var(--offset)) * 1turn / var(--m));
  transform: rotate(var(--az)) translate(var(--r)) rotate(calc(-1 * var(--az)));
}

.container div.token-seat .reminder-tokens {
  position: absolute;
  --rd: 2rem;
  --distance: -7rem;
  @media (max-width: 768px) {
    --rd: 1.5rem;
    --distance: -6rem;
  }
  top: calc(50% - var(--rd));
  left: calc(50% - var(--rd));
  /* transform: translate(-50%, -50%); */
  transform: rotate(var(--az)) translate(var(--distance))
    rotate(calc(-1 * var(--az)));

  & .reminder-token {
    position: absolute;
    top: 0;
    left: 0;
    transform: rotate(var(--az)) translate(calc(var(--ti) * -2.25 * var(--rd)))
      rotate(calc(-1 * var(--az)));
  }
}

img {
  max-width: 100%;
}
</style>
