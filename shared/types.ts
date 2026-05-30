export type Platform = "steam" | "epic" | "ea" | "battlenet" | "gog" | "generic";

export interface LibraryFolder {
  id: string;
  path: string;
  platform: Platform;
  label?: string;
}

export interface Game {
  id: string;
  name: string;
  platform: Platform;
  installPath: string;
  executablePath: string | null;
  steamAppId?: string | null;
  libraryFolderId: string;
  sizeBytes: number;
  lastModified: string;
}

export type SortMode = "alphabetical" | "size" | "recent";

export interface AppSettings {
  libraryFolders: LibraryFolder[];
  libraryGames?: Game[];
  lastRunTimes?: Record<string, string>;
  customIcons?: Record<string, string>;
  customIconExes?: Record<string, string>;
}

export interface ScanResult {
  games: Game[];
  errors: string[];
}

export const PLATFORM_LABELS: Record<Platform, string> = {
  steam: "Steam",
  epic: "Epic Games",
  ea: "EA Games",
  battlenet: "Battle.net",
  gog: "GOG Galaxy",
  generic: "Other",
};

export const PLATFORM_HINTS: Record<Platform, string> = {
  steam: "Point to your Steam library folder or steamapps/common (e.g. C:\\Program Files (x86)\\Steam\\steamapps\\common)",
  epic: "Point to your Epic Games install folder (e.g. D:\\Epic Games)",
  ea: "Point to your EA games folder (e.g. C:\\Program Files\\EA Games or C:\\Program Files (x86)\\Origin Games)",
  battlenet: "Point to your Battle.net games folder (e.g. C:\\Program Files (x86)\\Battle.net\\Games)",
  gog: "Point to your GOG games folder (e.g. C:\\GOG Games)",
  generic: "Point to any folder containing game install directories",
};
