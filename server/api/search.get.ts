import { defineProtectedHandler } from "~/server/utils/protectedHandler";
import { Prisma, PrivacySetting } from "~/server/generated/prisma/client";
import type { SupabaseUser as User } from "~/server/utils/supabaseUser";
import { addUserKofiLevel } from "../utils/addUserKofiLevel";
import geolib from "geolib";
import { prisma } from "~/server/utils/prisma";
import { hasPermission } from "~/server/utils/permissions";

export default defineProtectedHandler("search", async (handler) => {
  const me: User | null = handler.context.user;
  const params = getQuery(handler) as {
    query: string;
    near_me?: string;
    lat?: number;
    lon?: number;
  };

  const query = params.query.trim();
  let latitude: number | null = null;
  let longitude: number | null = null;

  if (params.near_me) {
    if (params.lat && params.lon) {
      latitude = params.lat;
      longitude = params.lon;
    } else if (me) {
      const { city_id } = await prisma.userSettings
        .findUnique({
          where: {
            user_id: me.id,
          },
          select: {
            city_id: true,
          },
        })
        .then((res) => res || { city_id: null });

      if (!city_id) {
        throw createError({
          status: 400,
          statusMessage: "Bad Request",
        });
      }

      const city = await prisma.city.findFirst({
        where: {
          users: {
            some: {
              user_id: me.id,
            },
          },
          id: city_id,
        },
      });

      if (!city) {
        throw createError({
          status: 400,
          statusMessage: "Bad Request",
        });
      }

      latitude = city.latitude;
      longitude = city.longitude;
    }
  }

  // Don't query if it's too small or if we don't have location data
  if (query.length < 3 && !(latitude && longitude)) {
    return {
      users: [],
      communities: [],
      scripts: [],
      roles: [],
    };
  }

  const bounds =
    latitude && longitude
      ? geolib.getBoundsOfDistance(
          {
            latitude: latitude,
            longitude: longitude,
          },
          40_233.6 // 25 miles in meters
        )
      : null;

  // Start all search queries eagerly so they run in parallel
  const communitiesPromise = prisma.community.findMany({
    where: {
      OR: [
        {
          name: {
            contains: query,
            mode: "insensitive",
          },
        },
        {
          slug: {
            contains: query,
            mode: "insensitive",
          },
        },
        {
          description: {
            contains: query,
            mode: "insensitive",
          },
        },
        {
          location: {
            contains: query,
            mode: "insensitive",
          },
        },
      ],
      city:
        latitude && longitude
          ? {
              OR: [
                {
                  latitude: {
                    gte: bounds?.[0].latitude,
                    lte: bounds?.[1].latitude,
                  },
                  longitude: {
                    gte: bounds?.[0].longitude,
                    lte: bounds?.[1].longitude,
                  },
                },
                {
                  latitude: {
                    gte: bounds?.[1].latitude,
                    lte: bounds?.[0].latitude,
                  },
                  longitude: {
                    gte: bounds?.[1].longitude,
                    lte: bounds?.[0].longitude,
                  },
                },
              ],
            }
          : undefined,
      banned_users: {
        none: {
          user_id: me?.id || "",
        },
      },
    },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      icon: true,
      is_private: true,
      location: true,
      time_zone: true,
      city_id: true,
      city: true,
    },
    orderBy: [
      {
        name: "asc",
      },
      {
        slug: "asc",
      },
      {
        location: "asc",
      },
      {
        description: "asc",
      },
    ],
    take: 50,
  }).then(async (matches) => {
    if (!matches.length) return [];
    const ids = Prisma.join(matches.map((community) => community.id));
    const counts = await prisma.$queryRaw<{ id: number; members: number; admins: number; posts: number }[]>`
      SELECT id,
        (SELECT count(*)::int FROM "_CommunityMember" WHERE "A" = matched.id) AS members,
        (SELECT count(*)::int FROM "_CommunityAdmin" WHERE "A" = matched.id) AS admins,
        COALESCE(p.posts, 0) AS posts
      FROM unnest(ARRAY[${ids}]::int[]) AS matched(id)
      LEFT JOIN (
        SELECT community_id, count(*)::int AS posts FROM "CommunityPost"
        WHERE community_id IN (${ids}) AND NOT deleted GROUP BY community_id
      ) p ON p.community_id = matched.id
    `;
    const byId = new Map(counts.map(({ id, ...count }) => [id, count]));
    return matches.map((community) => ({ ...community, _count: byId.get(community.id)! }));
  });

  const scriptsPromise = query.length >= 3
    ? prisma.script.findMany({
        where: {
          AND: {
            OR: [
              {
                name: {
                  contains: query,
                  mode: "insensitive",
                },
              },
              {
                author: {
                  contains: query,
                  mode: "insensitive",
                },
              },
            ],
          },
          OR: [
            {
              is_custom_script: false,
            },
            {
              is_custom_script: true,
              user_id: me?.id,
            },
          ],
        },
        orderBy: [
          {
            name: "asc",
          },
          {
            author: "asc",
          },
        ],
        take: 50,
      }).then(async (matches) => {
        if (!matches.length) return [];

        const seen = new Set<string>();
        const scripts = matches.filter((script) => {
          if (seen.has(script.script_id)) return false;
          seen.add(script.script_id);
          return true;
        });
        const counts = await prisma.game.groupBy({
          by: ["script_id"],
          where: {
            script_id: { in: scripts.map((script) => script.id) },
            parent_game_id: null,
          },
          _count: { _all: true },
        });
        const gamesByScript = new Map(counts.map((row) => [row.script_id, row._count._all]));
        return scripts.map((script) => ({
          ...script,
          _count: { games: gamesByScript.get(script.id) ?? 0 },
        }));
      })
    : null;

  const canViewPrivateUsers = me ? await hasPermission(me.id, "VIEW_PRIVATE_USERS") : false;

  const userPrivacyFilter = canViewPrivateUsers
    ? []
    : [
        {
          OR: [
            {
              privacy: PrivacySetting.PUBLIC,
            },
            {
              privacy: PrivacySetting.PRIVATE,
            },
            {
              privacy: PrivacySetting.FRIENDS_ONLY,
              friends: {
                some: {
                  friend_id: me?.id || "",
                },
              },
            },
          ],
        },
      ];

  const usersPromise = query.length >= 3
    ? prisma.userSettings.findMany({
        where: {
          OR: [
            {
              display_name: {
                contains: query,
                mode: "insensitive",
              },
            },
            {
              username: {
                contains: query,
                mode: "insensitive",
              },
            },
          ],
          AND: userPrivacyFilter,
        },
        select: {
          user_id: true,
          username: true,
          display_name: true,
          avatar: true,
          pronouns: true,
          bio: true,
          location: true,
        },
        orderBy: [
          {
            display_name: "asc",
          },
          {
            username: "asc",
          },
        ],
        take: 50,
      })
    : null;

  const rolesPromise = query.length >= 3
    ? prisma.role.findMany({
        where: {
          name: {
            contains: query,
            mode: "insensitive",
          },
          OR: [
            {
              custom_role: false,
            },
            {
              custom_role: true,
              scripts: {
                some: {
                  user_id: me?.id,
                },
              },
            },
          ],
        },
        orderBy: [
          {
            name: "asc",
          },
        ],
        take: 50,
      }).then(async (matches) => {
        if (!matches.length) return [];
        const counts = await prisma.$queryRaw<{ id: string; scripts: number; games: number }[]>`
          SELECT id,
            (SELECT count(*)::int FROM "_RoleToScript" WHERE "A" = matched.id) AS scripts,
            (SELECT count(*)::int FROM "Character" WHERE role_id = matched.id) AS games
          FROM unnest(ARRAY[${Prisma.join(matches.map((role) => role.id))}]::text[]) AS matched(id)
        `;
        const byId = new Map(counts.map(({ id, ...count }) => [id, count]));
        return matches.map((role) => ({ ...role, _count: byId.get(role.id)! }));
      })
    : null;

  // Await all promises in parallel
  const [communities, scriptsResult, usersResult, rolesResult] = await Promise.all([
    communitiesPromise,
    scriptsPromise ?? Promise.resolve(null),
    usersPromise ?? Promise.resolve(null),
    rolesPromise ?? Promise.resolve(null),
  ]);
  const scripts = scriptsResult ?? [];
  const users = usersResult ?? [];
  const roles = rolesResult ?? [];

  const usersWithKofiLevel = await Promise.all(users.map(addUserKofiLevel));

  const sortedCommunities = (() => {
    if (latitude && longitude) {
      const orderedLocations = geolib.orderByDistance(
        { latitude, longitude },
        communities
          .map((c) => c.city!)
          .filter(
            (c, i, arr) =>
              arr.findIndex(
                (a) => a.latitude === c.latitude && a.longitude === c.longitude
              ) === i
          )
      ) as { latitude: number; longitude: number }[];

      // Sort the communities list to match the orderedLocations
      return orderedLocations.flatMap((location) =>
        communities.filter(
          (c, i, arr) =>
            c.city?.latitude === location.latitude &&
            c.city?.longitude === location.longitude
        )
      );
    } else {
      return communities;
    }
  })();

  return {
    communities: sortedCommunities,
    users: usersWithKofiLevel,
    scripts,
    roles: roles.map((role) => ({
      id: role.id,
      name: role.name,
      initial_alignment: role.initial_alignment,
      ability: role.ability,
      type: role.type,
      token_url: role.token_url,
      _count: {
        scripts: role._count.scripts,
        games: role._count.games,
      },
    })),
  };
});
