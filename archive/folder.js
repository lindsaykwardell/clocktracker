// Included before the viewer bundle in the folder edition's index.html.
function openArchiveFolder(archiveId, startViewer) {
  const root = document.getElementById("archive");
  const panel = document.createElement("section");
  panel.className = "archive-folder-picker";
  const heading = document.createElement("h1");
  heading.textContent = "ClockTracker archive";
  const open = document.createElement("button");
  const status = document.createElement("p");
  open.textContent = "Open archive folder";
  open.className = "m-4 rounded border p-3";
  status.setAttribute("role", "status");
  status.textContent = "Choose the extracted folder containing this index.html and your games.";
  panel.append(heading, status, open);
  root.replaceChildren(panel);
  if (!window.showDirectoryPicker) {
    open.disabled = true;
    status.textContent = "Open this file in desktop Chrome to use the editable archive.";
  }
  open.onclick = async () => {
    open.disabled = true;
    try {
      const folder = await window.showDirectoryPicker({ mode: "readwrite" });
      const manifest = await (await folder.getFileHandle("archive.json")).getFile();
      if (JSON.parse(await manifest.text()).id !== archiveId) {
        throw new Error("Select the extracted folder containing this index.html.");
      }
      const dir = await folder.getDirectoryHandle("games");
      const blocks = [...document.querySelectorAll("script[data-kind]")];
      const records = [];
      for await (const [name, handle] of dir.entries()) {
        if (handle.kind !== "file" || !name.endsWith(".json")) continue;
        const file = await handle.getFile();
        // A new entry can be empty if Chrome closed before its first write committed.
        if (!file.size) continue;
        const game = JSON.parse(await file.text());
        if (name !== game.id + ".json" || !Array.isArray(game.grimoire)) throw new Error("Invalid game file: " + name);
        records.push(game);
      }
      function mount() {
        for (const block of blocks) document.body.append(block);
        for (const record of records.sort((a,b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))) {
          const block = document.createElement("script");
          block.type = "application/json";
          block.dataset.kind = "game";
          block.textContent = JSON.stringify(record);
          document.body.append(block);
        }
        startViewer();
      }
      window.archiveFolder = {
        async save(game) {
          const file = await dir.getFileHandle(game.id + ".json", { create: true });
          const writer = await file.createWritable();
          try {
            await writer.write(JSON.stringify(game, null, 2));
            await writer.close();
          } catch (error) {
            await writer.abort().catch(() => {});
            throw error;
          }
          records.push(game);
          this.unmount();
          history.replaceState(null, "", "#game/" + game.id);
          mount();
        }
      };
      root.replaceChildren();
      mount();
    } catch (error) {
      root.replaceChildren(panel);
      status.textContent = error.name === "AbortError" ? "Folder selection canceled." : error.message;
    } finally {
      open.disabled = false;
    }
  };
}
