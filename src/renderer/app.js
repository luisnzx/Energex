const wattsHistory = [];
const MAX_LIVE_POINTS = 60;
let latestSnapshot = null;
let settingsPopulated = false;
let currentLang = 'en';

const I18N = {
  en: {
    tab_dashboard: 'Overview',
    tab_history: 'History',
    tab_settings: 'Settings',
    kpi_watts: 'Current Power',
    kpi_cost_hr: 'Cost per Hour',
    kpi_today: 'Today',
    kpi_month: 'This Month',
    live_title: 'Real-time consumption',
    live_note: 'Last 60 seconds (AC wall)',
    breakdown_title: 'Breakdown',
    bd_base: 'Board & RAM',
    bd_ext: 'Monitors & peripherals',
    bd_psu: 'PSU conversion loss',
    apps_title: 'Top Energy-Consuming Apps (Real-Time)',
    apps_note: 'Measured from real OS CPU time deltas & RAM usage',
    col_app: 'Application',
    col_cpu: 'CPU',
    col_ram: 'RAM',
    col_watts: 'Est. Power',
    col_cost: 'Cost/h',
    col_impact: 'Impact',
    apps_loading: 'Measuring per-app usage...',
    tariff_title: 'Electricity Tariff & Preferences',
    cfg_language: 'Language',
    cfg_mode: 'Mode',
    save_tariff: 'Save Settings',
    save_hw: 'Save Hardware',
    hw_title: 'Hardware Profile',
    btn_detect_hw: 'Auto-detect Hardware',
    hw_detected: 'Hardware auto-detected',
    proj_title: 'Cost Projection',
    proj_note: 'Calculated from current power and active tariff',
    hours_day: 'Hours/day',
    proj_day: 'Day',
    proj_month: 'Month (30 d)',
    proj_year: 'Year (365 d)',
    proj_247: '24/7 full month',
    hist_title: 'Last 14 Days',
    hist_note: 'Automatic local log',
    btn_clear_hist: 'Clear history',
    col_date: 'Date',
    col_time: 'Time',
    col_energy: 'Energy',
    col_avg: 'Avg',
    col_peak: 'Peak',
    col_cost_total: 'Cost',
    cfg_currency: 'Currency',
    cfg_fixed_rate: 'Fixed Rate (kWh)',
    cfg_punta: 'Peak (10-14, 18-22h)',
    cfg_llano: 'Mid (8-10, 14-18, 22-0h)',
    cfg_valle: 'Off-peak (0-8h + wknd)',
    cfg_tray: 'Minimize to tray on close',
    preset_laptop: 'Laptop',
    preset_office: 'Office',
    preset_gaming: 'Gaming',
    preset_workstation: 'Workstation',
    cfg_cpu_idle: 'CPU idle (W)',
    cfg_cpu_tdp: 'CPU max TDP (W)',
    cfg_gpu_idle: 'GPU idle (W)',
    cfg_gpu_tdp: 'GPU max TDP (W)',
    cfg_base_watts: 'Board, RAM & SSD (W)',
    cfg_psu_eff: 'PSU efficiency (%)',
    cfg_monitors: 'Monitors (W)',
    cfg_peripherals: 'Peripherals (W)',
    cfg_gpu_manual: 'Manual GPU load % (empty = auto)',
    avg_today: 'Today avg',
    peak: 'Peak',
    session: 'Session',
    on: 'on',
    uptime: 'PC uptime',
    threads: 'threads',
    impact_very_high: 'Very High',
    impact_high: 'High',
    impact_moderate: 'Moderate',
    impact_low: 'Low',
    saved: 'Saved',
  },
  es: {
    tab_dashboard: 'Resumen',
    tab_history: 'Historial',
    tab_settings: 'Ajustes',
    kpi_watts: 'Potencia actual',
    kpi_cost_hr: 'Coste por hora',
    kpi_today: 'Hoy',
    kpi_month: 'Este mes',
    live_title: 'Consumo en tiempo real',
    live_note: 'Últimos 60 segundos (enchufe AC)',
    breakdown_title: 'Desglose',
    bd_base: 'Placa y RAM',
    bd_ext: 'Monitores y periféricos',
    bd_psu: 'Pérdida de fuente (PSU)',
    apps_title: 'Apps que más energía consumen (Tiempo real)',
    apps_note: 'Medido con deltas reales de CPU del sistema y RAM',
    col_app: 'Aplicación',
    col_cpu: 'CPU',
    col_ram: 'RAM',
    col_watts: 'Potencia est.',
    col_cost: 'Coste/h',
    col_impact: 'Impacto',
    apps_loading: 'Midiendo consumo por app...',
    tariff_title: 'Tarifa eléctrica y preferencias',
    cfg_language: 'Idioma',
    cfg_mode: 'Modo',
    save_tariff: 'Guardar ajustes',
    save_hw: 'Guardar hardware',
    hw_title: 'Perfil de hardware',
    btn_detect_hw: 'Autodetectar hardware',
    hw_detected: 'Hardware autodetectado',
    proj_title: 'Proyección de gasto',
    proj_note: 'Calculado con la potencia y tarifa actuales',
    hours_day: 'Horas/día',
    proj_day: 'Día',
    proj_month: 'Mes (30 d)',
    proj_year: 'Año (365 d)',
    proj_247: '24/7 todo el mes',
    hist_title: 'Últimos 14 días',
    hist_note: 'Registro local automático',
    btn_clear_hist: 'Borrar historial',
    col_date: 'Fecha',
    col_time: 'Tiempo',
    col_energy: 'Energía',
    col_avg: 'Media',
    col_peak: 'Pico',
    col_cost_total: 'Coste',
    cfg_currency: 'Moneda',
    cfg_fixed_rate: 'Tarifa fija (kWh)',
    cfg_punta: 'Punta (10-14, 18-22h)',
    cfg_llano: 'Llano (8-10, 14-18, 22-0h)',
    cfg_valle: 'Valle (0-8h + findes)',
    cfg_tray: 'Minimizar a la bandeja al cerrar',
    preset_laptop: 'Portátil',
    preset_office: 'Oficina',
    preset_gaming: 'Gaming',
    preset_workstation: 'Workstation',
    cfg_cpu_idle: 'CPU reposo (W)',
    cfg_cpu_tdp: 'CPU TDP máx. (W)',
    cfg_gpu_idle: 'GPU reposo (W)',
    cfg_gpu_tdp: 'GPU TDP máx. (W)',
    cfg_base_watts: 'Placa, RAM y SSD (W)',
    cfg_psu_eff: 'Eficiencia fuente (%)',
    cfg_monitors: 'Monitores (W)',
    cfg_peripherals: 'Periféricos (W)',
    cfg_gpu_manual: 'Carga GPU manual % (vacío = auto)',
    avg_today: 'Media hoy',
    peak: 'Pico',
    session: 'Sesión',
    on: 'encendido',
    uptime: 'PC encendido',
    threads: 'hilos',
    impact_very_high: 'Muy alto',
    impact_high: 'Alto',
    impact_moderate: 'Moderado',
    impact_low: 'Bajo',
    saved: 'Guardado',
  },
  ru: {
    tab_dashboard: 'Обзор',
    tab_history: 'История',
    tab_settings: 'Настройки',
    kpi_watts: 'Текущая мощность',
    kpi_cost_hr: 'Стоимость в час',
    kpi_today: 'Сегодня',
    kpi_month: 'За месяц',
    live_title: 'Потребление в реальном времени',
    live_note: 'Последние 60 секунд (от розетки)',
    breakdown_title: 'Детализация',
    bd_base: 'Плата и ОЗУ',
    bd_ext: 'Мониторы и периферия',
    bd_psu: 'Потери БП (PSU)',
    apps_title: 'Самые энергоёмкие приложения',
    apps_note: 'Реальные данные времени ЦП ОС и памяти ОЗУ',
    col_app: 'Приложение',
    col_cpu: 'ЦП',
    col_ram: 'ОЗУ',
    col_watts: 'Мощность',
    col_cost: 'Цена/ч',
    col_impact: 'Нагрузка',
    apps_loading: 'Измерение нагрузки приложений...',
    tariff_title: 'Тариф и настройки',
    cfg_language: 'Язык',
    cfg_mode: 'Режим',
    save_tariff: 'Сохранить настройки',
    save_hw: 'Сохранить железо',
    hw_title: 'Профиль оборудования',
    btn_detect_hw: 'Автоопределение',
    hw_detected: 'Оборудование определено',
    proj_title: 'Прогноз расходов',
    proj_note: 'Расчёт по текущей мощности и тарифу',
    hours_day: 'Часов/день',
    proj_day: 'День',
    proj_month: 'Месяц (30 д)',
    proj_year: 'Год (365 д)',
    proj_247: '24/7 весь месяц',
    hist_title: 'Последние 14 дней',
    hist_note: 'Автоматический локальный журнал',
    btn_clear_hist: 'Очистить историю',
    col_date: 'Дата',
    col_time: 'Время',
    col_energy: 'Энергия',
    col_avg: 'Среднее',
    col_peak: 'Пик',
    col_cost_total: 'Стоимость',
    cfg_currency: 'Валюта',
    cfg_fixed_rate: 'Фикс. тариф (кВт·ч)',
    cfg_punta: 'Пик (10-14, 18-22ч)',
    cfg_llano: 'Полупик (8-10, 14-18, 22-0ч)',
    cfg_valle: 'Ночь (0-8ч + вых.)',
    cfg_tray: 'Сворачивать в трей при закрытии',
    preset_laptop: 'Ноутбук',
    preset_office: 'Офис',
    preset_gaming: 'Игровой',
    preset_workstation: 'Рабочая станция',
    cfg_cpu_idle: 'ЦП простой (Вт)',
    cfg_cpu_tdp: 'ЦП макс. TDP (Вт)',
    cfg_gpu_idle: 'ГП простой (Вт)',
    cfg_gpu_tdp: 'ГП макс. TDP (Вт)',
    cfg_base_watts: 'Плата, ОЗУ и SSD (Вт)',
    cfg_psu_eff: 'КПД БП (%)',
    cfg_monitors: 'Мониторы (Вт)',
    cfg_peripherals: 'Периферия (Вт)',
    cfg_gpu_manual: 'Нагрузка ГП % (пусто = авто)',
    avg_today: 'Среднее',
    peak: 'Пик',
    session: 'Сессия',
    on: 'вкл.',
    uptime: 'Аптайм ПК',
    threads: 'потоков',
    impact_very_high: 'Очень высокая',
    impact_high: 'Высокая',
    impact_moderate: 'Средняя',
    impact_low: 'Низкая',
    saved: 'Сохранено',
  },
  zh: {
    tab_dashboard: '概览',
    tab_history: '历史记录',
    tab_settings: '设置',
    kpi_watts: '当前功耗',
    kpi_cost_hr: '每小时电费',
    kpi_today: '今日',
    kpi_month: '本月',
    live_title: '实时功耗',
    live_note: '最近 60 秒（交流电源）',
    breakdown_title: '功耗分布',
    bd_base: '主板与内存',
    bd_ext: '显示器与外设',
    bd_psu: '电源转换损耗',
    apps_title: '高耗能应用排行（实时）',
    apps_note: '基于操作系统真实 CPU 时间增量与内存占用测算',
    col_app: '应用程序',
    col_cpu: 'CPU',
    col_ram: '内存',
    col_watts: '估算功耗',
    col_cost: '每小时费用',
    col_impact: '能耗等级',
    apps_loading: '正在测量各应用能耗...',
    tariff_title: '电价与偏好设置',
    cfg_language: '语言',
    cfg_mode: '计费模式',
    save_tariff: '保存设置',
    save_hw: '保存硬件配置',
    hw_title: '硬件配置',
    btn_detect_hw: '自动检测硬件',
    hw_detected: '已自动检测硬件',
    proj_title: '费用预测',
    proj_note: '基于当前功耗和电价测算',
    hours_day: '每天小时数',
    proj_day: '每天',
    proj_month: '每月 (30天)',
    proj_year: '每年 (365天)',
    proj_247: '24/7 全月运行',
    hist_title: '最近 14 天',
    hist_note: '自动本地记录',
    btn_clear_hist: '清除历史',
    col_date: '日期',
    col_time: '时长',
    col_energy: '电量',
    col_avg: '均值',
    col_peak: '峰值',
    col_cost_total: '费用',
    cfg_currency: '货币',
    cfg_fixed_rate: '固定电价 (kWh)',
    cfg_punta: '峰时 (10-14, 18-22点)',
    cfg_llano: '平时 (8-10, 14-18, 22-0点)',
    cfg_valle: '谷时 (0-8点 + 周末)',
    cfg_tray: '关闭时最小化到托盘',
    preset_laptop: '笔记本',
    preset_office: '办公台式机',
    preset_gaming: '游戏主机',
    preset_workstation: '工作站',
    cfg_cpu_idle: 'CPU 待机 (W)',
    cfg_cpu_tdp: 'CPU 最大 TDP (W)',
    cfg_gpu_idle: 'GPU 待机 (W)',
    cfg_gpu_tdp: 'GPU 最大 TDP (W)',
    cfg_base_watts: '主板、内存与固态 (W)',
    cfg_psu_eff: '电源效率 (%)',
    cfg_monitors: '显示器 (W)',
    cfg_peripherals: '外设 (W)',
    cfg_gpu_manual: '手动 GPU 负载 % (留空=自动)',
    avg_today: '今日均值',
    peak: '峰值',
    session: '本次会话',
    on: '已运行',
    uptime: '开机时长',
    threads: '线程',
    impact_very_high: '极高',
    impact_high: '高',
    impact_moderate: '中等',
    impact_low: '低',
    saved: '已保存',
  },
};

function t(key) {
  return (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || key;
}

function applyLanguage(lang) {
  currentLang = I18N[lang] ? lang : 'en';
  document.documentElement.lang = currentLang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (k) el.textContent = t(k);
  });
}

function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map((v) => String(v).padStart(2, '0')).join(':');
}

function formatMoney(amount, symbol = '€', decimals = 2) {
  return `${Number(amount || 0).toFixed(decimals)} ${symbol}`;
}

function setupTabs() {
  const buttons = document.querySelectorAll('.tab-btn');
  const panels = document.querySelectorAll('.tab-panel');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      buttons.forEach((b) => b.classList.toggle('active', b === btn));
      panels.forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
      if (latestSnapshot) {
        if (target === 'dashboard') drawLiveChart();
        if (target === 'history') drawHistoryChart(latestSnapshot.recentDays);
      }
    });
  });
}

function drawLiveChart() {
  const canvas = document.getElementById('live-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0) return;

  canvas.width = rect.width * dpr;
  canvas.height = 210 * dpr;
  ctx.scale(dpr, dpr);

  const w = rect.width;
  const h = 210;
  const pad = { top: 12, right: 10, bottom: 22, left: 40 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  ctx.clearRect(0, 0, w, h);

  const values = wattsHistory.length > 0 ? wattsHistory : [0];
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const avgVal = values.reduce((a, b) => a + b, 0) / values.length;

  document.getElementById('chart-min').textContent = `Mín ${minVal.toFixed(0)} W`;
  document.getElementById('chart-avg').textContent = `Med ${avgVal.toFixed(0)} W`;
  document.getElementById('chart-max').textContent = `Máx ${maxVal.toFixed(0)} W`;

  const yMax = Math.max(50, Math.ceil((maxVal * 1.2) / 25) * 25);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillStyle = '#5d636e';
  ctx.font = '11px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif';
  ctx.lineWidth = 1;

  for (let i = 0; i <= 4; i++) {
    const y = pad.top + (plotH * i) / 4;
    const labelVal = Math.round(yMax * (1 - i / 4));
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(w - pad.right, y);
    ctx.stroke();
    ctx.fillText(`${labelVal}W`, 2, y + 4);
  }

  if (wattsHistory.length < 2) return;

  const stepX = plotW / (MAX_LIVE_POINTS - 1);
  const startOffset = MAX_LIVE_POINTS - wattsHistory.length;

  ctx.beginPath();
  wattsHistory.forEach((val, idx) => {
    const x = pad.left + (startOffset + idx) * stepX;
    const y = pad.top + plotH - (val / yMax) * plotH;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });

  ctx.strokeStyle = '#e4e7ec';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const lastX = pad.left + (startOffset + wattsHistory.length - 1) * stepX;
  const firstX = pad.left + startOffset * stepX;
  ctx.lineTo(lastX, pad.top + plotH);
  ctx.lineTo(firstX, pad.top + plotH);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
  grad.addColorStop(0, 'rgba(228, 231, 236, 0.12)');
  grad.addColorStop(1, 'rgba(228, 231, 236, 0.0)');
  ctx.fillStyle = grad;
  ctx.fill();
}

function drawHistoryChart(days) {
  const canvas = document.getElementById('history-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0) return;

  canvas.width = rect.width * dpr;
  canvas.height = 150 * dpr;
  ctx.scale(dpr, dpr);

  const w = rect.width;
  const h = 150;
  ctx.clearRect(0, 0, w, h);

  if (!days || days.length === 0) return;

  const pad = { top: 12, right: 12, bottom: 24, left: 12 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const maxCost = Math.max(0.05, ...days.map((d) => d.cost));

  const barSlot = plotW / days.length;
  const barW = Math.min(32, barSlot * 0.58);

  ctx.font = '11px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif';
  days.forEach((d, i) => {
    const barH = Math.max(2, (d.cost / maxCost) * plotH);
    const x = pad.left + i * barSlot + (barSlot - barW) / 2;
    const y = pad.top + plotH - barH;

    ctx.fillStyle = 'rgba(228, 231, 236, 0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, [3, 3, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#5d636e';
    const shortDate = d.date.slice(5);
    ctx.fillText(shortDate, x, h - 6);
  });
}

function populateSettingsForms(config) {
  const { tariff, hardware, preferences } = config;
  const lang = preferences.language || 'en';
  document.getElementById('cfg-language').value = lang;
  applyLanguage(lang);
  document.getElementById('cfg-tariff-mode').value = tariff.mode;
  document.getElementById('cfg-currency-symbol').value = tariff.currencySymbol || '€';
  document.getElementById('cfg-fixed-rate').value = tariff.fixedRate;
  document.getElementById('cfg-rate-punta').value = tariff.rates20TD.punta;
  document.getElementById('cfg-rate-llano').value = tariff.rates20TD.llano;
  document.getElementById('cfg-rate-valle').value = tariff.rates20TD.valle;
  document.getElementById('cfg-minimize-tray').checked = Boolean(preferences.minimizeToTray);

  document.getElementById('cfg-cpu-idle').value = hardware.cpuIdleWatts;
  document.getElementById('cfg-cpu-tdp').value = hardware.cpuTdpWatts;
  document.getElementById('cfg-gpu-idle').value = hardware.gpuIdleWatts;
  document.getElementById('cfg-gpu-tdp').value = hardware.gpuTdpWatts;
  document.getElementById('cfg-base-watts').value = hardware.baseSystemWatts;
  document.getElementById('cfg-psu-eff').value = Math.round((hardware.psuEfficiency || 0.85) * 100);
  document.getElementById('cfg-monitors-watts').value = hardware.monitorsWatts;
  document.getElementById('cfg-peripherals-watts').value = hardware.peripheralsWatts;
  document.getElementById('cfg-gpu-manual').value =
    hardware.gpuManualLoadPercent !== null && hardware.gpuManualLoadPercent !== undefined
      ? hardware.gpuManualLoadPercent
      : '';

  const hwBanner = document.getElementById('detected-hw-banner');
  if (hwBanner && hardware.detectedCpuName) {
    hwBanner.textContent = `${hardware.detectedCpuName} · ${hardware.detectedGpuName || 'GPU'} · ${hardware.detectedRamGB || '?'} GB RAM`;
  }

  document.getElementById('proj-hours-input').value = preferences.hoursPerDayForProjection || 8;
}

function renderSnapshot(snap) {
  latestSnapshot = snap;
  const sym = snap.config.tariff.currencySymbol || '€';

  if (!settingsPopulated) {
    populateSettingsForms(snap.config);
    settingsPopulated = true;
  }

  document.getElementById('cpu-model-label').textContent =
    `${snap.cpuModel} (${snap.cpuCores} ${t('threads')})`;

  const pill = document.getElementById('tariff-pill');
  pill.className = `tariff-status ${snap.tariff.periodKey}`;
  document.getElementById('tariff-period-text').textContent = snap.tariff.period;
  document.getElementById('tariff-rate-text').textContent =
    `${snap.tariff.rate.toFixed(3)} ${sym}/kWh`;

  // KPIs
  document.getElementById('kpi-watts').textContent = `${snap.power.totalWallWatts.toFixed(1)} W`;
  document.getElementById('kpi-watts-sub').textContent =
    `${t('avg_today')}: ${snap.today.avgWatts.toFixed(0)} W · ${t('peak')}: ${snap.today.peakWatts.toFixed(0)} W`;

  document.getElementById('kpi-cost-hour').textContent =
    `${snap.projections.costPerHour.toFixed(4)} ${sym}/h`;
  document.getElementById('kpi-session-sub').textContent =
    `${t('session')}: ${formatMoney(snap.session.cost, sym, 4)} (${formatDuration(snap.session.seconds)})`;

  document.getElementById('kpi-today-cost').textContent = formatMoney(snap.today.cost, sym, 3);
  document.getElementById('kpi-today-sub').textContent =
    `${snap.today.kwh.toFixed(3)} kWh · ${formatDuration(snap.today.secondsOn)} ${t('on')}`;

  document.getElementById('kpi-month-cost').textContent = formatMoney(snap.month.cost, sym, 2);
  document.getElementById('kpi-month-sub').textContent =
    `${snap.month.kwh.toFixed(2)} kWh · ${(snap.month.co2Grams / 1000).toFixed(2)} kg CO₂`;

  // Breakdown
  const totalW = Math.max(1, snap.power.totalWallWatts);
  const bd = snap.power.breakdown;
  const extW = bd.monitorsWatts + bd.peripheralsWatts;

  document.getElementById('uptime-badge').textContent =
    `${t('uptime')}: ${formatDuration(snap.sysStats.uptimeSeconds)}`;
  document.getElementById('cpu-load-text').textContent = `${snap.cpuLoadPercent}%`;
  document.getElementById('bd-cpu').textContent = `${bd.cpuWatts} W`;
  document.getElementById('bar-cpu').style.width = `${Math.min(100, (bd.cpuWatts / totalW) * 100)}%`;

  const srcLabel =
    snap.power.gpuSource === 'sensor'
      ? 'sensor'
      : snap.power.gpuSource === 'manual'
      ? 'manual'
      : 'est.';
  document.getElementById('gpu-load-text').textContent = `${snap.power.gpuLoadPercent}%`;
  document.getElementById('gpu-source-text').textContent = srcLabel;
  document.getElementById('bd-gpu').textContent = `${bd.gpuWatts} W`;
  document.getElementById('bar-gpu').style.width = `${Math.min(100, (bd.gpuWatts / totalW) * 100)}%`;

  document.getElementById('ram-text').textContent =
    `${snap.sysStats.usedMemGB}/${snap.sysStats.totalMemGB} GB`;
  document.getElementById('bd-base').textContent = `${bd.baseWatts} W`;
  document.getElementById('bar-base').style.width = `${Math.min(100, (bd.baseWatts / totalW) * 100)}%`;

  document.getElementById('bd-ext').textContent = `${extW.toFixed(1)} W`;
  document.getElementById('bar-ext').style.width = `${Math.min(100, (extW / totalW) * 100)}%`;
  document.getElementById('bd-psu').textContent = `${bd.psuLossWatts} W`;

  // Live chart
  wattsHistory.push(snap.power.totalWallWatts);
  if (wattsHistory.length > MAX_LIVE_POINTS) wattsHistory.shift();
  if (document.getElementById('tab-dashboard').classList.contains('active')) {
    drawLiveChart();
  }

  // Top Energy-Consuming Apps
  const appsTbody = document.getElementById('apps-table-body');
  if (appsTbody && Array.isArray(snap.topApps) && snap.topApps.length > 0) {
    const rate = snap.tariff.rate || 0;
    appsTbody.innerHTML = snap.topApps
      .map((app) => {
        const costHr = (app.watts / 1000) * rate;
        const ramStr = app.memMB >= 1024 ? `${(app.memMB / 1024).toFixed(2)} GB` : `${app.memMB} MB`;
        const instStr = app.instances > 1 ? ` <span class="muted">(${app.instances})</span>` : '';
        const impLabel = t(`impact_${app.impact}`);
        return `
          <tr>
            <td><strong>${app.name}</strong>${instStr}</td>
            <td>${app.cpuPercent.toFixed(1)}%</td>
            <td>${ramStr}</td>
            <td>${app.watts.toFixed(1)} W</td>
            <td>${costHr.toFixed(4)} ${sym}/h</td>
            <td class="num"><span class="uptime-tag">${impLabel}</span></td>
          </tr>`;
      })
      .join('');
  }

  // Projections
  document.querySelectorAll('.proj-hours-lbl').forEach((el) => {
    el.textContent = snap.projections.hoursPerDay;
  });
  document.getElementById('proj-day').textContent = formatMoney(snap.projections.projectedDailyCost, sym, 3);
  document.getElementById('proj-month').textContent = formatMoney(snap.projections.projectedMonthlyCost, sym, 2);
  document.getElementById('proj-year').textContent = formatMoney(snap.projections.projectedYearlyCost, sym, 2);
  document.getElementById('proj-always-on').textContent = formatMoney(snap.projections.alwaysOnMonthlyCost, sym, 2);

  // History table
  const tbody = document.getElementById('history-table-body');
  if (snap.recentDays.length > 0) {
    tbody.innerHTML = [...snap.recentDays]
      .reverse()
      .map(
        (d) => `
      <tr>
        <td>${d.date}</td>
        <td>${formatDuration(d.secondsOn)}</td>
        <td>${d.kwh.toFixed(3)} kWh</td>
        <td>${d.avgWatts.toFixed(0)} W</td>
        <td>${d.peakWatts.toFixed(0)} W</td>
        <td class="num"><strong>${formatMoney(d.cost, sym, 3)}</strong></td>
      </tr>`
      )
      .join('');
  } else {
    tbody.innerHTML = '<tr><td colspan="6" class="empty">Aún no hay datos registrados.</td></tr>';
  }

  if (document.getElementById('tab-history').classList.contains('active')) {
    drawHistoryChart(snap.recentDays);
  }
}

function flashSaved(id, text = 'Guardado') {
  const el = document.getElementById(id);
  el.textContent = text;
  setTimeout(() => {
    el.textContent = '';
  }, 2200);
}

function bindEvents() {
  document.getElementById('cfg-language').addEventListener('change', async (e) => {
    const lang = e.target.value;
    applyLanguage(lang);
    await window.energexAPI.updateConfig({ preferences: { language: lang } });
    if (latestSnapshot) renderSnapshot(latestSnapshot);
  });

  document.getElementById('proj-hours-input').addEventListener('change', async (e) => {
    const val = Math.max(0.5, Math.min(24, Number(e.target.value) || 8));
    await window.energexAPI.updateConfig({
      preferences: { hoursPerDayForProjection: val },
    });
  });

  document.getElementById('tariff-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await window.energexAPI.updateConfig({
      tariff: {
        mode: document.getElementById('cfg-tariff-mode').value,
        currencySymbol: document.getElementById('cfg-currency-symbol').value.trim() || '€',
        fixedRate: Number(document.getElementById('cfg-fixed-rate').value) || 0,
        rates20TD: {
          punta: Number(document.getElementById('cfg-rate-punta').value) || 0,
          llano: Number(document.getElementById('cfg-rate-llano').value) || 0,
          valle: Number(document.getElementById('cfg-rate-valle').value) || 0,
        },
      },
      preferences: {
        minimizeToTray: document.getElementById('cfg-minimize-tray').checked,
        language: document.getElementById('cfg-language').value,
      },
    });
    flashSaved('save-tariff-msg', t('saved'));
  });

  document.getElementById('hardware-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const manualRaw = document.getElementById('cfg-gpu-manual').value.trim();
    await window.energexAPI.updateConfig({
      hardware: {
        cpuIdleWatts: Number(document.getElementById('cfg-cpu-idle').value) || 10,
        cpuTdpWatts: Number(document.getElementById('cfg-cpu-tdp').value) || 65,
        gpuIdleWatts: Number(document.getElementById('cfg-gpu-idle').value) || 0,
        gpuTdpWatts: Number(document.getElementById('cfg-gpu-tdp').value) || 0,
        baseSystemWatts: Number(document.getElementById('cfg-base-watts').value) || 20,
        psuEfficiency: Math.max(0.5, Math.min(1, (Number(document.getElementById('cfg-psu-eff').value) || 85) / 100)),
        monitorsWatts: Number(document.getElementById('cfg-monitors-watts').value) || 0,
        peripheralsWatts: Number(document.getElementById('cfg-peripherals-watts').value) || 0,
        gpuManualLoadPercent: manualRaw === '' ? null : Math.max(0, Math.min(100, Number(manualRaw))),
      },
    });
    flashSaved('save-hw-msg', 'Perfil guardado');
  });

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const updated = await window.energexAPI.applyHardwarePreset(btn.dataset.preset);
      populateSettingsForms(updated);
      flashSaved('save-hw-msg', t('saved'));
    });
  });

  document.getElementById('btn-detect-hw').addEventListener('click', async () => {
    const updated = await window.energexAPI.detectHardware();
    populateSettingsForms(updated);
    flashSaved('save-hw-msg', t('hw_detected'));
  });

  document.getElementById('btn-reset-history').addEventListener('click', async () => {
    if (confirm('¿Seguro que quieres borrar todo el historial acumulado?')) {
      await window.energexAPI.resetHistory();
    }
  });

  window.addEventListener('resize', () => {
    if (latestSnapshot) {
      drawLiveChart();
      drawHistoryChart(latestSnapshot.recentDays);
    }
  });
}

async function init() {
  setupTabs();
  bindEvents();
  const initial = await window.energexAPI.getInitialState();
  renderSnapshot(initial.snapshot);
  window.energexAPI.onTelemetryTick(renderSnapshot);
}

init();
