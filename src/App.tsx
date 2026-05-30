import { useCallback, useEffect, useRef, useState } from "react";
import GameGrid, { formatTotalSize, getPlatformCounts } from "./components/GameGrid";
import UninstallModal from "./components/UninstallModal";
import SettingsPanel from "./components/SettingsPanel";
import type { Game, LibraryFolder, Platform, SortMode } from "./types";
import { PLATFORM_LABELS } from "./types";

const FILTER_OPTIONS = ["all", "steam", "epic", "ea", "battlenet"] as const;

const FILTER_LABELS: Record<(typeof FILTER_OPTIONS)[number], string> = {
  all: "All",
  steam: "Steam",
  epic: "Epic Games",
  ea: "EA Games",
  battlenet: "Battle.net",
};

type GridSize = "small" | "medium" | "large";

const SORT_OPTIONS: Array<{ value: SortMode; label: string }> = [
  { value: "alphabetical", label: "A–Z" },
  { value: "size", label: "Size" },
  { value: "recent", label: "Recent" },
];

const GRID_SIZE_OPTIONS: Array<{ value: GridSize; label: string; hint: string; cells: number }> = [
  { value: "small", label: "S", hint: "Small tiles", cells: 9 },
  { value: "medium", label: "M", hint: "Medium tiles", cells: 4 },
  { value: "large", label: "L", hint: "Large tiles", cells: 1 },
];

function GridSizeIcon({ size, cells }: { size: GridSize; cells: number }) {
  return (
    <span className={`view-size-icon view-size-icon-${size}`} aria-hidden="true">
      {Array.from({ length: cells }).map((_, index) => (
        <span key={index} className="view-size-cell" />
      ))}
    </span>
  );
}

export default function App() {
  const [folders, setFolders] = useState<LibraryFolder[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState<Platform | "all">("all");
  const [sortMode, setSortMode] = useState<SortMode>("alphabetical");
  const [groupByLauncher, setGroupByLauncher] = useState(true);
  const [lastRunTimes, setLastRunTimes] = useState<Record<string, string>>({});
  const [gridSize, setGridSize] = useState<GridSize>("medium");
  const [loading, setLoading] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [uninstallTarget, setUninstallTarget] = useState<{
    id: string;
    installPath: string;
    name: string;
  } | null>(null);
  const [uninstalling, setUninstalling] = useState(false);
  const [iconRevisions, setIconRevisions] = useState<Record<string, number>>({});
  const [iconOverrides, setIconOverrides] = useState<Record<string, string>>({});
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const statsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadSettings() {
      if (!window.electronAPI) {
        setInitialized(true);
        return;
      }

      const settings = await window.electronAPI.getSettings();
      setFolders(settings.libraryFolders);
      setLastRunTimes(settings.lastRunTimes ?? {});

      if (settings.libraryGames?.length) {
        setGames(settings.libraryGames);
      }

      setInitialized(true);

      if (settings.libraryFolders.some((folder) => folder.path.trim())) {
        setLoading(true);
        try {
          const result = await window.electronAPI.scanLibraries();
          setGames(result.games);
          setErrors(result.errors);
        } finally {
          setLoading(false);
        }
      }
    }

    void loadSettings();
  }, []);

  useEffect(() => {
    if (!statsOpen) {
      return;
    }

    function handleClickOutside(event: MouseEvent) {
      if (statsRef.current && !statsRef.current.contains(event.target as Node)) {
        setStatsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [statsOpen]);

  const persistFolders = useCallback(async (nextFolders: LibraryFolder[]) => {
    const activeFolderIds = new Set(nextFolders.map((folder) => folder.id));

    setFolders(nextFolders);
    setGames((current) => {
      const nextGames = current.filter((game) => activeFolderIds.has(game.libraryFolderId));

      if (window.electronAPI) {
        void window.electronAPI.saveSettings({
          libraryFolders: nextFolders,
          libraryGames: nextGames,
        });
      }

      return nextGames;
    });
  }, []);

  async function handleScan() {
    if (!window.electronAPI) {
      return;
    }

    setLoading(true);
    setErrors([]);

    try {
      await window.electronAPI.saveSettings({ libraryFolders: folders });
      const result = await window.electronAPI.scanLibraries();
      setGames(result.games);
      setErrors(result.errors);
    } finally {
      setLoading(false);
    }
  }

  async function handlePickFolder(folderId: string) {
    if (!window.electronAPI) {
      return;
    }

    const selectedPath = await window.electronAPI.pickFolder();
    if (!selectedPath) {
      return;
    }

    const nextFolders = folders.map((folder) =>
      folder.id === folderId ? { ...folder, path: selectedPath } : folder
    );

    await persistFolders(nextFolders);
  }

  async function handleOpenFolder(folderPath: string) {
    if (window.electronAPI) {
      await window.electronAPI.openFolder(folderPath);
    }
  }

  function handleRequestUninstall(id: string, installPath: string, name: string) {
    setUninstallTarget({ id, installPath, name });
  }

  async function handleChooseIcon(gameId: string, installPath: string) {
    if (!window.electronAPI?.pickIconFile || !window.electronAPI?.setCustomIcon) {
      window.alert("Please fully quit and restart the app (npm start) to choose icons.");
      return;
    }

    const iconPath = await window.electronAPI.pickIconFile(installPath);
    if (!iconPath) {
      return;
    }

    try {
      const iconDataUrl = await window.electronAPI.setCustomIcon({ gameId, iconPath });
      setIconOverrides((current) => ({ ...current, [gameId]: iconDataUrl }));
      setIconRevisions((current) => ({
        ...current,
        [gameId]: (current[gameId] ?? 0) + 1,
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not set the icon.";
      window.alert(message);
    }
  }

  async function handleResetIcon(gameId: string) {
    if (!window.electronAPI?.resetCustomIcon) {
      return;
    }

    try {
      await window.electronAPI.resetCustomIcon(gameId);
      setIconOverrides((current) => {
        const next = { ...current };
        delete next[gameId];
        return next;
      });
      setIconRevisions((current) => ({
        ...current,
        [gameId]: (current[gameId] ?? 0) + 1,
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not reset the icon.";
      window.alert(message);
    }
  }

  async function handleConfirmUninstall() {
    if (!uninstallTarget) {
      return;
    }

    if (!window.electronAPI?.uninstallGame) {
      window.alert("Please fully quit and restart the app (npm start) to enable Uninstall.");
      return;
    }

    setUninstalling(true);

    try {
      await window.electronAPI.uninstallGame({
        installPath: uninstallTarget.installPath,
        name: uninstallTarget.name,
      });
      if (window.electronAPI.resetCustomIcon) {
        await window.electronAPI.resetCustomIcon(uninstallTarget.id);
      }
      setLastRunTimes((current) => {
        const next = { ...current };
        delete next[uninstallTarget.id];
        return next;
      });
      setGames((current) => current.filter((game) => game.id !== uninstallTarget.id));
      setUninstallTarget(null);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not uninstall this game.";
      window.alert(message);
    } finally {
      setUninstalling(false);
    }
  }

  async function handleRunGame(target: import("./types").GameActionTarget) {
    if (!window.electronAPI) {
      window.alert("Run is only available in the desktop app.");
      return;
    }

    if (typeof window.electronAPI.launchGame !== "function") {
      window.alert("Please fully quit and restart the app (npm start) to enable Run.");
      return;
    }

    try {
      await window.electronAPI.launchGame(target);
      setLastRunTimes((current) => ({
        ...current,
        [target.id]: new Date().toISOString(),
      }));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not launch this game.";
      window.alert(message);
    }
  }

  const platformCounts = getPlatformCounts(games);
  const launcherStats = (["steam", "epic", "ea", "battlenet"] as const).map((platform) => ({
    platform,
    games: games.filter((game) => game.platform === platform),
  }));

  if (!initialized) {
    return (
      <div className="loading">
        <div className="spinner" />
        Loading...
      </div>
    );
  }

  if (!window.electronAPI) {
    return (
      <div className="app">
        <div className="empty-state" style={{ minHeight: "100vh" }}>
          <div className="empty-state-icon">⚠️</div>
          <h2>Run the desktop app</h2>
          <p>
            You opened this in a browser. Game Library needs Electron to browse folders
            and scan your games.
          </p>
          <p style={{ marginTop: "1rem" }}>
            In the project folder, run:
            <br />
            <code
              style={{
                display: "inline-block",
                marginTop: "0.5rem",
                padding: "0.5rem 0.75rem",
                background: "var(--bg-tertiary)",
                borderRadius: "8px",
              }}
            >
              npm start
            </code>
          </p>
          <p style={{ marginTop: "0.75rem", color: "var(--text-muted)", fontSize: "0.9rem" }}>
            A desktop window will open, use that instead of this browser tab.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className={`main ${sidebarOpen ? "sidebar-open" : ""}`}>
        {sidebarOpen && (
          <button
            type="button"
            className="sidebar-backdrop"
            aria-label="Close library settings"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside className={`sidebar ${sidebarOpen ? "open" : ""}`} aria-hidden={!sidebarOpen}>
          <div className="sidebar-header">
            <h2 className="sidebar-title">Library Settings</h2>
            <button
              type="button"
              className="sidebar-close"
              aria-label="Close library settings"
              onClick={() => setSidebarOpen(false)}
            >
              ×
            </button>
          </div>
          <SettingsPanel
            folders={folders}
            onChange={(nextFolders) => void persistFolders(nextFolders)}
            onPickFolder={(folderId) => void handlePickFolder(folderId)}
            onScan={() => void handleScan()}
            scanning={loading}
          />
        </aside>

        <main className="content">
          {errors.length > 0 && (
            <div className="alert alert-warning">
              {errors.map((error) => (
                <div key={error}>{error}</div>
              ))}
            </div>
          )}

          <div className="toolbar">
            <div className="toolbar-row toolbar-row-top">
              <div className="toolbar-actions">
                <div className="stats-menu" ref={statsRef}>
                  <button
                    type="button"
                    className="btn btn-stats"
                    aria-expanded={statsOpen}
                    onClick={() => setStatsOpen((open) => !open)}
                  >
                    Stats
                  </button>

                  {statsOpen && (
                    <div className="stats-dropdown" role="dialog" aria-label="Library stats">
                      <div className="stats-dropdown-item">
                        <span className="stats-dropdown-label">Games</span>
                        <strong>{games.length}</strong>
                      </div>
                      <div className="stats-dropdown-item">
                        <span className="stats-dropdown-label">Total size</span>
                        <strong>{formatTotalSize(games)}</strong>
                      </div>
                      {launcherStats.map(
                        ({ platform, games: platformGames }) =>
                          platformGames.length > 0 && (
                            <div key={platform} className="stats-dropdown-item">
                              <span className={`stats-dropdown-label stats-dropdown-label-${platform}`}>
                                {PLATFORM_LABELS[platform]}
                              </span>
                              <strong>{formatTotalSize(platformGames)}</strong>
                            </div>
                          )
                      )}
                      <div className="stats-dropdown-item">
                        <span className="stats-dropdown-label">Folders configured</span>
                        <strong>{folders.filter((f) => f.path.trim()).length}</strong>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="btn btn-reload"
                  onClick={() => void handleScan()}
                  disabled={loading || folders.every((folder) => !folder.path.trim())}
                  title="Rescan library folders"
                >
                  {loading ? "Scanning..." : "Reload"}
                </button>
              </div>
            </div>

            <div className="toolbar-row toolbar-row-bottom">
              <div className="toolbar-left">
                <input
                  type="search"
                  className="search-input"
                  placeholder="Search Games..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />

                <div className="filter-group">
                  {FILTER_OPTIONS.map((option) => {
                    const count =
                      option === "all"
                        ? platformCounts.all
                        : platformCounts[option as "steam" | "epic" | "ea" | "battlenet"];

                    return (
                      <button
                        key={option}
                        type="button"
                        className={`filter-btn ${platformFilter === option ? "active" : ""}`}
                        onClick={() => setPlatformFilter(option)}
                      >
                        {FILTER_LABELS[option]} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="toolbar-right">
                <div className="sort-group" role="group" aria-label="Sort games">
                  {SORT_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`sort-btn ${sortMode === option.value ? "active" : ""}`}
                      onClick={() => setSortMode(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                <label className="sort-checkbox">
                  <input
                    type="checkbox"
                    checked={groupByLauncher}
                    onChange={(event) => setGroupByLauncher(event.target.checked)}
                  />
                  <span>Group by launcher</span>
                </label>

                <div className="view-size-group" role="group" aria-label="Tile size">
                  {GRID_SIZE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`view-size-btn ${gridSize === option.value ? "active" : ""}`}
                      title={option.hint}
                      aria-label={option.hint}
                      aria-pressed={gridSize === option.value}
                      onClick={() => setGridSize(option.value)}
                    >
                      <GridSizeIcon size={option.value} cells={option.cells} />
                      <span className="view-size-label">{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="loading">
              <div className="spinner" />
              Scanning your library folders...
            </div>
          ) : (
            <GameGrid
              games={games}
              searchQuery={searchQuery}
              platformFilter={platformFilter}
              sortMode={sortMode}
              groupByLauncher={groupByLauncher}
              lastRunTimes={lastRunTimes}
              gridSize={gridSize}
              onOpenFolder={(path) => void handleOpenFolder(path)}
              onChooseIcon={(id, installPath) => void handleChooseIcon(id, installPath)}
              onResetIcon={(id) => void handleResetIcon(id)}
              onUninstallGame={(id, installPath, name) =>
                handleRequestUninstall(id, installPath, name)
              }
              iconRevisions={iconRevisions}
              iconOverrides={iconOverrides}
              onRunGame={(target) => void handleRunGame(target)}
            />
          )}
        </main>
      </div>

      {!sidebarOpen && (
        <button
          type="button"
          className="add-launcher-fab"
          aria-label="Add library folder"
          title="Add library folder"
          onClick={() => setSidebarOpen(true)}
        >
          +
        </button>
      )}

      {uninstallTarget && (
        <UninstallModal
          gameName={uninstallTarget.name}
          installPath={uninstallTarget.installPath}
          uninstalling={uninstalling}
          onCancel={() => {
            if (!uninstalling) {
              setUninstallTarget(null);
            }
          }}
          onConfirm={() => void handleConfirmUninstall()}
        />
      )}
    </div>
  );
}
