const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage } = require('electron');
const path = require('path');
const { getActiveTariff } = require('./engine/tariff');
const {
  HARDWARE_PRESETS,
  captureCpuTimes,
  calculateCpuUsage,
  probeNvidiaGpu,
  estimatePowerWatts,
  getSystemStats,
  probeTopEnergyApps,
  detectHardwareProfile,
  shutdownTelemetry,
} = require('./engine/telemetry');
const { EnergexStore } = require('./engine/store');

app.commandLine.appendSwitch('js-flags', '--max-old-space-size=96');
app.commandLine.appendSwitch('renderer-process-limit', '1');
app.disableHardwareAcceleration();
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}
app.on('second-instance', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (!mainWindow.isVisible()) mainWindow.show();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

let mainWindow = null;
let tray = null;
let store = null;
let isQuitting = false;
let prevCpu = captureCpuTimes();
let lastTickTime = Date.now();
let cachedGpuInfo = null;
let nvidiaProbeDisabled = false;
let cachedTopApps = [];
let tickCounter = 0;

const sessionStartTime = Date.now();
let sessionKwh = 0;
let sessionCost = 0;

function createTrayIcon() {
  const iconPath = path.join(__dirname, '..', 'assets', 'icon.png');
  const img = nativeImage.createFromPath(iconPath);
  if (!img.isEmpty()) {
    return img.resize({ width: 16, height: 16 });
  }
  return nativeImage.createEmpty();
}

function buildSnapshot(powerResult, cpuLoadPercent, sysStats, tariffInfo) {
  const config = store.getConfig();
  const now = new Date();
  const today = store.getTodayStats(now);
  const month = store.getMonthStats(now);
  const recentDays = store.getRecentDays(14);
  const hoursPerDay = Number(config.preferences.hoursPerDayForProjection) || 8;
  const co2PerKwh = Number(config.preferences.co2GramsPerKwh) || 150;

  const watts = powerResult.totalWallWatts;
  const kw = watts / 1000;
  const costPerHour = kw * tariffInfo.rate;
  const projectedDailyCost = costPerHour * hoursPerDay;
  const projectedMonthlyCost = projectedDailyCost * 30;
  const projectedYearlyCost = projectedDailyCost * 365;
  const alwaysOnMonthlyCost = costPerHour * 24 * 30;

  return {
    timestamp: now.toISOString(),
    cpuModel: prevCpu.model,
    cpuCores: prevCpu.count,
    cpuLoadPercent,
    sysStats,
    power: powerResult,
    topApps: cachedTopApps,
    tariff: tariffInfo,
    config,
    session: {
      seconds: Math.floor((Date.now() - sessionStartTime) / 1000),
      kwh: sessionKwh,
      cost: sessionCost,
    },
    today: {
      ...today,
      co2Grams: today.kwh * co2PerKwh,
    },
    month: {
      ...month,
      co2Grams: month.kwh * co2PerKwh,
    },
    recentDays,
    projections: {
      costPerHour,
      projectedDailyCost,
      projectedMonthlyCost,
      projectedYearlyCost,
      alwaysOnMonthlyCost,
      hoursPerDay,
    },
  };
}

async function runTelemetryTick() {
  const nowMs = Date.now();
  const deltaSeconds = Math.max(0.1, (nowMs - lastTickTime) / 1000);
  lastTickTime = nowMs;

  const currCpu = captureCpuTimes();
  const cpuLoadPercent = calculateCpuUsage(prevCpu, currCpu);
  prevCpu = currCpu;

  // Probe GPU every 5 ticks (10s); stop probing if nvidia-smi is not present
  if (tickCounter % 5 === 0 && !nvidiaProbeDisabled) {
    cachedGpuInfo = await probeNvidiaGpu();
    if (cachedGpuInfo === null && tickCounter === 0) {
      nvidiaProbeDisabled = true;
    }
  }
  tickCounter += 1;

  const sysStats = getSystemStats();
  const config = store.getConfig();
  const now = new Date();
  const tariffInfo = getActiveTariff(now, config.tariff);
  const powerResult = estimatePowerWatts({
    cpuLoadPercent,
    ramUsedPercent: sysStats.ramUsedPercent,
    gpuInfo: cachedGpuInfo,
    profile: config.hardware,
  });

  // Probe top energy-consuming apps every 6s when window is visible
  if (tickCounter % 3 === 1 && mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized()) {
    cachedTopApps = await probeTopEnergyApps({
      cpuWatts: powerResult.breakdown.cpuWatts,
      cpuIdleWatts: Number(config.hardware.cpuIdleWatts) || 14,
      cpuTdpWatts: Number(config.hardware.cpuTdpWatts) || 65,
      gpuWatts: powerResult.breakdown.gpuWatts,
      gpuIdleWatts: Number(config.hardware.gpuIdleWatts) || 0,
      cpuCores: prevCpu.count,
    });
  }

  const kwhDelta = (powerResult.totalWallWatts * deltaSeconds) / 3600000;
  const costDelta = kwhDelta * tariffInfo.rate;
  sessionKwh += kwhDelta;
  sessionCost += costDelta;

  store.recordSample({
    watts: powerResult.totalWallWatts,
    ratePerKwh: tariffInfo.rate,
    deltaSeconds,
    date: now,
  });

  // Persist to disk every 15 seconds
  if (tickCounter % 15 === 0) {
    store.save();
  }

  const snapshot = buildSnapshot(powerResult, cpuLoadPercent, sysStats, tariffInfo);

  if (tray) {
    const sym = config.tariff.currencySymbol || '€';
    tray.setToolTip(
      `Energex: ${powerResult.totalWallWatts} W · ${snapshot.projections.costPerHour.toFixed(3)} ${sym}/h · Hoy: ${snapshot.today.cost.toFixed(3)} ${sym}`
    );
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('energex:tick', snapshot);
  }

  return snapshot;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 920,
    minHeight: 640,
    backgroundColor: '#111215',
    icon: path.join(__dirname, '..', 'assets', 'energex-logo.ico'),
    title: 'Energex',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('close', (event) => {
    const minimizeToTray = store?.getConfig()?.preferences?.minimizeToTray ?? false;
    if (!isQuitting && minimizeToTray) {
      event.preventDefault();
      mainWindow.hide();
    } else {
      isQuitting = true;
    }
  });
}

function createTray() {
  const icon = createTrayIcon();
  tray = new Tray(icon);
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Abrir Energex',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Salir',
      click: () => {
        isQuitting = true;
        store?.save();
        app.quit();
      },
    },
  ]);
  tray.setToolTip('Energex — Monitor de Consumo');
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(async () => {
  store = new EnergexStore(app.getPath('userData'));

  if (!store.getConfig().hardware?.autoDetected) {
    try {
      const detected = await detectHardwareProfile();
      store.updateConfig({ hardware: detected.profile });
    } catch {}
  }

  ipcMain.handle('energex:get-initial-state', async () => {
    const snapshot = await runTelemetryTick();
    return {
      snapshot,
      presets: HARDWARE_PRESETS,
    };
  });

  ipcMain.handle('energex:update-config', (_event, partial) => {
    return store.updateConfig(partial);
  });

  ipcMain.handle('energex:apply-preset', (_event, presetKey) => {
    const preset = HARDWARE_PRESETS[presetKey];
    if (!preset) return store.getConfig();
    return store.updateConfig({ hardware: preset });
  });

  ipcMain.handle('energex:detect-hardware', async () => {
    const detected = await detectHardwareProfile();
    return store.updateConfig({ hardware: detected.profile });
  });

  ipcMain.handle('energex:reset-history', () => {
    store.resetHistory();
    return true;
  });

  createWindow();
  createTray();

  setInterval(() => {
    runTelemetryTick().catch(() => {});
  }, 2000);
});

app.on('before-quit', () => {
  isQuitting = true;
  store?.save();
  shutdownTelemetry();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) {
    app.quit();
  }
});
