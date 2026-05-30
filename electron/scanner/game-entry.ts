import fs from "node:fs";
import path from "node:path";
import type { Game, LibraryFolder, Platform } from "../../shared/types.js";
import { findGameExe, getDirectorySize, getLatestModified } from "./utils.js";

function humanizeFolderName(folderName: string): string {
  return folderName
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function createGameEntry(
  folder: LibraryFolder,
  installPath: string,
  name: string,
  idSuffix: string,
  platform?: Platform,
  extras?: { steamAppId?: string | null }
): Game {
  return {
    id: `${folder.id}-${idSuffix}`,
    name,
    platform: platform ?? folder.platform,
    installPath,
    executablePath: findGameExe(installPath, name),
    steamAppId: extras?.steamAppId ?? null,
    libraryFolderId: folder.id,
    sizeBytes: getDirectorySize(installPath),
    lastModified: getLatestModified(installPath).toISOString(),
  };
}

export { humanizeFolderName };
