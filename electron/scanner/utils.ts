import fs from "node:fs";
import path from "node:path";
import type { Platform } from "../../shared/types.js";

const EXCLUDED_EXECUTABLE =
  /^(unins\d*|uninstall|setup|dxsetup|vc_redist|unitycrashhandler\d*|eaclauncher|easyanticheat)/i;

export function findGameExe(installPath: string, gameName: string): string | null {
  const candidates = collectExeCandidates(installPath, 0, 6);

  if (candidates.length === 0) {
    return null;
  }

  const ranked = candidates
    .map((candidate) => ({
      path: candidate,
      score: scoreLaunchCandidate(candidate, installPath, gameName),
    }))
    .sort((a, b) => b.score - a.score);

  return ranked[0]?.path ?? null;
}

export function collectExeCandidates(dirPath: string, depth: number, maxDepth: number): string[] {
  const results: string[] = [];

  if (depth > maxDepth) {
    return results;
  }

  let entries: fs.Dirent[];

  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isFile()) {
      if (path.extname(entry.name).toLowerCase() === ".exe" && !isExcludedExecutable(entry.name)) {
        results.push(fullPath);
      }
      continue;
    }

    if (entry.isDirectory() && !isExcludedDirectory(entry.name)) {
      results.push(...collectExeCandidates(fullPath, depth + 1, maxDepth));
    }
  }

  return results;
}

/** @deprecated Use findGameExe for launching games. */
export function findGameExecutable(installPath: string, gameName: string): string | null {
  return findGameExe(installPath, gameName);
}

function isExcludedDirectory(name: string): boolean {
  return /^(redist|_commonredist|directx|__redist)$/i.test(name);
}

function isExcludedExecutable(name: string): boolean {
  const baseName = path.basename(name, path.extname(name));
  return EXCLUDED_EXECUTABLE.test(baseName);
}

export function scoreLaunchCandidate(candidatePath: string, installPath: string, gameName: string): number {
  const fileName = path.basename(candidatePath, path.extname(candidatePath)).toLowerCase();
  const normalizedGame = normalizeName(gameName);
  const normalizedFile = normalizeName(fileName);
  let score = 0;

  if (normalizedFile === normalizedGame) {
    score += 120;
  } else if (normalizedGame.includes(normalizedFile) || normalizedFile.includes(normalizedGame)) {
    score += 70;
  }

  if (path.dirname(candidatePath).toLowerCase() === installPath.toLowerCase()) {
    score += 25;
  }

  const parentFolder = path.basename(path.dirname(candidatePath)).toLowerCase();
  if (/binaries|win64|win32|x64|bin|game/i.test(parentFolder)) {
    score += 20;
  }

  try {
    const sizeMb = fs.statSync(candidatePath).size / (1024 * 1024);
    score += Math.min(sizeMb, 30);
  } catch {
    // Ignore unreadable files.
  }

  return score;
}

export function findIconInFolder(installPath: string): string | null {
  const preferredNames = [
    "icon.ico",
    "game.ico",
    "logo.ico",
    "icon.png",
    "logo.png",
    "header.jpg",
  ];

  for (const name of preferredNames) {
    const fullPath = path.join(installPath, name);
    if (fs.existsSync(fullPath)) {
      return fullPath;
    }
  }

  try {
    const entries = fs.readdirSync(installPath, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isFile()) {
        continue;
      }

      const lowerName = entry.name.toLowerCase();
      if (lowerName.endsWith(".ico") || lowerName.endsWith(".png")) {
        return path.join(installPath, entry.name);
      }
    }
  } catch {
    // Ignore unreadable folders.
  }

  return null;
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;

  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function getPlatformColor(platform: Platform): string {
  switch (platform) {
    case "steam":
      return "#1b9fd8";
    case "epic":
      return "#ffffff";
    case "ea":
      return "#f56c2d";
    case "battlenet":
      return "#00aeff";
    case "gog":
      return "#86328a";
    default:
      return "#6b7280";
  }
}

export function getDirectorySize(dirPath: string): number {
  let total = 0;

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      try {
        if (entry.isDirectory()) {
          total += getDirectorySize(fullPath);
        } else if (entry.isFile()) {
          total += fs.statSync(fullPath).size;
        }
      } catch {
        // Skip inaccessible files.
      }
    }
  } catch {
    // Skip inaccessible directories.
  }

  return total;
}

export function getLatestModified(dirPath: string): Date {
  let latest = fs.statSync(dirPath).mtime;

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      try {
        const stat = fs.statSync(fullPath);
        if (stat.mtime > latest) {
          latest = stat.mtime;
        }
      } catch {
        // Skip inaccessible entries.
      }
    }
  } catch {
    // Use directory mtime only.
  }

  return latest;
}
