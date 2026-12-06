import { PrismaClient } from "~/server/generated/prisma/client";
import dayjs from "dayjs";

type ScriptOfTheWeek = {
  script_id: string;
  script: string;
  version: string;
  author: string;
  games: number;
};

// Shown on every dashboard, and it only moves slowly: cache it for an hour so
// each visit doesn't count a week of games again.
const CACHE_MS = 60 * 60 * 1000;
const cache = new Map<number, { data: ScriptOfTheWeek[]; expiry: number }>();

export async function getScriptsOfTheWeek(prisma: PrismaClient, limit = 5) {
  const cached = cache.get(limit);
  if (cached && Date.now() < cached.expiry) return cached.data;

  // The last 7 days, or the last 30 (like the stats at the top of the
  // dashboard) when nobody played a community script this week.
  let counts = await countGamesPerVersion(prisma, 7);
  if (counts.length === 0) counts = await countGamesPerVersion(prisma, 30);

  const versions = await prisma.script.findMany({
    where: { id: { in: counts.map((count) => count.script_id!) } },
    select: { id: true, script_id: true, name: true, version: true, author: true },
  });
  const versionById = new Map(versions.map((version) => [version.id, version]));

  // A script's versions count together, shown as its most played version.
  const scripts = new Map<string, ScriptOfTheWeek & { versionGames: number }>();
  for (const count of counts) {
    const version = versionById.get(count.script_id!);
    if (!version) continue;
    const games = count._count._all;
    const script = scripts.get(version.script_id);
    if (!script) {
      scripts.set(version.script_id, {
        script_id: version.script_id,
        script: version.name,
        version: version.version,
        author: version.author,
        games,
        versionGames: games,
      });
      continue;
    }
    script.games += games;
    if (games > script.versionGames) {
      script.script = version.name;
      script.version = version.version;
      script.author = version.author;
      script.versionGames = games;
    }
  }

  const data = [...scripts.values()]
    .sort((a, b) => b.games - a.games)
    .slice(0, limit)
    .map(({ versionGames, ...script }) => script);
  cache.set(limit, { data, expiry: Date.now() + CACHE_MS });
  return data;
}

/** Games per community script version over the last `days` days, counted by the database. */
function countGamesPerVersion(prisma: PrismaClient, days: number) {
  return prisma.game.groupBy({
    by: ["script_id"],
    where: {
      parent_game_id: null,
      script_id: { not: null },
      script: {
        not: "",
      },
      AND: {
        script: {
          not: "Custom",
        },
      },
      associated_script: {
        author: {
          not: "The Pandemonium Institute",
        },
        is_custom_script: false,
      },
      date: {
        gte: dayjs().subtract(days, "day").startOf("day").toDate(),
      },
    },
    _count: { _all: true },
  });
}
