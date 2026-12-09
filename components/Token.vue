<template>
  <div
    class="bg-center bg-cover relative rounded-full shadow-xl border flex justify-center items-center aspect-square flex-col"
    :class="tokenClass"
    @click="emit('clickRole')"
  >
    <img
      v-if="image"
      ref="imageEl"
      class="token-image"
      :class="dynamicTokenClass"
      :src="shownImage"
      @error="onImageError"
      loading="lazy"
      :alt="character?.name || character?.role?.name || 'Unknown'"
      v-tooltip="tokenTooltip || undefined"
    />
    <div
      v-else-if="$slots.image"
      class="shrink-0 flex justify-center items-center"
      :class="imageSize"
    >
      <slot name="image" />
    </div>
    <svg
      v-if="!hideName && (character?.name || character?.role?.name)"
      data-v-deec739a=""
      viewBox="0 0 150 150"
      class="absolute font-sorts text-lg font-bold"
    >
      <path
        data-v-deec739a=""
        :d="labelPath"
        :id="curveId"
        fill="transparent"
      ></path>
      <text
        data-v-deec739a=""
        width="150"
        x="66.6%"
        text-anchor="middle"
        font-size="90%"
        class="label mozilla"
        :dy="labelDy"
      >
        <textPath data-v-deec739a="" :xlink:href="`#${curveId}`">
          {{ character?.name || character?.role?.name }}
        </textPath>
      </text>
    </svg>
    <div
      v-if="reminderText"
      class="text-center relative text-white"
      :class="{
        [reminderTextSize]: true,
        '-top-2': image !== undefined || !!$slots.image,
      }"
    >
      {{ reminderText }}
    </div>
    <div
      v-if="alwaysShowAlignment || (!character?.role && character?.alignment && !genericAlignmentImage)"
      class="token bg-center bg-cover absolute rounded-full shadow-xl border border-black flex justify-center items-center"
      :class="[relatedSize, relatedPos]"
      @click.stop="emit('clickAlignment')"
    >
      <img
        :class="relatedImageSize"
        :src="sizedAlignmentImage"
        loading="lazy"
        v-tooltip="alignmentTooltip || undefined"
      />
    </div>
    <slot />
    <div
      v-if="character?.related_role && !hideRelated"
      :id="relatedId"
      class="token related bg-center bg-cover -bottom-3 -left-6 absolute rounded-full shadow-xl border border-black flex justify-center items-center"
      :class="[relatedSize]"
      @click.stop="emit('clickRelated')"
    >
      <img
        v-if="relatedImage"
        class="related-token-image"
        :class="relatedImageSize"
        :src="sizedRelatedImage"
        loading="lazy"
        :alt="character?.related || character.related_role?.name || 'Unknown'"
        v-tooltip="relatedTokenTooltip || undefined"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRoleImage } from "~/composables/useRoleImage";

type TokenCharacter = {
  alignment?: string | null;
  name?: string | null;
  related?: string | null;
  role_id?: string | null;
  related_role_id?: string | null;
  role?: {
    id?: string;
    token_url?: string | null;
    type?: string | null;
    initial_alignment?: string | null;
    name?: string | null;
    custom_role?: boolean;
    alternate_token_urls?: string[] | null;
    [key: string]: unknown;
  } | null;
  related_role?: { token_url?: string | null; id?: string; name?: string | null; [key: string]: unknown } | null;
  [key: string]: unknown;
};


const props = defineProps<{
  character?: TokenCharacter | undefined;
  size?: "sm" | "sm-reminder" | "reminder" | "md" | "front" | "lg";
  alwaysShowAlignment?: boolean;
  hideRelated?: boolean;
  hideName?: boolean;
  labelPosition?: "top" | "bottom";
  outline?: boolean;
  relatedId?: string;
  curveId?: string;
  reminderText?: string;
  /** Keep the normal reminder text size even for a long label. */
  fullSizeReminderText?: boolean;
  tokenTooltip?: any;
  relatedTokenTooltip?: any;
  alignmentTooltip?: any;
  /**
   * A token with an alignment but no character shows the generic good or evil
   * character as its image, instead of an empty token with the alignment
   * badge. The badge stays when alwaysShowAlignment is set (the editor's
   * toggle).
   */
  alignmentArt?: boolean;
}>();

const emit = defineEmits(["clickRelated", "clickRole", "clickAlignment"]);

let curveIdSeed = 0;
const curveId = ref("");
const curveIdBase = computed(() => {
  if (props.curveId) return props.curveId;
  const base =
    props.character?.role?.id ||
    props.character?.role_id ||
    props.character?.name ||
    props.character?.role?.name ||
    props.relatedId ||
    "token";
  return `curve-${hashString(base)}`;
});
const curveIdSuffix = ref("");

watchEffect(() => {
  curveId.value = curveIdSuffix.value
    ? `${curveIdBase.value}-${curveIdSuffix.value}`
    : curveIdBase.value;
});

onMounted(() => {
  if (!props.curveId) {
    curveIdSuffix.value = Math.random().toString(36).slice(2, 8);
  }
});

function hashString(value: string) {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 33) ^ value.charCodeAt(i);
  }
  return (hash >>> 0).toString(36);
}
const {
  alignmentSuffix,
  isInferredCustomRole,
  isRoleAssetUrl,
  resolveRoleBaseUrl,
  roleBaseUrlFromId,
  sizeAdjustedUrl,
} = useRoleImage();

const tokenClass = computed(() => {
  let classes = "";
  switch (props.size) {
    case "sm":
      classes += "w-8 h-8 md:w-12 md:h-12";
      break;
    case "sm-reminder":
      classes += "reminder w-10 h-10 md:w-12 md:h-12";
      break;
    case "reminder":
      classes += "reminder w-12 h-12 md:w-16 md:h-16";
      break;
    case "md":
      classes += "w-20 h-20 md:w-28 md:h-28";
      break;
    case "front":
      classes += "w-32 h-32 md:w-40 md:h-40";
      break;
    case "lg":
      classes += "w-36 h-36 md:w-48 md:h-48";
      break;
  }

  if (props.character) {
    classes += " token border-black";
  }

  if (props.outline) {
    classes += " border-dashed border-stone-100";
  }

  return classes;
});

const dynamicTokenClass = computed(() => {
  let classes = imageSize.value;

  // If the character uses alignment-specific art, don't apply filters.
  if (usesAlignmentVariant.value || customAlignmentImage.value) {
    return classes;
  }

  if (props.character?.role?.type === "TRAVELER") {
    if (props.character.alignment === "GOOD") {
      classes += " good-traveler";
    } else if (props.character.alignment === "EVIL") {
      classes += " evil-traveler";
    }
  } else if (
    props.character?.alignment &&
    props.character.role &&
    props.character.alignment !== props.character.role.initial_alignment
  ) {
    if (props.character.alignment === "NEUTRAL") {
      classes += " neutral";
    } else if (props.character.role?.initial_alignment === "GOOD") {
      classes += " turned-evil";
    } else if (props.character.role?.initial_alignment === "EVIL") {
      classes += " turned-good";
    }
  }

  return classes;
});

const labelPath = computed(() => {
  if (props.labelPosition === "top") {
    return "M 13 75 C 13 -10, 138 -10, 138 75";
  }
  return "M 13 75 C 13 160, 138 160, 138 75";
});

const labelDy = computed(() => {
  if (props.labelPosition === "top") {
    return 8;
  }
  return 0;
});

const imageSize = computed(() => {
  switch (props.size) {
    case "sm":
      return "md:w-12 md:h-12";
    case "sm-reminder":
      return "relative w-8 h-8 md:w-9 md:h-9";
    case "reminder":
      return "relative w-8 h-8 md:w-12 md:h-12";
    case "md":
      return "md:w-20 md:h-20";
    case "front":
      return "w-24 h-24 md:w-36 md:h-36";
    case "lg":
      return "w-32 h-32 md:w-40 md:h-40";
  }
});

const relatedSize = computed(() => {
  switch (props.size) {
    case "sm":
      return "w-4 h-4 md:w-6 md:h-6";
    case "md":
      return "w-8 h-8 md:w-12 md:h-12";
    case "lg":
      return "w-12 h-12 md:w-16 md:h-16";
  }
});

const relatedPos = computed(() => {
  switch (props.size) {
    case "sm":
      return "-bottom-1 md:-bottom-2 -left-1 md:-left-2";
    case "md":
      return "-bottom-3 -right-6";
    case "lg":
      return "-bottom-3 -right-6";
  }
});

const relatedImageSize = computed(() => {
  switch (props.size) {
    case "sm":
      return "";
    case "md":
      return "";
    case "lg":
      return "md:w-12 md:h-12";
  }
});

const baseRoleImage = computed(() =>
  resolveRoleBaseUrl(props.character?.role, props.character?.role_id)
);

// If we're using alignment-specific art, skip shader/filter overlays.
const usesAlignmentVariant = computed(() => {
  const base = baseRoleImage.value;
  if (!isRoleAssetUrl(base)) {
    return false;
  }
  return alignmentSuffix(props.character?.role, props.character?.alignment) !== "";
});

// A homebrew character's own art for its other alignment. A script's image
// array is [default, other alignment] for most characters, and
// [default, good, evil] for Travellers; everything after the first is stored
// as alternate_token_urls.
const customAlignmentImage = computed(() => {
  const role = props.character?.role;
  if (!role || !isInferredCustomRole(role)) return undefined;
  const alternates = role.alternate_token_urls?.filter((url) => url?.trim());
  if (!alternates?.length) return undefined;
  const suffix = alignmentSuffix(role, props.character?.alignment);
  if (!suffix) return undefined;
  const neutral =
    (role.initial_alignment ?? (role.type === "TRAVELER" ? "NEUTRAL" : null)) === "NEUTRAL";
  return alternates[neutral && suffix === "_e" ? 1 : 0];
});

// The generic good / evil character (the official generic art, not the
// thumbs), for alignmentArt (see the prop).
const genericAlignmentImage = computed(() => {
  if (!props.alignmentArt) return undefined;
  if (props.character?.role || props.character?.role_id) return undefined;
  if (props.character?.alignment === "GOOD") return "/img/role/good.webp";
  if (props.character?.alignment === "EVIL") return "/img/role/evil.webp";
  return undefined;
});

const image = computed(() => {
  if (genericAlignmentImage.value) {
    return genericAlignmentImage.value;
  }
  if (!props.character?.role && !props.character?.role_id) {
    return undefined;
  }
  if (customAlignmentImage.value) {
    return customAlignmentImage.value;
  }
  const base = baseRoleImage.value;
  if (base) {
    if (isRoleAssetUrl(base)) {
      const normalizedBase = base.replace(/\.(png|webp)$/i, "");
      return `${normalizedBase}${alignmentSuffix(
        props.character?.role,
        props.character.alignment
      )}`;
    }
    return base;
  }
  if (props.character?.alignment === "GOOD") {
    return "/img/role/good_thumb.webp";
  }
  if (props.character?.alignment === "EVIL") {
    return "/img/role/evil_thumb.webp";
  }
});

const relatedImage = computed(() => {
  if (props.character?.related_role?.token_url) {
    return props.character.related_role.token_url;
  }
  if (props.character?.related_role?.id) {
    return roleBaseUrlFromId(props.character.related_role.id);
  }
  const derivedRelated = roleBaseUrlFromId(
    props.character?.related_role_id
  );
  if (derivedRelated) {
    return derivedRelated;
  }
  if (props.character?.alignment === "GOOD") {
    return "/img/role/good_thumb.webp";
  }
  if (props.character?.alignment === "EVIL") {
    return "/img/role/evil_thumb.webp";
  }
});

const alignmentImage = computed(() => {
  if (props.character?.alignment === "GOOD") {
    return "/img/role/good_thumb.webp";
  }
  if (props.character?.alignment === "EVIL") {
    return "/img/role/evil_thumb.webp";
  }
  else {
    return "/1x1.png";
  }
});

const reminderTextSize = computed(() => {
  // We're basing the size on the number of characters in the reminder text
  if (props.reminderText?.length) {
    if (props.reminderText.length > 15 && !props.fullSizeReminderText) {
      return "text-[0.45rem] md:text-[0.5rem]";
    }
    if (props.reminderText.length > 10) {
      return "leading-4 text-[0.5rem] md:text-xs";
    }
  }
  if (props.size === "sm-reminder") {
    return "text-[0.425rem] md:text-[0.625rem]";
  }
  return "text-[0.5rem] md:text-xs";
});

const sizedImage = computed(() =>
  sizeAdjustedUrl(image.value, props.size, "webp")
);

// An image that doesn't load (a homebrew character whose image host is gone,
// for example) shows the official generic art for the character's team.
const GENERIC_BY_TYPE: Record<string, string> = {
  TOWNSFOLK: "townsfolk",
  OUTSIDER: "outsider",
  MINION: "minion",
  DEMON: "demon",
  TRAVELER: "traveller",
  FABLED: "fabled",
  LORIC: "loric",
};
const imageFailed = ref(false);
const imageEl = ref<HTMLImageElement | null>(null);

const fallbackImage = computed(() => {
  const generic = GENERIC_BY_TYPE[props.character?.role?.type ?? ""];
  // Townsfolk to Demon have good and evil versions, like the characters.
  const suffix =
    generic && ["townsfolk", "outsider", "minion", "demon"].includes(generic)
      ? alignmentSuffix(props.character?.role, props.character?.alignment)
      : "";
  // The generic images only exist in the sized folders.
  return sizeAdjustedUrl(`/img/role/${generic ?? "custom"}${suffix}`, props.size ?? "md", "webp");
});

const shownImage = computed(() => (imageFailed.value ? fallbackImage.value : sizedImage.value));

function onImageError() {
  // Only once: if the fallback fails too, leave it.
  if (!imageFailed.value) imageFailed.value = true;
}

watch(sizedImage, () => {
  imageFailed.value = false;
});

// A server-rendered image can fail before the page is interactive, so the
// error event is missed; check it once mounted.
onMounted(() => {
  const el = imageEl.value;
  if (el && el.complete && el.naturalWidth === 0 && el.getAttribute("src")) {
    onImageError();
  }
});
const sizedRelatedImage = computed(() =>
  sizeAdjustedUrl(relatedImage.value, props.size, "webp")
);
const sizedAlignmentImage = computed(() =>
  sizeAdjustedUrl(alignmentImage.value, props.size, "webp")
);

</script>

<style scoped>
.token {
  background-image: url("/img/token-bg.webp");

  &.reminder {
    background-image: url("/img/reminder-token.webp");
  }

  &.reminder--tracking {
    background-image: url("/img/reminder-token-tracking.webp");
  }

  &.reminder--custom {
    background-image: url("/img/reminder-token-custom.webp");
  }

  &.reminder--imported {
    background-image: url("/img/reminder-token-custom.webp");
  }

  &.reminder--legacy {
    background-image: url("/img/reminder-token-custom.webp");
  }

  .token-image {
    &.neutral {
      filter: sepia(1) brightness(1.5) contrast(1.6);
    }

    &.good-traveler {
      filter: hue-rotate(220deg) brightness(1.3);
    }

    &.evil-traveler {
      filter: hue-rotate(155deg) brightness(0.65) contrast(4);
    }

    &.turned-good {
      filter: hue-rotate(220deg) brightness(1.3);
    }

    &.turned-evil {
      filter: hue-rotate(155deg) brightness(0.65) contrast(4);
    }
  }
}
</style>
