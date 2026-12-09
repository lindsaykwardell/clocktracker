<template>
  <div
    v-if="data"
    class="yir font-gothic"
    :class="{ 'at-end': at === deck.length - 1 }"
    :style="{ '--script-art': `url(${scriptArt})` }"
  >
    <header class="top">
      <nav class="ticks" aria-label="Cards">
        <button
          v-for="(card, i) in deck"
          :key="card"
          type="button"
          :class="{ seen: i <= at }"
          :aria-current="i === at ? 'step' : undefined"
          :aria-label="`Card ${i + 1}: ${CARD_LABELS[card]}`"
          @click="go(i)"
        />
      </nav>
      <div class="meta">
        <span>
          <strong>{{ data.display_name }}</strong>&ensp;{{ data.year }}
        </span>
        <span class="meta-end">
          <span class="num" aria-live="polite">{{ at + 1 }} / {{ deck.length }}</span>
          <NuxtLink
            class="close"
            :to="`/@${data.username}`"
            aria-label="Close Year in Review"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </NuxtLink>
        </span>
      </div>
    </header>

    <main
      class="stage"
      @click="onStageClick"
      @touchstart.passive="onTouchStart"
      @touchend="onTouchEnd"
    >
      <article
        v-for="(card, i) in deck"
        :key="card"
        class="card"
        :class="[cardClass(card), positionClass(i)]"
        :aria-label="CARD_LABELS[card]"
        :inert="i !== at"
      >
        <!-- Cover -->
        <template v-if="card === 'cover'">
          <Avatar :value="data.avatar" size="md" class="avatar" />
          <p class="who font-sorts">{{ data.display_name }}</p>
          <h1 class="year font-sorts num">{{ data.year }}</h1>
          <p class="lede">{{ coverLede }}</p>
          <p class="start">
            <span class="touch">Tap or swipe to deal the first card</span>
            <span class="mouse">Press → or click to deal the first card</span>
          </p>
        </template>

        <!-- Nothing recorded -->
        <template v-else-if="card === 'empty'">
          <Avatar :value="data.avatar" size="md" class="avatar" />
          <p class="who font-sorts">{{ data.display_name }}</p>
          <h1 class="year font-sorts num">{{ data.year }}</h1>
          <p class="lede">{{ w.Your }} {{ data.year }} is still to be written.</p>
          <p v-if="isMe" class="note">Record a game and it will show up here.</p>
        </template>

        <!-- Games played -->
        <template v-else-if="card === 'games'">
          <h2 class="font-sorts">{{ gamesTitle }}</h2>
          <div class="spacer" />
          <p class="big font-sorts num">{{ data.games_played }}</p>
          <p class="lede">{{ gamesLede }}</p>
          <div class="spacer" />
          <div v-if="busiestMonth || data.roles.length > 1" class="split">
            <div v-if="busiestMonth">
              <p class="n font-sorts num">{{ busiestMonth.total }}</p>
              <p class="c">in {{ busiestMonth.month }}, {{ w.your }} busiest month</p>
            </div>
            <div v-if="data.roles.length > 1">
              <p class="n font-sorts num">{{ data.roles.length }}</p>
              <p class="c">different characters</p>
            </div>
          </div>
        </template>

        <!-- Storytelling -->
        <template v-else-if="card === 'grimoire'">
          <h2 class="font-sorts">{{ grimoireTitle }}</h2>
          <div class="spacer" />
          <div class="square" :class="{ bare: ring.length === 0 }" aria-hidden="true">
            <span
              v-for="(entry, s) in ring"
              :key="entry.role.id"
              class="seat"
              :style="{ '--a': `${(360 / ring.length) * s}deg` }"
            >
              <Token :character="{ role: entry.role }" size="sm" hide-name />
            </span>
            <p class="big font-sorts num">{{ data.games_storytold }}</p>
          </div>
          <p class="lede">{{ grimoireLede }}</p>
          <div class="spacer" />
          <p v-if="grimoireNote" class="note">{{ grimoireNote }}</p>
        </template>

        <!-- Scripts -->
        <template v-else-if="card === 'scripts' && topScript">
          <h2 class="font-sorts">{{ w.Your }} script of the year</h2>
          <div class="spacer" />
          <img class="logo hero" :src="getScriptLogo(topScript)" :alt="`${topScript.script} logo`" />
          <p class="big font-sorts num">{{ topScript.total }}</p>
          <p class="lede">{{ scriptLede }}</p>
          <div class="spacer" />
          <ul v-if="runnerUpScripts.length" class="runners">
            <li v-for="script in runnerUpScripts" :key="script.script">
              <img class="logo sm" :src="getScriptLogo(script)" alt="" />
              <span>
                <span class="font-sorts num">{{ script.total }}</span>
                <span class="nm">{{ script.script }}</span>
              </span>
            </li>
          </ul>
          <p v-if="otherScripts" class="note after">
            Plus {{ gameCount(otherScripts.games) }} across
            {{ otherScripts.scripts }} other
            {{ otherScripts.scripts === 1 ? "script" : "scripts" }}.
          </p>
        </template>

        <!-- Most played character -->
        <template v-else-if="card === 'character' && topRole">
          <h2 class="font-sorts">The {{ topRole.role.name }}, again and again</h2>
          <div class="spacer" />
          <Token :character="{ role: topRole.role }" size="lg" />
          <p class="big font-sorts num under-hero">{{ topRole.count }}</p>
          <p class="lede">{{ topRoleLede }}</p>
          <div class="spacer" />
          <div v-if="topRoleRecord.wins + topRoleRecord.losses > 0" class="split">
            <div>
              <p class="n font-sorts num">{{ topRoleRecord.wins }}</p>
              <p class="c">won</p>
            </div>
            <div>
              <p class="n font-sorts num">{{ topRoleRecord.losses }}</p>
              <p class="c">lost</p>
            </div>
          </div>
        </template>

        <!-- Best and worst characters -->
        <template v-else-if="card === 'luck' && luck">
          <h2 class="font-sorts">
            {{ luck.lost ? `${w.Your} lucky charm, and ${w.your} curse` : `${w.Your} lucky charm` }}
          </h2>
          <div class="spacer" />
          <div class="pair">
            <figure>
              <Token :character="{ role: luck.won.role }" size="front" />
              <figcaption>{{ count(luck.won.wins, "win") }}</figcaption>
            </figure>
            <figure v-if="luck.lost">
              <Token :character="{ role: luck.lost.role }" size="md" class="faded" />
              <figcaption>{{ count(luck.lost.losses, "loss", "losses") }}</figcaption>
            </figure>
          </div>
          <p class="lede">{{ luckLede }}</p>
          <div class="spacer" />
          <p class="note">{{ luckLine }}</p>
        </template>

        <!-- Storyteller favourites -->
        <template v-else-if="card === 'favourites'">
          <h2 class="font-sorts">{{ favouritesTitle }}</h2>
          <div class="spacer" />
          <div class="pair">
            <figure v-if="favouritePick">
              <Token :character="{ role: favouritePick.role }" size="front" />
              <figcaption>in play {{ count(favouritePick.count, "time") }}</figcaption>
            </figure>
            <figure v-if="data.storyteller_top_bluff">
              <Token :character="{ role: data.storyteller_top_bluff.role }" size="front" />
              <figcaption>bluffed {{ count(data.storyteller_top_bluff.count, "time") }}</figcaption>
            </figure>
          </div>
          <p class="lede">{{ favouritesLede }}</p>
          <div class="spacer" />
          <p class="note">
            Counted across the {{ gameCount(data.games_storytold) }} {{ w.you }} storytold this year.
          </p>
        </template>

        <!-- Most chaotic game -->
        <template v-else-if="card === 'chaos' && data.largest_character_change">
          <h2 class="font-sorts">Who were {{ w.you }}, again?</h2>
          <div class="spacer" />
          <div class="chain">
            <template
              v-for="(character, c) in data.largest_character_change.characters"
              :key="character.id"
            >
              <svg
                v-if="c > 0"
                class="arrow"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
              <div class="step">
                <Token
                  :character="{
                    role: character.role,
                    role_id: character.role_id,
                    alignment: character.alignment,
                    name: character.name,
                  }"
                  size="md"
                  hide-name
                />
                {{ character.role?.name ?? character.name }}
              </div>
            </template>
          </div>
          <p class="lede">{{ chaosLede }}</p>
          <div class="spacer" />
          <p class="note">{{ w.Your }} most changed game of the year.</p>
        </template>

        <!-- Win rate -->
        <template v-else-if="card === 'winrate' && winRatePercent !== null">
          <h2 class="font-sorts">{{ winRateTitle }}</h2>
          <div class="spacer" />
          <svg class="donut" viewBox="0 0 100 100" aria-hidden="true">
            <circle class="loss" cx="50" cy="50" r="42" />
            <circle
              class="win"
              cx="50"
              cy="50"
              r="42"
              :stroke-dasharray="`${(winRatePercent / 100) * DONUT_LENGTH} ${DONUT_LENGTH}`"
            />
          </svg>
          <p class="big font-sorts num under-hero">{{ winRatePercent }}%</p>
          <p class="lede">
            win rate: {{ count(data.win_rate, "win") }} and
            {{ count(data.loss_rate, "loss", "losses") }}
          </p>
          <div class="spacer" />
          <div v-if="data.win_rate > 0" class="split">
            <div>
              <p class="n font-sorts num">{{ data.win_rate_good }}</p>
              <p class="c">won as good</p>
            </div>
            <div>
              <p class="n font-sorts num">{{ data.win_rate_evil }}</p>
              <p class="c">won as evil</p>
            </div>
            <div v-if="bestMonth">
              <p class="n font-sorts num">{{ bestMonth.win }}</p>
              <p class="c">won in {{ bestMonth.month }}, {{ w.your }} best month</p>
            </div>
          </div>
        </template>

        <!-- Stat cards -->
        <template v-else-if="card === 'statcards'">
          <h2 class="font-sorts">{{ w.Your }} year in cards</h2>
          <ul class="rows">
            <li v-for="row in statCards.slice(0, 4)" :key="row.id">
              <Token
                v-if="row.role"
                :character="{ role: row.role }"
                size="sm"
                hide-name
              />
              <div class="row-text">
                <p class="t font-sorts">
                  {{ row.label }}<span v-if="row.isNew" class="new">New</span>
                </p>
                <p class="d">{{ row.sentence }}</p>
              </div>
              <p class="n font-sorts num">{{ row.count }}</p>
            </li>
          </ul>
          <div class="spacer" />
          <p v-if="newStatCards > 0" class="lede">
            <span class="font-sorts num unlocked">{{ newStatCards }}</span>
            new stat {{ newStatCards === 1 ? "card" : "cards" }} unlocked this year
          </p>
        </template>

        <!-- Community -->
        <template v-else-if="card === 'community' && topCommunity">
          <h2 class="font-sorts">{{ w.Your }} home town</h2>
          <div class="spacer" />
          <figure class="top-player">
            <Avatar :value="topCommunity.icon" size="md" />
            <figcaption class="font-sorts">{{ topCommunity.name }}</figcaption>
          </figure>
          <p class="lede">{{ communityLede }}</p>
          <div class="spacer" />
          <ul v-if="otherCommunities.length" class="crew three">
            <li v-for="community in otherCommunities" :key="community.name">
              <Avatar :value="community.icon" size="sm" />
              <span class="nm wraps">{{ community.name }}</span>
              <span class="num count">{{ community.count }}</span>
            </li>
          </ul>
          <p v-if="data.communities.length > 1" class="note after">
            Out of {{ data.communities.length }} communities {{ w.you }} played with
            this year.
          </p>
        </template>

        <!-- People -->
        <template v-else-if="card === 'people' && topPlayer">
          <h2 class="font-sorts">Never alone in the circle</h2>
          <div class="spacer" />
          <figure class="top-player">
            <Avatar :value="topPlayer.avatar" size="md" class="avatar" />
            <figcaption class="font-sorts">{{ topPlayer.display_name }}</figcaption>
          </figure>
          <p class="lede">
            {{ w.You }} shared a grimoire with {{ topPlayer.display_name }} in
            {{ gameCount(topPlayer.count) }}, more than anyone else.
          </p>
          <div class="spacer" />
          <ul v-if="crew.length" class="crew">
            <li v-for="player in crew" :key="player.username ?? player.display_name">
              <Avatar :value="player.avatar" size="sm" />
              <span class="nm">{{ player.display_name }}</span>
              <span class="num count">{{ player.count }}</span>
            </li>
          </ul>
          <p v-if="data.most_common_players.length > 1" class="note after">
            Out of {{ data.most_common_players.length }} players {{ w.you }} shared a
            game with this year.
          </p>
        </template>

        <!-- Share -->
        <template v-else-if="card === 'share'">
          <div class="spacer" />
          <Avatar :value="data.avatar" size="md" class="avatar" />
          <p class="who font-sorts">{{ data.display_name }}</p>
          <p class="year font-sorts num">{{ data.year }}</p>
          <div class="split">
            <div>
              <p class="n font-sorts num">{{ totalGames }}</p>
              <p class="c">games</p>
            </div>
            <div v-if="winRatePercent !== null">
              <p class="n font-sorts num">{{ winRatePercent }}%</p>
              <p class="c">won</p>
            </div>
            <div v-if="data.roles[0]">
              <Token :character="{ role: data.roles[0].role }" size="md" class="share-token" />
              <p class="c">most played</p>
            </div>
          </div>
          <div class="spacer" />
          <div class="marks">
            <img class="mark" src="/logo.png" alt="ClockTracker" />
            <img class="ccc" src="/img/ccc-sleeve.webp" alt="Community Created Content" />
          </div>
        </template>
      </article>
    </main>

    <footer class="bottom">
      <button
        class="nav"
        type="button"
        aria-label="Previous card"
        :disabled="at === 0"
        @click="go(at - 1)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
      </button>
      <div class="share-actions">
        <button class="btn primary" type="button" @click="copyLink">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
            <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
          </svg>
          <span>{{ copied ? "Link copied" : "Copy link" }}</span>
        </button>
        <button class="textlink" type="button" @click="go(0)">Start again</button>
      </div>
      <button
        class="nav next"
        type="button"
        aria-label="Next card"
        :disabled="at === deck.length - 1"
        @click="go(at + 1)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
      </button>
    </footer>
  </div>
</template>

<script setup lang="ts">
import {
  buildRoleStatCardResult,
  getGeneralCardDefinitions,
  getRoleCardDefinitions,
} from "~/composables/useRoleStatCards";
import type { RoleStatCardRecord } from "~/composables/useRoleStatCards";

type CardId =
  | "cover"
  | "empty"
  | "games"
  | "grimoire"
  | "scripts"
  | "character"
  | "luck"
  | "favourites"
  | "chaos"
  | "winrate"
  | "statcards"
  | "community"
  | "people"
  | "share";

const CARD_LABELS: Record<CardId, string> = {
  cover: "Cover",
  empty: "No games yet",
  games: "Games played",
  grimoire: "Storytelling",
  scripts: "Scripts",
  character: "Most played character",
  luck: "Best and worst characters",
  favourites: "Storyteller favourites",
  chaos: "Most changed game",
  winrate: "Win rate",
  statcards: "Year in stat cards",
  community: "Community",
  people: "People",
  share: "Share",
};

const route = useRoute();
const id = route.params.id as string;
const { data } = await useFetch(`/api/year_in_review/${id}`);
const { scriptLogo, scriptCategory } = useScripts();
const games = useGames();
const roles = useRoles();
const user = useUser();

// Others can open a review through a shared link: the cards then speak about
// the player ("they") instead of to them ("you").
const isMe = computed(() => !!user.value && user.value.id === data.value?.user_id);
const w = computed(() =>
  isMe.value
    ? { you: "you", You: "You", them: "you", your: "your", Your: "Your" }
    : { you: "they", You: "They", them: "them", your: "their", Your: "Their" }
);

/* Helpers */

const NUMBER_WORDS = [
  "zero", "one", "two", "three", "four", "five",
  "six", "seven", "eight", "nine", "ten",
];

function numberWord(n: number) {
  return NUMBER_WORDS[n] ?? String(n);
}

function timesWord(n: number) {
  return n === 2 ? "twice" : `${numberWord(n)} times`;
}

function count(n: number, singular: string, plural = `${singular}s`) {
  return `${n} ${n === 1 ? singular : plural}`;
}

function gameCount(n: number) {
  return count(n, "game");
}

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function getScriptLogo(script: { script: string; logo: string | null }) {
  return script.logo ?? scriptLogo(script.script);
}

/* Totals */

const played = computed(() => data.value?.games_played ?? 0);
const storytold = computed(() => data.value?.games_storytold ?? 0);
const totalGames = computed(() => played.value + storytold.value);
const storytellerFirst = computed(() => storytold.value > played.value);

// The numbers are kept for the cards that follow.
const coverLede = computed(() => `${w.value.Your} year on the clocktower, one card at a time.`);

/* Games played */

const playedRatio = computed(() => {
  const average = data.value?.average_games_played ?? 0;
  return average > 0 ? played.value / average : null;
});

const gamesTitle = computed(() => {
  if (played.value === 1) {
    return storytellerFirst.value
      ? "And once in the town square"
      : "One game in the town square";
  }
  if (storytellerFirst.value) return "And now and then in the town square";
  const ratio = playedRatio.value ?? 1;
  if (ratio >= 1.5) return `${w.value.You} were always in the town square`;
  if (ratio >= 0.75) return "A regular in the town square";
  return "Now and then in the town square";
});

const gamesLede = computed(() => {
  const noun = played.value === 1 ? "game played" : "games played";
  const ratio = playedRatio.value;
  const average = Math.round(data.value?.average_games_played ?? 0);
  if (ratio === null || average === 0) return noun;
  if (ratio >= 1.95) {
    return `${noun}, ${timesWord(Math.round(ratio))} the average player's ${average}`;
  }
  if (ratio >= 1.15) return `${noun}, more than the average player's ${average}`;
  if (ratio > 0.85) return `${noun}, about the same as the average player's ${average}`;
  return `${noun}. The average player played ${average}.`;
});

const months = computed(() =>
  Object.entries(data.value?.games_by_month ?? {}).map(([month, stats]) => ({
    month,
    ...stats,
  }))
);

const busiestMonth = computed(() => {
  const best = [...months.value].sort((a, b) => b.total - a.total)[0];
  return best && best.total > 1 ? best : null;
});

const bestMonth = computed(() => {
  const best = [...months.value].sort((a, b) => b.win - a.win)[0];
  return best && best.win > 0 ? best : null;
});

/* Storytelling */

const ring = computed(() => data.value?.storyteller_roles_in_play ?? []);

const grimoireTitle = computed(() => {
  if (played.value === 0) return "Behind the grimoire";
  if (storytellerFirst.value) return "Mostly behind the grimoire";
  if (storytold.value === 1) return "And once behind the grimoire";
  return "And behind the grimoire";
});

const topStorytoldScript = computed(() =>
  [...(data.value?.scripts ?? [])]
    .filter((script) => script.storytold > 0)
    .sort((a, b) => b.storytold - a.storytold)[0]
);

const grimoireLede = computed(() => {
  const noun = storytold.value === 1 ? "game storytold" : "games storytold";
  const script = topStorytoldScript.value;
  if (!script || storytold.value < 2) return noun;
  if (script.storytold === storytold.value) return `${noun}, all of them ${script.script}`;
  if (script.storytold < 2) return noun;
  return `${noun}, ${numberWord(script.storytold)} of them ${script.script}`;
});

const grimoireNote = computed(() => {
  const average = data.value?.average_games_storytold ?? 0;
  const rounded = Math.round(average);
  if (!average || !rounded) return null;
  const ratio = storytold.value / average;
  if (ratio >= 1.95) {
    return `That's ${timesWord(Math.round(ratio))} the average storyteller's ${rounded}.`;
  }
  if (ratio >= 1.15) return `That's more than the average storyteller's ${rounded}.`;
  if (ratio > 0.85) return `About the same as the average storyteller's ${rounded}.`;
  return `The average storyteller ran ${rounded}.`;
});

/* Scripts */

const topScript = computed(() => data.value?.scripts[0] ?? null);
const runnerUpScripts = computed(() => data.value?.scripts.slice(1, 3) ?? []);

const otherScripts = computed(() => {
  const rest = data.value?.scripts.slice(3) ?? [];
  if (!rest.length) return null;
  return {
    games: rest.reduce((sum, script) => sum + script.total, 0),
    scripts: rest.length,
  };
});

const scriptLede = computed(() => {
  const script = topScript.value;
  if (!script) return "";
  const noun = script.total === 1 ? "game" : "games";
  if (script.played && script.storytold) {
    return `${noun} of ${script.script}: ${script.played} played and ${script.storytold} storytold`;
  }
  if (script.storytold) return `${noun} of ${script.script}, all storytold`;
  return `${noun} of ${script.script}`;
});

// The script art behind the cover and the card backs follows the script of the year.
const scriptArt = computed(() => {
  const category = scriptCategory(topScript.value?.script ?? null);
  return `/img/scripts/${category}-bg.webp`;
});

/* Characters */

const topRole = computed(() => {
  const role = data.value?.roles[0];
  return role && role.count > 1 ? role : null;
});

function recordFor(roleId: string | undefined) {
  return {
    wins: data.value?.winning_roles.find((r) => r.role_id === roleId)?.win_count ?? 0,
    losses: data.value?.losing_roles.find((r) => r.role_id === roleId)?.loss_count ?? 0,
  };
}

const topRoleRecord = computed(() => recordFor(topRole.value?.role.id));

const topRoleLede = computed(() => {
  const role = topRole.value;
  if (!role) return "";
  const tied = (data.value?.roles[1]?.count ?? 0) === role.count;
  return tied
    ? `games as the ${role.role.name}, tied for ${w.value.your} most played`
    : `games as the ${role.role.name}, more than any other character`;
});

const luck = computed(() => {
  if (!data.value) return null;
  const roles = new Map(data.value.roles.map((r) => [r.role.id, r.role]));
  const won = [...data.value.winning_roles]
    .filter((r) => roles.has(r.role_id))
    .sort((a, b) => b.win_count - a.win_count)[0];
  if (!won) return null;
  const lost = [...data.value.losing_roles]
    .filter((r) => roles.has(r.role_id) && r.role_id !== won.role_id)
    .sort((a, b) => b.loss_count - a.loss_count)[0];

  return {
    won: {
      role: roles.get(won.role_id)!,
      wins: won.win_count,
      games: won.win_count + recordFor(won.role_id).losses,
    },
    lost: lost ? { role: roles.get(lost.role_id)!, losses: lost.loss_count } : null,
  };
});

const luckLede = computed(() => {
  const l = luck.value;
  if (!l) return "";
  if (l.lost) {
    return `${w.value.You} won the most as the ${l.won.role.name} and lost the most as the ${l.lost.role.name}.`;
  }
  if (data.value?.loss_rate === 0) {
    return `${w.value.You} won the most as the ${l.won.role.name}, and didn't lose a single game.`;
  }
  return `${w.value.You} won the most as the ${l.won.role.name}.`;
});

// A line for a few characters, then one per character type, then a plain fact.
type Words = (typeof w)["value"];

const ROLE_LINES: Record<string, (w: Words) => string> = {
  drunk: () => "The Drunk never knew, of course.",
  lunatic: (w) => `${w.You} were sure ${w.you} were the Demon. ${w.You} weren't.`,
  marionette: () => "Pulling for evil all along, none the wiser.",
  saint: () => "The town really should have listened.",
  mutant: () => "Some secrets are hard to keep.",
  recluse: (w) => `Everyone thought ${w.you} were evil anyway.`,
  klutz: () => "One wrong pick was all it took.",
  politician: () => "Losing was half the plan anyway.",
};

const TYPE_LINES: Record<string, { won: (w: Words) => string; lost: (w: Words) => string }> = {
  TOWNSFOLK: {
    won: (w) => `The town had ${w.your} back.`,
    lost: (w) => `The town let ${w.them} down.`,
  },
  OUTSIDER: {
    won: () => "Who needs an ability anyway?",
    lost: () => "Some characters are a burden.",
  },
  MINION: {
    won: (w) => `The Demon owes ${w.them} one.`,
    lost: () => "The Demon will want a word.",
  },
  DEMON: {
    won: (w) => `The town never saw ${w.them} coming.`,
    lost: (w) => `The town found ${w.them} out.`,
  },
};

const luckLine = computed(() => {
  const l = luck.value;
  if (!l) return "";
  const words = w.value;
  if (l.lost && ROLE_LINES[l.lost.role.id]) return ROLE_LINES[l.lost.role.id](words);
  if (l.lost && TYPE_LINES[l.lost.role.type]) return TYPE_LINES[l.lost.role.type].lost(words);
  if (TYPE_LINES[l.won.role.type]) return TYPE_LINES[l.won.role.type].won(words);
  return l.won.wins === l.won.games
    ? `All ${l.won.games} of ${words.your} games as the ${l.won.role.name} were wins.`
    : `${l.won.wins} of ${words.your} ${l.won.games} games as the ${l.won.role.name} were wins.`;
});

/* Storyteller favourites */

const favouritePick = computed(() => ring.value[0] ?? null);

const favouritesTitle = computed(() => {
  const bluff = data.value?.storyteller_top_bluff;
  const { Your, your } = w.value;
  if (favouritePick.value && bluff) return `${Your} favourite pick, and ${your} favourite lie`;
  return favouritePick.value ? `${Your} favourite pick` : `${Your} favourite lie`;
});

const favouritesLede = computed(() => {
  const pick = favouritePick.value?.role.name;
  const bluff = data.value?.storyteller_top_bluff?.role.name;
  if (pick && bluff) {
    return `${w.value.You} put the ${pick} in play most, and handed ${w.value.your} Demons the ${bluff} as a bluff most.`;
  }
  if (pick) return `${w.value.You} put the ${pick} in play more than any other character.`;
  return `${w.value.You} handed ${w.value.your} Demons the ${bluff} as a bluff more than any other character.`;
});

/* Most changed game */

const chaosLede = computed(() => {
  const change = data.value?.largest_character_change;
  if (!change) return "";
  const characters = `${capitalise(numberWord(change.characters.length))} characters in one game of ${change.script}`;
  // The date is only there for the owner (see the API).
  if (!change.date) return `${characters}.`;
  const date = new Date(change.date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return `${characters}, on ${date}.`;
});

/* Win rate */

// The length of the donut's ring (r = 42), for its win arc.
const DONUT_LENGTH = 2 * Math.PI * 42;

// Out of the games with a recorded result; null when there are none.
const winRatePercent = computed(() => {
  if (!data.value) return null;
  const decided = data.value.win_rate + data.value.loss_rate;
  if (decided === 0) return null;
  return Math.round((data.value.win_rate / decided) * 100);
});

const winRateTitle = computed(() => {
  if (!data.value) return "";
  if (data.value.win_rate > data.value.loss_rate) return "More wins than losses";
  if (data.value.win_rate < data.value.loss_rate) return "A year of hard lessons";
  return "Perfectly balanced";
});

/* Stat cards, worked out from the player's games like on their stats page */

// The stat cards' own sentences say "This player" to others, like on the
// stats page (isMe above).

// The cards say what you've done so far; a look back at a year reads better in
// the past tense. "You've" or "This player has" plus a verb becomes the simple
// past: regular verbs
// stay as they are, the irregular ones are listed. A sentence with a verb
// that isn't covered is left as it was.
const PAST_TENSE: Record<string, string> = {
  babysat: "babysat",
  become: "became",
  brought: "brought",
  chosen: "chose",
  eaten: "ate",
  given: "gave",
  gotten: "got",
  had: "had",
  made: "made",
  seen: "saw",
  stolen: "stole",
  won: "won",
  worn: "wore",
};

function pastTense(sentence: string) {
  let covered = true;
  const rewritten = sentence.replace(
    /\b(you)'ve((?:\s+(?:never|also|always|[a-z]+ly))*)\s+([a-z]+)|\b(this player|players?) (?:has|have)((?:\s+(?:never|also|always|[a-z]+ly))*)\s+([a-z]+)/gi,
    (match, you?: string, youAdverbs?: string, youVerb?: string, player?: string, playerAdverbs?: string, playerVerb?: string) => {
      const subject = (you ?? player)!;
      const adverbs = (you ? youAdverbs : playerAdverbs) ?? "";
      const lower = (you ? youVerb : playerVerb)!.toLowerCase();
      if (lower === "been") {
        const singular = /^(this player|player)$/i.test(subject);
        return `${subject} ${singular ? "was" : "were"}${adverbs}`;
      }
      const past = PAST_TENSE[lower] ?? (lower.endsWith("ed") ? lower : null);
      if (!past) {
        covered = false;
        return match;
      }
      return `${subject}${adverbs} ${past}`;
    }
  );
  return covered ? rewritten : sentence;
}

onMounted(() => {
  if (data.value && totalGames.value > 0) {
    games.fetchPlayerGames(data.value.username);
    roles.fetchRoles();
  }
});

const playerGames = computed(() => {
  if (!data.value) return null;
  const all = games.getByPlayer(data.value.username);
  if (all.status !== Status.SUCCESS) return null;
  const year = data.value.year;
  const yearOf = (game: { date: Date | string }) => new Date(game.date).getUTCFullYear();
  return {
    thisYear: all.data.filter((game) => yearOf(game) === year),
    before: all.data.filter((game) => yearOf(game) < year),
  };
});

// The general cards and every character's cards, like the stats page.
const statCards = computed(() => {
  const split = playerGames.value;
  if (!split || !data.value) return [];
  const username = data.value.username;

  const records = [
    ...getGeneralCardDefinitions("personal").map((definition) => ({
      definition,
      role: null as RoleStatCardRecord["role"],
    })),
    ...roles
      .getAllRoles()
      .flatMap((role) =>
        getRoleCardDefinitions(role.id).map((definition) => ({ definition, role }))
      ),
  ].map(({ definition, role }) => ({
    id: 0,
    role_id: role?.id ?? null,
    source: definition.source,
    metric_key: definition.id,
    storyteller_only: false,
    role,
  }));

  return records
    .map((record) => ({
      record,
      result: buildRoleStatCardResult(record, split.thisYear, isMe.value, username),
    }))
    .filter(({ result }) => result.count > 0)
    .map(({ record, result }) => {
      // Only worked out for the cards with a count this year.
      const before = split.before.length
        ? buildRoleStatCardResult(record, split.before, isMe.value, username).count
        : null;
      return {
        id: `${record.metric_key}::${record.role_id ?? "general"}`,
        label: result.metricLabel,
        sentence: pastTense(result.sentence),
        count: result.count,
        role: result.displayRole ?? record.role,
        isNew: before === 0,
      };
    })
    .sort((a, b) => b.count - a.count);
});

const newStatCards = computed(() => statCards.value.filter((row) => row.isNew).length);

/* Community and people */

const topCommunity = computed(() => data.value?.communities[0] ?? null);

const communityLede = computed(() => {
  const community = topCommunity.value;
  if (!community) return "";
  const played = `${w.value.You} played ${gameCount(community.count)} there`;
  if (community.count === totalGames.value && totalGames.value > 1) {
    return `${played}, every game of ${w.value.your} year.`;
  }
  if (community.count * 2 > totalGames.value) {
    return `${played}, more than half ${w.value.your} year.`;
  }
  if (data.value?.communities[1]?.count === community.count) {
    return `${played}, tied for the most.`;
  }
  return `${played}, more than any other community.`;
});

// Three, not four: community names need the room.
const otherCommunities = computed(() => data.value?.communities.slice(1, 4) ?? []);

const topPlayer = computed(() => data.value?.most_common_players[0] ?? null);
const crew = computed(() => data.value?.most_common_players.slice(1, 5) ?? []);

/* The deck */

const deck = computed<CardId[]>(() => {
  const d = data.value;
  if (!d) return [];
  if (totalGames.value === 0) return ["empty"];

  const cards: CardId[] = ["cover"];
  const gamesCard = played.value > 0 ? (["games"] as CardId[]) : [];
  const grimoireCard = storytold.value > 0 ? (["grimoire"] as CardId[]) : [];
  cards.push(
    ...(storytellerFirst.value
      ? [...grimoireCard, ...gamesCard]
      : [...gamesCard, ...grimoireCard])
  );
  if (topScript.value) cards.push("scripts");
  if (topRole.value) cards.push("character");
  if (luck.value) cards.push("luck");
  if (favouritePick.value || d.storyteller_top_bluff) cards.push("favourites");
  if (d.largest_character_change) cards.push("chaos");
  if (winRatePercent.value !== null) cards.push("winrate");
  if (statCards.value.length) cards.push("statcards");
  if (topCommunity.value) cards.push("community");
  // Only the owner gets the people they played with (see the API).
  if (isMe.value && topPlayer.value) cards.push("people");
  cards.push("share");
  return cards;
});

const at = ref(0);

function go(index: number) {
  at.value = Math.max(0, Math.min(deck.value.length - 1, index));
}

// The stat cards arrive after the page has loaded; keep the current card in view.
watch(
  () => deck.value.length,
  () => go(at.value)
);

function cardClass(card: CardId) {
  if (card === "cover" || card === "share" || card === "empty") return "art";
  return "";
}

function positionClass(index: number) {
  if (index < at.value) return "past";
  if (index === at.value + 1) return "next";
  if (index > at.value + 1) return "later";
  return "";
}

function onKey(event: KeyboardEvent) {
  if (event.key === "ArrowRight" || (event.key === " " && event.target === document.body)) {
    event.preventDefault();
    go(at.value + 1);
  }
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    go(at.value - 1);
  }
}

// Tap left of the card, or its left third, to go back; anywhere else (or the
// card peeking in) to go on.
function onStageClick(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (target.closest("button, a")) return;
  if (target.closest(".card.next")) return go(at.value + 1);
  const current = (event.currentTarget as HTMLElement).querySelector(
    ".card:not(.past):not(.next):not(.later)"
  );
  const rect = current?.getBoundingClientRect();
  const backEdge = rect ? rect.left + rect.width * 0.3 : window.innerWidth * 0.3;
  go(event.clientX < backEdge ? at.value - 1 : at.value + 1);
}

let touchX: number | null = null;
let touchY: number | null = null;

function onTouchStart(event: TouchEvent) {
  touchX = event.touches[0].clientX;
  touchY = event.touches[0].clientY;
}

function onTouchEnd(event: TouchEvent) {
  if (touchX === null || touchY === null) return;
  const dx = event.changedTouches[0].clientX - touchX;
  const dy = event.changedTouches[0].clientY - touchY;
  touchX = touchY = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
    // A swipe: don't let it become a tap as well.
    event.preventDefault();
    go(dx < 0 ? at.value + 1 : at.value - 1);
  }
}

onMounted(() => window.addEventListener("keydown", onKey));
onUnmounted(() => window.removeEventListener("keydown", onKey));

/* Sharing */

const copied = ref(false);

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2500);
  } catch {
    copied.value = false;
  }
}

const shareImage = data.value?.avatar || "/logo.png";

useHead({
  title: `Year in Review ${data.value?.year} - ${data.value?.display_name}`,
  meta: [
    {
      name: "description",
      content: `Year in Review for ${data.value?.display_name} in ${data.value?.year}`,
    },
    {
      property: "og:title",
      content: `Year in Review ${data.value?.year} - ${data.value?.display_name}`,
    },
    {
      property: "og:description",
      content: `Year in Review for ${data.value?.display_name} in ${data.value?.year}`,
    },
    { property: "og:image", content: shareImage },
    { property: "og:url", content: route.fullPath },
    { property: "twitter:card", content: "summary_large_image" },
    { property: "twitter:url", content: route.fullPath },
    {
      property: "twitter:title",
      content: `Year in Review ${data.value?.year} - ${data.value?.display_name}`,
    },
    {
      property: "twitter:description",
      content: `Year in Review for ${data.value?.display_name} in ${data.value?.year}`,
    },
    { property: "twitter:image", content: shareImage },
  ],
});
</script>

<style scoped>
.yir {
  --night: #0c0a09;
  --wash: #241034;
  --card: #292524;
  --card-edge: #44403c;
  --rule: #3a3532;
  --ink: #f5f5f4;
  --ink-soft: #d6d3d1;
  --muted: #a8a29e;
  --primary: #7e22ce;
  --primary-ink: #e9d5ff;
  --win: #008000;
  --loss: #a00a23;
  --focus: #d8b4fe;
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --card-w: min(86vw, 420px);
  --card-h: min(72svh, 640px);

  position: fixed;
  inset: 0;
  overflow: hidden;
  color: var(--ink);
  background: radial-gradient(130% 60% at 50% -10%, var(--wash) 0%, var(--night) 62%)
    var(--night);
  font-size: 16px;
  line-height: 1.4;
  -webkit-tap-highlight-color: transparent;
  display: grid;
  grid-template-rows: auto 1fr auto;
}

.yir :focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 3px;
  border-radius: 6px;
}

.num {
  font-variant-numeric: lining-nums tabular-nums;
}

/* Top: story ticks and who/where */
.top {
  padding: max(12px, env(safe-area-inset-top)) 16px 0;
  width: min(100%, 720px);
  margin: 0 auto;
}
/* Above the meta row, so the ticks' tall tap areas reach down past the bars.
   The close button sits above them again (see .close); it starts below the
   bars themselves, so the last tick stays clickable on its visible line. */
.ticks {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 4px;
}
.ticks button {
  flex: 1;
  height: 44px;
  margin-bottom: -26px;
  border: 0;
  background: none;
  cursor: pointer;
  position: relative;
}
.ticks button::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 6px;
  height: 3px;
  border-radius: 2px;
  background: rgba(245, 245, 244, 0.22);
  transition: background 0.3s;
}
.ticks button.seen::before {
  background: var(--ink);
}
.meta {
  pointer-events: none;
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 6px;
  font-size: 14px;
  color: var(--muted);
}
.meta strong {
  color: var(--ink);
  font-weight: 400;
}
.meta-end {
  display: flex;
  align-items: center;
  gap: 6px;
}
.close {
  pointer-events: auto;
  position: relative;
  z-index: 2;
  width: 44px;
  height: 44px;
  margin: -12px -12px -12px 0;
  display: grid;
  place-items: center;
  color: var(--ink-soft);
  border-radius: 50%;
  transition: background 0.2s, color 0.2s;
}
.close:hover {
  background: rgba(245, 245, 244, 0.1);
  color: var(--ink);
}
.close svg {
  width: 20px;
  height: 20px;
  stroke: currentColor;
  fill: none;
  stroke-width: 2;
  stroke-linecap: round;
}

/* Stage and cards */
.stage {
  position: relative;
  display: grid;
  place-items: center;
  overflow: hidden;
  touch-action: pan-y;
}
.card {
  position: absolute;
  z-index: 3;
  width: var(--card-w);
  height: var(--card-h);
  overflow: hidden;
  isolation: isolate;
  background: var(--card);
  border: 1px solid var(--card-edge);
  border-radius: 18px;
  box-shadow: 0 14px 28px -10px rgba(0, 0, 0, 0.75), 0 2px 4px rgba(0, 0, 0, 0.4);
  padding: 28px 24px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  transition: transform 0.6s var(--ease-out), opacity 0.45s var(--ease-out);
  transform: translateX(var(--x, 0)) rotate(var(--r, 0deg)) scale(var(--s, 1));
  opacity: var(--o, 1);
  visibility: var(--v, visible);
}
.card > * {
  position: relative;
}
.card.art::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: var(--script-art) center top / cover;
  -webkit-mask-image: linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.55) 30%, transparent 62%);
  mask-image: linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.55) 30%, transparent 62%);
}
.card.past {
  --x: calc(-1 * (var(--card-w) + 12vw));
  --r: -7deg;
  --o: 0;
}
.card.next {
  z-index: 2;
  --x: calc(var(--card-w) * 0.5 + 50vw - 28px);
  --s: 0.94;
  --o: 1;
  cursor: pointer;
}
.card.later {
  z-index: 1;
  --x: calc(var(--card-w) * 0.5 + 50vw + 40px);
  --s: 0.9;
  --o: 0;
  --v: hidden;
}
/* Cards still to come show their back: the script art inside a thin rule. */
.stage .card.next,
.stage .card.later {
  background: #1e0a2e var(--script-art) center / cover;
  border-color: #581c87;
}
.card.next > *,
.card.later > * {
  visibility: hidden;
}
.card.next::before,
.card.later::before {
  content: "";
  position: absolute;
  inset: 14px;
  z-index: 0;
  border: 1px solid rgba(233, 213, 255, 0.3);
  border-radius: 10px;
  background: none;
  -webkit-mask-image: none;
  mask-image: none;
}
.card h2 {
  font-size: clamp(26px, 7.2vw, 32px);
  line-height: 1.1;
  text-wrap: balance;
}
.card .lede {
  color: var(--ink-soft);
  font-size: 16px;
  text-wrap: balance;
  max-width: 30ch;
}
.card .note {
  color: var(--muted);
  font-size: 14px;
  text-wrap: balance;
}
.big {
  font-size: clamp(64px, 20vw, 96px);
  line-height: 0.95;
  letter-spacing: -0.02em;
}
.spacer {
  flex: 1;
}
.after {
  margin-top: 12px;
}
/* The big number under a token or the donut. */
.under-hero {
  margin-top: 28px;
}
.faded {
  filter: sepia(0.8) saturate(0.6) brightness(0.85);
}

.split {
  display: flex;
  width: 100%;
  border-top: 1px solid var(--rule);
  margin-top: 20px;
}
.split > div {
  flex: 1;
  padding: 14px 4px 0;
}
.split > div + div {
  border-left: 1px solid var(--rule);
}
.split .n {
  font-size: 28px;
  line-height: 1;
}
.split .c {
  font-size: 14px;
  color: var(--muted);
  margin-top: 4px;
}

/* Cover and share */
.who {
  font-size: 26px;
  text-shadow: 0 1px 8px rgba(12, 10, 9, 0.8);
}
.year {
  font-size: clamp(80px, 24vw, 96px);
  line-height: 0.9;
  letter-spacing: -0.02em;
}
.card.art {
  justify-content: center;
}
.card.art > * + * {
  margin-top: 14px;
}
.card.art > .spacer + *,
.card.art > * + .spacer {
  margin-top: 0;
}
.start {
  margin-top: 18px;
  font-size: 14px;
  color: var(--muted);
}
.start .mouse {
  display: none;
}
@media (hover: hover) and (pointer: fine) {
  .start .mouse {
    display: inline;
  }
  .start .touch {
    display: none;
  }
}

/* Win rate: wins and losses in the chart colours */
.donut {
  flex: none;
  width: 144px;
  height: 144px;
  transform: rotate(-90deg);
}
@media (min-width: 768px) {
  .donut {
    width: 192px;
    height: 192px;
  }
}
.donut circle {
  fill: none;
  stroke-width: 16;
}
.donut .loss {
  stroke: var(--loss);
}
.donut .win {
  stroke: var(--win);
}

/* Storyteller ring: tokens seated round the count */
.square {
  --ring: min(62vw, 280px);
  position: relative;
  width: var(--ring);
  aspect-ratio: 1;
  max-width: 100%;
  display: grid;
  place-items: center;
  margin-bottom: 14px;
}
.square.bare {
  width: auto;
  aspect-ratio: auto;
}
.square .seat {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0;
  height: 0;
  display: grid;
  place-items: center;
  transform: rotate(var(--a)) translateY(calc(var(--ring) * -0.4)) rotate(calc(-1 * var(--a)));
}
.square .seat > * {
  position: absolute;
  left: 0;
  top: 0;
  transform: translate(-50%, -50%);
}

/* Two tokens side by side */
.pair {
  display: flex;
  gap: 18px;
  align-items: flex-end;
  justify-content: center;
  margin: 26px 0 18px;
}
.pair figure {
  display: grid;
  justify-items: center;
  gap: 8px;
}
.pair figcaption {
  font-size: 14px;
  color: var(--muted);
}

/* Character changes */
.chain {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-start;
  gap: 8px 4px;
  margin: 0 0 18px;
  width: 100%;
}
.chain .step {
  display: grid;
  justify-items: center;
  gap: 6px;
  max-width: 112px;
  font-size: 14px;
  color: var(--ink-soft);
}
.chain .arrow {
  flex: none;
  width: 18px;
  height: 18px;
  margin-top: 31px;
  fill: none;
  stroke: var(--ink-soft);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
@media (min-width: 768px) {
  .chain .arrow {
    margin-top: 47px;
  }
}

/* Lists inside a card: rows, not nested cards */
.rows {
  width: 100%;
  margin-top: 18px;
  text-align: left;
  list-style: none;
  padding: 0;
}
.rows li {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 0;
  border-top: 1px solid var(--rule);
}
.rows li:last-child {
  border-bottom: 1px solid var(--rule);
}
.rows .row-text {
  min-width: 0;
}
.rows .t {
  font-size: 19px;
  line-height: 1.15;
}
.rows .d {
  font-size: 14px;
  color: var(--muted);
}
.rows .n {
  margin-left: auto;
  font-size: 30px;
  line-height: 1;
}
.rows .new {
  font-family: "Trade Gothic", sans-serif;
  font-size: 12px;
  letter-spacing: 0.04em;
  color: var(--primary-ink);
  background: rgba(126, 34, 206, 0.45);
  border-radius: 999px;
  padding: 1px 8px;
  margin-left: 6px;
  vertical-align: 2px;
}
.unlocked {
  font-size: 28px;
}

/* Scripts */
.logo {
  object-fit: contain;
  flex: none;
}
.logo.hero {
  width: 150px;
  height: 150px;
  margin-bottom: 12px;
}
.runners {
  list-style: none;
  padding: 14px 0 0;
  display: flex;
  gap: 10px;
  width: 100%;
  border-top: 1px solid var(--rule);
}
.runners li {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  font-size: 14px;
  color: var(--ink-soft);
}
.runners .logo.sm {
  width: 44px;
  height: 44px;
}
.runners li > span {
  display: grid;
  line-height: 1.15;
  min-width: 0;
}
.runners .font-sorts {
  font-size: 22px;
  color: var(--ink);
}
.runners .nm {
  text-wrap: balance;
}

/* Community and people */
.top-player {
  display: grid;
  justify-items: center;
  gap: 8px;
  margin-bottom: 14px;
}
.top-player figcaption {
  font-size: 24px;
}
.crew {
  list-style: none;
  padding: 14px 0 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  width: 100%;
  border-top: 1px solid var(--rule);
}
.crew li {
  display: grid;
  justify-items: center;
  gap: 2px;
  min-width: 0;
  font-size: 14px;
  color: var(--ink-soft);
}
.crew li > :first-child {
  margin-bottom: 4px;
}
.crew .nm {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.crew.three {
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
/* Community names are often long: two lines rather than cut off. */
.crew .nm.wraps {
  white-space: normal;
  text-wrap: balance;
  line-height: 1.2;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.crew .count {
  color: var(--muted);
}

/* Share card */
.card.art .year + .split {
  margin-top: 20px;
}
.card.art .split > div {
  display: grid;
  grid-template-rows: 80px auto;
  align-items: center;
  justify-items: center;
}
/* Kept at the phone size, so it sits with the numbers beside it. */
@media (min-width: 768px) {
  .share-token {
    transform: scale(0.715);
  }
}
.marks {
  display: flex;
  align-items: center;
  gap: 14px;
}
.marks .ccc {
  height: 32px;
  width: auto;
}
.marks .mark {
  height: 40px;
  width: auto;
  opacity: 0.85;
}

/* Bottom bar */
.bottom {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px 18px;
  min-height: 68px;
  padding: 10px 16px max(14px, env(safe-area-inset-bottom));
  color: var(--muted);
  font-size: 14px;
}
.share-actions {
  display: none;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}
.at-end .share-actions {
  display: flex;
}
.at-end .nav.next {
  display: none !important;
}
.textlink {
  background: none;
  border: 0;
  padding: 8px;
  color: var(--muted);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.textlink:hover {
  color: var(--ink);
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 14px;
  border-radius: 10px;
  font: inherit;
  font-size: 15px;
  cursor: pointer;
  border: 1px solid var(--card-edge);
  background: #1c1917;
  color: var(--ink);
  transition: background 0.2s, border-color 0.2s;
}
.btn.primary {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
}
.btn.primary:hover {
  background: #6b21a8;
}
.btn svg,
.nav svg {
  width: 18px;
  height: 18px;
  stroke: currentColor;
  fill: none;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.nav {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid var(--card-edge);
  background: rgba(28, 25, 23, 0.8);
  color: var(--ink);
  display: none;
  place-items: center;
  cursor: pointer;
  transition: background 0.2s, opacity 0.2s;
}
.nav:hover:not(:disabled) {
  background: #292524;
}
.nav:disabled {
  opacity: 0.35;
  cursor: default;
}

@media (min-width: 900px) {
  .yir {
    --card-w: 440px;
    --card-h: min(74vh, 660px);
  }
  .card.next {
    --x: 72px;
    --r: 4deg;
    --s: 0.95;
  }
  .card.later {
    --x: 120px;
    --r: 7deg;
    --s: 0.9;
    --o: 0;
  }
  .nav {
    display: grid;
  }
}
@media (max-height: 700px) {
  .card {
    padding: 20px 20px 18px;
  }
  .big {
    font-size: 64px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .card {
    transition: opacity 0.2s linear;
  }
  .card.past,
  .card.next,
  .card.later {
    --x: 0;
    --r: 0deg;
    --s: 1;
    --o: 0;
    --v: hidden;
  }
}
</style>
