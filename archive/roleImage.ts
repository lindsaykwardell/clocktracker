// Token artwork in a portable file is addressed by archive image ID.
import { alignmentSuffix } from "../composables/useRoleImage";
import { images, profile, games } from "./context";
import good from "../public/img/role/160x160/good_thumb.webp";
import evil from "../public/img/role/160x160/evil_thumb.webp";
import generic from "../public/img/role/160x160/custom.webp";
import storyteller from "../public/img/role/160x160/storyteller.webp";
import blank from "../public/1x1.png";

type Role = { id?: string; token_url?: string | null };
const roleBaseUrlFromId = (id?: string) =>
  profile.roles.find((r) => r.id === id)?.token_url;
const roleBaseUrlFromRole = (role?: Role) =>
  role?.token_url || roleBaseUrlFromId(role?.id);
const variants = new Map<string, string>();
const variantBases = new Set<string>();
for (const game of games) {
  for (const { role } of [
    ...game.player_characters,
    ...game.grimoire.flatMap((page) => page.tokens),
  ]) {
    if (role?.variant && images.has(role.variant.image)) {
      variantBases.add(role.token_url);
      variants.set(role.token_url + role.variant.suffix, role.variant.image);
    }
  }
}
export function useRoleImage() {
  return {
    roleBaseUrlFromId,
    roleBaseUrlFromRole,
    resolveRoleBaseUrl: (role?: Role, id?: string) =>
      roleBaseUrlFromRole(role) || roleBaseUrlFromId(id),
    isRoleAssetUrl: (url?: string) => !!url && variantBases.has(url),
    alignmentSuffix,
    sizeAdjustedUrl: (source?: string) => {
      if (!source) return undefined;
      if (/^data:image\/(png|webp|jpeg|gif);base64,/.test(source)) return source;
      if (source === "/1x1.png") return blank;
      if (source === "/img/role/storyteller.webp") return storyteller;
      if (source.startsWith("/img/role/good")) return good;
      if (source.startsWith("/img/role/evil")) return evil;
      return images.get(variants.get(source) ?? source) ?? generic;
    },
  };
}
