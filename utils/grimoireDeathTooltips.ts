import {
  GrimoireEventType,
  GrimoireEventCause,
  type GameRecord,
} from "../composables/useGames";

export function grimoireDeathTooltips(
  data: Pick<GameRecord, "grimoire" | "grimoire_events">,
  pageIndex: number,
) {
  const page = data.grimoire?.[pageIndex];
  if (!page) return {};

  const getTokenByParticipant = (pIndex: number, participantId: string) => {
    const p = data.grimoire?.[pIndex];
    if (!p) return null;
    return (
      p.tokens.find(
        (token) => token.grimoire_participant_id === participantId,
      ) || null
    );
  };

  const tooltips: Record<number, string> = {};

  const grimoireEventsByParticipant = new Map<
    string,
    {
      page: number;
      revival: boolean;
      event: (typeof data.grimoire_events)[number];
    }
  >();

  data.grimoire_events
    .filter((event) => event.grimoire_page <= pageIndex)
    .forEach((event) => {
      const isDeathTimelineEvent =
        event.event_type === GrimoireEventType.NOT_RECORDED ||
        event.event_type === GrimoireEventType.DEATH ||
        event.event_type === GrimoireEventType.EXECUTION ||
        event.event_type === GrimoireEventType.EXILE ||
        event.event_type === GrimoireEventType.REVIVE;
      if (!isDeathTimelineEvent) return;
      const existing = grimoireEventsByParticipant.get(event.participant_id);
      if (!existing || event.grimoire_page >= existing.page) {
        grimoireEventsByParticipant.set(event.participant_id, {
          page: event.grimoire_page,
          revival: event.event_type === GrimoireEventType.REVIVE,
          event,
        });
      }
    });

  grimoireEventsByParticipant.forEach((entry, participantId) => {
    if (entry.revival) return;
    const event = entry.event;
    const currentToken = getTokenByParticipant(pageIndex, participantId);
    if (!currentToken) return;
    const seat = currentToken.order;
    const typeLabel =
      event.event_type === GrimoireEventType.EXECUTION
        ? "Executed"
        : event.event_type === GrimoireEventType.EXILE
          ? "Exiled"
          : "Died";
    const causeLabel =
      event.cause === GrimoireEventCause.NOMINATION
        ? "nomination"
        : event.cause === GrimoireEventCause.CALL_FOR_EXILE
          ? "call for exile"
          : event.cause === GrimoireEventCause.ABILITY
            ? "ability"
            : null;

    let byText = "";
    if (event.by_participant_id) {
      const byToken = getTokenByParticipant(
        event.grimoire_page,
        event.by_participant_id,
      );
      if (byToken) {
        const byRole = byToken.role?.name || "Unknown role";
        const byPlayer = byToken.player_name || "Unknown player";
        const byRoleLabel = `${roleArticle(byRole)}${byRole}`;
        if (causeLabel) {
          byText = ` of ${byRoleLabel} (${byPlayer})`;
        } else {
          byText = ` by ${byRoleLabel} (${byPlayer})`;
        }
      }
    }

    if (event.cause === GrimoireEventCause.CALL_FOR_EXILE) {
      // "Exiled, called for by the No Dashii (Sven)"
      tooltips[seat] = byText
        ? `${typeLabel}, called for${byText.replace(/^ of /, " by ")}`
        : `${typeLabel}, called for`;
    } else if (causeLabel) {
      tooltips[seat] = `${typeLabel} by ${causeLabel}${byText}`;
    } else {
      tooltips[seat] = `${typeLabel}${byText}`;
    }
  });

  return tooltips;
}

export function roleArticle(name: string): "" | "the " {
  const pluralRoles = ["Legion", "Lil' Monsta", "Riot"];
  if (pluralRoles.includes(name)) return "";
  if (name.startsWith("The ")) return "";
  return "the ";
}
