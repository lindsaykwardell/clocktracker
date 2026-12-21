<script setup lang="ts">
import { ref } from "vue";
import GameEditor from "../components/GameEditor.vue";
import { resolveEndTriggerParticipantAlignment } from "../shared/endTriggerParticipantAlignment";
import { newGameDraft } from "../shared/newGameDraft";
import { useGrimoirePreferences } from "../composables/useGrimoirePreferences";
import { profile } from "./context";

const preferences = useGrimoirePreferences();
const game = newGameDraft(preferences.dayNight.value, profile.privacy || "PRIVATE");
const busy = ref(false);
const error = ref("");
const id = crypto.randomUUID();
function confirmReset() {
  if (window.confirm("Are you sure you want to reset your game details?")) {
    Object.assign(game, newGameDraft(preferences.dayNight.value, profile.privacy || "PRIVATE"));
    error.value = "";
  }
}
async function save() {
  if (busy.value) return;
  if (!game.win_v2) { error.value = "Please select a win condition."; return; }
  busy.value = true;
  error.value = "";
  try {
    const community = profile.communities?.find(c => c.name === game.community_name);
    const script = profile.scripts.find(s => s.id === game.script_id);
    await window.archiveFolder!.save({
      ...game, id, created_at: new Date().toISOString(), user_id: "owner",
      user: { username: profile.username }, favorite: false,
      local_script: script && script.id < 0 ? script : undefined,
      script_version: script?.version, script_background: script?.background || "", script_logo: script?.logo || "",
      end_trigger_participant_alignment: resolveEndTriggerParticipantAlignment(game.grimoire, game.end_trigger_participant_id),
      community_slug: community?.slug, community_icon: community?.icon || "",
      grimoire: game.grimoire.map(page => ({ ...page, tokens: page.tokens.map(token => {
        const player = token.player_id === "owner" ? profile : profile.friends?.find(f => f.username === token.player_id);
        return { ...token, alignment: token.alignment || "NEUTRAL", player: player && { username: player.username, display_name: player.display_name, avatar: player.avatar } };
      }) })),
    });
  } catch (cause) {
    error.value = "Could not save the game. " + (cause instanceof Error ? cause.message : String(cause));
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <section class="py-6">
    <h2 class="font-sorts text-4xl text-center">Add Game</h2>
    <Suspense><GameEditor :game="game" :in-flight="busy" @submit="save" /></Suspense>
    <p v-if="error" role="alert" class="text-center">{{ error }}</p>
    <div class="text-center">
      <Button color="caution" variant="soft" wide :disabled="busy" @click="confirmReset">Reset Game</Button>
    </div>
  </section>
</template>
