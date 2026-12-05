# Energex

Real-time Windows power draw and electricity cost monitor built with Electron.

## Features

- Estimates wall Watts, hourly cost, daily/monthly kWh, and CO2 from CPU/GPU load and hardware TDP.
- Tracks per-app CPU time deltas and RAM share via a persistent background worker.
- Auto-detects CPU, GPU, RAM, monitors, and laptop/desktop form factor on startup (`Win32_Processor`, `Win32_VideoController`, `Win32_Battery`).
- Supports flat rates or time-of-use tariffs (`Peak`, `Mid`, `Off-peak`) with 14-day local history (`energex-data.json`).
- Multi-language UI: `en`, `es`, `ru`, `zh`.

## Run

Double-click `Iniciar_Energex.bat` or run:

```powershell
npm install
npm start
npm test
```

## License

[MIT](LICENSE)
