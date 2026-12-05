const fs = require('fs');
const path = require('path');
const { DEFAULT_TARIFF_CONFIG } = require('./tariff');
const { DEFAULT_HARDWARE_PROFILE } = require('./telemetry');

function getDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMonthKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

class EnergexStore {
  constructor(storageDir) {
    this.storageDir = storageDir;
    this.filePath = path.join(storageDir, 'energex-data.json');
    this.data = this._load();
  }

  _defaultData() {
    return {
      tariff: { ...DEFAULT_TARIFF_CONFIG },
      hardware: { ...DEFAULT_HARDWARE_PROFILE },
      preferences: {
        hoursPerDayForProjection: 8,
        co2GramsPerKwh: 150, // Grid average ~150g CO2/kWh
        minimizeToTray: false,
        language: 'en',
      },
      dailyHistory: {}, // { 'YYYY-MM-DD': { kwh, cost, secondsOn, peakWatts, wattsSum, samples } }
    };
  }

  _load() {
    try {
      if (!fs.existsSync(this.storageDir)) {
        fs.mkdirSync(this.storageDir, { recursive: true });
      }
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        const def = this._defaultData();
        return {
          tariff: {
            ...def.tariff,
            ...(parsed.tariff || {}),
            rates20TD: {
              ...def.tariff.rates20TD,
              ...(parsed.tariff?.rates20TD || {}),
            },
          },
          hardware: { ...def.hardware, ...(parsed.hardware || {}) },
          preferences: { ...def.preferences, ...(parsed.preferences || {}) },
          dailyHistory: parsed.dailyHistory || {},
        };
      }
    } catch {
      // Fallback to default on corrupt file
    }
    return this._defaultData();
  }

  save() {
    try {
      if (!fs.existsSync(this.storageDir)) {
        fs.mkdirSync(this.storageDir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch {
      // Ignore write errors on shutdown race
    }
  }

  recordSample({ watts, ratePerKwh, deltaSeconds, date = new Date() }) {
    if (deltaSeconds <= 0 || watts < 0) return;
    const key = getDateKey(date);
    if (!this.data.dailyHistory[key]) {
      this.data.dailyHistory[key] = {
        kwh: 0,
        cost: 0,
        secondsOn: 0,
        peakWatts: 0,
        wattsSum: 0,
        samples: 0,
      };
    }
    const day = this.data.dailyHistory[key];
    const kwhDelta = (watts * deltaSeconds) / 3600000;
    const costDelta = kwhDelta * ratePerKwh;

    day.kwh += kwhDelta;
    day.cost += costDelta;
    day.secondsOn += deltaSeconds;
    day.peakWatts = Math.max(day.peakWatts, watts);
    day.wattsSum += watts;
    day.samples += 1;
  }

  getTodayStats(date = new Date()) {
    const key = getDateKey(date);
    const day = this.data.dailyHistory[key] || {
      kwh: 0,
      cost: 0,
      secondsOn: 0,
      peakWatts: 0,
      wattsSum: 0,
      samples: 0,
    };
    return {
      date: key,
      kwh: day.kwh,
      cost: day.cost,
      secondsOn: day.secondsOn,
      peakWatts: day.peakWatts,
      avgWatts: day.samples > 0 ? day.wattsSum / day.samples : 0,
    };
  }

  getMonthStats(date = new Date()) {
    const prefix = getMonthKey(date);
    let kwh = 0;
    let cost = 0;
    let secondsOn = 0;
    let peakWatts = 0;

    for (const [key, day] of Object.entries(this.data.dailyHistory)) {
      if (key.startsWith(prefix)) {
        kwh += day.kwh || 0;
        cost += day.cost || 0;
        secondsOn += day.secondsOn || 0;
        peakWatts = Math.max(peakWatts, day.peakWatts || 0);
      }
    }

    return { month: prefix, kwh, cost, secondsOn, peakWatts };
  }

  getRecentDays(limit = 14) {
    const entries = Object.entries(this.data.dailyHistory)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-limit);
    return entries.map(([date, day]) => ({
      date,
      kwh: day.kwh || 0,
      cost: day.cost || 0,
      secondsOn: day.secondsOn || 0,
      avgWatts: day.samples > 0 ? day.wattsSum / day.samples : 0,
      peakWatts: day.peakWatts || 0,
    }));
  }

  updateConfig(partial) {
    if (partial.tariff) {
      this.data.tariff = {
        ...this.data.tariff,
        ...partial.tariff,
        rates20TD: {
          ...this.data.tariff.rates20TD,
          ...(partial.tariff.rates20TD || {}),
        },
      };
    }
    if (partial.hardware) {
      this.data.hardware = { ...this.data.hardware, ...partial.hardware };
    }
    if (partial.preferences) {
      this.data.preferences = { ...this.data.preferences, ...partial.preferences };
    }
    this.save();
    return this.getConfig();
  }

  getConfig() {
    return {
      tariff: this.data.tariff,
      hardware: this.data.hardware,
      preferences: this.data.preferences,
    };
  }

  resetHistory() {
    this.data.dailyHistory = {};
    this.save();
  }
}

module.exports = {
  EnergexStore,
  getDateKey,
  getMonthKey,
};
