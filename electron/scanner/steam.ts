import fs from "node:fs";
import path from "node:path";
import type { Game, LibraryFolder } from "../../shared/types.js";
import { createGameEntry, humanizeFolderName } from "./game-entry.js";

interface SteamManifest {
  appId: string;
  name: string;
  installdir: string;
}

function resolveSteamCommonPath(folderPath: string): string {
  const normalized = path.normalize(folderPath);
  const base = path.basename(normalized).toLowerCase();

  if (base === "common") {
    return normalized;
  }

  if (base === "steamapps") {
    return path.join(normalized, "common");
  }

  const nested = path.join(normalized, "steamapps", "common");
  if (fs.existsSync(nested)) {
    return nested;
  }

  return normalized;
}

function resolveSteamAppsPath(commonPath: string): string {
  return path.dirname(commonPath);
}

function readSteamManifests(steamAppsPath: string): Map<string, SteamManifest> {
  const manifests = new Map<string, SteamManifest>();

  if (!fs.existsSync(steamAppsPath)) {
    return manifests;
  }

  const files = fs.readdirSync(steamAppsPath);

  for (const file of files) {
    if (!file.startsWith("appmanifest_") || !file.endsWith(".acf")) {
      continue;
    }

    try {
      const content = fs.readFileSync(path.join(steamAppsPath, file), "utf-8");
      const appId = extractAcfValue(content, "appid");
      const name = extractAcfValue(content, "name");
      const installdir = extractAcfValue(content, "installdir");

      if (appId && name && installdir) {
        manifests.set(installdir.toLowerCase(), { appId, name, installdir });
      }
    } catch {
      // Skip unreadable manifests.
    }
  }

  return manifests;
}

function extractAcfValue(content: string, key: string): string | null {
  const pattern = new RegExp(`"${key}"\\s+"([^"]+)"`, "i");
  const match = content.match(pattern);
  return match?.[1] ?? null;
}

export async function scanSteamFolder(folder: LibraryFolder): Promise<Game[]> {
  const commonPath = resolveSteamCommonPath(folder.path);

  if (!fs.existsSync(commonPath)) {
    throw new Error(`Steam common folder not found at ${commonPath}`);
  }

  const steamAppsPath = resolveSteamAppsPath(commonPath);
  const manifests = readSteamManifests(steamAppsPath);
  const entries = fs.readdirSync(commonPath, { withFileTypes: true });
  const games: Game[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const installPath = path.join(commonPath, entry.name);
    const manifest = manifests.get(entry.name.toLowerCase());
    const name = manifest?.name ?? humanizeFolderName(entry.name);
    const appId = manifest?.appId ?? entry.name;

    games.push(createGameEntry(folder, installPath, name, `steam-${appId}`, "steam", { steamAppId: appId }));
  }

  return games;
}
