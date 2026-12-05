/**
 * Spanish 2.0TD electricity tariff & fixed tariff calculator.
 */

const DEFAULT_TARIFF_CONFIG = {
  mode: '2.0TD', // '2.0TD' | 'fixed'
  currency: 'EUR',
  currencySymbol: '€',
  fixedRate: 0.15, // €/kWh
  rates20TD: {
    punta: 0.24, // 10-14h, 18-22h weekdays
    llano: 0.16, // 08-10h, 14-18h, 22-00h weekdays
    valle: 0.09, // 00-08h weekdays + all day weekends
  },
};

/**
 * Returns the active tariff period and €/kWh rate for a given Date.
 * @param {Date} date
 * @param {object} config
 * @returns {{ period: string, periodKey: string, rate: number, nextChangeHour: number|null }}
 */
function getActiveTariff(date = new Date(), config = DEFAULT_TARIFF_CONFIG) {
  const merged = {
    ...DEFAULT_TARIFF_CONFIG,
    ...config,
    rates20TD: {
      ...DEFAULT_TARIFF_CONFIG.rates20TD,
      ...(config && config.rates20TD ? config.rates20TD : {}),
    },
  };

  if (merged.mode === 'fixed') {
    return {
      period: 'Tarifa Fija',
      periodKey: 'fixed',
      rate: Number(merged.fixedRate) || 0,
      nextChangeHour: null,
    };
  }

  const day = date.getDay(); // 0 = Sunday, 6 = Saturday
  const hour = date.getHours();

  // Weekends are always Valle in Spain 2.0TD
  if (day === 0 || day === 6) {
    return {
      period: 'Valle (Fin de semana)',
      periodKey: 'valle',
      rate: Number(merged.rates20TD.valle) || 0,
      nextChangeHour: null,
    };
  }

  // Weekday schedule
  if (hour >= 0 && hour < 8) {
    return {
      period: 'Valle (P3)',
      periodKey: 'valle',
      rate: Number(merged.rates20TD.valle) || 0,
      nextChangeHour: 8,
    };
  }

  if ((hour >= 10 && hour < 14) || (hour >= 18 && hour < 22)) {
    return {
      period: 'Punta (P1)',
      periodKey: 'punta',
      rate: Number(merged.rates20TD.punta) || 0,
      nextChangeHour: hour < 14 ? 14 : 22,
    };
  }

  // 08-10, 14-18, 22-24
  let nextChangeHour = 24;
  if (hour < 10) nextChangeHour = 10;
  else if (hour < 18) nextChangeHour = 18;

  return {
    period: 'Llano (P2)',
    periodKey: 'llano',
    rate: Number(merged.rates20TD.llano) || 0,
    nextChangeHour,
  };
}

module.exports = {
  DEFAULT_TARIFF_CONFIG,
  getActiveTariff,
};
