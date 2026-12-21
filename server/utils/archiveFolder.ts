import { Readable, type Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import ZipStream from "zip-stream";

// Finish each ZIP entry before producing the next game or streaming the viewer.
export async function writeArchiveFolder(
  output: Writable,
  id: string,
  games: AsyncIterable<{ id: string }>,
  document: () => AsyncIterable<string>,
) {
  const zip = new ZipStream();
  const entry = (name: string, source: string | Readable) =>
    new Promise<void>((resolve, reject) => {
      zip.entry(source, { name }, (error: Error | null) => error ? reject(error) : resolve());
    });
  async function writeEntries() {
    try {
      await entry("archive.json", JSON.stringify({ version: 1, id }));
      await entry("games/", "");
      for await (const game of games) {
        await entry(`games/${game.id}.json`, JSON.stringify(game, null, 2));
      }
      await entry("index.html", Readable.from(document()));
      zip.finalize();
    } catch (error) {
      zip.destroy();
      throw error;
    }
  }
  await Promise.all([pipeline(zip, output), writeEntries()]);
}
