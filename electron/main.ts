import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { loadSettings, readRawSettings, saveSettings } from "./storage.js";
import { mergeLibraryGames, scanAllLibraries } from "./scanner/index.js";
import { launchGameExe, resolveGameExe } from "./game-actions.js";
import type { GameActionTarget } from "./game-actions.js";
import {
  clearCustomIconPath,
  resolveGameIconDataUrl,
  saveCustomIconFromSource,
} from "./icon-resolver.js";
import type { GameIconTarget } from "./icon-resolver.js";
import type { AppSettings } from "../shared/types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = !app.isPackaged;

function getWindowFromEvent(event: Electron.IpcMainInvokeEvent): BrowserWindow | undefined {
  return BrowserWindow.fromWebContents(event.sender) ?? undefined;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#0f1117",
    title: "Game Library",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    win.loadURL("http://localhost:5173");
  } else {
    win.loadFile(path.join(__dirname, "../../dist/index.html"));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

ipcMain.handle("get-settings", async () => loadSettings());

ipcMain.handle("save-settings", async (_event, settings: Partial<AppSettings>) => {
  saveSettings(settings);
});

ipcMain.handle("pick-folder", async (event) => {
  const parentWindow = getWindowFromEvent(event);
  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, {
        properties: ["openDirectory"],
        title: "Select game library folder",
      })
    : await dialog.showOpenDialog({
        properties: ["openDirectory"],
        title: "Select game library folder",
      });

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  return result.filePaths[0];
});

ipcMain.handle("scan-libraries", async () => {
  const settings = loadSettings();
  const scanResult = await scanAllLibraries(settings.libraryFolders);
  const mergedGames = mergeLibraryGames(
    settings.libraryGames ?? [],
    scanResult.games,
    settings.libraryFolders
  );

  saveSettings({ libraryGames: mergedGames });

  return {
    games: mergedGames,
    errors: scanResult.errors,
  };
});

ipcMain.handle("open-folder", async (_event, folderPath: string) => {
  await shell.openPath(folderPath);
});

ipcMain.handle("get-game-icon", async (_event, target: GameIconTarget) => {
  if (!target?.installPath) {
    return null;
  }

  return resolveGameIconDataUrl(target);
});

ipcMain.handle("pick-icon-file", async (event, defaultPath?: string) => {
  const parentWindow = getWindowFromEvent(event);
  const dialogOptions = {
    properties: ["openFile"] as ("openFile")[],
    title: "Choose game icon",
    defaultPath: defaultPath && fs.existsSync(defaultPath) ? defaultPath : undefined,
    filters: [
      { name: "Game executables", extensions: ["exe"] },
      { name: "Images", extensions: ["png", "jpg", "jpeg", "ico", "webp", "bmp"] },
    ],
  };
  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, dialogOptions)
    : await dialog.showOpenDialog(dialogOptions);

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  return result.filePaths[0];
});

ipcMain.handle(
  "set-custom-icon",
  async (_event, payload: { gameId: string; iconPath: string }) => {
    if (!payload?.gameId || !payload?.iconPath) {
      throw new Error("Missing icon details.");
    }

    return saveCustomIconFromSource(payload.gameId, payload.iconPath);
  }
);

ipcMain.handle("reset-custom-icon", async (_event, gameId: string) => {
  if (!gameId) {
    throw new Error("Missing game id.");
  }

  clearCustomIconPath(gameId);
  return true;
});

ipcMain.handle("launch-game", async (_event, target: GameActionTarget) => {
  if (!target?.installPath) {
    throw new Error("Missing game install path.");
  }

  const exePath = resolveGameExe(target);

  if (!exePath) {
    throw new Error(`No .exe found in ${target.name}'s folder.`);
  }

  await launchGameExe(exePath);

  if (target.id) {
    const settings = readRawSettings();
    saveSettings({
      lastRunTimes: {
        ...(settings.lastRunTimes ?? {}),
        [target.id]: new Date().toISOString(),
      },
    });
  }

  return exePath;
});

ipcMain.handle(
  "uninstall-game",
  async (_event, target: { installPath: string; name: string }) => {
    if (!target?.installPath) {
      throw new Error("Missing game install path.");
    }

    if (!fs.existsSync(target.installPath)) {
      throw new Error("Game folder not found.");
    }

    await shell.trashItem(target.installPath);

    const settings = readRawSettings();
    const normalizedPath = path.normalize(target.installPath).toLowerCase();
    const removedGames = (settings.libraryGames ?? []).filter(
      (game) => path.normalize(game.installPath).toLowerCase() === normalizedPath
    );
    const nextGames = (settings.libraryGames ?? []).filter(
      (game) => path.normalize(game.installPath).toLowerCase() !== normalizedPath
    );
    const nextLastRunTimes = { ...(settings.lastRunTimes ?? {}) };

    for (const game of removedGames) {
      delete nextLastRunTimes[game.id];
    }

    saveSettings({ libraryGames: nextGames, lastRunTimes: nextLastRunTimes });
  }
);
