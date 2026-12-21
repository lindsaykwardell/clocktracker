import { writeArchiveFolder } from "../../utils/archiveFolder";
import { randomUUID } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { prisma } from "../../utils/prisma";
import { fetchArchiveGames } from "../../utils/fetchGames";
import { useFeatureFlags } from "../../utils/featureFlags";
import { archiveScriptJson } from "../../utils/archiveScript";
import { archiveGame } from "../../utils/archiveGame";
import {
  archiveAssetRegistry,
  dataBlock,
  documentStart,
  readArchiveImage,
} from "../../utils/archiveDocument";

export default defineEventHandler(async (event) => {
  const user = event.context.user;
  if (!user)
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });

  const flags = await useFeatureFlags(user);
  if (!flags.isEnabled("interactive-export"))
    throw createError({ statusCode: 404, statusMessage: "Not Found" });

  const bundle = useStorage("assets:archive-viewer");
  const folder = getQuery(event).format === "folder";
  const roleFields = {
    id: true,
    name: true,
    ability: true,
    type: true,
    initial_alignment: true,
    token_url: true,
    reminders: { select: { id: true, reminder: true, role_id: true, type: true } },
  } as const;
  const ownedGames = { user_id: user.id, deleted: false, waiting_for_confirmation: false };
  const [script, css, ids, roles, scripts, settings] = await Promise.all(
    [
      bundle.getItem<string>("viewer.js"),
      bundle.getItem<string>("viewer.css"),
      prisma.game.findMany({
        where: ownedGames,
        select: { id: true },
        orderBy: [{ date: "desc" }, { created_at: "desc" }, { id: "desc" }],
      }),
      prisma.role.findMany({
        where: { custom_role: false },
        select: roleFields,
      }),
      prisma.script.findMany({
        where: { OR: [
          { games: { some: ownedGames } },
          ...(folder ? [{ is_custom_script: false, ls_game: { is: null }, author: "The Pandemonium Institute", name: { in: ["Trouble Brewing", "Bad Moon Rising", "Sects and Violets"] } }] : []),
        ] },
        select: { id: true, name: true, version: true, author: true, type: true, background: true, logo: true, description: true, website: true, json: true, script_id: true, version_pk: true, is_custom_script: true, roles: { select: roleFields } },
      }),
      prisma.userSettings.findUniqueOrThrow({
        where: { user_id: user.id },
        select: {
          username: true, display_name: true, avatar: true,
          bio: true, pronouns: true, location: true, privacy: true,
          communities: { where: { deleted: false }, select: {
            name: true, slug: true, description: true, icon: true, location: true, links: true, time_zone: true,
          } },
          friend_of: {
            select: { friend: { select: {
              username: true, display_name: true, avatar: true, pronouns: true, bio: true, location: true,
            } } },
            orderBy: { friend: { display_name: "asc" } },
          },
          favorites: { select: { game_id: true } },
          charts: { omit: { user_id: true } },
          role_stat_cards: { omit: { user_id: true, created_at: true } },
        },
      }),
    ],
  );
  if (!script || !css)
    throw createError({
      statusCode: 500,
      statusMessage: "Archive viewer unavailable",
    });
  const { favorites, avatar, communities, friend_of, ...preferences } = settings;
  const favoriteIds = new Set(favorites.map((f) => f.game_id));
  const archiveId = randomUUID();
  const loader = folder ? await bundle.getItem<string>("folder.js") : null;
  if (folder && !loader) throw createError({ statusCode: 500, statusMessage: "Archive loader unavailable" });
  const source = folder ? `${loader}\nopenArchiveFolder(${JSON.stringify(archiveId)}, () => {\n${script}\n});` : script;
  const js = source.replace(/<\/script/gi, "<\\/script");
  const exported = new Date().toISOString();
  const storage = useRuntimeConfig().public.supabase.url;
  const assets = archiveAssetRegistry();
  const opening = documentStart(js, css);
  async function* gameRecords() {
    for (let offset = 0; offset < ids.length; offset += 8) {
      const games = await fetchArchiveGames(
        ids.slice(offset, offset + 8).map(({ id }) => id),
        user,
      );
      for (const game of games) {
        yield {
          ...archiveGame(game, assets.register),
          favorite: favoriteIds.has(game.id),
        };
      }
    }
  }
  async function* document() {
    yield opening;
    yield dataBlock("profile", {
      version: 1,
      exported,
      ...preferences,
      avatar: assets.register(avatar ?? ""),
      friends: friend_of.map(({ friend }) => ({ ...friend, avatar: assets.register(friend.avatar ?? "") })),
      communities: communities.map(c => ({ ...c, icon: assets.register(c.icon) })),
      scripts: [],
      generalCards: flags.isEnabled("general-stat-cards"),
      roles: roles.map(r => ({ ...r, token_url: assets.register(r.token_url) })),
    });
    for (const s of scripts) {
      yield dataBlock("script", {
        id: s.id, name: s.name, version: s.version, author: s.author, type: s.type,
        ...(folder && { background: assets.register(s.background || ""), logo: assets.register(s.logo || "") }),
        description: s.description, website: s.website, json: await archiveScriptJson(s),
        roles: s.roles.map((r) => ({
          ...r,
          token_url: assets.register(r.token_url),
        })),
      });
    }
    if (!folder) for await (const game of gameRecords()) yield dataBlock("game", game);
    for (const { id, source, photo } of assets.sources.values()) {
      let image = null;
      try {
        image = await readArchiveImage(source, photo, storage);
      } catch (error) {
        if (!(error instanceof TypeError)) throw error;
      }
      if (image) yield dataBlock("image", [id, image]);
    }
    yield `<script>${js}</script></body></html>`;
  }
  setResponseHeaders(event, {
    "Content-Disposition": `attachment; filename="ClockTracker Archive - ${exported.slice(0, 10)}.${folder ? "zip" : "html"}"`,
    "Content-Type": folder ? "application/zip" : "text/html; charset=utf-8",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (!folder) return await pipeline(document(), event.node.res);
  await writeArchiveFolder(event.node.res, archiveId, gameRecords(), document);
});
