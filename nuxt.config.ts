// https://nuxt.com/docs/api/configuration/nuxt-config
import { useNuxt } from "nuxt/kit";

const isStaging = process.env.STAGING === "true";
const isCapacitorBuild = process.env.CAPACITOR_BUILD === "true";

export default defineNuxtConfig({
  ssr: !isCapacitorBuild,
  experimental: {
    viewTransition: false,
  },
  sourcemap: !isStaging,

  devtools: { enabled: false },

  watch: {
    ignore: ["android/**", "ios/**"],
  },

  devServer: {
    port: 3001,
  },

  hooks: {
    async "nitro:config"(config) {
      if (isCapacitorBuild || useNuxt().options._prepare) return;
      const { resolve } = await import("node:path");
      const { buildArchive } = await import("./archive/build.mjs");
      const dir = resolve("node_modules/.cache/clocktracker/archive-viewer");
      await buildArchive(resolve("."), dir);
      (config.serverAssets ??= []).push({ baseName: "archive-viewer", dir });
    },
  },

  modules: [
    "@nuxtjs/tailwindcss",
    "@nuxtjs/supabase",
    ...(!isCapacitorBuild && !isStaging ? ["@vite-pwa/nuxt"] : []),
    "@pinia/nuxt",
    "floating-vue/nuxt",
    ...(!isCapacitorBuild && !isStaging ? ["nuxt-cron"] : []),
    ...(!isCapacitorBuild && !isStaging ? ["nuxt-bugsnag"] : []),
  ],

  app: {
    head: {
      charset: "utf-8",
      viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
      htmlAttrs: {
        lang: "en",
      },
      link: [
        { rel: "stylesheet", href: "/index.css" },
        { rel: "icon", type: "image/png", href: "/logo-ct-sm.png" },
        { rel: "apple-touch-icon", href: "/logo-ct-sm.png" },
        { rel: "apple-touch-startup-image", href: "/logo-ct-sm.png" },
        {
          rel: "apple-touch-startup-image",
          href: "/launch-640x1136.png",
          media:
            "(device-width: 320px) and (device-height: 568px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)",
        },
        {
          rel: "apple-touch-startup-image",
          href: "/launch-750x1294.png",
          media:
            "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)",
        },
        {
          rel: "apple-touch-startup-image",
          href: "/launch-1242x2148.png",
          media:
            "(device-width: 414px) and (device-height: 736px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
        },
        {
          rel: "apple-touch-startup-image",
          href: "/launch-1125x2436.png",
          media:
            "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
        },
        {
          rel: "apple-touch-startup-image",
          href: "/launch-1536x2048.png",
          media:
            "(min-device-width: 768px) and (max-device-width: 1024px) and (-webkit-min-device-pixel-ratio: 2) and (orientation: portrait)",
        },
        {
          rel: "apple-touch-startup-image",
          href: "/launch-1668x2224.png",
          media:
            "(min-device-width: 834px) and (max-device-width: 834px) and (-webkit-min-device-pixel-ratio: 2) and (orientation: portrait)",
        },
        {
          rel: "apple-touch-startup-image",
          href: "/launch-2048x2732.png",
          media:
            "(min-device-width: 1024px) and (max-device-width: 1024px) and (-webkit-min-device-pixel-ratio: 2) and (orientation: portrait)",
        },
      ],
      script: [
        ...(!isStaging ? [{
          "data-goatcounter": "https://clocktracker.goatcounter.com/count",
          async: true,
          src: "//gc.zgo.at/count.js",
        }] : []),
        {
          innerHTML: `
          if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
            document.documentElement.classList.add('dark')
          } else {
            document.documentElement.classList.remove('dark')
          }
          `,
        },
      ],
      meta: [
        {
          name: "theme-color",
          content: "#1C1917",
        },
        {
          name: "apple-mobile-web-app-title",
          content: "ClockTracker",
        },
        {
          name: "apple-mobile-web-app-capable",
          content: "yes",
        },
      ],
    },
  },

  supabase: {
    redirect: false,
    types: false,
  },

  runtimeConfig: {
    githubAppId: process.env.GITHUB_APP_ID ?? "",
    githubPrivateKey: process.env.GITHUB_PRIVATE_KEY ?? "",
    githubInstallationId: process.env.GITHUB_INSTALLATION_ID ?? "",
    githubRepoOwner: process.env.GITHUB_REPO_OWNER ?? "lindsaykwardell",
    githubRepoName: process.env.GITHUB_REPO_NAME ?? "clocktracker",
    vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? "",
    vapidSubject: process.env.VAPID_SUBJECT ?? "",
    fcmProjectId: "",
    fcmClientEmail: "",
    fcmPrivateKey: "",
    public: {
      staging: isStaging,
      assetVersion: process.env.NUXT_PUBLIC_ASSET_VERSION ?? "v1",
      vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? "",
      apiBaseUrl: isCapacitorBuild ? "https://clocktracker.app" : "",
      isCapacitorBuild,
    },
  },

  ...(!isCapacitorBuild && !isStaging
    ? {
        bugsnag: {
          publishRelease: Boolean(process.env.BUGSNAG_API_KEY),
          // performance: true,
          baseUrl: "https://clocktracker.app",
          disableLog: true,
          config: {
            apiKey: process.env.BUGSNAG_API_KEY!,
            enabledReleaseStages: ["production"],
            releaseStage: process.env.NODE_ENV,
          },
        },
      }
    : {}),

  ...(!isCapacitorBuild && !isStaging
    ? {
        pwa: {
          registerType: "autoUpdate",
          includeAssets: [
            "/img/**",
            "/img/role/**",
            "fonts/tradegothic.ttf",
            "/logo-ct-sm.png",
            "logo.png",
            "robots.txt",
            "index.css",
            "/_nuxt/**.css",
            "/_nuxt/**.js",
            "launch-640x1136.png",
            "launch-750x1294.png",
            "launch-1242x2148.png",
            "launch-1125x2436.png",
            "launch-1536x2048.png",
            "launch-1668x2224.png",
            "launch-2048x2732.png",
          ],
          workbox: {
            importScripts: ["/push-sw.js"],
            globPatterns: ["**/*.{js,css,html}"],
            runtimeCaching: [
              {
                urlPattern:
                  /^https:\/\/[a-z]*\.supabase\.co\/storage\/v1\/object\/public.*/i,
                handler: "CacheFirst",
                options: {
                  cacheName: "supabase-cache",
                  expiration: {
                    maxEntries: 10,
                    maxAgeSeconds: 60 * 60 * 24 * 365, // <== 365 days
                  },
                  cacheableResponse: {
                    statuses: [0, 200],
                  },
                },
              },
              // Cache the API requests to the ClockTracker API
              {
                urlPattern: ({ url }) => url.pathname.startsWith("/api/"),
                handler: "StaleWhileRevalidate",
                options: {
                  cacheName: "clocktracker-api-cache",
                  cacheableResponse: {
                    statuses: [0, 200],
                  },
                },
              },
            ],
          },
          manifest: {
            name: "ClockTracker",
            short_name: "ClockTracker",
            description:
              "Record your game details from Blood on the Clocktower",
            theme_color: "#292524",
            background_color: "#1C1917",
            orientation: "any",
            display_override: ["standalone", "window-controls-overlay"],
            handle_links: "auto",
            categories: ["games", "entertainment"],
            dir: "ltr",
            icons: [
              {
                src: "/pwa-192x192.png",
                sizes: "192x192",
                type: "image/png",
              },
              {
                src: "/pwa-512x512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "any",
              },
              {
                src: "/pwa-128x128.png",
                sizes: "128x128",
                type: "image/png",
              },
            ],
          },
        },
      }
    : {}),

  ...(!isCapacitorBuild && !isStaging
    ? {
        cron: {
          timeZone: "America/Los_Angeles",
        },
      }
    : {}),

  routeRules: {
    "/img/role/**": {
      headers: {
        "cache-control": "public, max-age=31536000, immutable",
      },
    },
    "/img/ui/**": {
      headers: {
        "cache-control": "public, max-age=31536000, immutable",
      },
    },
    "/scripts/**": {
      ssr: false,
    },
    "/roles/**": {
      ssr: false,
    },
    "/year-in-review/**": {
      ssr: false,
    },
  },

  compatibilityDate: "2024-09-21",
});
