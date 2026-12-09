<template>
  <fieldset v-if="!editingMultipleGames" class="block border rounded border-stone-500 p-4 my-3 bg-center bg-cover">
    <legend>Grimoire Events</legend>
    <p v-if="eventsSkipped" class="text-sm text-stone-600 dark:text-stone-400">
      Musical Chairs is currently incompatible with Grimoire Events.
    </p>
    <p v-else-if="game.grimoire_events.length === 0" class="text-sm text-stone-400">
      No events recorded yet.
    </p>
    <Alert v-if="grimoireEventSyncSummary" :color="grimoireEventSyncAlertColor">
      {{ grimoireEventSyncSummary }}
    </Alert>
    <div v-if="!eventsSkipped" class="space-y-4">
      <details
        v-for="pageGroup in grimoireEventsByPage"
        :key="pageGroup.page"
        :open="pageGroup.events.some((event) => event.event_type !== null)"
      >
        <summary class="cursor-pointer">{{ grimoirePageSummaryLabel(pageGroup.page) }}</summary>
        <ul class="py-2 space-y-2">
          <li
            v-for="event in pageGroup.events"
            :key="grimoireEventRowKey(pageGroup.page, event)"
            class="border border-stone-600 rounded bg-stone-300/50 dark:bg-stone-900/60"
          >
            <details :open="isEventExpandedByDefault(event)" class="group/event">
              <summary
                class="cursor-pointer px-3 py-2 text-stone-700 dark:text-stone-300/85 flex flex-wrap items-center gap-x-3 gap-y-1 list-none [&::-webkit-details-marker]:hidden"
              >
                <span class="flex-1 min-w-[12rem] flex items-baseline gap-2">
                  <span
                    aria-hidden="true"
                    class="text-xs transition-transform group-open/event:rotate-90"
                    >&#9654;</span
                  >
                  <span>
                    {{ grimoireEventSummaryParts(event).before }}
                    <!-- "after" carries its own leading space (" by …", ", called for by …"). -->
                    <span class="font-semibold text-stone-900 dark:text-stone-300">{{ grimoireEventSummaryParts(event).action }}</span>{{ grimoireEventSummaryParts(event).after }}
                  </span>
                </span>
                <!-- The end-game button on the closed bar, so an event that
                     closed itself (all its data filled in) doesn't need opening,
                     then the reset for a hand-picked source (open or closed).
                     On a narrow screen they wrap under the text. -->
                <span
                  v-if="endTriggerForEvent(event) || event.source_set_by_hand"
                  class="ml-auto shrink-0 flex items-center gap-2"
                >
                  <span
                    v-if="endTriggerForEvent(event)"
                    class="group-open/event:hidden"
                  >
                    <span
                      v-if="eventEndedGame(event)"
                      class="inline-flex items-center gap-1 text-sm font-semibold text-green-700 dark:text-green-400"
                    >
                      <IconUI id="check-circle" size="sm" />
                      This event ended the game
                    </span>
                    <Button
                      v-else
                      type="button"
                      size="sm"
                      color="neutral"
                      variant="soft"
                      icon="check-circle"
                      @click.prevent.stop="markEventAsGameEnd(event)"
                    >
                      This event ended the game
                    </Button>
                  </span>
                  <!-- Only on a source picked by hand: hands it back to the grimoire. -->
                  <Button
                    v-if="event.source_set_by_hand"
                    type="button"
                    size="sm"
                    color="neutral"
                    variant="soft"
                    icon="arrow-counterclockwise"
                    display="icon-only"
                    title="Reset the triggering character to what the grimoire says"
                    @click.prevent.stop="resetGrimoireEventSource(event)"
                  >
                    Reset the triggering character to what the grimoire says
                  </Button>
                </span>
              </summary>
              <!-- Phones: the tokens on one row, the fields below them at full width. -->
              <div class="grid grid-cols-[auto_1fr] sm:grid-cols-[auto_1fr_auto] gap-x-4 gap-y-2 items-center border-t border-stone-700 px-3 py-4">
                <div class="flex items-center flex-col gap-1">
                  <div class="relative flex justify-center items-center">
                    <div class="token-container relative">
                      <div class="initial-token absolute">
                        <Token
                          v-if="
                            hasGrimoireEventPreviousSeatCharacter(event) &&
                            event.event_type === GrimoireEventType.ROLE_CHANGE
                          "
                          :character="grimoireEventPreviousSeatCharacter(event)"
                          alignmentArt
                          size="md"
                          labelPosition="top"
                          class="pointer-events-none clip-token"
                          hideRelated
                        />
                        <Token
                          v-else-if="
                            hasGrimoireEventPreviousSeatCharacter(event) &&
                            event.event_type === GrimoireEventType.ALIGNMENT_CHANGE
                          "
                          :character="grimoireEventPreviousAlignmentCharacter(event)"
                          size="md"
                          labelPosition="top"
                          class="pointer-events-none clip-token"
                          hideRelated
                        />
                        <Token
                          v-else-if="
                            hasGrimoireEventPreviousSeatCharacter(event) &&
                            event.event_type === GrimoireEventType.SEAT_CHANGE
                          "
                          :character="grimoireEventPreviousSeatTokenCharacter(event)"
                          size="md"
                          labelPosition="top"
                          class="pointer-events-none clip-token"
                          hideRelated
                        />
                        <!-- A switch on the first page (setup) has no earlier
                             page: show the character on the side it started on. -->
                        <Token
                          v-else-if="
                            event.event_type === GrimoireEventType.ALIGNMENT_CHANGE &&
                            event.old_alignment
                          "
                          :character="grimoireEventSeatCharacter(event, event.old_alignment)"
                          size="md"
                          class="pointer-events-none clip-token"
                          hideRelated
                        />
                        <Token
                          v-else
                          :character="grimoireEventSeatCharacter(event)"
                          size="md"
                          class="pointer-events-none clip-token"
                          hideRelated
                        />
                        <img
                          v-if="
                            hasGrimoireEventPreviousSeatCharacter(event) &&
                            event.event_type === GrimoireEventType.REVIVE
                          "
                          src="/img/shroud.png"
                          class="absolute left-[50%] -translate-x-[50%] top-0 w-8 md:w-10"
                          alt=""
                        />
                      </div>
                      <div class="current-token relative">
                        <Token
                          :character="
                            event.event_type === GrimoireEventType.ALIGNMENT_CHANGE
                              ? grimoireEventSeatAlignmentCharacter(event)
                              : event.event_type === GrimoireEventType.SEAT_CHANGE
                                ? grimoireEventSeatTokenCharacter(event)
                                : grimoireEventSeatCharacter(event)
                          "
                          size="md"
                          class="pointer-events-none"
                          hideRelated
                        />
                        <img
                          v-if="
                            event.event_type === null ||
                            event.event_type === GrimoireEventType.NOT_RECORDED ||
                            event.event_type === GrimoireEventType.DEATH ||
                            event.event_type === GrimoireEventType.EXECUTION ||
                            event.event_type === GrimoireEventType.EXILE
                          "
                          src="/img/shroud.png"
                          class="absolute left-[50%] -translate-x-[50%] top-0 w-8 md:w-10"
                          alt=""
                        />
                        <ReminderToken
                          v-else-if="grimoireEventStatusReminder(event)"
                          :reminder="grimoireEventStatusReminder(event)!"
                          size="sm-reminder"
                          class="current-token-reminder left-[50%] -translate-x-[50%] top-1 pointer-events-none"
                        />
                      </div>
                    </div>
                    <span
                      class="absolute text-black dark:text-white top-1 left-[calc(50%+1rem)]"
                      title="Alignment switch"
                    >
                      <IconUI id="arrow-90deg-down" size="sm" class="-scale-x-100" />
                    </span>
                  </div>
                </div>
                <div class="grid grid-cols-2 gap-2 col-span-full order-last sm:col-span-1 sm:order-none">
                  <label>
                    <span class="block text-xs mb-[0.125rem]">Event type</span>
                    <Input
                      mode="select"
                      v-model="event.event_type"
                      :disabled="isEventTypeLocked(event)"
                      @update:modelValue="onGrimoireEventTypeChange(event)"
                    >
                      <option
                        v-if="event.event_type === GrimoireEventType.REVIVE"
                        :value="GrimoireEventType.REVIVE"
                      >
                        Revival
                      </option>
                      <template v-else-if="isEventTypeLocked(event)">
                        <option :value="event.event_type">
                          {{ eventTypeOptionLabel(event.event_type) }}
                        </option>
                      </template>
                      <template v-else>
                        <option :value="GrimoireEventType.NOT_RECORDED">Not recorded</option>
                        <option :value="GrimoireEventType.DEATH">Death</option>
                        <option :value="GrimoireEventType.EXECUTION">Execution</option>
                        <option
                          v-if="isTravellerEvent(event) || event.event_type === GrimoireEventType.EXILE"
                          :value="GrimoireEventType.EXILE"
                        >
                          Exile
                        </option>
                      </template>
                    </Input>
                  </label>
                  <template
                    v-if="
                      event.event_type !== null &&
                      event.event_type !== GrimoireEventType.NOT_RECORDED
                    "
                  >
                    <label>
                      <span class="block text-xs mb-[0.125rem]">Cause</span>
                      <Input
                        mode="select"
                        v-model="event.cause"
                        :disabled="
                          event.event_type === GrimoireEventType.REVIVE ||
                          event.event_type === GrimoireEventType.MAD ||
                          event.event_type === GrimoireEventType.DRUNK ||
                          event.event_type === GrimoireEventType.POISONED ||
                          event.event_type === GrimoireEventType.OTHER
                        "
                        @update:modelValue="onGrimoireEventCauseChange(event, $event)"
                      >
                        <option
                          v-if="
                            event.event_type === GrimoireEventType.REVIVE ||
                            event.event_type === GrimoireEventType.MAD ||
                            event.event_type === GrimoireEventType.DRUNK ||
                            event.event_type === GrimoireEventType.POISONED ||
                            event.event_type === GrimoireEventType.OTHER
                          "
                          :value="GrimoireEventCause.ABILITY"
                        >
                          Ability
                        </option>
                        <template v-else>
                          <option :value="null">Not recorded</option>
                          <option :value="GrimoireEventCause.ABILITY">Ability</option>
                          <!-- Travellers can't be nominated (a Scapegoat's execution is an ability). -->
                          <option
                            v-if="
                              event.event_type === GrimoireEventType.EXECUTION &&
                              (!isTravellerEvent(event) ||
                                event.cause === GrimoireEventCause.NOMINATION)
                            "
                            :value="GrimoireEventCause.NOMINATION"
                          >
                            Nomination
                          </option>
                          <option
                            v-if="event.event_type === GrimoireEventType.EXILE"
                            :value="GrimoireEventCause.CALL_FOR_EXILE"
                          >
                            Call for exile
                          </option>
                        </template>
                      </Input>
                    </label>
                    <label
                      v-if="isStatusEventType(event.event_type)"
                      class="col-span-2"
                    >
                      <span class="block text-xs mb-[0.125rem]">Status reminder</span>
                      <Input
                        mode="select"
                        v-model="event.status_source"
                        :disabled="isStatusSourceLocked(event)"
                      >
                        <option :value="null">Select reminder</option>
                        <option
                          v-for="option in grimoireEventStatusSourceOptions(event)"
                          :key="option"
                          :value="option"
                        >
                          {{ option }}
                        </option>
                      </Input>
                    </label>
                    <label class="col-span-2">
                      <span class="block text-xs mb-[0.125rem]">Select triggering character</span>
                      <Input
                        mode="select"
                        :modelValue="getGrimoireEventSeatSelection(event)"
                        @update:modelValue="
                          (value) => updateGrimoireEventSeatSelection(event, value as any)
                        "
                        :disabled="event.event_type !== GrimoireEventType.REVIVE && event.cause === null"
                      >
                        <option :value="null">No character selected</option>
                        <optgroup
                          v-for="group in grimoireEventSeatOptionGroupsForPage(pageGroup.page, event.cause, event.event_type)"
                          :key="group.label"
                          :label="group.label"
                        >
                          <option
                            v-for="seat in group.options"
                            :key="seat.participant_id"
                            :value="seat.participant_id"
                          >
                            {{ seat.label }}
                          </option>
                        </optgroup>
                        <optgroup label="Custom">
                          <option value="custom">Set custom character</option>
                        </optgroup>
                      </Input>
                    </label>
                  </template>
                </div>
                <div
                  v-if="
                    event.event_type !== null &&
                    event.event_type !== GrimoireEventType.NOT_RECORDED
                  "
                  class="relative flex justify-center items-center aspect-square justify-self-end sm:justify-self-auto"
                >
                  <Token
                    v-if="event.by_role_id"
                    :character="grimoireEventByRoleCharacter(event)"
                    size="md"
                    class="cursor-pointer"
                    :class="{
                      'pointer-events-none opacity-50': !allowManualGrimoireEventByRole(event),
                    }"
                    @clickRole="emit('open-by-role-dialog', event)"
                    hideRelated
                  />
                  <Token v-else outline size="md" class="font-sorts">
                    <button
                      type="button"
                      @click="emit('open-by-role-dialog', event)"
                      class="w-full h-full p-1 text-xs"
                      :disabled="!allowManualGrimoireEventByRole(event)"
                    >
                      <template v-if="allowManualGrimoireEventByRole(event)">
                        Add Character
                      </template>
                      <template v-else>
                        No Character Selected
                      </template>
                    </button>
                  </Token>
                </div>
                <div
                  v-if="endTriggerForEvent(event)"
                  class="col-span-full order-last sm:order-none flex items-center gap-2 flex-wrap border-t border-stone-700 pt-3"
                >
                  <span
                    v-if="eventEndedGame(event)"
                    class="inline-flex items-center gap-1 text-sm font-semibold text-green-700 dark:text-green-400"
                  >
                    <IconUI id="check-circle" size="sm" />
                    This event ended the game
                  </span>
                  <Button
                    v-else
                    type="button"
                    size="sm"
                    color="neutral"
                    variant="soft"
                    icon="check-circle"
                    @click="markEventAsGameEnd(event)"
                  >
                    This event ended the game
                  </Button>
                  <span class="text-xs text-stone-600 dark:text-stone-400">
                    {{ endTriggerForEventLabel(event) }}
                  </span>
                </div>
              </div>
            </details>
          </li>
        </ul>
      </details>
    </div>
  </fieldset>
</template>

<script setup lang="ts">
import {
  GameEndTrigger,
  type GameEndTriggerType,
  GrimoireEventCause,
  GrimoireEventType,
} from "~/composables/useGames";
import {
  deriveEndTriggerFromEvent,
  endTriggerMatchesGame,
  type EndTriggerFromEvent,
} from "~/composables/endTriggerFromEvent";
import { useRoles } from "~/composables/useRoles";
import {
  GRIMOIRE_EVENT_ROLE_INCLUDES,
  type RoleIncludeConfig,
} from "~/composables/grimoireEventRoleConfig";
import { WILDCARD_ROLE_IDS } from "~/composables/grimoireRoleGroups";
import { GRIMOIRE_REMINDER_EVENT_CONFIG } from "~/composables/grimoireReminderEventConfig";
import {
  createParticipantId,
  findMatchingTokenOnPreviousPage,
  normalizePlayerName,
} from "~/composables/grimoireParticipantMatching";
import {
  createGrimoireEventEngine,
  type GrimoireTokenLike,
  type ReminderLike,
} from "~/composables/grimoireEventEngine";
import type { ReminderCatalog } from "~/shared/reminderCatalog";
import { isSeatMovingScript } from "~/utils/grimoireChecks";

const wildcardRoleIds = new Set(WILDCARD_ROLE_IDS);

type GrimoirePageLike = {
  title?: string | null;
  tokens: GrimoireTokenLike[];
};

type GrimoireEventLike = {
  grimoire_page: number;
  participant_id: string;
  player_name: string;
  event_type: GrimoireEventType | null;
  status_source: string | null;
  cause: GrimoireEventCause | null;
  by_participant_id: string | null;
  by_role_id: string | null;
  role_id: string | null;
  old_role_id: string | null;
  new_role_id: string | null;
  old_alignment: "GOOD" | "EVIL" | "NEUTRAL" | null;
  new_alignment: "GOOD" | "EVIL" | "NEUTRAL" | null;
  source_set_by_hand?: boolean;
};

type SeatOption = {
  participant_id: string;
  label: string;
};

const props = defineProps<{
  editingMultipleGames?: boolean;
  scriptRoleIds: Set<string>;
  /** The roles' reminders, to know which role a placed reminder belongs to. */
  reminderCatalog?: ReminderCatalog;
  game: {
    script?: string | null;
    grimoire: GrimoirePageLike[];
    grimoire_events: GrimoireEventLike[];
    end_trigger?: GameEndTrigger;
    end_trigger_type?: GameEndTriggerType | null;
    end_trigger_participant_id?: string | null;
    end_trigger_role_id?: string | null;
  };
}>();

const emit = defineEmits<{
  (e: "open-by-role-dialog", event: GrimoireEventLike): void;
  (e: "end-game-from-event", values: EndTriggerFromEvent): void;
}>();

const allRoles = useRoles();
const {
  buildExpectations,
  eventReconciliationKind,
  expectedKey,
  normalizeReminderName,
  reminderMatchesAnyRoleHint,
} = createGrimoireEventEngine({
  getGrimoire: () => props.game.grimoire,
  resolveRoleById,
  getCatalog: () => props.reminderCatalog,
  getScript: () => props.game.script,
});
const grimoireEventSyncSummary = ref("");
const grimoireEventSyncStats = ref({ added: 0, updated: 0, removed: 0 });
const grimoireEventSyncDone = ref(false);
const grimoireEventCustomSeatSelections = ref(new Set<string>());

// Token and page access helpers.
// These helpers keep page-to-page token lookup and participant matching consistent
// when seat order alone is not reliable.

/**
 * Returns the token occupying a specific seat on a given grimoire page.
 */
function getTokenForSeat(pageIndex: number, order: number) {
  const page = props.game.grimoire[pageIndex];
  if (!page) return null;
  return page.tokens.find((token) => token.order === order) || null;
}




/**
 * Returns the token for a participant on a specific grimoire page.
 */
function getTokenForParticipant(pageIndex: number, participantId: string) {
  const page = props.game.grimoire[pageIndex];
  if (!page) return null;
  return (
    page.tokens.find(
      (token) => token.grimoire_participant_id === participantId
    ) || null
  );
}

// Event display helpers

/**
 * Returns a placeholder character object for empty token renders. No role id:
 * Token would look for that id's image, miss, and show the custom-character art.
 */
function blankCharacter() {
  return {
    name: "",
    alignment: "NEUTRAL" as const,
    role: {
      token_url: "/1x1.png",
      type: "",
      initial_alignment: "NEUTRAL" as const,
    },
  };
}

/**
 * Returns the best display name for an event row.
 */
function grimoireEventDisplayName(event: {
  grimoire_page: number;
  participant_id: string;
  player_name: string;
}) {
  if (event.player_name) return event.player_name;
  const token = getTokenForParticipant(event.grimoire_page, event.participant_id);
  return token?.player_name || token?.role?.name || "Unknown player";
}

/**
 * Builds the current-page role token preview for an event row.
 */
function grimoireEventSeatCharacter(
  event: {
    grimoire_page: number;
    participant_id: string;
  },
  alignment?: "GOOD" | "EVIL" | "NEUTRAL" | null
) {
  const token = getTokenForParticipant(event.grimoire_page, event.participant_id);
  if (!token || !token.role) return blankCharacter();

  return {
    name: token.role?.name ?? "",
    alignment: alignment ?? token.alignment ?? "NEUTRAL",
    role: {
      token_url: token.role.token_url,
      type: token.role.type,
      initial_alignment: token.role.initial_alignment,
    },
  };
}

/**
 * Builds the current-page alignment token preview for an alignment-change row.
 */
function grimoireEventSeatAlignmentCharacter(event: {
  grimoire_page: number;
  participant_id: string;
}) {
  const token = getTokenForParticipant(event.grimoire_page, event.participant_id);
  const alignment = token?.alignment ?? "NEUTRAL";
  const tokenUrl =
    alignment === "GOOD"
      ? "/img/role/good_thumb.webp"
      : alignment === "EVIL"
        ? "/img/role/evil_thumb.webp"
        : "/1x1.png";
  return {
    name:
      alignment === "GOOD" ? "Good" : alignment === "EVIL" ? "Evil" : "",
    alignment,
    role: {
      id: `alignment-${alignment.toLowerCase()}`,
      token_url: tokenUrl,
      custom_role: true,
      type: "",
      initial_alignment: alignment,
    },
  };
}

/**
 * Indicates whether the participant exists on the previous page.
 */
function hasGrimoireEventPreviousSeatCharacter(event: {
  grimoire_page: number;
  participant_id: string;
}) {
  if (event.grimoire_page <= 0) return false;
  return !!getTokenForParticipant(event.grimoire_page - 1, event.participant_id);
}

/**
 * Builds the previous-page role token preview for a switch row.
 */
function grimoireEventPreviousSeatCharacter(event: {
  grimoire_page: number;
  participant_id: string;
}) {
  const token = getTokenForParticipant(
    event.grimoire_page - 1,
    event.participant_id
  );
  if (!token) return blankCharacter();
  // A blank token set to good or evil: the generic character (alignmentArt).
  if (!token.role) {
    return token.alignment === "GOOD" || token.alignment === "EVIL"
      ? { name: "", alignment: token.alignment }
      : blankCharacter();
  }

  return {
    name: token.role?.name ?? "",
    alignment: token.alignment ?? "NEUTRAL",
    role: {
      token_url: token.role.token_url,
      type: token.role.type,
      initial_alignment: token.role.initial_alignment,
    },
  };
}

/**
 * Builds the previous-page alignment token preview for an alignment-change row.
 */
function grimoireEventPreviousAlignmentCharacter(event: {
  grimoire_page: number;
  participant_id: string;
}) {
  const token = getTokenForParticipant(
    event.grimoire_page - 1,
    event.participant_id
  );
  const alignment = token?.alignment ?? "NEUTRAL";
  const tokenUrl =
    alignment === "GOOD"
      ? "/img/role/good_thumb.webp"
      : alignment === "EVIL"
        ? "/img/role/evil_thumb.webp"
        : "/1x1.png";
  return {
    name:
      alignment === "GOOD" ? "Good" : alignment === "EVIL" ? "Evil" : "",
    alignment,
    role: {
      id: `alignment-${alignment.toLowerCase()}`,
      token_url: tokenUrl,
      custom_role: true,
      type: "",
      initial_alignment: alignment,
    },
  };
}

/**
 * Builds the current-page seat token preview for a seat-change row.
 */
function grimoireEventSeatTokenCharacter(event: {
  grimoire_page: number;
  participant_id: string;
}) {
  const token = getTokenForParticipant(event.grimoire_page, event.participant_id);
  const seatNumber = token ? token.order + 1 : null;
  return {
    name: seatNumber ? `Seat ${seatNumber}` : "",
    alignment: "NEUTRAL" as const,
    role: {
      id: "seat-token-current",
      token_url: "/img/role/seat.webp",
      custom_role: true,
      type: "",
      initial_alignment: "NEUTRAL" as const,
    },
  };
}

/**
 * Builds the previous-page seat token preview for a seat-change row.
 */
function grimoireEventPreviousSeatTokenCharacter(event: {
  grimoire_page: number;
  participant_id: string;
}) {
  const token = getTokenForParticipant(
    event.grimoire_page - 1,
    event.participant_id
  );
  const seatNumber = token ? token.order + 1 : null;
  return {
    name: seatNumber ? `Seat ${seatNumber}` : "",
    alignment: "NEUTRAL" as const,
    role: {
      id: "seat-token-previous",
      token_url: "/img/role/seat.webp",
      custom_role: true,
      type: "",
      initial_alignment: "NEUTRAL" as const,
    },
  };
}

/**
 * Returns whether the event type is fixed by grimoire diffing and cannot be edited.
 */
function isEventTypeLocked(event: { event_type: GrimoireEventType | null }) {
  return (
    event.event_type === GrimoireEventType.REVIVE ||
    event.event_type === GrimoireEventType.ROLE_CHANGE ||
    event.event_type === GrimoireEventType.SEAT_CHANGE ||
    event.event_type === GrimoireEventType.ALIGNMENT_CHANGE ||
    event.event_type === GrimoireEventType.MAD ||
    event.event_type === GrimoireEventType.DRUNK ||
    event.event_type === GrimoireEventType.POISONED ||
    event.event_type === GrimoireEventType.OTHER
  );
}

function isStatusEventType(eventType: GrimoireEventType | null) {
  return (
    eventType === GrimoireEventType.MAD ||
    eventType === GrimoireEventType.DRUNK ||
    eventType === GrimoireEventType.POISONED ||
    eventType === GrimoireEventType.OTHER
  );
}

function defaultStatusSourceForEventType(eventType: GrimoireEventType | null) {
  if (eventType === GrimoireEventType.MAD) return "Mad";
  if (eventType === GrimoireEventType.DRUNK) return "Drunk";
  if (eventType === GrimoireEventType.POISONED) return "Poisoned";
  return null;
}

function grimoireEventStatusSourceOptions(event: {
  event_type: GrimoireEventType | null;
  by_role_id: string | null;
  status_source: string | null;
}) {
  if (!isStatusEventType(event.event_type)) return [];

  const options = new Set<string>();

  for (const config of GRIMOIRE_REMINDER_EVENT_CONFIG) {
    if (config.eventType !== event.event_type) continue;
    if (
      event.by_role_id &&
      config.sourceRoleIds.length > 0 &&
      !config.sourceRoleIds.includes(event.by_role_id)
    ) {
      continue;
    }
    options.add(config.reminder);
  }

  if (options.size === 0) {
    const fallback = defaultStatusSourceForEventType(event.event_type);
    if (fallback) options.add(fallback);
  }

  if (event.status_source) options.add(event.status_source);

  return Array.from(options).sort((a, b) => a.localeCompare(b));
}

function onGrimoireEventTypeChange(event: {
  event_type: GrimoireEventType | null;
  status_source: string | null;
  cause: GrimoireEventCause | null;
  by_participant_id: string | null;
  by_role_id: string | null;
  source_set_by_hand?: boolean;
}) {
  event.cause = null;
  event.by_participant_id = null;
  event.by_role_id = null;
  event.source_set_by_hand = false;

  if (event.event_type === GrimoireEventType.REVIVE) {
    event.cause = GrimoireEventCause.ABILITY;
    event.status_source = null;
    return;
  }

  if (isStatusEventType(event.event_type)) {
    event.cause = GrimoireEventCause.ABILITY;
    if (!event.status_source) {
      event.status_source = defaultStatusSourceForEventType(event.event_type);
    }
    return;
  }

  event.status_source = null;
}

function isStatusSourceLocked(event: {
  grimoire_page: number;
  participant_id: string;
  event_type: GrimoireEventType | null;
  status_source: string | null;
}) {
  if (!isStatusEventType(event.event_type)) return false;
  return !!grimoireEventStatusReminder(event);
}

/**
 * Returns the short screen-reader summary label for an event row.
 */
function eventSummaryLabel(event: { event_type: GrimoireEventType | null }) {
  if (event.event_type === GrimoireEventType.REVIVE) return "Revived";
  if (event.event_type === GrimoireEventType.EXECUTION) return "Executed";
  if (event.event_type === GrimoireEventType.EXILE) return "Exiled";
  if (event.event_type === GrimoireEventType.ROLE_CHANGE) return "Character switched";
  if (event.event_type === GrimoireEventType.SEAT_CHANGE) return "Seat changed";
  if (event.event_type === GrimoireEventType.ALIGNMENT_CHANGE) return "Alignment switched";
  if (event.event_type === GrimoireEventType.MAD) return "Made mad";
  if (event.event_type === GrimoireEventType.DRUNK) return "Made drunk";
  if (event.event_type === GrimoireEventType.POISONED) return "Poisoned";
  if (event.event_type === GrimoireEventType.OTHER) return "Marked";
  return "Died";
}

/**
 * Returns the display label for an event type select option.
 */
function eventTypeOptionLabel(eventType: GrimoireEventType | null) {
  if (eventType === GrimoireEventType.REVIVE) return "Revival";
  if (eventType === GrimoireEventType.ROLE_CHANGE) return "Character switch";
  if (eventType === GrimoireEventType.SEAT_CHANGE) return "Seat change";
  if (eventType === GrimoireEventType.ALIGNMENT_CHANGE) return "Alignment switch";
  if (eventType === GrimoireEventType.MAD) return "Madness";
  if (eventType === GrimoireEventType.DRUNK) return "Drunk";
  if (eventType === GrimoireEventType.POISONED) return "Poisoned";
  if (eventType === GrimoireEventType.OTHER) return "Other";
  if (eventType === GrimoireEventType.EXECUTION) return "Execution";
  if (eventType === GrimoireEventType.EXILE) return "Exile";
  if (eventType === GrimoireEventType.DEATH) return "Death";
  return "Not recorded";
}

function roleNameWithArticle(roleName: string) {
  if (!roleName) return "";
  if (roleName.startsWith("The ")) return roleName;
  if (["Legion", "Lil' Monsta", "Riot"].includes(roleName)) return roleName;
  return `the ${roleName}`;
}

function resolveRoleById(roleId: string | null | undefined) {
  if (!roleId) return null;

  const storeRole = allRoles.getRole(roleId);
  if (storeRole) return storeRole;

  for (const page of props.game.grimoire) {
    const token = page.tokens.find(
      (candidate) => candidate.role_id === roleId && candidate.role
    );
    if (token?.role) {
      return {
        id: roleId,
        name: token.role.name ?? "",
        token_url: token.role.token_url,
        type: token.role.type,
        initial_alignment: token.role.initial_alignment,
      };
    }
  }

  return null;
}

function grimoireEventSourceActorLabel(event: {
  grimoire_page: number;
  by_participant_id: string | null;
  by_role_id: string | null;
}) {
  let sourcePlayer = "";
  if (event.by_participant_id) {
    const sourceToken =
      getTokenForParticipant(event.grimoire_page, event.by_participant_id) ||
      (event.grimoire_page > 0
        ? getTokenForParticipant(event.grimoire_page - 1, event.by_participant_id)
        : null);
    sourcePlayer = sourceToken?.player_name?.trim() || "";
  }

  const sourceRole = event.by_role_id ? resolveRoleById(event.by_role_id)?.name || "" : "";
  if (sourcePlayer && sourceRole) {
    return `${roleNameWithArticle(sourceRole)} (${sourcePlayer})`;
  }
  if (sourcePlayer) return sourcePlayer;
  if (sourceRole) return roleNameWithArticle(sourceRole);
  return "";
}

type GrimoireEventSummaryParts = {
  before: string;
  action: string;
  after: string;
};

function grimoireEventSummaryParts(event: GrimoireEventLike): GrimoireEventSummaryParts {
  const targetName = grimoireEventDisplayName(event);
  const sourceActor = grimoireEventSourceActorLabel(event);

  if (event.event_type === GrimoireEventType.POISONED) {
    return {
      before: `${targetName} was `,
      action: "poisoned",
      after: sourceActor ? ` by ${sourceActor}` : "",
    };
  }
  if (event.event_type === GrimoireEventType.DRUNK) {
    return {
      before: `${targetName} was made `,
      action: "drunk",
      after: sourceActor ? ` by ${sourceActor}` : "",
    };
  }
  if (event.event_type === GrimoireEventType.MAD) {
    if (event.by_role_id === "pixie" && sourceActor) {
      // The reminder sits on the player whose character the Pixie learned, but
      // it's the Pixie who is mad: "the Pixie (Cara) was made mad as the Slayer
      // (Gina)".
      const targetRoleName =
        resolveRoleById(event.role_id)?.name ||
        getTokenForParticipant(event.grimoire_page, event.participant_id)?.role
          ?.name ||
        "";
      const targetPlayer = event.player_name?.trim() || "";
      const targetLabel = targetRoleName
        ? `${roleNameWithArticle(targetRoleName)}${
            targetPlayer ? ` (${targetPlayer})` : ""
          }`
        : targetName;
      return {
        before: `${sourceActor} was made `,
        action: "mad",
        after: ` as ${targetLabel}`,
      };
    }
    return {
      before: `${targetName} was made `,
      action: "mad",
      after: sourceActor ? ` by ${sourceActor}` : "",
    };
  }
  if (event.event_type === GrimoireEventType.OTHER) {
    const reminderLabel = event.status_source?.trim();
    return {
      before: `${targetName} was `,
      action: reminderLabel ? `marked with "${reminderLabel}"` : "marked",
      after: sourceActor ? ` by ${sourceActor}` : "",
    };
  }
  if (event.event_type === GrimoireEventType.REVIVE) {
    return {
      before: `${targetName} was `,
      action: "revived",
      after: sourceActor ? ` by ${sourceActor}` : "",
    };
  }
  if (event.event_type === GrimoireEventType.EXECUTION) {
    return {
      before: `${targetName} was `,
      action: "executed",
      after: sourceActor ? ` by ${sourceActor}` : "",
    };
  }
  if (event.event_type === GrimoireEventType.EXILE) {
    return {
      before: `${targetName} was `,
      action: "exiled",
      after: !sourceActor
        ? ""
        : event.cause === GrimoireEventCause.CALL_FOR_EXILE
          ? `, called for by ${sourceActor}`
          : ` by ${sourceActor}`,
    };
  }
  if (
    event.event_type === GrimoireEventType.DEATH ||
    event.event_type === GrimoireEventType.NOT_RECORDED ||
    event.event_type === null
  ) {
    if (sourceActor) {
      return {
        before: `${targetName} was `,
        action: "killed",
        after: ` by ${sourceActor}`,
      };
    }
    return {
      before: `${targetName} `,
      action: "died",
      after: "",
    };
  }
  if (event.event_type === GrimoireEventType.ROLE_CHANGE) {
    return {
      before: `${targetName} `,
      action: "changed character",
      after: sourceActor ? ` due to ${sourceActor}` : "",
    };
  }
  if (event.event_type === GrimoireEventType.ALIGNMENT_CHANGE) {
    return {
      before: `${targetName} `,
      action: "changed alignment",
      after: sourceActor ? ` due to ${sourceActor}` : "",
    };
  }
  if (event.event_type === GrimoireEventType.SEAT_CHANGE) {
    return {
      before: `${targetName} `,
      action: "changed seats",
      after: "",
    };
  }

  return {
    before: `${targetName}: `,
    action: eventTypeOptionLabel(event.event_type),
    after: "",
  };
}

function isEventExpandedByDefault(event: GrimoireEventLike) {
  if (!event.event_type || event.event_type === GrimoireEventType.NOT_RECORDED) {
    return true;
  }

  const hasAbilitySource =
    event.cause === GrimoireEventCause.ABILITY &&
    !!event.by_participant_id &&
    !!event.by_role_id;

  // Status rows are reminder-driven when the reminder source is present and mapped.
  if (
    (event.event_type === GrimoireEventType.MAD ||
      event.event_type === GrimoireEventType.DRUNK ||
      event.event_type === GrimoireEventType.POISONED ||
      event.event_type === GrimoireEventType.OTHER) &&
    hasAbilitySource &&
    !!event.status_source &&
    !!grimoireEventStatusReminder(event)
  ) {
    return false;
  }

  // Non-status rows can also be fully prefilled from reminder tokens/sync sources.
  // Collapse those once all essential fields are present.
  if (
    (event.event_type === GrimoireEventType.DEATH ||
      event.event_type === GrimoireEventType.EXECUTION ||
      event.event_type === GrimoireEventType.REVIVE ||
      event.event_type === GrimoireEventType.ROLE_CHANGE ||
      event.event_type === GrimoireEventType.ALIGNMENT_CHANGE) &&
    hasAbilitySource
  ) {
    return false;
  }

  return true;
}

/**
 * Formats a triggering-character label for dropdowns.
 * Falls back to seat when there is no player name, because page numbers add noise unless
 * the source specifically came from the previous page.
 */
function grimoireEventSourceLabel(
  token: {
    order: number;
    role?: { name?: string | null } | null;
    player_name?: string | null;
  },
  options?: {
    fromPreviousPage?: boolean;
  }
) {
  const roleName = token.role?.name || "Unknown role";
  const playerLabel = token.player_name?.trim()
    ? token.player_name.trim()
    : `Seat ${token.order + 1}`;
  const previousSuffix = options?.fromPreviousPage ? " (from previous page)" : "";
  return `${roleName} - ${playerLabel}${previousSuffix}`;
}

// Trigger selection helpers

/**
 * Resolves the allowed source role ids for ability-caused events.
 */
function grimoireEventAllowedRoleIds(
  cause: GrimoireEventCause | null,
  eventType: GrimoireEventType | null
) {
  if (cause !== GrimoireEventCause.ABILITY || eventType === null) return null;
  // "Other" events are intentionally free-form and should not restrict
  // triggering-character choices to curated include lists.
  if (eventType === GrimoireEventType.OTHER) return null;
  const config: RoleIncludeConfig = GRIMOIRE_EVENT_ROLE_INCLUDES[eventType];
  const includes = [
    ...(config.base ?? []),
    ...(config.conditional ?? [])
      .filter((entry) =>
        entry.requires.every((required) => props.scriptRoleIds.has(required))
      )
      .map((entry) => entry.role),
  ];
  return includes.length > 0 ? new Set(includes) : null;
}

/**
 * Builds the triggering-character dropdown options for a page and event context,
 * because events should only show seats with roles that can plausibly have caused them.
 */
function grimoireEventSeatOptionsForPage(
  pageIndex: number,
  cause: GrimoireEventCause | null,
  eventType: GrimoireEventType | null
) {
  const page = props.game.grimoire[pageIndex];
  if (!page) return [];
  const previousPage =
    pageIndex > 0 ? props.game.grimoire[pageIndex - 1] : null;
  const ordered = page.tokens.slice().sort((a, b) => a.order - b.order);
  const abilityAllowed = grimoireEventAllowedRoleIds(cause, eventType);
  const shouldPreferPreviousPageSource =
    cause === GrimoireEventCause.ABILITY &&
    previousPage &&
    abilityAllowed &&
    (eventType === GrimoireEventType.ROLE_CHANGE ||
      eventType === GrimoireEventType.ALIGNMENT_CHANGE);

  const currentOptions = ordered
    .filter((token) => {
      if (cause !== GrimoireEventCause.NOMINATION) return true;
      const prev =
        previousPage && pageIndex > 0
          ? findMatchingTokenOnPreviousPage(props.game.grimoire, pageIndex, token)
          : null;
      const wasDead = prev?.is_dead ?? false;
      return !(token.is_dead && wasDead);
    })
    .map((token) => {
      const participantId = token.grimoire_participant_id || `seat-${token.order}`;
      const previousToken = shouldPreferPreviousPageSource
        ? getTokenForParticipant(pageIndex - 1, participantId)
        : null;
      const sourceToken =
        previousToken?.role_id &&
        abilityAllowed &&
        abilityAllowed.has(previousToken.role_id) &&
        previousToken.role_id !== token.role_id
          ? previousToken
          : token;
      const sourcePageIndex = sourceToken === previousToken ? pageIndex - 1 : pageIndex;
      return {
        participant_id: participantId,
        role_id: sourceToken.role_id ?? null,
        label: grimoireEventSourceLabel(sourceToken, {
          fromPreviousPage: sourcePageIndex !== pageIndex,
        }),
      };
    });

  if (!shouldPreferPreviousPageSource) {
    return currentOptions;
  }

  const existingParticipantIds = new Set(
    currentOptions.map((option) => option.participant_id)
  );

  const previousOptions = previousPage.tokens
    .slice()
    .sort((a, b) => a.order - b.order)
    .filter((token) => {
      const participantId = token.grimoire_participant_id || `seat-${token.order}`;
      if (existingParticipantIds.has(participantId)) return false;
      if (token.is_dead) return false;
      if (!token.role_id || !abilityAllowed.has(token.role_id)) return false;
      return true;
    })
    .map((token) => ({
      participant_id: token.grimoire_participant_id || `seat-${token.order}`,
      role_id: token.role_id ?? null,
      label: grimoireEventSourceLabel(token, { fromPreviousPage: true }),
    }));

  return [...currentOptions, ...previousOptions];
}

function grimoireEventSeatOptionGroupsForPage(
  pageIndex: number,
  cause: GrimoireEventCause | null,
  eventType: GrimoireEventType | null
) {
  const options = grimoireEventSeatOptionsForPage(pageIndex, cause, eventType);
  const allowed = grimoireEventAllowedRoleIds(cause, eventType);
  const eligibleOptions = options.filter((option) => {
    if (allowed && (!option.role_id || !allowed.has(option.role_id))) return false;
    return !option.role_id || !wildcardRoleIds.has(option.role_id);
  });
  const wildcardOptions = options.filter((option) => {
    if (!option.role_id) return false;
    if (allowed && !allowed.has(option.role_id)) return false;
    return wildcardRoleIds.has(option.role_id);
  });
  const otherOptions = options.filter((option) => {
    if (!allowed) return false;
    if (!option.role_id) return true;
    return !allowed.has(option.role_id);
  });

  return [
    { label: "Eligible Characters", options: eligibleOptions },
    { label: "Wildcard Characters", options: wildcardOptions },
    { label: "Other Characters", options: otherOptions },
  ].filter((group) => group.options.length > 0);
}

/**
 * Chooses which page's token should be used as the source role for a seat selection,
 * because a character can cause a role change and then no longer have that role on the current page.
 */
function getSourceTokenForGrimoireEventSelection(
  event: {
    grimoire_page: number;
    cause: GrimoireEventCause | null;
    event_type: GrimoireEventType | null;
  },
  participantId: string
) {
  const currentToken = getTokenForParticipant(event.grimoire_page, participantId);

  if (
    (event.event_type !== GrimoireEventType.ROLE_CHANGE &&
      event.event_type !== GrimoireEventType.ALIGNMENT_CHANGE) ||
    event.cause !== GrimoireEventCause.ABILITY ||
    event.grimoire_page <= 0
  ) {
    return currentToken;
  }

  const previousToken = getTokenForParticipant(event.grimoire_page - 1, participantId);
  const allowedRoleIds = grimoireEventAllowedRoleIds(event.cause, event.event_type);

  if (
    previousToken?.role_id &&
    (!allowedRoleIds || allowedRoleIds.has(previousToken.role_id)) &&
    currentToken?.role_id !== previousToken.role_id
  ) {
    return previousToken;
  }

  return currentToken ?? previousToken;
}

/**
 * Builds a stable key for storing per-event custom selection state.
 */
function grimoireEventSelectionKey(event: {
  grimoire_page: number;
  participant_id: string;
  event_type: GrimoireEventType | null;
}) {
  return `${event.grimoire_page}:${event.participant_id}:${event.event_type ?? "none"}`;
}

/**
 * Maps the stored event state to the triggering-character select value.
 */
function getGrimoireEventSeatSelection(event: {
  by_participant_id: string | null;
  by_role_id: string | null;
  event_type: GrimoireEventType | null;
  grimoire_page: number;
  participant_id: string;
}) {
  if (event.by_participant_id !== null) return event.by_participant_id;
  if (event.by_role_id !== null) return "custom";
  const key = grimoireEventSelectionKey(event);
  if (grimoireEventCustomSeatSelections.value.has(key)) return "custom";
  return null;
}

/**
 * Applies a triggering-character selection and derives the source role token if needed,
 * because the selected participant is not always the same as the role snapshot that should be shown.
 */
function updateGrimoireEventSeatSelection(
  event: {
    grimoire_page: number;
    by_participant_id: string | null;
    by_role_id: string | null;
    participant_id: string;
    cause: GrimoireEventCause | null;
    event_type: GrimoireEventType | null;
    source_set_by_hand?: boolean;
  },
  value: string | "custom" | null
) {
  const key = grimoireEventSelectionKey(event);
  // Picked here: the sync leaves it alone until it's reset.
  event.source_set_by_hand = true;
  if (value === "custom") {
    event.by_participant_id = null;
    grimoireEventCustomSeatSelections.value.add(key);
    return;
  }

  if (value === null) {
    event.by_participant_id = null;
    event.by_role_id = null;
    grimoireEventCustomSeatSelections.value.delete(key);
    return;
  }

  event.by_participant_id = value;
  const token = getSourceTokenForGrimoireEventSelection(event, value);
  event.by_role_id = token?.role_id ?? null;
  grimoireEventCustomSeatSelections.value.delete(key);
}

/**
 * Clears triggering-character state when the cause changes, unless the
 * character can still have caused it by ability (picking Ability for the
 * Virgin's execution keeps the Virgin).
 */
function onGrimoireEventCauseChange(
  event: {
    grimoire_page: number;
    participant_id: string;
    by_participant_id: string | null;
    by_role_id: string | null;
    event_type: GrimoireEventType | null;
    source_set_by_hand?: boolean;
  },
  cause: GrimoireEventCause | null
) {
  if (cause === GrimoireEventCause.ABILITY && event.by_role_id) {
    const allowed = grimoireEventAllowedRoleIds(cause, event.event_type);
    if (!allowed || allowed.has(event.by_role_id)) return;
  }
  event.by_participant_id = null;
  event.by_role_id = null;
  // The old source belonged to the old cause; the sync may fill a new one.
  event.source_set_by_hand = false;
  grimoireEventCustomSeatSelections.value.delete(grimoireEventSelectionKey(event));
}

/**
 * Returns whether the manual by-role picker should be available for this event.
 */
function allowManualGrimoireEventByRole(event: {
  grimoire_page: number;
  participant_id: string;
  by_participant_id: string | null;
  by_role_id: string | null;
  cause: GrimoireEventCause | null;
  event_type: GrimoireEventType | null;
}) {
  if (event.by_participant_id === null && event.by_role_id !== null) {
    return true;
  }
  const options = grimoireEventSeatOptionsForPage(
    event.grimoire_page,
    event.cause,
    event.event_type
  );
  if (options.length === 0) return true;
  return grimoireEventCustomSeatSelections.value.has(
    grimoireEventSelectionKey(event)
  );
}

/**
 * Builds the token payload for the manually selected by-role character preview.
 */
function grimoireEventByRoleCharacter(event: { by_role_id: string | null }) {
  if (!event.by_role_id) return blankCharacter();
  const role = resolveRoleById(event.by_role_id);
  if (!role) return blankCharacter();
  return {
    name: role.name,
    alignment: role.initial_alignment,
    role: {
      token_url: role.token_url,
      type: role.type,
      initial_alignment: role.initial_alignment,
    },
  };
}

// Sync and inference helpers

/**
 * Convenience helper for checking whether an event type represents a revival.
 */
function isReviveEventType(eventType: GrimoireEventType | null) {
  return eventType === GrimoireEventType.REVIVE;
}

function isLifecycleEventType(eventType: GrimoireEventType | null) {
  return (
    eventType === null ||
    eventType === GrimoireEventType.NOT_RECORDED ||
    eventType === GrimoireEventType.DEATH ||
    eventType === GrimoireEventType.EXECUTION ||
    eventType === GrimoireEventType.EXILE ||
    eventType === GrimoireEventType.REVIVE
  );
}

/** Whether the event's seat holds a Traveller on that page (exile is for Travellers). */
function isTravellerEvent(event: GrimoireEventLike) {
  const token = getTokenForParticipant(event.grimoire_page, event.participant_id);
  const role = token?.role ?? resolveRoleById(token?.role_id ?? event.role_id);
  return role?.type === "TRAVELER";
}

function grimoireEventRowKey(pageIndex: number, event: GrimoireEventLike) {
  return [
    pageIndex,
    event.participant_id || "",
    event.event_type ?? "null",
    event.status_source ?? "",
    event.cause ?? "",
    event.by_participant_id ?? "",
    event.by_role_id ?? "",
    event.role_id ?? "",
    event.old_role_id ?? "",
    event.new_role_id ?? "",
    event.old_alignment ?? "",
    event.new_alignment ?? "",
    event.player_name ?? "",
  ].join(":");
}


function reminderNameForStatusEvent(event: {
  event_type: GrimoireEventType | null;
  status_source?: string | null;
}) {
  if (event.status_source) return event.status_source;
  const eventType = event.event_type;
  if (eventType === GrimoireEventType.MAD) return "Mad";
  if (eventType === GrimoireEventType.DRUNK) return "Drunk";
  if (eventType === GrimoireEventType.POISONED) return "Poisoned";
  if (eventType === GrimoireEventType.OTHER) return "Lunch";
  return null;
}

function grimoireEventStatusReminder(event: {
  grimoire_page: number;
  participant_id: string;
  event_type: GrimoireEventType | null;
  status_source?: string | null;
  by_role_id?: string | null;
}) {
  const reminderName = reminderNameForStatusEvent(event);
  if (!reminderName) return null;

  const currentToken = getTokenForParticipant(event.grimoire_page, event.participant_id);
  const previousToken =
    event.grimoire_page > 0
      ? getTokenForParticipant(event.grimoire_page - 1, event.participant_id)
      : null;

  const matchingByNameFromCurrent =
    currentToken?.reminders.filter(
      (reminder) =>
        normalizeReminderName(reminder.reminder) === normalizeReminderName(reminderName)
    ) ?? [];
  const reminderFromCurrent =
    (event.by_role_id
      ? matchingByNameFromCurrent.find((reminder) =>
          reminderMatchesAnyRoleHint(reminder, [event.by_role_id as string])
        )
      : null) ??
    matchingByNameFromCurrent[0] ??
    null;
  if (reminderFromCurrent) return reminderFromCurrent;

  const matchingByNameFromPrevious =
    previousToken?.reminders.filter(
      (reminder) =>
        normalizeReminderName(reminder.reminder) === normalizeReminderName(reminderName)
    ) ?? [];
  const reminderFromPrevious =
    (event.by_role_id
      ? matchingByNameFromPrevious.find((reminder) =>
          reminderMatchesAnyRoleHint(reminder, [event.by_role_id as string])
        )
      : null) ??
    matchingByNameFromPrevious[0] ??
    null;
  return reminderFromPrevious;
}


/**
 * Assigns the within-page display priority used when sorting event rows.
 */
function grimoireEventSortPriority(eventType: GrimoireEventType | null) {
  switch (eventType) {
    case GrimoireEventType.SEAT_CHANGE:
      return 0;
    case GrimoireEventType.ROLE_CHANGE:
      return 1;
    case GrimoireEventType.ALIGNMENT_CHANGE:
      return 2;
    case GrimoireEventType.MAD:
    case GrimoireEventType.DRUNK:
    case GrimoireEventType.POISONED:
    case GrimoireEventType.OTHER:
      return 3;
    case GrimoireEventType.DEATH:
    case GrimoireEventType.EXECUTION:
    case GrimoireEventType.EXILE:
    case GrimoireEventType.REVIVE:
    case GrimoireEventType.NOT_RECORDED:
    case null:
    default:
      return 3;
  }
}

const grimoireEventsByPage = computed(() => {
  const groups = new Map<number, typeof props.game.grimoire_events>();
  for (const event of props.game.grimoire_events || []) {
    if (!groups.has(event.grimoire_page)) {
      groups.set(event.grimoire_page, []);
    }
    groups.get(event.grimoire_page)!.push(event);
  }

  return Array.from(groups.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([page, events]) => ({
      page,
      events: events.slice().sort((a, b) => {
        const aToken = getTokenForParticipant(page, a.participant_id);
        const bToken = getTokenForParticipant(page, b.participant_id);
        const aOrder = aToken?.order ?? Number.MAX_SAFE_INTEGER;
        const bOrder = bToken?.order ?? Number.MAX_SAFE_INTEGER;
        if (aOrder !== bOrder) return aOrder - bOrder;

        const aPriority = grimoireEventSortPriority(a.event_type);
        const bPriority = grimoireEventSortPriority(b.event_type);
        if (aPriority !== bPriority) return aPriority - bPriority;

        const aName = normalizePlayerName(a.player_name || aToken?.player_name);
        const bName = normalizePlayerName(b.player_name || bToken?.player_name);
        if (aName !== bName) return aName.localeCompare(bName);

        return (a.participant_id || "").localeCompare(b.participant_id || "");
      }),
    }));
});

function grimoirePageSummaryLabel(pageIndex: number) {
  const page = props.game.grimoire?.[pageIndex];
  const pageNumber = pageIndex + 1;
  const title = page?.title?.trim();
  if (title) {
    return `${title} (Page ${pageNumber})`;
  }
  return `Grimoire Page ${pageNumber}`;
}

/**
 * Records a direct dead/alive toggle from the grimoire and immediately resyncs events,
 * because manual dead-state changes are one of the main entry points into event syncing.
 */
// Musical Chairs: no events (see the note in the template). Events already
// stored are left as they are; nothing is added, changed or removed.
const eventsSkipped = computed(() => isSeatMovingScript(props.game.script));

function recordGrimoireEvent(payload: {
  token: {
    order: number;
    player_name: string;
    role_id: string | null;
    player_id?: string | null;
    grimoire_participant_id?: string | null;
  };
  isDead: boolean;
  /** Set when the player was nominated and executed (the shroud dialog's plain Executed). */
  deathType?: "EXECUTION" | "EXILE";
  pageIndex: number;
}) {
  if (eventsSkipped.value) return;
  const pageToken = getTokenForSeat(payload.pageIndex, payload.token.order);
  if (pageToken && !pageToken.grimoire_participant_id) {
    pageToken.grimoire_participant_id = createParticipantId();
  }
  const participantId =
    payload.token.grimoire_participant_id ||
    pageToken?.grimoire_participant_id ||
    createParticipantId();

  const previousPageIndex = payload.pageIndex - 1;
  const previousToken =
    previousPageIndex >= 0
      ? findMatchingTokenOnPreviousPage(props.game.grimoire, payload.pageIndex, payload.token)
      : null;
  const wasDeadPreviously = previousToken?.is_dead ?? false;
  const shouldRecordDeath = payload.isDead && !wasDeadPreviously;
  const shouldRecordRevival = !payload.isDead && wasDeadPreviously;

  const existingIndex = props.game.grimoire_events.findIndex(
    (event) =>
      event.grimoire_page === payload.pageIndex &&
      event.participant_id === participantId &&
      isLifecycleEventType(event.event_type)
  );
  if (existingIndex >= 0) {
    props.game.grimoire_events.splice(existingIndex, 1);
  }

  if (!shouldRecordDeath && !shouldRecordRevival) {
    syncGrimoireEventsFromGrimoire({ force: true, silent: true });
    return;
  }

  props.game.grimoire_events.push({
    grimoire_page: payload.pageIndex,
    participant_id: participantId,
    event_type: shouldRecordRevival
      ? GrimoireEventType.REVIVE
      : payload.deathType === "EXECUTION"
        ? GrimoireEventType.EXECUTION
        : payload.deathType === "EXILE"
          ? GrimoireEventType.EXILE
          : GrimoireEventType.NOT_RECORDED,
    status_source: null,
    cause: shouldRecordRevival
      ? GrimoireEventCause.ABILITY
      : payload.deathType === "EXECUTION"
        ? GrimoireEventCause.NOMINATION
        : payload.deathType === "EXILE"
          ? GrimoireEventCause.CALL_FOR_EXILE
          : null,
    by_participant_id: null,
    player_name: payload.token.player_name || "",
    role_id: payload.token.role_id ?? null,
    by_role_id: null,
    old_role_id: previousToken?.role_id ?? null,
    new_role_id: payload.token.role_id ?? null,
    old_alignment: previousToken?.alignment ?? null,
    new_alignment: pageToken?.alignment ?? null,
  });

  syncGrimoireEventsFromGrimoire({ force: true, silent: true });
}

/**
 * Gives a hand-picked source back to the sync: cleared, then filled with what
 * the grimoire says (or left empty when it says nothing).
 */
function resetGrimoireEventSource(event: GrimoireEventLike) {
  event.source_set_by_hand = false;
  event.by_participant_id = null;
  event.by_role_id = null;
  grimoireEventCustomSeatSelections.value.delete(grimoireEventSelectionKey(event));
  syncGrimoireEventsFromGrimoire({ force: true, silent: true });
}

/**
 * Rebuilds grimoire events from page-to-page token diffs while preserving manual edits where possible,
 * because the grimoire is the source of truth but users still need to keep intentional manual overrides.
 */
function syncGrimoireEventsFromGrimoire(options?: {
  force?: boolean;
  silent?: boolean;
}) {
  const force = options?.force ?? false;
  const silent = options?.silent ?? false;
  if ((grimoireEventSyncDone.value && !force) || props.editingMultipleGames) return;
  if (eventsSkipped.value) return;
  if (!props.game.grimoire.length) return;

  let added = 0;
  let removed = 0;
  let updated = 0;

  const events = props.game.grimoire_events;
  const expected = buildExpectations();

  /**
   * Finds the best remaining expected event match for an existing row.
   */
  function takeExpectedByIdentity(event: GrimoireEventLike) {
    let bestKey: string | null = null;
    let bestScore = -1;
    const kind = eventReconciliationKind(event.event_type, event.status_source);

    expected.forEach((candidate, candidateKey) => {
      if (candidate.grimoire_page !== event.grimoire_page) return;
      const candidateKind = eventReconciliationKind(
        candidate.event_type,
        candidate.status_source
      );
      if (candidateKind !== kind) return;

      let score = 0;
      if (
        event.participant_id &&
        candidate.participant_id &&
        event.participant_id === candidate.participant_id
      ) {
        score += 10;
      }
      const eventName = normalizePlayerName(event.player_name);
      const candidateName = normalizePlayerName(candidate.player_name);
      if (eventName && candidateName && eventName === candidateName) score += 3;
      if (event.role_id && candidate.role_id && event.role_id === candidate.role_id) {
        score += 4;
      }

      if (score > bestScore) {
        bestScore = score;
        bestKey = candidateKey;
      }
    });

    if (!bestKey || bestScore <= 0) return undefined;
    const match = expected.get(bestKey);
    if (match) {
      expected.delete(bestKey);
    }
    return match;
  }

  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i];
    const eventType = event.event_type;
    const kind = eventReconciliationKind(event.event_type, event.status_source);
    const key = expectedKey(event.grimoire_page, event.participant_id, kind);
    let expectation = expected.get(key);
    if (expectation) {
      expected.delete(key);
    } else {
      expectation = takeExpectedByIdentity(event);
      if (expectation && event.participant_id !== expectation.participant_id) {
        event.participant_id = expectation.participant_id;
        updated += 1;
      }
    }
    if (!expectation) {
      events.splice(i, 1);
      removed += 1;
      continue;
    }

    if (event.event_type !== expectation.event_type) {
      const keepManualDeathType =
        !isReviveEventType(eventType) &&
        (expectation.event_type === null ||
          expectation.event_type === GrimoireEventType.NOT_RECORDED) &&
        (event.event_type === null ||
          event.event_type === GrimoireEventType.NOT_RECORDED ||
          event.event_type === GrimoireEventType.DEATH ||
          event.event_type === GrimoireEventType.EXECUTION ||
          event.event_type === GrimoireEventType.EXILE);
      if (!keepManualDeathType) {
        event.event_type = expectation.event_type;
        // The old cause belonged to the old type (a Nomination only fits an
        // execution); the rules below set the cause for the new type.
        event.cause = null;
        updated += 1;
      }
    }

    if (event.event_type === GrimoireEventType.REVIVE && event.cause === null) {
      event.cause = GrimoireEventCause.ABILITY;
    }
    if (
      (event.event_type === GrimoireEventType.MAD ||
        event.event_type === GrimoireEventType.DRUNK ||
        event.event_type === GrimoireEventType.POISONED ||
        event.event_type === GrimoireEventType.OTHER) &&
      event.cause === null
    ) {
      event.cause = GrimoireEventCause.ABILITY;
    }
    if (
      event.event_type === GrimoireEventType.DEATH &&
      (expectation.by_participant_id || expectation.by_role_id) &&
      event.cause === null
    ) {
      event.cause = GrimoireEventCause.ABILITY;
    }
    // A character's "Executed" (the Virgin's) records their ability; a plain
    // "Executed" names nobody, so it could have been a nomination.
    if (
      event.event_type === GrimoireEventType.EXECUTION &&
      (expectation.by_participant_id || expectation.by_role_id) &&
      event.cause === null
    ) {
      event.cause = GrimoireEventCause.ABILITY;
    }
    if (
      (event.event_type === GrimoireEventType.ROLE_CHANGE ||
        event.event_type === GrimoireEventType.ALIGNMENT_CHANGE) &&
      !!event.by_role_id &&
      event.cause === null
    ) {
      event.cause = GrimoireEventCause.ABILITY;
    }

    // The name is a copy of the seat's name (it can't be edited here), so it
    // follows the seat: typing a name fills the event while the user is still
    // searching ("clock"), and picking "ClockTrackerDeveloper" must replace it.
    if (event.player_name !== expectation.player_name) {
      event.player_name = expectation.player_name;
    }
    if (!event.role_id) {
      event.role_id = expectation.role_id;
    }
    const isReminderDrivenRow =
      !!event.status_source ||
      !!expectation.status_source ||
      (event.event_type === GrimoireEventType.DEATH &&
        !!expectation.by_participant_id) ||
      (event.event_type === GrimoireEventType.EXECUTION &&
        !!expectation.status_source);
    const isChangedRoleEvent =
      (event.event_type === GrimoireEventType.ROLE_CHANGE ||
        event.event_type === GrimoireEventType.ALIGNMENT_CHANGE) &&
      !!expectation.by_role_id;

    // A source picked by hand stays until it's reset (the header's button).
    if (
      !event.source_set_by_hand &&
      ((!event.by_participant_id && expectation.by_participant_id) ||
        ((isReminderDrivenRow || isChangedRoleEvent) &&
          event.by_participant_id !== expectation.by_participant_id))
    ) {
      event.by_participant_id = expectation.by_participant_id;
      updated += 1;
    }
    if (
      !event.source_set_by_hand &&
      ((!event.by_role_id && expectation.by_role_id) ||
      ((isReminderDrivenRow || isChangedRoleEvent) &&
        event.by_role_id !== expectation.by_role_id))
    ) {
      event.by_role_id = expectation.by_role_id;
      updated += 1;
    }
    if (event.old_role_id !== expectation.old_role_id) {
      event.old_role_id = expectation.old_role_id;
    }
    if (event.new_role_id !== expectation.new_role_id) {
      event.new_role_id = expectation.new_role_id;
    }
    if (event.old_alignment !== expectation.old_alignment) {
      event.old_alignment = expectation.old_alignment;
    }
    if (event.new_alignment !== expectation.new_alignment) {
      event.new_alignment = expectation.new_alignment;
    }
    if (event.status_source !== expectation.status_source) {
      event.status_source = expectation.status_source;
    }
    if (
      (event.event_type === GrimoireEventType.ROLE_CHANGE ||
        event.event_type === GrimoireEventType.ALIGNMENT_CHANGE) &&
      !!event.by_role_id &&
      event.cause === null
    ) {
      event.cause = GrimoireEventCause.ABILITY;
    }
  }

  expected.forEach((expectation) => {
    events.push({
      grimoire_page: expectation.grimoire_page,
      participant_id: expectation.participant_id,
      event_type: expectation.event_type,
      status_source: expectation.status_source,
      cause:
        isReviveEventType(expectation.event_type) ||
        expectation.event_type === GrimoireEventType.MAD ||
        expectation.event_type === GrimoireEventType.DRUNK ||
        expectation.event_type === GrimoireEventType.POISONED ||
        expectation.event_type === GrimoireEventType.OTHER ||
        ((expectation.event_type === GrimoireEventType.ROLE_CHANGE ||
          expectation.event_type === GrimoireEventType.ALIGNMENT_CHANGE) && !!expectation.by_role_id) ||
        ((expectation.event_type === GrimoireEventType.DEATH ||
          expectation.event_type === GrimoireEventType.EXECUTION) &&
          (expectation.by_participant_id || expectation.by_role_id))
          ? GrimoireEventCause.ABILITY
          : null,
      by_participant_id: expectation.by_participant_id,
      player_name: expectation.player_name,
      role_id: expectation.role_id,
      by_role_id: expectation.by_role_id,
      old_role_id: expectation.old_role_id,
      new_role_id: expectation.new_role_id,
      old_alignment: expectation.old_alignment,
      new_alignment: expectation.new_alignment,
    });
    added += 1;
  });

  if (!silent && (added || removed || updated)) {
    grimoireEventSyncStats.value = { added, updated, removed };
    grimoireEventSyncSummary.value = `Synced events: ${added} added, ${updated} updated, ${removed} removed.`;
  }

  grimoireEventSyncDone.value = true;
}

const grimoireEventSyncAlertColor = computed(() => {
  if (!grimoireEventSyncSummary.value) return "info";
  const { updated, removed } = grimoireEventSyncStats.value;
  return updated > 0 || removed > 0 ? "caution" : "positive";
});

// Game end trigger from an event

const END_TRIGGER_LABELS: Partial<Record<GameEndTrigger, string>> = {
  [GameEndTrigger.NO_LIVING_DEMON]: "No living Demon",
  [GameEndTrigger.TWO_PLAYERS_LEFT_ALIVE]: "Two players left alive",
  [GameEndTrigger.ADDITIONAL_WIN_CONDITION]: "Additional win condition",
};

/**
 * Returns the end trigger this event would set, or null when it could not
 * have ended the game.
 */
function endTriggerForEvent(event: GrimoireEventLike) {
  return deriveEndTriggerFromEvent(event, props.game.grimoire, resolveRoleById);
}

function eventEndedGame(event: GrimoireEventLike) {
  return endTriggerMatchesGame(endTriggerForEvent(event), props.game);
}

function endTriggerForEventLabel(event: GrimoireEventLike) {
  const values = endTriggerForEvent(event);
  if (!values) return "";
  const label = END_TRIGGER_LABELS[values.end_trigger] ?? "";
  return eventEndedGame(event) ? `· ${label}` : `Sets the game end trigger to ${label}`;
}

function markEventAsGameEnd(event: GrimoireEventLike) {
  const values = endTriggerForEvent(event);
  if (!values) return;

  const hasEndTrigger =
    !!props.game.end_trigger &&
    props.game.end_trigger !== GameEndTrigger.NOT_RECORDED;
  if (
    hasEndTrigger &&
    !window.confirm("Replace the game end trigger that's already set?")
  ) {
    return;
  }

  emit("end-game-from-event", values);
}

defineExpose({
  recordGrimoireEvent,
  syncGrimoireEventsFromGrimoire,
});
</script>

<style scoped>
  .token-container {
    .initial-token + .current-token {
      @apply ml-10 md:ml-14 mt-6;
    }
  }

  .current-token-reminder {
    position: absolute;
  }

  .clip-token {
    /* clip-path: polygon(0% 0%, 25% 0, 50% 50%, 25% 100%, 0% 100%); */
    /* position: absolute; */
  }
</style>
