# Game Library

A desktop app that shows all your downloaded games from Steam, Epic Games, GOG, and other launchers on one screen.

**Privacy first:** Game Library only scans folders you explicitly configure. It never searches your entire PC.

## Features

- Unified view of games across Steam, Epic Games, GOG, and custom folders
- User-configured library paths with a folder picker
- Search and filter by platform
- Disk usage and last-modified info per game
- Open any game's install folder directly

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or later

### Install & Run

```bash
npm install
npm run electron:dev
```

## Configuring Library Folders

1. Click **Add library folder** in the sidebar
2. Choose the platform (Steam, Epic, GOG, or Other)
3. Click **Browse** or paste the path manually
4. Click **Scan Library**

### Typical folder paths (Windows)

| Platform | Example path |
|----------|-------------|
| Steam | `C:\Program Files (x86)\Steam\steamapps\common` |
| Epic Games | `D:\Epic Games` |
| GOG | `C:\GOG Games` |

For Steam, you can also point to `steamapps` or a Steam library root — the app will find the `common` folder automatically and read game names from Steam manifest files.

## Build

```bash
npm run electron:build
```

The packaged app will be in the `release` folder.

## How It Works

- **Steam:** Reads `appmanifest_*.acf` files to get proper game names
- **Epic:** Matches install folders against Epic manifest data when available
- **GOG / Other:** Lists each subfolder in your configured path as a game

Only the folders you add are ever read.
