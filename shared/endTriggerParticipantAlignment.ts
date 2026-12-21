import type { Alignment } from "~/server/generated/prisma/client";

export function resolveEndTriggerParticipantAlignment(
  grimoire: {
    tokens?: {
      grimoire_participant_id?: string | null;
      alignment?: Alignment | null;
    }[];
  }[],
  participantId?: string | null
): Alignment | null {
  if (!participantId || !grimoire.length) return null;

  for (let i = grimoire.length - 1; i >= 0; i--) {
    const token = grimoire[i]?.tokens?.find(
      (t) => t.grimoire_participant_id === participantId
    );
    if (token?.alignment) return token.alignment;
  }

  return null;
}
