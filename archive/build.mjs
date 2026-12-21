import { resolve } from "node:path";
import { build } from "vite";
import unimport from "unimport/unplugin";
import nesting from "tailwindcss/nesting/index.js";
import loadConfig from "tailwindcss/loadConfig.js";
import tailwind from "tailwindcss";
import vue from "@vitejs/plugin-vue";

export async function buildArchive(root, outDir) {
  await build({
    configFile: false,
    root,
    publicDir: false,
    plugins: [
      vue({ template: { transformAssetUrls: { includeAbsolute: true } } }),
      unimport.vite({
        presets: ["vue"],
        imports: [
          ...["useRoles", "useMe", "useFriends", "useGames", "useUser", "useUsers", "useGameLinks", "useSelectMultipleGames", "useGameNavigationList"].map((name) => ({
            name,
            from: resolve(root, "archive/context.ts"),
          })),
          { name: "useScripts", from: resolve(root, "composables/useScripts") },
          { name: "RoleType", from: resolve(root, "composables/useRoles") },
          { name: "Status", from: resolve(root, "composables/useFetchStatus") },
        ],
      }),
    ],
    css: {
      postcss: {
        plugins: [
          nesting(),
          tailwind({
            ...loadConfig(resolve(root, "tailwind.config.ts")),
            content: [
              resolve(root, "components/{StatsBreakdown,stats/*}.vue"),
              resolve(
                root,
                "components/{CommunityCard,GameNavigationBar,GameNavigationBarGame,GameOverviewList,UserProfile,GameGridCards,Avatar,GameFilterMenu,GameSortControls,Input,UserStatsSummary,Button,Chart,Token,Grimoire,ReminderToken,RoleStatCard,SegmentedControl,InfoHint,IconUI,Badge}.vue",
              ),
              resolve(root, "archive/*.vue"),
            ],
          }),
        ],
      },
    },
    resolve: {
      alias: {
        "/img": resolve(root, "public/img"),
        "~/composables/useRoleImage": resolve(root, "archive/roleImage.ts"),
        "~/composables/useStatsDebug": resolve(root, "archive/context.ts"),
        "~": root,
      },
    },
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      outDir,
      emptyOutDir: true,
      minify: true,
      lib: {
        entry: resolve(root, "archive/main.ts"),
        name: "ClockTrackerArchive",
        formats: ["iife"],
        fileName: () => "viewer.js",
        cssFileName: "viewer",
      },
    },
  });
}
