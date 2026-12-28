/* Исходные данные отчёта. Менять цифры только здесь. */
const DATA = {
  months: [
    { id: 'june', name: 'Июнь', contacts: 92, hot: 9 },
    { id: 'july', name: 'Июль', contacts: 127, hot: 14 },
    { id: 'august', name: 'Август', contacts: 176, hot: 18 },
  ],
  launch: { avg: 420, peak: 690, hotPeak: 86 },
  evening: { share: 0.64, from: 18.5, to: 22.5 },
  outsource: { staff: 12, onShift: 9.2, shiftsPerWeek: 6, activeHours: 6.2 },
  own: { hoursPerDay: 48, hoursPerShift: 7, shiftsPerWeek: 5, daysPerWeek: 7 },
  funnel: {
    warm: { base: '100 тёплых контактов', steps: [100, 64, 18, 7] },
    hot: { base: '100 горячих заявок', steps: [100, 82, 61, 43] },
  },
  funnelSteps: ['Обратились', 'Начали диалог', 'Оформили заказ или внесли деньги', 'Полностью оплатили за 14 дней'],
};
