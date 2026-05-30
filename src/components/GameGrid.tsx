import type { Game, Platform, SortMode } from "../types";
import { PLATFORM_LABELS } from "../types";
import GameCard from "./GameCard";

interface GameGridProps {
  games: Game[];
  searchQuery: string;
  platformFilter: Platform | "all";
  sortMode: SortMode;
  groupByLauncher: boolean;
  lastRunTimes: Record<string, string>;
  gridSize: "small" | "medium" | "large";
  iconRevisions: Record<string, number>;
  iconOverrides: Record<string, string>;
  onOpenFolder: (path: string) => void;
  onChooseIcon: (id: string, installPath: string) => void;
  onResetIcon: (id: string) => void;
  onUninstallGame: (id: string, installPath: string, name: string) => void;
  onRunGame: (target: import("../types").GameActionTarget) => void;
}

const LAUNCHER_ORDER: Platform[] = ["steam", "epic", "ea", "battlenet"];

function filterGames(
  games: Game[],
  searchQuery: string,
  platformFilter: Platform | "all"
): Game[] {
  return games.filter((game) => {
    const matchesSearch = game.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPlatform = platformFilter === "all" || game.platform === platformFilter;
    return matchesSearch && matchesPlatform;
  });
}

export function sortGames(
  games: Game[],
  sortMode: SortMode,
  lastRunTimes: Record<string, string>
): Game[] {
  const sorted = [...games];

  switch (sortMode) {
    case "size":
      return sorted.sort(
        (a, b) =>
          b.sizeBytes - a.sizeBytes ||
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
      );
    case "recent":
      return sorted.sort((a, b) => {
        const aTime = lastRunTimes[a.id] ? new Date(lastRunTimes[a.id]).getTime() : 0;
        const bTime = lastRunTimes[b.id] ? new Date(lastRunTimes[b.id]).getTime() : 0;

        if (bTime !== aTime) {
          return bTime - aTime;
        }

        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      });
    case "alphabetical":
    default:
      return sorted.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
      );
  }
}

interface GameCardListProps {
  games: Game[];
  gridSize: GameGridProps["gridSize"];
  iconRevisions: Record<string, number>;
  iconOverrides: Record<string, string>;
  onOpenFolder: (path: string) => void;
  onChooseIcon: (id: string, installPath: string) => void;
  onResetIcon: (id: string) => void;
  onUninstallGame: (id: string, installPath: string, name: string) => void;
  onRunGame: (target: import("../types").GameActionTarget) => void;
}

function GameCardList({
  games,
  gridSize,
  iconRevisions,
  iconOverrides,
  onOpenFolder,
  onChooseIcon,
  onResetIcon,
  onUninstallGame,
  onRunGame,
}: GameCardListProps) {
  return (
    <div className={`game-grid size-${gridSize}`}>
      {games.map((game) => (
        <GameCard
          key={game.id}
          id={game.id}
          name={game.name}
          platform={game.platform}
          installPath={game.installPath}
          executablePath={game.executablePath}
          steamAppId={game.steamAppId}
          sizeBytes={game.sizeBytes}
          iconRevision={iconRevisions[game.id] ?? 0}
          iconOverride={iconOverrides[game.id]}
          onOpenFolder={onOpenFolder}
          onChooseIcon={onChooseIcon}
          onResetIcon={onResetIcon}
          onUninstallGame={onUninstallGame}
          onRunGame={onRunGame}
        />
      ))}
    </div>
  );
}

export default function GameGrid({
  games,
  searchQuery,
  platformFilter,
  sortMode,
  groupByLauncher,
  lastRunTimes,
  gridSize,
  onOpenFolder,
  onChooseIcon,
  onResetIcon,
  onUninstallGame,
  iconRevisions,
  iconOverrides,
  onRunGame,
}: GameGridProps) {
  const filtered = filterGames(games, searchQuery, platformFilter);
  const cardListProps = {
    gridSize,
    iconRevisions,
    iconOverrides,
    onOpenFolder,
    onChooseIcon,
    onResetIcon,
    onUninstallGame,
    onRunGame,
  };

  if (filtered.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">🎮</div>
        <h2>No games found</h2>
        <p>
          {games.length === 0
            ? "Add your Steam, Epic, EA, or Battle.net library folders on the left, then click Scan Library."
            : "Try adjusting your search or platform filter."}
        </p>
      </div>
    );
  }

  const showLauncherSections = groupByLauncher && platformFilter === "all";

  if (showLauncherSections) {
    const sections = LAUNCHER_ORDER.map((platform) => ({
      platform,
      games: sortGames(
        filtered.filter((game) => game.platform === platform),
        sortMode,
        lastRunTimes
      ),
    })).filter((section) => section.games.length > 0);

    return (
      <div className="game-grid-sections">
        {sections.map((section) => (
          <section key={section.platform} className="launcher-section">
            <div className={`launcher-section-header ${section.platform}`}>
              <h2 className="launcher-section-title">{PLATFORM_LABELS[section.platform]}</h2>
              <span className="launcher-section-meta">
                {section.games.length} games · {formatTotalSize(section.games)}
              </span>
            </div>
            <GameCardList games={section.games} {...cardListProps} />
          </section>
        ))}
      </div>
    );
  }

  return (
    <GameCardList
      games={sortGames(filtered, sortMode, lastRunTimes)}
      {...cardListProps}
    />
  );
}

export function formatTotalSize(games: Game[]): string {
  const total = games.reduce((sum, game) => sum + game.sizeBytes, 0);

  if (total === 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(total) / Math.log(1024)), units.length - 1);
  const value = total / 1024 ** index;

  return `${value.toFixed(1)} ${units[index]}`;
}

export function getPlatformCounts(
  games: Game[]
): Record<"all" | "steam" | "epic" | "ea" | "battlenet", number> {
  return {
    all: games.length,
    steam: games.filter((g) => g.platform === "steam").length,
    epic: games.filter((g) => g.platform === "epic").length,
    ea: games.filter((g) => g.platform === "ea").length,
    battlenet: games.filter((g) => g.platform === "battlenet").length,
  };
}

export { PLATFORM_LABELS };
