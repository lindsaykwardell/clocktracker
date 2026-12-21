import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";
import { dataBlock, documentStart } from "../../server/utils/archiveDocument";

let dir: string;
let url: string;
before(async () => {
  dir = await mkdtemp(join(tmpdir(), "clocktracker-offline-"));
  const bundle = join(dir, "bundle");
  const { buildArchive } = await import("../../archive/build.mjs");
  await buildArchive(process.cwd(), bundle);
  const js = (await readFile(join(bundle, "viewer.js"), "utf8")).replace(
    /<\/script/gi,
    "<\\/script",
  );
  const css = await readFile(join(bundle, "viewer.css"), "utf8");
  const role = {
    id: "imp",
    name: "Imp",
    type: "DEMON",
    initial_alignment: "EVIL",
    ability: "",
    token_url: "",
  };
  const profile = {
    version: 1,
    username: "Player",
    bio: "Games <and> stories",
    pronouns: "they/them",
    location: "Portland",
    exported: "2026-01-02",
    roles: [role],
    charts: [],
    role_stat_cards: [],
    scripts: [],
    friends: [{ username: "Jordan", display_name: "Jay", avatar: "", bio: "Game night regular" }, { username: "Seat1", display_name: "Seat 1", avatar: "" }],
    communities: [{ name: "Club & Co", slug: "club", icon: "", description: "Local club" }, { name: "New club", slug: "new", icon: "" }],
    generalCards: false,
  };
  const seats = Array.from({ length: 7 }, (_, order) => ({
    order,
    role: order === 0 ? { ...role, id: "chef", name: "Chef", initial_alignment: "GOOD" } : role,
    role_id: order === 0 ? "chef" : role.id,
    alignment: order === 0 ? "GOOD" : role.initial_alignment,
    player_name: "Seat " + (order + 1),
    player_id: order === 0 ? "Jordan" : null,
    player: order === 0 ? {username: "Jordan", display_name: "Jay"} : null,
    grimoire_participant_id: "seat-" + order,
    reminders: order ? [] : [{ reminder: "Marked", token_url: "" }],
  }));
  const game = {
    id: "sample",
    date: "2026-01-01",
    script: "Trouble Brewing",
    script_id: 7,
    location: "",
    location_type: "ONLINE",
    favorite: true,
    community_name: "Club & Co",
    storyteller: "Guest",
    co_storytellers: ["@jordan"],
    tags: [],
    notes: "Literal </script> text",
    image_urls: ["missing"],
    win_v2: "EVIL_WINS",
    end_trigger: "NOT_RECORDED",
    user: { username: profile.username },
    user_id: "owner",
    is_storyteller: false,
    player_count: 8,
    player_characters: [
      { name: "Imp", role_id: "imp", role, alignment: "EVIL" },
    ],
    demon_bluffs: [],
    fabled: [],
    grimoire_events: [
      {
        grimoire_page: 1,
        participant_id: "seat-0",
        event_type: "EXECUTION",
        player_name: "Seat 1",
      },
    ],
    grimoire: [
      { title: "Night one", page_type: "NIGHT", tokens: seats },
      {
        title: "Day one",
        page_type: "DAY",
        tokens: seats.map((t) => ({
          ...t,
          is_dead: !t.order,
          used_ghost_vote: !t.order,
        })),
      },
    ],
  };
  const path = join(dir, "export.html");
  await writeFile(
    path,
    documentStart(js, css) +
      dataBlock("profile", profile) +
      dataBlock("script", { id: 7, name: "Trouble Brewing", version: "1", author: "Test Author", roles: [], json: JSON.stringify([{id:"_meta",name:"Test </script>"}, "imp"]) }) +
      dataBlock("game", game) +
      dataBlock("game", {
        ...game,
        id: "other",
        co_storytellers: [],
        script: "Other game",
        community_name: "Another club",
        favorite: false,
        player_characters: [],
        grimoire: [],
        grimoire_events: [],
      }) +
      `<script>${js}</script></body></html>`,
  );
  url = pathToFileURL(path).href;
});
after(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
});

for (const engine of [chromium, webkit]) {
  test(`${engine.name()} opens and navigates the archive from disk`, async () => {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage();
      const requests: string[] = [],
        errors: string[] = [];
      await page.route(/^https?:/, (route) => {
        requests.push(route.request().url());
        return route.abort();
      });
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(url);
      await page.context().setOffline(true);
      await page.getByText("Games <and> stories", { exact: true }).waitFor();
      await page.locator(".profile-games").waitFor();

      await page.locator(".profile-games a.script-bg").first().click();
      await page.goBack();
      const sidebar = page.getByRole("navigation", {name:"Archive"});
      await sidebar.getByRole("link", {name:"Friends"}).click();
      await page.getByRole("link", {name:/Jay.*@Jordan/}).click();
      await page.getByText("Game night regular").waitFor();
      assert.equal(await page.getByRole("heading", {name:"Shared games"}).count(), 0);
      await page.getByRole("button", {name:"Filter Games"}).click();
      await page.getByRole("combobox", {name:"Character",exact:true}).selectOption("Chef");
      await page.getByRole("combobox", {name:"Community",exact:true}).selectOption("Club & Co");
      await page.keyboard.press("Escape");
      assert.ok(page.url().endsWith("#friend/Jordan"));
      await page.getByRole("button", {name:"Table",exact:true}).click();
      await page.getByRole("table").getByRole("img", {name:"Chef",exact:true}).waitFor();
      await page.getByRole("table").getByRole("img", {name:"Loss",exact:true}).waitFor();
      await page.getByRole("button", {name:"Grid",exact:true}).click();
      await page.locator(".library:visible").getByRole("img", {name:"Chef",exact:true}).waitFor();
      await page.locator(".library:visible").getByRole("img", {name:"Loss",exact:true}).waitFor();
      assert.equal(await page.locator(".library:visible .script-bg").count(), 1);
      await page.locator(".library:visible .script-bg").click();
      await page.getByText("Literal </script> text", {exact:true}).waitFor();
      for (const link of [page.locator("#grimoire").getByRole("link", {name:"Jay", exact:true}), page.getByRole("link", {name:"@jordan", exact:true})]) {
        await link.click();
        await page.getByRole("heading", {name:"Jay"}).waitFor();
        await page.goBack();
      }
      assert.equal(await page.getByRole("link", {name:"Guest",exact:true}).count(), 0);
      await page.goBack();
      await page.getByRole("heading", {name:"Jay"}).waitFor();
      await sidebar.getByRole("link", {name:"Friends"}).click();
      await page.getByRole("link", {name:/Seat 1.*@Seat1/}).click();
      await page.getByText("No shared games in this archive.").waitFor();
      await sidebar.getByRole("link", {name:"Communities"}).click();
      await page.getByRole("link", {name:"New club",exact:true}).click();
      await page.getByText("No games match!").waitFor();
      await page.goBack();
      await page.getByRole("link", {name:"Club & Co",exact:true}).click();
      await page.getByRole("heading", {name:"Club & Co"}).waitFor();
      if (engine === chromium) await page.reload();
      assert.equal(await page.locator(".library:visible a.script-bg").count(), 1);
      await sidebar.getByRole("link",{name:"Games",exact:true}).click();
      await page.locator(".library:visible a.script-bg").nth(1).waitFor();
      assert.equal(await page.locator(".library:visible a.script-bg").count(), 2);
      await page.getByRole("button", { name: "Filter Games" }).click();
      await page
        .getByRole("combobox", { name: "Community", exact: true })
        .selectOption("Club & Co");
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: /Remove Community/ }).click();
      await page.getByRole("button", { name: "Table", exact: true }).click();
      await page
        .getByRole("table")
        .getByRole("row").filter({ hasText: "Trouble Brewing" }).getByRole("link", {name:"View"})
        .waitFor();
      await page.getByRole("button", { name: "Grid", exact: true }).click();
      assert.equal(await page.getByRole("searchbox").count(), 0);
      await page.locator('.library a.script-bg[href="#game/sample"]').click();
      await page.getByRole("navigation", {name:"Other games"}).waitFor();
      await page.getByText("Literal </script> text", { exact: true }).waitFor();
      assert.equal(await page.locator("#grimoire .token-seat").count(), 7);
      await page.getByRole("heading", { name: "Day one" }).waitFor();
      await page.getByRole("button", { name: "Previous page" }).click();
      await page.getByRole("heading", { name: "Night one" }).waitFor();
      await page.getByRole("button", { name: "Next page" }).click();
      await page.locator('#grimoire img[title="Executed"]').waitFor();
      await page.getByRole("heading", { name: "Day one" }).waitFor();
      await page.getByText("Photo 1 unavailable at export").waitFor();
      await page.getByRole("link", {name:"View script"}).click();
      await page.getByText("Full script JSON", {exact:true}).click();
      const href = await page.getByRole("link", {name:"Download JSON"}).getAttribute("href");
      assert.deepEqual(JSON.parse(decodeURIComponent(href!.split(",").slice(1).join(","))), [{id:"_meta", name:"Test </script>"}, "imp"]);
      await page.goBack();
      await page.getByRole("link", {name:"View script"}).waitFor();
      await page.goBack();
      assert.equal(await page.locator(".library a.script-bg").count(), 2);
      await page
        .getByRole("navigation", { name: "Archive" })
        .getByRole("link", { name: "Stats", exact: true })
        .click();
      await page.locator("#player-games-win-rate-over-time").waitFor();
      await page.getByRole("link", { name: "Achievements", exact: true }).click();
      await page.getByText("Pitchfork Harvest", { exact: false }).waitFor();
      await page.getByRole("button", { name: "By character type" }).click();
      await page.getByRole("heading", { name: "Demons" }).waitFor();
      await page
        .getByRole("searchbox", { name: "Search characters or cards" })
        .fill("pitchfork");
      assert.equal(
        await page.getByRole("heading", { name: "Pitchfork Harvest" }).count(),
        1,
      );
      assert.equal(
        await page.getByRole("heading", { name: "The Starpass" }).count(),
        0,
      );
      assert.deepEqual(errors, []);
      assert.deepEqual(requests, []);
    } finally {
      await browser.close();
    }
  });
}

test("folder archive saves a game, grimoire pages and photo and reads them on reopening", async () => {
  const archived = await readFile(join(dir, "export.html"), "utf8");
  const bundle = join(dir, "bundle");
  const loader = await readFile(join(bundle, "folder.js"), "utf8");
  const viewer = await readFile(join(bundle, "viewer.js"), "utf8");
  const script = (loader + '\nopenArchiveFolder("test", () => {\n' + viewer + '\n});').replace(/<\/script/gi, "<\\/script");
  const blocks = [...archived.matchAll(/<script type="application\/json" data-kind="([^"]+)">[\s\S]*?<\/script>/g)];
  const html = documentStart(script, await readFile(join(bundle, "viewer.css"), "utf8"))
    + blocks.filter(b => b[1] !== "game").map(b => b[0]).join("")
    + "<script>" + script + "</script></body></html>";
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    // Native pickers require a human. Supply a real, writable browser directory
    // handle on a secure test origin and exercise all subsequent I/O normally.
    const address = "http://localhost/archive/index.html";
    await page.route(address, route => route.fulfill({ contentType: "text/html", body: html }));
    const connect = async () => {
      await page.evaluate(() => {
        Object.assign(window, { showDirectoryPicker: navigator.storage.getDirectory.bind(navigator.storage) });
      });
      await page.getByRole("button", {name:"Open archive folder"}).click();
    };
    await page.goto(address);
    await page.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      const manifest = await root.getFileHandle("archive.json", {create: true});
      const writer = await manifest.createWritable();
      await writer.write('{"version":1,"id":"test"}');
      await writer.close();
      await root.getDirectoryHandle("games", {create: true});
    });
    await page.context().setOffline(true);
    await connect();
    await page.getByRole("link", {name:"Add Game"}).click();
    await page.locator("#select-script").click();
    await page.getByRole("img", {name:"Trouble Brewing"}).click();
    await page.getByLabel("Good wins").check();
    await page.locator("form select").filter({has:page.locator('option[value="7"]')}).first().selectOption("7");
    await page.locator("form").getByRole("switch").first().click();
    await page.getByRole("button", {name:/Add page: Day 1/}).click();
    await page.locator("form textarea").first().fill("Saved offline <game>");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", {name:"Upload Images"}).click();
    await (await chooser).setFiles(join(process.cwd(), "public/1x1.png"));
    await page.getByTitle("Remove this image").waitFor();
    await page.locator("#save-game").click();
    await page.getByText("Saved offline <game>", {exact:true}).waitFor();
    const game = await page.evaluate(async () => {
      const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle("games");
      const id = location.hash.slice("#game/".length);
      return JSON.parse(await (await (await directory.getFileHandle(id + ".json")).getFile()).text());
    });
    assert.equal(game.win_v2, "GOOD_WINS");
    assert.equal(game.script, "Trouble Brewing");
    assert.deepEqual(game.grimoire.map((p: {tokens: unknown[]}) => p.tokens.length), [7,7]);
    assert.match(game.image_urls[0], /^data:image\/png;base64,/);
    await page.reload();
    await connect();
    await page.getByText("Saved offline <game>", {exact:true}).waitFor();
    await page.getByRole("navigation", {name:"Archive"}).getByRole("link",{name:"Games", exact:true}).click();
    await page.locator('.library:visible a.script-bg[href="#game/' + game.id + '"]').waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
