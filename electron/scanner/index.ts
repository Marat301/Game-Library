import fs from "node:fs";
import path from "node:path";
import type { Game, LibraryFolder, ScanResult } from "../../shared/types.js";
import { scanEpicFolder } from "./epic.js";
import { scanGenericFolder } from "./generic.js";
import { scanSteamFolder } from "./steam.js";

export { formatBytes, getPlatformColor } from "./utils.js";

export async function scanAllLibraries(folders: LibraryFolder[]): Promise<ScanResult> {
  const games: Game[] = [];
  const errors: string[] = [];

  for (const folder of folders) {
    if (!folder.path.trim()) {
      continue;
    }

    try {
      if (!fs.existsSync(folder.path)) {
        errors.push(`Folder not found: ${folder.path}`);
        continue;
      }

      const stat = fs.statSync(folder.path);
      if (!stat.isDirectory()) {
        errors.push(`Not a directory: ${folder.path}`);
        continue;
      }

      const found = await scanFolder(folder);
      games.push(...found);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`Failed to scan ${folder.path}: ${message}`);
    }
  }

  games.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

  return { games, errors };
}

export function mergeLibraryGames(
  previousGames: Game[],
  scannedGames: Game[],
  folders: LibraryFolder[]
): Game[] {
  const foldersWithPaths = folders.filter((folder) => folder.path.trim());
  const scannedPlatforms = new Set(foldersWithPaths.map((folder) => folder.platform));
  const activeFolderIds = new Set(folders.map((folder) => folder.id));

  const kept = previousGames.filter((game) => {
    if (!activeFolderIds.has(game.libraryFolderId)) {
      return false;
    }

    return !scannedPlatforms.has(game.platform);
  });

  const merged = [...kept, ...scannedGames];
  const uniqueById = new Map<string, Game>();

  for (const game of merged) {
    uniqueById.set(game.id, game);
  }

  return [...uniqueById.values()].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
}

async function scanFolder(folder: LibraryFolder): Promise<Game[]> {
  switch (folder.platform) {
    case "steam":
      return scanSteamFolder(folder);
    case "epic":
      return scanEpicFolder(folder);
    case "ea":
    case "battlenet":
    case "gog":
    case "generic":
      return scanGenericFolder(folder);
    default:
      return scanGenericFolder(folder);
  }
}
