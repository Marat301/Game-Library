import { useEffect, useRef, useState } from "react";
import type { GameActionTarget, GameIconTarget, Platform } from "../types";
import { PLATFORM_LABELS } from "../types";

const PLATFORM_GRADIENTS: Record<Platform, string> = {
  steam: "linear-gradient(135deg, #1b9fd8, #0d4f6e)",
  epic: "linear-gradient(135deg, #555, #222)",
  ea: "linear-gradient(135deg, #f56c2d, #8b3a12)",
  battlenet: "linear-gradient(135deg, #00aeff, #0056a3)",
  gog: "linear-gradient(135deg, #86328a, #4a1d4d)",
  generic: "linear-gradient(135deg, #4b5563, #1f2937)",
};

interface GameCardProps {
  id: string;
  name: string;
  platform: Platform;
  installPath: string;
  executablePath: string | null;
  steamAppId?: string | null;
  sizeBytes: number;
  iconRevision: number;
  iconOverride?: string;
  onOpenFolder: (path: string) => void;
  onChooseIcon: (id: string, installPath: string) => void;
  onResetIcon: (id: string) => void;
  onUninstallGame: (id: string, installPath: string, name: string) => void;
  onRunGame: (target: GameActionTarget) => void;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;

  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export default function GameCard({
  id,
  name,
  platform,
  installPath,
  executablePath,
  steamAppId,
  sizeBytes,
  iconRevision,
  iconOverride,
  onOpenFolder,
  onChooseIcon,
  onResetIcon,
  onUninstallGame,
  onRunGame,
}: GameCardProps) {
  const initial = name.charAt(0).toUpperCase();
  const [iconUrl, setIconUrl] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const gameTarget: GameActionTarget = {
    id,
    installPath,
    executablePath,
    name,
  };
  const iconTarget: GameIconTarget = {
    id,
    installPath,
    executablePath,
    name,
    platform,
    steamAppId,
  };

  useEffect(() => {
    if (iconOverride) {
      setIconUrl(iconOverride);
      return;
    }

    let cancelled = false;

    async function loadIcon() {
      if (!window.electronAPI?.getGameIcon) {
        return;
      }

      try {
        const dataUrl = await window.electronAPI.getGameIcon(iconTarget);

        if (!cancelled) {
          setIconUrl(dataUrl);
        }
      } catch {
        if (!cancelled) {
          setIconUrl(null);
        }
      }
    }

    void loadIcon();

    return () => {
      cancelled = true;
    };
  }, [id, installPath, executablePath, name, platform, steamAppId, iconRevision, iconOverride]);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  return (
    <article className="game-card">
      <div className="game-card-header">
        <div className="game-card-top">
          <div
            className="game-icon"
            style={{ background: iconUrl ? "var(--bg-tertiary)" : PLATFORM_GRADIENTS[platform] }}
            aria-hidden="true"
          >
            {iconUrl ? <img src={iconUrl} alt="" className="game-icon-image" /> : initial}
          </div>
        </div>

        <div className="game-card-menu" ref={menuRef}>
          <button
            type="button"
            className="game-menu-trigger"
            aria-label={`Options for ${name}`}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            ⋮
          </button>

          {menuOpen && (
            <div className="game-menu-dropdown" role="menu">
              <button
                type="button"
                className="game-menu-item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenFolder(installPath);
                }}
              >
                Open folder
              </button>
              <button
                type="button"
                className="game-menu-item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onChooseIcon(id, installPath);
                }}
              >
                Choose icon (.exe)
              </button>
              <button
                type="button"
                className="game-menu-item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onResetIcon(id);
                }}
              >
                Reset icon
              </button>
              <button
                type="button"
                className="game-menu-item game-menu-item-danger"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onUninstallGame(id, installPath, name);
                }}
              >
                Uninstall
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="game-card-title">
        <h3 className="game-name">{name}</h3>
        <span className={`platform-badge ${platform}`}>{PLATFORM_LABELS[platform]}</span>
      </div>

      <div className="game-meta">
        <span>Size: {formatBytes(sizeBytes)}</span>
      </div>

      <div className="game-card-actions">
        <button
          type="button"
          className="btn btn-run"
          onClick={() => onRunGame(gameTarget)}
          title="Launch the game's .exe"
        >
          Run
        </button>
      </div>
    </article>
  );
}
