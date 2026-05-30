import fs from "node:fs";
import path from "node:path";
import { app } from "electron";
import { readRawSettings, updateSettings } from "./storage.js";
import {
  collectExeCandidates,
  findGameExe,
  findIconInFolder,
  scoreLaunchCandidate,
} from "./scanner/utils.js";
import type { Platform } from "../shared/types.js";

export interface GameIconTarget {
  id: string;
  installPath: string;
  executablePath: string | null;
  name: string;
  platform: Platform;
  steamAppId?: string | null;
}

const STEAM_ART_PREFERRED_APP_IDS = new Set(["431960", "2344520"]);

const STEAM_ART_PRIORITY = [
  "logo.png",
  "library_600x900.jpg",
  "library_capsule.jpg",
  "header.jpg",
  "library_header.jpg",
  "library_hero.jpg",
  "icon.jpg",
  "icon.png",
];

function getIconsDir(): string {
  return path.join(app.getPath("userData"), "icons");
}

function safeGameId(gameId: string): string {
  return gameId.replace(/[^a-zA-Z0-9-_]/g, "_");
}

function getSavedCustomIconPath(gameId: string): string | null {
  const settings = readRawSettings();
  const savedPath = settings.customIcons?.[gameId];
  return savedPath && fs.existsSync(savedPath) ? savedPath : null;
}

function persistCustomIcon(gameId: string, iconPath: string): void {
  const settings = readRawSettings();
  updateSettings({
    customIcons: {
      ...(settings.customIcons ?? {}),
      [gameId]: iconPath,
    },
  });
}

export function clearCustomIconPath(gameId: string): void {
  const settings = readRawSettings();
  const savedPath = settings.customIcons?.[gameId];

  if (savedPath && fs.existsSync(savedPath)) {
    try {
      fs.unlinkSync(savedPath);
    } catch {
      // Ignore delete failures.
    }
  }

  const nextIcons = { ...(settings.customIcons ?? {}) };
  delete nextIcons[gameId];

  updateSettings({ customIcons: nextIcons });
}

export async function resolveGameIconDataUrl(
  target: GameIconTarget
): Promise<string | null> {
  const customPath = getSavedCustomIconPath(target.id);
  if (customPath) {
    const customUrl = readImageAsDataUrl(customPath);
    if (customUrl) {
      return customUrl;
    }
  }

  const useSteamArt =
    target.platform === "steam" &&
    target.steamAppId &&
    STEAM_ART_PREFERRED_APP_IDS.has(target.steamAppId);

  if (useSteamArt) {
    const steamArtPath = findSteamLibraryArt(target.steamAppId!, target.installPath);
    if (steamArtPath) {
      const steamUrl = readImageAsDataUrl(steamArtPath);
      if (steamUrl) {
        return steamUrl;
      }
    }
  }

  const exePaths = rankExePaths(target);
  for (const exePath of exePaths) {
    const exeUrl = await readExeIconAsDataUrl(exePath);
    if (exeUrl) {
      return exeUrl;
    }
  }

  const imagePath =
    findIconInFolderDeep(target.installPath) ?? findIconInFolder(target.installPath);
  if (imagePath) {
    return readImageAsDataUrl(imagePath);
  }

  return null;
}

export async function saveCustomIconFromSource(
  gameId: string,
  sourcePath: string
): Promise<string> {
  if (!sourcePath || !fs.existsSync(sourcePath)) {
    throw new Error("That file could not be found.");
  }

  const extension = path.extname(sourcePath).toLowerCase();
  const iconsDir = getIconsDir();
  const destination = path.join(iconsDir, `${safeGameId(gameId)}.png`);

  fs.mkdirSync(iconsDir, { recursive: true });

  if (extension === ".exe") {
    const pngBuffer = await readExeIconPng(sourcePath);
    fs.writeFileSync(destination, pngBuffer);
    persistCustomIcon(gameId, destination);
    return bufferToPngDataUrl(pngBuffer);
  }

  if (![".png", ".jpg", ".jpeg", ".webp", ".ico", ".bmp"].includes(extension)) {
    throw new Error("Choose a .exe file or an image (png, jpg, ico).");
  }

  fs.copyFileSync(sourcePath, destination);
  persistCustomIcon(gameId, destination);

  const dataUrl = readImageAsDataUrl(destination);
  if (!dataUrl) {
    throw new Error("The image was saved but could not be displayed.");
  }

  return dataUrl;
}

function rankExePaths(target: GameIconTarget): string[] {
  const primaryExe =
    target.executablePath ?? findGameExe(target.installPath, target.name);

  const ranked = collectExeCandidates(target.installPath, 0, 6)
    .map((candidate) => ({
      path: candidate,
      score: scoreLaunchCandidate(candidate, target.installPath, target.name),
    }))
    .sort((a, b) => b.score - a.score)
    .map((candidate) => candidate.path);

  const ordered = [primaryExe, ...ranked].filter((value): value is string => Boolean(value));
  return [...new Set(ordered.map((exePath) => path.normalize(exePath)))].slice(0, 12);
}

function findSteamLibraryArt(appId: string, installPath: string): string | null {
  const steamRoot = findSteamRoot(installPath);
  if (!steamRoot) {
    return null;
  }

  const appCacheDir = path.join(steamRoot, "appcache", "librarycache", appId);
  if (!fs.existsSync(appCacheDir)) {
    return null;
  }

  const matches: Array<{ path: string; score: number }> = [];

  function scoreFileName(fileName: string, depth: number): number {
    const lowerName = fileName.toLowerCase();
    let score = 100 - depth * 10;

    for (let index = 0; index < STEAM_ART_PRIORITY.length; index += 1) {
      if (lowerName === STEAM_ART_PRIORITY[index]) {
        score += 100 - index * 5;
        break;
      }
    }

    if (/logo|capsule|600x900|library_hero|header/.test(lowerName)) {
      score += 20;
    }

    if (lowerName.includes("blur")) {
      score -= 30;
    }

    return score;
  }

  function walk(dirPath: string, depth: number) {
    if (depth > 2) {
      return;
    }

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isFile() && /\.(png|jpg|jpeg|webp)$/i.test(entry.name)) {
        matches.push({ path: fullPath, score: scoreFileName(entry.name, depth) });
        continue;
      }

      if (entry.isDirectory()) {
        walk(fullPath, depth + 1);
      }
    }
  }

  walk(appCacheDir, 0);

  matches.sort((a, b) => b.score - a.score);
  return matches[0]?.path ?? null;
}

function findSteamRoot(installPath: string): string | null {
  let current = installPath;

  while (current) {
    if (fs.existsSync(path.join(current, "steam.exe"))) {
      return current;
    }

    if (path.basename(current).toLowerCase() === "steamapps") {
      const parent = path.dirname(current);
      if (fs.existsSync(path.join(parent, "steam.exe"))) {
        return parent;
      }
    }

    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }

  return null;
}

function findIconInFolderDeep(installPath: string, maxDepth = 3): string | null {
  const matches: Array<{ path: string; score: number }> = [];

  function walk(dirPath: string, depth: number) {
    if (depth > maxDepth) {
      return;
    }

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isFile()) {
        const lowerName = entry.name.toLowerCase();
        if (!/\.(ico|png|jpg|jpeg|webp)$/i.test(lowerName)) {
          continue;
        }

        let score = 1;
        if (/icon|logo|cover|header|thumb|capsule/.test(lowerName)) {
          score += 5;
        }
        if (depth === 0) {
          score += 2;
        }

        matches.push({ path: fullPath, score });
        continue;
      }

      if (entry.isDirectory() && !/^(redist|_commonredist|directx|logs)$/i.test(entry.name)) {
        walk(fullPath, depth + 1);
      }
    }
  }

  walk(installPath, 0);
  matches.sort((a, b) => b.score - a.score);
  return matches[0]?.path ?? null;
}

async function readExeIconPng(exePath: string): Promise<Buffer> {
  const sizes = ["large", "normal", "small"] as const;

  for (const size of sizes) {
    try {
      const icon = await app.getFileIcon(exePath, { size });
      if (!icon.isEmpty()) {
        const png = icon.toPNG();
        if (png.length > 100) {
          return png;
        }
      }
    } catch {
      // Try the next size.
    }
  }

  throw new Error("Could not read an icon from that .exe file.");
}

async function readExeIconAsDataUrl(exePath: string): Promise<string | null> {
  try {
    const png = await readExeIconPng(exePath);
    return bufferToPngDataUrl(png);
  } catch {
    return null;
  }
}

function bufferToPngDataUrl(buffer: Buffer): string {
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

function readImageAsDataUrl(filePath: string): string | null {
  const extension = path.extname(filePath).toLowerCase();
  const mimeTypes: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".bmp": "image/bmp",
  };

  const mime = mimeTypes[extension];
  if (!mime) {
    return null;
  }

  try {
    const buffer = fs.readFileSync(filePath);
    if (buffer.length === 0) {
      return null;
    }
    return `data:${mime};base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

export function readIconFileAsDataUrl(filePath: string): string | null {
  return readImageAsDataUrl(filePath);
}
