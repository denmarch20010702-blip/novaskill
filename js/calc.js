/* Чистые формулы: без обращения к странице. */
const CALC = (() => {
  const { own, outsource, evening, months } = DATA;
  const august = months[2];

  // Часы работы в день. 48 ч – поток августа, остальные месяцы считаются от него.
  const hoursFor = contacts => own.hoursPerDay * contacts / august.contacts;

  // Сколько человек нужно одновременно вечером, если работа распределена как контакты.
  const eveningPeople = hours => hours * evening.share / (evening.to - evening.from);

  // Нагрузка и статус смены.
  const shift = (hours, managers) => {
    const load = hours / managers;
    const status = load > own.hoursPerShift ? 'deficit' : load >= outsource.activeHours ? 'balance' : 'reserve';
    return { load, status, dayNeed: Math.ceil(hours / own.hoursPerShift), eveNeed: Math.ceil(eveningPeople(hours)) };
  };

  // Штат по графику 5/2.
  const perShift = own.hoursPerDay / own.hoursPerShift;                                  // 6,86
  const minShift = Math.ceil(perShift);                                                  // 7
  const baseExact = minShift * own.daysPerWeek / own.shiftsPerWeek;                      // 9,8
  const base = Math.ceil(baseExact);                                                     // 10
  const planned = outsource.staff * outsource.shiftsPerWeek / own.daysPerWeek;           // 10,3
  const absence = 1 - outsource.onShift / planned;                                       // 10,6%
  const eveningNeed = eveningPeople(own.hoursPerDay);                                    // 7,68
  const fullExact = eveningNeed * own.daysPerWeek / own.shiftsPerWeek / (1 - absence);   // 12,02
  const full = Math.round(fullExact);                                                    // 12
  const reserve = full / base - 1;                                                       // 20%
  const present = staff => staff * own.shiftsPerWeek / own.daysPerWeek * (1 - absence);

  const ownShift = Math.round(present(full));                                            // 8 своих в смене

  return { ownShift, hoursFor, shift, perShift, minShift, baseExact, base, planned, absence, eveningNeed, fullExact, full, reserve, present };
})();
