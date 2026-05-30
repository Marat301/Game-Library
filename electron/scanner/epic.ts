import fs from "node:fs";
import path from "node:path";
import type { Game, LibraryFolder } from "../../shared/types.js";
import { createGameEntry, humanizeFolderName } from "./game-entry.js";

function readEpicManifestName(manifestPath: string): string | null {
  try {
    const raw = fs.readFileSync(manifestPath, "utf-8");
    const parsed = JSON.parse(raw) as {
      DisplayName?: string;
      InstallLocation?: string;
    };

    return parsed.DisplayName ?? null;
  } catch {
    return null;
  }
}

function findEpicManifestForFolder(gamePath: string): string | null {
  const manifestsDir = path.join(
    process.env.ProgramData ?? "C:\\ProgramData",
    "Epic",
    "EpicGamesLauncher",
    "Data",
    "Manifests"
  );

  if (!fs.existsSync(manifestsDir)) {
    return null;
  }

  const normalizedGamePath = path.normalize(gamePath).toLowerCase();

  try {
    const files = fs.readdirSync(manifestsDir);

    for (const file of files) {
      if (!file.endsWith(".item")) {
        continue;
      }

      const manifestPath = path.join(manifestsDir, file);

      try {
        const raw = fs.readFileSync(manifestPath, "utf-8");
        const parsed = JSON.parse(raw) as { InstallLocation?: string };

        if (
          parsed.InstallLocation &&
          path.normalize(parsed.InstallLocation).toLowerCase() === normalizedGamePath
        ) {
          return manifestPath;
        }
      } catch {
        // Skip invalid manifests.
      }
    }
  } catch {
    return null;
  }

  return null;
}

export async function scanEpicFolder(folder: LibraryFolder): Promise<Game[]> {
  const entries = fs.readdirSync(folder.path, { withFileTypes: true });
  const games: Game[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const installPath = path.join(folder.path, entry.name);
    const manifestPath = findEpicManifestForFolder(installPath);
    const manifestName = manifestPath ? readEpicManifestName(manifestPath) : null;
    const name = manifestName ?? humanizeFolderName(entry.name);

    games.push(createGameEntry(folder, installPath, name, `epic-${entry.name}`, "epic"));
  }

  return games;
}
