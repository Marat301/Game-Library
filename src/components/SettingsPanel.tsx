import type { LibraryFolder, Platform } from "../types";
import { PLATFORM_HINTS, PLATFORM_LABELS } from "../types";

interface SettingsPanelProps {
  folders: LibraryFolder[];
  onChange: (folders: LibraryFolder[]) => void;
  onPickFolder: (folderId: string) => void;
  onScan: () => void;
  scanning: boolean;
}

const VISIBLE_PLATFORMS: Platform[] = ["steam", "epic", "ea", "battlenet"];

function isVisibleFolder(folder: LibraryFolder): boolean {
  return VISIBLE_PLATFORMS.includes(folder.platform);
}

function createFolder(platform: Platform = "steam"): LibraryFolder {
  return {
    id: crypto.randomUUID(),
    path: "",
    platform,
  };
}

export default function SettingsPanel({
  folders,
  onChange,
  onPickFolder,
  onScan,
  scanning,
}: SettingsPanelProps) {
  function updateFolder(id: string, updates: Partial<LibraryFolder>) {
    onChange(folders.map((folder) => (folder.id === id ? { ...folder, ...updates } : folder)));
  }

  function removeFolder(id: string) {
    onChange(folders.filter((folder) => folder.id !== id));
  }

  function addFolder() {
    onChange([...folders, createFolder()]);
  }

  return (
    <div className="panel">
      <h2 className="panel-title">Library Folders</h2>
      <p className="panel-description">
        Tell the app where your games are installed. We only scan folders you add here.
      </p>

      <div className="privacy-note">
        <span aria-hidden="true">🔒</span>
        <div>
          <strong>Privacy first</strong>
          <br />
          Game Library never scans your whole PC. It only reads the folders you choose below.
        </div>
      </div>

      <div className="folder-list">
        {folders.filter(isVisibleFolder).map((folder) => (
          <div key={folder.id} className="folder-item">
            <div className="folder-item-header">
              <strong>{PLATFORM_LABELS[folder.platform]}</strong>
              <button
                type="button"
                className="btn btn-danger"
                style={{ padding: "0.35rem 0.65rem", fontSize: "0.8rem" }}
                onClick={() => removeFolder(folder.id)}
              >
                Remove
              </button>
            </div>

            <select
              value={folder.platform}
              onChange={(event) =>
                updateFolder(folder.id, { platform: event.target.value as Platform })
              }
            >
              {VISIBLE_PLATFORMS.map((platform) => (
                <option key={platform} value={platform}>
                  {PLATFORM_LABELS[platform]}
                </option>
              ))}
            </select>

            <div className="folder-path-row">
              <input
                type="text"
                value={folder.path}
                placeholder="C:\Path\To\Games"
                onChange={(event) => updateFolder(folder.id, { path: event.target.value })}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onPickFolder(folder.id)}
              >
                Browse
              </button>
            </div>

            <p className="folder-hint">{PLATFORM_HINTS[folder.platform]}</p>
          </div>
        ))}
      </div>

      <button type="button" className="btn btn-secondary add-folder-btn" onClick={addFolder}>
        + Add library folder
      </button>

      <button
        type="button"
        className="btn btn-primary add-folder-btn"
        onClick={onScan}
        disabled={scanning || folders.every((folder) => !folder.path.trim())}
      >
        {scanning ? "Scanning..." : "Scan Library"}
      </button>
    </div>
  );
}
