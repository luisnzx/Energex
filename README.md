# Energex

Real-time Windows PC power & electricity cost monitor built with Electron.

## Features
- **Live Wall Power & Cost:** Tracks real-time Watts, cost per hour, daily/monthly kWh, and CO₂ footprint.
- **Per-App Energy Breakdown:** Measures real OS CPU time deltas and RAM usage via a persistent background worker to estimate each application's Wattage and hourly cost.
- **Auto Hardware Detection:** Automatically detects CPU, GPU, RAM, monitors, and Laptop vs. Desktop form factor (plus manual presets and TDP tuning).
- **Tariff & History Tracking:** Supports time-of-use tariffs (Peak / Mid / Off-peak) or flat rates, 14-day history charts, and persistent local storage (`energex-data.json`).
- **Multi-language:** English (default), Español, Русский, and 中文.

## Quick Start
1. Double-click **`Iniciar_Energex.bat`** (or run `npm install && npm start`).
2. Run tests:
   ```powershell
   npm test
   ```

## License
[MIT](LICENSE)
