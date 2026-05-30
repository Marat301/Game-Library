import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { shell } from "electron";
import { findGameExe } from "./scanner/utils.js";

export interface GameActionTarget {
  id: string;
  installPath: string;
  executablePath: string | null;
  name: string;
}

export function resolveGameExe(target: GameActionTarget): string | null {
  if (!target?.installPath) {
    return null;
  }

  return findGameExe(target.installPath, target.name);
}

export async function launchGameExe(exePath: string): Promise<void> {
  if (!fs.existsSync(exePath)) {
    throw new Error(`Executable not found: ${exePath}`);
  }

  const openError = await shell.openPath(exePath);
  if (!openError) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const child = spawn(exePath, [], {
      cwd: path.dirname(exePath),
      detached: true,
      stdio: "ignore",
      windowsHide: false,
    });

    child.once("error", reject);
    child.unref();
    resolve();
  });
}
