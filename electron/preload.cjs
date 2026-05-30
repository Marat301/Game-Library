const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  getSettings: () => ipcRenderer.invoke("get-settings"),
  saveSettings: (settings) => ipcRenderer.invoke("save-settings", settings),
  pickFolder: () => ipcRenderer.invoke("pick-folder"),
  scanLibraries: () => ipcRenderer.invoke("scan-libraries"),
  openFolder: (folderPath) => ipcRenderer.invoke("open-folder", folderPath),
  getGameIcon: (target) => ipcRenderer.invoke("get-game-icon", target),
  pickIconFile: (defaultPath) => ipcRenderer.invoke("pick-icon-file", defaultPath),
  setCustomIcon: (payload) => ipcRenderer.invoke("set-custom-icon", payload),
  resetCustomIcon: (gameId) => ipcRenderer.invoke("reset-custom-icon", gameId),
  launchGame: (target) => ipcRenderer.invoke("launch-game", target),
  uninstallGame: (target) => ipcRenderer.invoke("uninstall-game", target),
});
