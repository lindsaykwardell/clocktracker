import { RoleType } from "../composables/useRoles";
import {
  ROLE_STAT_CARD_DEFINITIONS,
  getRoleStatCardDefinition,
  type RoleStatCardPreview,
} from "../composables/useRoleStatCards";

export function normalizeSearchText(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const ROLE_TYPE_ORDER: RoleType[] = [
  RoleType.TOWNSFOLK,
  RoleType.OUTSIDER,
  RoleType.MINION,
  RoleType.DEMON,
  RoleType.TRAVELER,
  RoleType.FABLED,
  RoleType.LORIC,
];

const SCRIPT_ORDER = [
  "tb",
  "snv",
  "bmr",
  "experimental",
  "npc",
  "unknown",
] as const;

function roleTypeOrderValue(type: string | null | undefined) {
  const index = ROLE_TYPE_ORDER.indexOf(type as RoleType);
  return index === -1 ? ROLE_TYPE_ORDER.length : index;
}

function roleTypeLabel(type: string) {
  if (type === RoleType.TOWNSFOLK) return "Townsfolk";
  if (type === RoleType.OUTSIDER) return "Outsiders";
  if (type === RoleType.MINION) return "Minions";
  if (type === RoleType.DEMON) return "Demons";
  if (type === RoleType.TRAVELER) return "Travellers";
  if (type === RoleType.FABLED) return "Fabled";
  if (type === RoleType.LORIC) return "Loric";
  return type;
}

// The type art at 400px (not the 160px token sizes), so it can be as wide as
// the edition logos; the box has their height, so switching views doesn't jump.
function roleTypeImage(type: string) {
  const file = type === RoleType.TRAVELER ? "traveller" : type.toLowerCase();
  return `/img/role/${file}.webp`;
}

function normalizeScript(script: string | null | undefined) {
  if (!script) return "unknown";

  const normalized = script.trim().toLowerCase();
  if (["tb", "trouble brewing"].includes(normalized)) return "tb";
  if (["snv", "sects & violets", "sects and violets"].includes(normalized))
    return "snv";
  if (["bmr", "bad moon rising"].includes(normalized)) return "bmr";
  if (normalized === "npc") return "npc";
  if (["experimental", "exp"].includes(normalized)) return "experimental";

  return normalized;
}

function scriptOrderValue(script: string | null | undefined) {
  const normalized = normalizeScript(script);
  const index = SCRIPT_ORDER.indexOf(
    normalized as (typeof SCRIPT_ORDER)[number],
  );
  return index === -1 ? SCRIPT_ORDER.length : index;
}

function scriptLabel(script: string) {
  if (script === "tb") return "Trouble Brewing";
  if (script === "snv") return "Sects & Violets";
  if (script === "bmr") return "Bad Moon Rising";
  if (script === "experimental") return "Experimental";
  if (script === "npc") return "Fabled & Loric";
  if (script === "unknown") return "Unsorted";
  return script;
}

function scriptImage(script: string) {
  if (script === "tb") return "/img/trouble-brewing.webp";
  if (script === "snv") return "/img/sects-and-violets.webp";
  if (script === "bmr") return "/img/bad-moon-rising.webp";
  if (script === "npc") return "/img/fabled-loric.webp";
  return "/img/carousel.webp";
}

function getRoleTypeFromCard(card: RoleStatCardPreview) {
  return card.role?.type;
}

function getRoleNameFromCard(card: RoleStatCardPreview) {
  return card.role?.name ?? "";
}

function getScriptFromCard(card: RoleStatCardPreview) {
  const definition = getRoleStatCardDefinition(card.metric_key);
  return normalizeScript(definition?.script);
}

function getSaoFromCard(card: RoleStatCardPreview) {
  const definition = getRoleStatCardDefinition(card.metric_key);
  return definition?.sao ?? Number.MAX_SAFE_INTEGER;
}

const definitionOrderById = new Map(
  ROLE_STAT_CARD_DEFINITIONS.map((definition, index) => [definition.id, index]),
);

function definitionOrderValue(card: RoleStatCardPreview) {
  return definitionOrderById.get(card.metric_key) ?? Number.MAX_SAFE_INTEGER;
}

function isHiddenLockedCard(card: RoleStatCardPreview) {
  return !!card.preview?.isHiddenLocked;
}

export function isHiddenConfiguredCard(card: { metric_key: string }) {
  return !!getRoleStatCardDefinition(card.metric_key)?.hidden;
}

export function groupRoleStatCards(
  cards: RoleStatCardPreview[],
  options: {
    groupBy: "script" | "type";
    isMe: boolean;
    hideEmpty: boolean;
    matchesSearch: (card: RoleStatCardPreview) => boolean;
  },
) {
  const { groupBy, isMe, hideEmpty, matchesSearch } = options;
  const sorted = cards.slice().sort((a, b) => {
    const scriptCompare =
      scriptOrderValue(getScriptFromCard(a)) -
      scriptOrderValue(getScriptFromCard(b));
    const typeCompare =
      roleTypeOrderValue(getRoleTypeFromCard(a)) -
      roleTypeOrderValue(getRoleTypeFromCard(b));

    // The section's own key first, then locked secret cards last within it.
    const groupCompare = groupBy === "type" ? typeCompare : scriptCompare;
    if (groupCompare !== 0) return groupCompare;

    const hiddenCompare =
      Number(isHiddenLockedCard(a)) - Number(isHiddenLockedCard(b));
    if (hiddenCompare !== 0) return hiddenCompare;

    if (scriptCompare !== 0) return scriptCompare;
    if (typeCompare !== 0) return typeCompare;

    const saoCompare = getSaoFromCard(a) - getSaoFromCard(b);
    if (saoCompare !== 0) return saoCompare;

    const roleNameA = getRoleNameFromCard(a);
    const roleNameB = getRoleNameFromCard(b);
    if (roleNameA !== roleNameB) return roleNameA.localeCompare(roleNameB);

    return definitionOrderValue(a) - definitionOrderValue(b);
  });

  const groups = new Map<string, typeof sorted>();

  for (const card of sorted) {
    const type = getRoleTypeFromCard(card);
    if (!type || !ROLE_TYPE_ORDER.includes(type as RoleType)) continue;
    if (!matchesSearch(card)) continue;
    const key = groupBy === "type" ? type : getScriptFromCard(card);

    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key)!.push(card);
  }

  const groupOrderValue = (key: string) =>
    groupBy === "type" ? roleTypeOrderValue(key) : scriptOrderValue(key);

  return Array.from(groups.entries())
    .sort(([keyA], [keyB]) => groupOrderValue(keyA) - groupOrderValue(keyB))
    .map(([key, cards]) => {
      const hiddenUnlockedCount = isMe
        ? cards.filter(
            (card) =>
              isHiddenConfiguredCard(card) &&
              !isHiddenLockedCard(card) &&
              card.preview.count > 0,
          ).length
        : 0;
      const visibleCards = (
        isMe ? cards : cards.filter((card) => !isHiddenConfiguredCard(card))
      ).filter((card) => !hideEmpty || card.preview.count > 0);
      const countableCards = cards.filter(
        (card) => !isHiddenConfiguredCard(card),
      );
      const achievedCount = countableCards.filter(
        (card) => card.preview.count > 0,
      ).length;
      const totalCount = countableCards.length;

      return {
        key,
        title: groupBy === "type" ? roleTypeLabel(key) : scriptLabel(key),
        image: groupBy === "type" ? roleTypeImage(key) : scriptImage(key),
        achievedCount,
        totalCount,
        hiddenUnlockedCount,
        cards: visibleCards,
      };
    })
    .filter((group) => group.cards.length > 0 || group.hiddenUnlockedCount > 0);
}
