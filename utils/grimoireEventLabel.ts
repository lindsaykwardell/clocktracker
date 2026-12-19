import { GrimoireEventType } from "../composables/useGames";

/**
 * Returns the display label for an event type select option.
 */
export function eventTypeOptionLabel(eventType: string | null) {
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
