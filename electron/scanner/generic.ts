import fs from "node:fs";
import path from "node:path";
import type { Game, LibraryFolder } from "../../shared/types.js";
import { createGameEntry, humanizeFolderName } from "./game-entry.js";

export async function scanGenericFolder(folder: LibraryFolder): Promise<Game[]> {
  const entries = fs.readdirSync(folder.path, { withFileTypes: true });
  const games: Game[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const installPath = path.join(folder.path, entry.name);
    const name = humanizeFolderName(entry.name);

    games.push(createGameEntry(folder, installPath, name, `${folder.platform}-${entry.name}`));
  }

  return games;
}
