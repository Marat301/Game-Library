import { app } from "electron";
import fs from "node:fs";
import path from "node:path";
import type { AppSettings, Game, LibraryFolder } from "../shared/types.js";

function getSampleLibraryPath(): string {
  const candidates = app.isPackaged
    ? [path.join(process.resourcesPath, "sample-library")]
    : [
        path.join(process.cwd(), "sample-library"),
        path.join(app.getAppPath(), "sample-library"),
      ];

  return candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[0];
}

function getSampleLibraryFolder(): LibraryFolder | null {
  const samplePath = getSampleLibraryPath();

  if (!fs.existsSync(samplePath)) {
    return null;
  }

  return {
    id: "sample-library",
    path: samplePath,
    platform: "generic",
    label: "Sample games (demo)",
  };
}

const DEFAULT_SETTINGS: AppSettings = {
  libraryFolders: [],
  libraryGames: [],
  lastRunTimes: {},
  customIcons: {},
  customIconExes: {},
};

function getSettingsPath(): string {
  return path.join(app.getPath("userData"), "settings.json");
}

export function readRawSettings(): AppSettings {
  const settingsPath = getSettingsPath();

  try {
    if (fs.existsSync(settingsPath)) {
      const raw = fs.readFileSync(settingsPath, "utf-8");
      const parsed = JSON.parse(raw) as AppSettings;
      return {
        libraryFolders: Array.isArray(parsed.libraryFolders) ? parsed.libraryFolders : [],
        libraryGames: Array.isArray(parsed.libraryGames) ? parsed.libraryGames : [],
        lastRunTimes:
          parsed.lastRunTimes && typeof parsed.lastRunTimes === "object"
            ? parsed.lastRunTimes
            : {},
        customIcons:
          parsed.customIcons && typeof parsed.customIcons === "object"
            ? parsed.customIcons
            : {},
        customIconExes:
          parsed.customIconExes && typeof parsed.customIconExes === "object"
            ? parsed.customIconExes
            : {},
      };
    }
  } catch {
    // Fall back to defaults if settings are corrupted.
  }

  return { ...DEFAULT_SETTINGS };
}

function writeRawSettings(settings: AppSettings): void {
  const settingsPath = getSettingsPath();
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), "utf-8");
}

function withSampleLibrary(settings: AppSettings): AppSettings {
  const sampleFolder = getSampleLibraryFolder();
  if (!sampleFolder) {
    return settings;
  }

  const alreadyAdded = settings.libraryFolders.some(
    (folder) =>
      path.normalize(folder.path).toLowerCase() ===
      path.normalize(sampleFolder.path).toLowerCase()
  );

  if (alreadyAdded) {
    return settings;
  }

  return {
    ...settings,
    libraryFolders: [...settings.libraryFolders, sampleFolder],
  };
}

export function loadSettings(): AppSettings {
  return withSampleLibrary(readRawSettings());
}

export function saveSettings(partial: Partial<AppSettings>): AppSettings {
  const current = readRawSettings();
  const merged: AppSettings = {
    libraryFolders: partial.libraryFolders ?? current.libraryFolders,
    libraryGames: partial.libraryGames ?? current.libraryGames ?? [],
    lastRunTimes: partial.lastRunTimes ?? current.lastRunTimes ?? {},
    customIcons: partial.customIcons ?? current.customIcons ?? {},
    customIconExes: partial.customIconExes ?? current.customIconExes ?? {},
  };

  writeRawSettings(merged);
  return merged;
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  return saveSettings(patch);
}
