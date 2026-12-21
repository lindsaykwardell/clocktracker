import { images, profile } from "./context";

export const useFeatureFlags = () => ({ isEnabled: () => false });
export const useRuntimeConfig = () => ({ public: { isCapacitorBuild: false, assetVersion: "" } });
export const useRoute = () => ({ query: {} });
export const useHaptics = () => ({ impact() {} });

export async function $fetch(path: string, options?: { body: FormData | string }) {
  const url = new URL(path, "https://archive.invalid");
  if (url.pathname === "/api/script") {
    const search = url.searchParams.get("query")?.toLowerCase() || "";
    return profile.scripts.filter(s => url.searchParams.has("author")
      ? ["Trouble Brewing", "Bad Moon Rising", "Sects and Violets"].includes(s.name || "")
      : s.name?.toLowerCase().includes(search));
  }
  if (url.pathname === "/api/script/upload/upload" && typeof options?.body === "string") {
    const entries = JSON.parse(options.body);
    if (!Array.isArray(entries)) throw new Error("A script must contain a JSON array.");
    const meta = entries.find(entry => entry?.id === "_meta");
    const normalize = (id: string) => id.toLowerCase().replace(/[^a-z0-9]/g, "");
    const roles = entries.filter(entry => entry?.id !== "_meta").map(entry => {
      const id = typeof entry === "string" ? entry : entry.id;
      const role = profile.roles.find(r => normalize(r.id) === normalize(id) || normalize(r.name) === normalize(id));
      if (role) return role;
      if (!entry.name) throw new Error("Unknown role in script: " + id);
      const team = String(entry.team || "townsfolk").toUpperCase().replace("TRAVELLER", "TRAVELER");
      return {
        id, name: entry.name, ability: entry.ability || "", type: team,
        initial_alignment: ["MINION", "DEMON"].includes(team) ? "EVIL" : ["TOWNSFOLK", "OUTSIDER"].includes(team) ? "GOOD" : "NEUTRAL",
        token_url: typeof entry.image === "string" && /^data:image\/(png|webp|jpeg|gif);base64,/.test(entry.image) ? entry.image : "",
        reminders: (entry.reminders || []).map((reminder: string, index: number) => ({
          id: -(crypto.getRandomValues(new Uint32Array(1))[0] + index + 1), role_id: id, reminder, type: "IMPORTED",
        })),
      };
    });
    const script = {
      id: -(crypto.getRandomValues(new Uint32Array(1))[0] + 1), name: meta?.name || "Custom Script",
      author: meta?.author || "", version: "1", roles, json: options.body,
    };
    profile.scripts.push(script);
    return script;
  }
  if (url.pathname.startsWith("/api/script/")) {
    const script = profile.scripts.find(s => s.id === Number(url.pathname.split("/")[3]));
    if (script && url.pathname.endsWith("/versions")) return profile.scripts.filter(s => s.name === script.name);
    if (script) return { ...script, background: images.get(script.background || ""), roles: script.roles.map(r => ({ ...r, reminders: r.reminders || [] })) };
  }
  if (url.pathname === "/api/storage/game-attachments" && options?.body instanceof FormData) {
    return Promise.all(options.body.getAll("file").map(file => new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file as File);
    })));
  }
  throw new Error("This resource is unavailable in the offline archive.");
}
export { onBeforeUnmount as onBeforeRouteLeave } from "vue";
