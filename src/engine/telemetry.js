const os = require('os');
const { execFile, spawn } = require('child_process');

let prevProcCpuMap = new Map();
let prevProcSampleTs = 0;
let persistentPs = null;
let psQueue = [];
let psBuffer = '';

const DEFAULT_HARDWARE_PROFILE = {
  presetName: 'PC Sobremesa Gaming / Trabajo',
  cpuIdleWatts: 15,
  cpuTdpWatts: 65,
  gpuIdleWatts: 12,
  gpuTdpWatts: 150,
  gpuManualLoadPercent: null, // null = auto (nvidia-smi or estimated)
  baseSystemWatts: 25, // Motherboard, RAM, SSDs, fans
  monitorsWatts: 30, // Monitors connected
  peripheralsWatts: 10, // Router, speakers, RGB, etc.
  psuEfficiency: 0.85, // 80+ Bronze/Gold (~85%)
};

const HARDWARE_PRESETS = {
  laptop: {
    presetName: 'Portátil (Oficina / Estudio)',
    cpuIdleWatts: 4,
    cpuTdpWatts: 28,
    gpuIdleWatts: 0,
    gpuTdpWatts: 0,
    gpuManualLoadPercent: null,
    baseSystemWatts: 8,
    monitorsWatts: 0,
    peripheralsWatts: 5,
    psuEfficiency: 0.9,
  },
  desktopOffice: {
    presetName: 'PC Sobremesa Oficina',
    cpuIdleWatts: 12,
    cpuTdpWatts: 65,
    gpuIdleWatts: 0,
    gpuTdpWatts: 0,
    gpuManualLoadPercent: null,
    baseSystemWatts: 22,
    monitorsWatts: 28,
    peripheralsWatts: 8,
    psuEfficiency: 0.85,
  },
  desktopGaming: {
    ...DEFAULT_HARDWARE_PROFILE,
  },
  workstation: {
    presetName: 'Workstation / Gaming Gama Alta',
    cpuIdleWatts: 25,
    cpuTdpWatts: 125,
    gpuIdleWatts: 22,
    gpuTdpWatts: 300,
    gpuManualLoadPercent: null,
    baseSystemWatts: 40,
    monitorsWatts: 60,
    peripheralsWatts: 15,
    psuEfficiency: 0.9,
  },
};

/**
 * Takes a snapshot of OS CPU times for delta calculation.
 */
function captureCpuTimes() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    idle += cpu.times.idle;
    total +=
      cpu.times.user +
      cpu.times.nice +
      cpu.times.sys +
      cpu.times.idle +
      cpu.times.irq;
  }
  return { idle, total, count: cpus.length, model: cpus[0]?.model || 'CPU' };
}

/**
 * Computes CPU usage percentage between two snapshots.
 */
function calculateCpuUsage(prev, curr) {
  if (!prev || !curr) return 0;
  const idleDiff = curr.idle - prev.idle;
  const totalDiff = curr.total - prev.total;
  if (totalDiff <= 0) return 0;
  const usage = ((totalDiff - idleDiff) / totalDiff) * 100;
  return Math.max(0, Math.min(100, Number(usage.toFixed(1))));
}

/**
 * Probes NVIDIA GPU via nvidia-smi if available. Resolves to null if unavailable.
 */
function probeNvidiaGpu() {
  return new Promise((resolve) => {
    execFile(
      'nvidia-smi',
      [
        '--query-gpu=name,utilization.gpu,power.draw',
        '--format=csv,noheader,nounits',
      ],
      { timeout: 1500 },
      (err, stdout) => {
        if (err || !stdout) {
          resolve(null);
          return;
        }
        const line = stdout.trim().split('\n')[0];
        if (!line) {
          resolve(null);
          return;
        }
        const parts = line.split(',').map((s) => s.trim());
        const name = parts[0] || 'NVIDIA GPU';
        const load = Number.parseFloat(parts[1]);
        const powerDraw = Number.parseFloat(parts[2]);
        resolve({
          name,
          loadPercent: Number.isFinite(load) ? load : null,
          powerDrawWatts: Number.isFinite(powerDraw) ? powerDraw : null,
        });
      }
    );
  });
}

/**
 * Calculates component and wall power draw in Watts.
 */
function estimatePowerWatts({
  cpuLoadPercent,
  ramUsedPercent,
  gpuInfo,
  profile = DEFAULT_HARDWARE_PROFILE,
}) {
  const p = { ...DEFAULT_HARDWARE_PROFILE, ...profile };
  const cpuRatio = Math.max(0, Math.min(1, cpuLoadPercent / 100));
  // Non-linear curve: modern CPUs boost quickly at moderate loads
  const cpuPower =
    p.cpuIdleWatts + (p.cpuTdpWatts - p.cpuIdleWatts) * Math.pow(cpuRatio, 0.85);

  let gpuPower = 0;
  let gpuLoadPercent = 0;
  let gpuSource = 'estimated';

  if (gpuInfo && gpuInfo.powerDrawWatts !== null && p.gpuManualLoadPercent === null) {
    gpuPower = gpuInfo.powerDrawWatts;
    gpuLoadPercent = gpuInfo.loadPercent ?? 0;
    gpuSource = 'sensor';
  } else if (p.gpuTdpWatts > 0) {
    if (p.gpuManualLoadPercent !== null && p.gpuManualLoadPercent !== undefined) {
      gpuLoadPercent = Math.max(0, Math.min(100, Number(p.gpuManualLoadPercent)));
      gpuSource = 'manual';
    } else {
      // Heuristic fallback when no GPU sensor is available
      gpuLoadPercent = Math.min(100, Math.round(cpuLoadPercent * 0.35 + 5));
      gpuSource = 'estimated';
    }
    const gpuRatio = gpuLoadPercent / 100;
    gpuPower = p.gpuIdleWatts + (p.gpuTdpWatts - p.gpuIdleWatts) * gpuRatio;
  }

  // Base system scales slightly with RAM usage (+0-6W)
  const ramExtra = (Math.max(0, Math.min(100, ramUsedPercent)) / 100) * 6;
  const basePower = p.baseSystemWatts + ramExtra;

  const dcPcPower = cpuPower + gpuPower + basePower;
  const efficiency = Math.max(0.5, Math.min(1, Number(p.psuEfficiency) || 0.85));
  const acPcPower = dcPcPower / efficiency;

  const totalWallWatts = acPcPower + (Number(p.monitorsWatts) || 0) + (Number(p.peripheralsWatts) || 0);

  return {
    totalWallWatts: Number(totalWallWatts.toFixed(1)),
    breakdown: {
      cpuWatts: Number(cpuPower.toFixed(1)),
      gpuWatts: Number(gpuPower.toFixed(1)),
      baseWatts: Number(basePower.toFixed(1)),
      psuLossWatts: Number((acPcPower - dcPcPower).toFixed(1)),
      monitorsWatts: Number((Number(p.monitorsWatts) || 0).toFixed(1)),
      peripheralsWatts: Number((Number(p.peripheralsWatts) || 0).toFixed(1)),
    },
    gpuLoadPercent,
    gpuSource,
  };
}

/**
 * Returns system memory and uptime info.
 */
function getSystemStats() {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const ramUsedPercent = totalMem > 0 ? (usedMem / totalMem) * 100 : 0;

  return {
    totalMemGB: Number((totalMem / 1024 ** 3).toFixed(1)),
    usedMemGB: Number((usedMem / 1024 ** 3).toFixed(1)),
    ramUsedPercent: Number(ramUsedPercent.toFixed(1)),
    uptimeSeconds: Math.floor(os.uptime()),
  };
}

function _ensurePersistentPs() {
  if (persistentPs && !persistentPs.killed) return persistentPs;
  persistentPs = spawn('powershell.exe', ['-NoProfile', '-NoLogo', '-Command', '-'], {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  psBuffer = '';
  persistentPs.stdout.on('data', (chunk) => {
    psBuffer += chunk.toString('utf8');
    let idx;
    while ((idx = psBuffer.indexOf('__END_ENERGEX__\n')) !== -1 || (idx = psBuffer.indexOf('__END_ENERGEX__\r\n')) !== -1) {
      const sepLen = psBuffer.startsWith('__END_ENERGEX__\r\n', idx) ? 17 : 16;
      const payload = psBuffer.slice(0, idx).trim();
      psBuffer = psBuffer.slice(idx + sepLen);
      const next = psQueue.shift();
      if (next) next.resolve(payload);
    }
  });
  persistentPs.on('exit', () => {
    persistentPs = null;
    while (psQueue.length) {
      const item = psQueue.shift();
      item.resolve('');
    }
  });
  return persistentPs;
}

function queryPersistentPs(cmd, timeoutMs = 2500) {
  if (process.platform !== 'win32') return Promise.resolve('');
  return new Promise((resolve) => {
    const ps = _ensurePersistentPs();
    const timer = setTimeout(() => {
      const i = psQueue.findIndex((q) => q.resolve === done);
      if (i !== -1) psQueue.splice(i, 1);
      resolve('');
    }, timeoutMs);
    function done(out) {
      clearTimeout(timer);
      resolve(out);
    }
    psQueue.push({ resolve: done });
    try {
      ps.stdin.write(`${cmd}; Write-Output '__END_ENERGEX__'\n`);
    } catch {
      clearTimeout(timer);
      resolve('');
    }
  });
}

function shutdownTelemetry() {
  if (persistentPs && !persistentPs.killed) {
    try {
      persistentPs.kill();
    } catch {}
    persistentPs = null;
  }
}

/**
 * Probes real per-app CPU time deltas and RAM usage via a single persistent PowerShell worker
 * (no repeated process spawning) and estimates real per-app Wattage share.
 */
async function probeTopEnergyApps({ cpuWatts = 0, cpuIdleWatts = 14, gpuWatts = 0, gpuIdleWatts = 0, cpuCores = os.cpus().length } = {}) {
  const cmd =
    "Get-Process | Where-Object { $_.Id -gt 4 -and $_.ProcessName -ne 'Idle' } | " +
    "Select-Object @{n='n';e={$_.ProcessName}},@{n='id';e={$_.Id}},@{n='c';e={[math]::Round([double]$_.CPU,3)}},@{n='m';e={[math]::Round($_.WorkingSet64/1MB,1)}} | " +
    "ConvertTo-Json -Compress";
  const raw = await queryPersistentPs(cmd, 2500);
  if (!raw) return [];

  let list = [];
  try {
    const parsed = JSON.parse(raw);
    list = Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }

  const now = Date.now();
  const elapsedSec = prevProcSampleTs > 0 ? Math.max(0.5, (now - prevProcSampleTs) / 1000) : 0;
  const nextMap = new Map();
  const byApp = new Map();
  let totalDeltaCpu = 0;
  let totalMemMB = 0;

  for (const p of list) {
    if (!p || !p.n) continue;
    const pid = Number(p.id) || 0;
    const cpuSec = Number(p.c) || 0;
    const memMB = Number(p.m) || 0;
    nextMap.set(pid, cpuSec);

    let cpuPct = 0;
    if (elapsedSec > 0 && prevProcCpuMap.has(pid)) {
      const delta = Math.max(0, cpuSec - prevProcCpuMap.get(pid));
      cpuPct = (delta / (elapsedSec * Math.max(1, cpuCores))) * 100;
      cpuPct = Math.min(100, cpuPct);
    }

    const appName = String(p.n);
    const cur = byApp.get(appName) || { name: appName, instances: 0, cpuPercent: 0, memMB: 0 };
    cur.instances += 1;
    cur.cpuPercent += cpuPct;
    cur.memMB += memMB;
    byApp.set(appName, cur);
    totalDeltaCpu += cpuPct;
    totalMemMB += memMB;
  }

  prevProcCpuMap = nextMap;
  prevProcSampleTs = now;

  const dynamicCpuWatts = Math.max(0, cpuWatts - cpuIdleWatts);
  const dynamicGpuWatts = Math.max(0, gpuWatts - gpuIdleWatts) * 0.5;
  const activeWatts = dynamicCpuWatts + dynamicGpuWatts;
  const apps = Array.from(byApp.values()).map((a) => {
    const cpuRatio = Math.min(1, a.cpuPercent / 100);
    const ramShare = totalMemMB > 0 ? a.memMB / totalMemMB : 0;
    const estWatts = activeWatts * (totalDeltaCpu > 0.2 ? (a.cpuPercent / Math.max(totalDeltaCpu, 10)) : cpuRatio) + ramShare * 2.5;
    let impact = 'low';
    if (a.cpuPercent >= 20 || estWatts >= 15) impact = 'very_high';
    else if (a.cpuPercent >= 8 || estWatts >= 6) impact = 'high';
    else if (a.cpuPercent >= 2.5 || estWatts >= 2.5) impact = 'moderate';

    return {
      name: a.name,
      instances: a.instances,
      cpuPercent: Number(a.cpuPercent.toFixed(1)),
      memMB: Number(a.memMB.toFixed(0)),
      watts: Number(estWatts.toFixed(1)),
      impact,
    };
  });

  apps.sort((a, b) => b.watts - a.watts || b.cpuPercent - a.cpuPercent || b.memMB - a.memMB);
  return apps.slice(0, 12);
}

/**
 * Automatically detects real CPU, GPU, RAM, Battery (Laptop vs Desktop), and Monitors
 * to build an accurate hardware power profile without manual user input.
 */
async function detectHardwareProfile() {
  const cpus = os.cpus();
  const cpuName = cpus[0]?.model || 'CPU';
  const totalRamGB = Math.round(os.totalmem() / 1024 ** 3);
  let gpuName = 'Integrated / Unknown';
  let isLaptop = false;
  let monitorsCount = 1;

  const cmd =
    "$gpu = (Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name) -join '; '; " +
    "$bat = @(Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue).Count; " +
    "$mon = @(Get-CimInstance Win32_DesktopMonitor -ErrorAction SilentlyContinue).Count; " +
    "[PSCustomObject]@{gpu=$gpu; bat=$bat; mon=$mon} | ConvertTo-Json -Compress";
  const raw = await queryPersistentPs(cmd, 3000);
  if (raw) {
    try {
      const info = JSON.parse(raw);
      if (info.gpu) gpuName = String(info.gpu).trim();
      isLaptop = Number(info.bat || 0) > 0;
      monitorsCount = Math.max(1, Number(info.mon || 1));
    } catch {}
  }

  const cpuLower = cpuName.toLowerCase();
  const gpuLower = gpuName.toLowerCase();

  let cpuTdpWatts = isLaptop ? 28 : 65;
  let cpuIdleWatts = isLaptop ? 4 : 14;
  if (cpuLower.includes('i9') || cpuLower.includes('ryzen 9') || cpuLower.includes('threadripper')) {
    cpuTdpWatts = isLaptop ? 45 : 125;
    cpuIdleWatts = isLaptop ? 6 : 22;
  } else if (cpuLower.includes('i7') || cpuLower.includes('ryzen 7')) {
    cpuTdpWatts = isLaptop ? 40 : 95;
    cpuIdleWatts = isLaptop ? 5 : 18;
  } else if (cpuLower.includes('u ') || cpuLower.includes('ultra')) {
    cpuTdpWatts = 28;
    cpuIdleWatts = 4;
  }

  let gpuTdpWatts = 0;
  let gpuIdleWatts = 0;
  if (gpuLower.includes('rtx') || gpuLower.includes('radeon rx') || gpuLower.includes('gtx')) {
    if (gpuLower.includes('4090') || gpuLower.includes('4080') || gpuLower.includes('3090') || gpuLower.includes('7900')) {
      gpuTdpWatts = isLaptop ? 140 : 320;
      gpuIdleWatts = isLaptop ? 10 : 22;
    } else if (gpuLower.includes('4070') || gpuLower.includes('3080') || gpuLower.includes('3070') || gpuLower.includes('7800')) {
      gpuTdpWatts = isLaptop ? 115 : 220;
      gpuIdleWatts = isLaptop ? 8 : 16;
    } else {
      gpuTdpWatts = isLaptop ? 75 : 150;
      gpuIdleWatts = isLaptop ? 6 : 12;
    }
  }

  const baseSystemWatts = (isLaptop ? 8 : 22) + Math.min(12, Math.round(totalRamGB / 8) * 2);
  const monitorsWatts = isLaptop ? Math.max(0, monitorsCount - 1) * 25 : monitorsCount * 28;

  return {
    profile: {
      presetName: isLaptop ? 'Auto-Detected Laptop' : 'Auto-Detected Desktop',
      cpuIdleWatts,
      cpuTdpWatts,
      gpuIdleWatts,
      gpuTdpWatts,
      gpuManualLoadPercent: null,
      baseSystemWatts,
      monitorsWatts,
      peripheralsWatts: isLaptop ? 4 : 10,
      psuEfficiency: isLaptop ? 0.9 : 0.85,
      autoDetected: true,
      detectedCpuName: cpuName,
      detectedGpuName: gpuName,
      detectedRamGB: totalRamGB,
      detectedIsLaptop: isLaptop,
      detectedMonitors: monitorsCount,
    },
  };
}

module.exports = {
  DEFAULT_HARDWARE_PROFILE,
  HARDWARE_PRESETS,
  captureCpuTimes,
  calculateCpuUsage,
  probeNvidiaGpu,
  estimatePowerWatts,
  getSystemStats,
  probeTopEnergyApps,
  detectHardwareProfile,
  shutdownTelemetry,
};
