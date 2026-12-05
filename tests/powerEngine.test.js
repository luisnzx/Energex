const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { getActiveTariff } = require('../src/engine/tariff');
const { estimatePowerWatts, calculateCpuUsage } = require('../src/engine/telemetry');
const { EnergexStore } = require('../src/engine/store');

// 1. Test Spanish 2.0TD Tariff periods
const mondayPunta = new Date(2026, 11, 7, 11, 30); // Monday 11:30
assert.strictEqual(getActiveTariff(mondayPunta).periodKey, 'punta');

const mondayLlano = new Date(2026, 11, 7, 15, 0); // Monday 15:00
assert.strictEqual(getActiveTariff(mondayLlano).periodKey, 'llano');

const mondayValle = new Date(2026, 11, 7, 3, 0); // Monday 03:00
assert.strictEqual(getActiveTariff(mondayValle).periodKey, 'valle');

const sundayValle = new Date(2026, 11, 6, 12, 0); // Sunday 12:00
assert.strictEqual(getActiveTariff(sundayValle).periodKey, 'valle');

const fixedRes = getActiveTariff(mondayPunta, { mode: 'fixed', fixedRate: 0.18 });
assert.strictEqual(fixedRes.periodKey, 'fixed');
assert.strictEqual(fixedRes.rate, 0.18);

// 2. Test CPU usage calculation
assert.strictEqual(
  calculateCpuUsage({ idle: 1000, total: 2000 }, { idle: 1500, total: 3000 }),
  50
);

// 3. Test power estimation
const power = estimatePowerWatts({
  cpuLoadPercent: 50,
  ramUsedPercent: 50,
  gpuInfo: null,
  profile: {
    cpuIdleWatts: 10,
    cpuTdpWatts: 110,
    gpuIdleWatts: 10,
    gpuTdpWatts: 110,
    gpuManualLoadPercent: 50,
    baseSystemWatts: 20,
    monitorsWatts: 30,
    peripheralsWatts: 10,
    psuEfficiency: 1.0,
  },
});
assert.ok(power.totalWallWatts > 100, 'Expected total wall watts > 100W');
assert.strictEqual(power.gpuSource, 'manual');

// 4. Test EnergexStore accumulation
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'energex-test-'));
try {
  const store = new EnergexStore(tmpDir);
  // 1000 W for 3600 seconds = 1 kWh
  store.recordSample({
    watts: 1000,
    ratePerKwh: 0.2,
    deltaSeconds: 3600,
    date: new Date(2026, 11, 3, 12, 0),
  });
  const today = store.getTodayStats(new Date(2026, 11, 3, 12, 0));
  assert.ok(Math.abs(today.kwh - 1.0) < 1e-6);
  assert.ok(Math.abs(today.cost - 0.2) < 1e-6);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log('All Energex engine tests passed!');
