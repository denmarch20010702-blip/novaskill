/* Содержание всплывающих графиков: данные отчёта и расчёты из calc.js */
const STATE = { month: 2, funnel: 'warm' };
const PEEKS = (() => {
  const { months, launch, outsource: out, own, evening } = DATA;
  const r1 = n => Math.round(n * 10) / 10;
  const byMonth = get => months.map(m => [m.name, get(m)]);
  const inShift = m => Math.ceil(CALC.hoursFor(m.contacts) / own.hoursPerShift);
  const eveningNeed = contacts => CALC.shift(CALC.hoursFor(contacts), 1).eveNeed;
  const eveCount = Math.round(months[2].contacts * evening.share);
  const day = r1(CALC.perShift), eve = r1(CALC.eveningNeed);
  const cover = n => ({
    kind: 'bars', title: `Штат ${n} человек`,
    rows: [['Выходит в день', r1(CALC.present(n)), r1(CALC.present(n)) >= eve ? 'good' : r1(CALC.present(n)) >= day ? '' : 'bad'], ['Нужно на день', day, 'dim'], ['Нужно на вечер', eve, 'dim']],
    note: r1(CALC.present(n)) >= eve ? 'Закрыты и день, и вечерний пик.' : r1(CALC.present(n)) >= day ? 'День закрыт, на вечер людей не хватает.' : 'Не хватает уже на средний день.',
  });
  return {
    touch: { kind: 'bars', title: 'Когда клиент получает ответ', unit: '%', rows: [['За 15 минут', 6, 'good'], ['За 3 рабочих часа', 34], ['Позже или без ответа', 66, 'bad']], note: 'Две трети клиентов не получают ответ за 3 рабочих часа. Расчёт: 100 − 34.' },
    evening: { kind: 'ring', title: 'Доля вечера', value: 64, note: `${eveCount} из ${months[2].contacts} контактов августа приходят за 4 часа.` },
    growth: { kind: 'cols', tone: 'warm', title: 'Контактов в день', rows: byMonth(m => m.contacts), on: 2, note: 'С 92 до 176 контактов за два месяца.' },
    kpi0: () => ({ kind: 'cols', tone: 'warm', title: 'Контактов в день', rows: byMonth(m => m.contacts), on: STATE.month, note: 'Поток растёт каждый месяц.' }),
    kpi1: () => ({ kind: 'cols', tone: 'hot', title: 'Горячих заявок в день', rows: byMonth(m => m.hot), on: STATE.month, note: 'С июня по август заявок стало вдвое больше.' }),
    kpi2: () => ({ kind: 'cols', title: 'Контактов на горячую заявку', rows: byMonth(m => r1(m.contacts / m.hot)), on: STATE.month, note: 'Чем меньше, тем лучше. Лучший месяц – июль.' }),
    kpi3: () => ({ kind: 'cols', title: 'Часов работы в день', rows: byMonth(m => Math.round(CALC.hoursFor(m.contacts))), on: STATE.month, note: 'Объём работы растёт вместе с потоком.' }),
    month: el => ({ kind: 'cols', title: 'Нужно менеджеров на дневной объём', rows: byMonth(inShift), on: +el.dataset.m, note: `${months[+el.dataset.m].name}: ${Math.round(CALC.hoursFor(months[+el.dataset.m].contacts))} ч работы ÷ 7 ч на человека.` }),
    hotPath: el => {
      const m = months[+el.dataset.m], [, talk, order, paid] = DATA.funnel.hot.steps.map(p => Math.round(m.hot * p / 100));
      return { kind: 'bars', title: `${m.name}: путь горячих заявок до оплаты`, rows: [['Заявок в день', m.hot, 'bad'], ['Начали диалог', talk, 'bad'], ['Заказ или деньги', order, 'bad'], ['Полная оплата', paid, 'good']], note: 'Воронка периода: из 100 заявок 82 диалога, 61 заказ, 43 полные оплаты.' };
    },
    launchAvg: { kind: 'bars', title: 'Запуск против обычного дня', rows: [['Август', 176, 'dim'], ['Запуск', launch.avg], ['Пик', launch.peak, 'dim']], note: 'Средний день запуска больше обычного в 2,4 раза.' },
    launchPeak: { kind: 'bars', title: 'Нужно менеджеров вечером', rows: [['Обычный день', eveningNeed(months[2].contacts), 'dim'], ['Запуск', eveningNeed(launch.avg), 'dim'], ['Пик запуска', eveningNeed(launch.peak), 'bad']], note: `Сейчас у подрядчика в смене ${FX.fmt(out.onShift, 1)} менеджера.` },
    launchHot: { kind: 'bars', title: 'Горячих заявок в день', rows: [['Август', 18, 'dim'], ['Пик', launch.hotPeak, 'bad']], note: 'В пике заявок больше в 4,8 раза.' },
    in15: { kind: 'dots', title: '6 из 100 клиентов', value: 6, tone: 'good', note: 'Получают ответ за 15 минут.' },
    in3h: { kind: 'dots', title: '34 из 100 клиентов', value: 34, note: 'Получают ответ за 3 рабочих часа, включая быстрые 15 минут.' },
    later: { kind: 'dots', title: '66 из 100 клиентов', value: 66, tone: 'bad', note: 'Ждут дольше 3 рабочих часов или остаются без ответа. Расчёт: 100 − 34.' },
    bot: { kind: 'dots', title: '65 из 100 сообщений', value: 65, note: 'Сначала получают только автоматический ответ.' },
    stage: el => {
      const i = +el.dataset.i, w = DATA.funnel.warm.steps[i], h = DATA.funnel.hot.steps[i];
      return { kind: 'bars', title: DATA.funnelSteps[i], max: 100, rows: [['Тёплые контакты', w, 'warm'], ['Горячие заявки', h, 'bad']], note: i ? `Из 100. Горячие доходят в ${FX.fmt(h / w, 1)} раза чаще.` : 'Обе воронки считаются от 100 обращений.' };
    },
    outStaff: { kind: 'bars', title: 'Штат и смена', rows: [['В штате', out.staff], ['Выходит в день', out.onShift]], note: 'В среднем на смену выходит 77% штата.' },
    outShift: { kind: 'bars', title: 'Людей в смене', rows: [['Есть сейчас', out.onShift, 'good'], ['Нужно на день', day, 'dim'], ['Нужно на вечер', eve, 'dim']], note: 'Людей достаточно, если вечером они на месте.' },
    outCalls: { kind: 'bars', title: 'Попыток звонка на человека', rows: [['За день', 96, 'dim'], ['За час активности', Math.round(96 / out.activeHours)]], note: '96 попыток ÷ 6,2 ч активности.' },
    outMsgs: { kind: 'bars', title: 'Сообщений на человека', rows: [['За день', 118, 'dim'], ['За час активности', Math.round(118 / out.activeHours)]], note: '118 сообщений ÷ 6,2 ч активности.' },
    outPhone: { kind: 'ring', title: 'Телефон в рабочем дне', value: 34, note: '128 минут – это 34% от 6,2 ч активности.' },
    outActive: { kind: 'bars', title: 'Часы команды в день', unit: ' ч', rows: [['Активность', 57, 'good'], ['Потребность', 48, 'dim']], note: '9,2 человека × 6,2 ч = 57 ч.' },
    need: { kind: 'bars', title: 'Часы смены', unit: ' ч', rows: [['Нужно', 48, 'dim'], ['6 человек', 42, 'bad'], ['7 человек', 49, 'good']], note: 'Шести менеджерам не хватает 6 часов.' },
    base: { kind: 'bars', title: 'Смен в неделю', rows: [['Нужно', 49, 'dim'], ['9 человек', 45, 'bad'], ['10 человек', 50, 'good']], note: '7 в смене × 7 дней = 49 смен.' },
    full: { kind: 'cols', title: 'Выходит в день', rows: [10, 11, 12].map(n => [`Штат ${n}`, r1(CALC.present(n))]), on: 2, note: `Вечером нужно ${FX.fmt(eve, 1)} человека: хватает только при 12.` },
    absence: { kind: 'bars', title: 'Выход подрядчика на смену', rows: [['По графику', r1(CALC.planned), 'dim'], ['Фактически', out.onShift]], note: '12 человек × 6 смен ÷ 7 дней = 10,3.' },
    eveNeed: { kind: 'bars', title: 'Человек одновременно', rows: [['В среднем за день', day, 'dim'], ['Вечером', eve, 'blue']], note: '30,7 ч работы за 4 часа.' },
    cover: el => cover(+el.dataset.n),
    cover12: () => cover(12),
  };
})();
