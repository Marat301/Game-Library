export type {
  AppSettings,
  Game,
  LibraryFolder,
  Platform,
  ScanResult,
  SortMode,
} from "../shared/types";

export { PLATFORM_HINTS, PLATFORM_LABELS } from "../shared/types";

export interface GameActionTarget {
  id: string;
  installPath: string;
  executablePath: string | null;
  name: string;
}

export interface UninstallGameTarget {
  installPath: string;
  name: string;
}

export interface GameIconTarget {
  id: string;
  installPath: string;
  executablePath: string | null;
  name: string;
  platform: import("../shared/types").Platform;
  steamAppId?: string | null;
}

export interface ElectronAPI {
  getSettings: () => Promise<import("../shared/types").AppSettings>;
  saveSettings: (settings: Partial<import("../shared/types").AppSettings>) => Promise<void>;
  pickFolder: () => Promise<string | null>;
  scanLibraries: () => Promise<import("../shared/types").ScanResult>;
  openFolder: (folderPath: string) => Promise<void>;
  getGameIcon: (target: GameIconTarget) => Promise<string | null>;
  pickIconFile: (defaultPath?: string) => Promise<string | null>;
  setCustomIcon: (payload: { gameId: string; iconPath: string }) => Promise<string>;
  resetCustomIcon: (gameId: string) => Promise<boolean>;
  launchGame: (target: GameActionTarget) => Promise<void>;
  uninstallGame: (target: UninstallGameTarget) => Promise<void>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
