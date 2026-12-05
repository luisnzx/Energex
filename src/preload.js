const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('energexAPI', {
  getInitialState: () => ipcRenderer.invoke('energex:get-initial-state'),
  updateConfig: (partial) => ipcRenderer.invoke('energex:update-config', partial),
  applyHardwarePreset: (presetKey) => ipcRenderer.invoke('energex:apply-preset', presetKey),
  detectHardware: () => ipcRenderer.invoke('energex:detect-hardware'),
  resetHistory: () => ipcRenderer.invoke('energex:reset-history'),
  onTelemetryTick: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('energex:tick', handler);
    return () => ipcRenderer.removeListener('energex:tick', handler);
  },
});
