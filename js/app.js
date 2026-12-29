/* Отрисовка и интерактив */
{
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const { fmt, tween, grow } = FX;
  const icon = (id, cls = 'ico') => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
  const press = (group, active) => group.forEach(b => b.setAttribute('aria-pressed', b === active));

  /* 2. Период */
  const { months } = DATA;
  const kpis = [
    { icon: 'users', label: 'новых тёплых контактов в день', get: m => m.contacts, d: 0 },
    { icon: 'flame', label: 'горячих заявок в день', get: m => m.hot, d: 0 },
    { icon: 'ratio', label: 'контакта на одну горячую заявку', get: m => m.contacts / m.hot, d: 1 },
    { icon: 'clock', label: 'часов работы в день', get: m => CALC.hoursFor(m.contacts), d: 0 },
  ];
  $('#period').innerHTML = months.map((m, i) => `<button type="button" data-m="${i}">${m.name}</button>`).join('');
  $('#kpis').innerHTML = kpis.map((k, n) => `<div class="card" data-tile data-peek="kpi${n}">${icon(k.icon)}<b></b><p>${k.label}</p><small></small></div>`).join('');
  /* Стеклянные колбы: полная высота – максимум периода с запасом 12% */
  const drawTubes = (id, key, peek) => {
    const max = Math.max(...months.map(m => m[key]));
    $(id).innerHTML = months.map((m, i) =>
      `<button type="button" data-m="${i}" data-peek="${peek}" aria-label="${m.name}: ${m[key]}"><b>${m[key]}</b><span class="tube"><i class="fill" style="--h:${m[key] / max * 88}%"></i></span><span>${m.name}</span></button>`).join('');
  };
  drawTubes('#barsContacts', 'contacts', 'month');
  drawTubes('#barsHot', 'hot', 'hotPath');

  const shown = kpis.map(() => 0);
  const setMonth = i => {
    const m = months[i], prev = months[i - 1];
    STATE.month = i;
    $$('[data-m]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === i));
    $$('#kpis .card').forEach((card, n) => {
      const k = kpis[n], value = k.get(m);
      grow(card.querySelector('b'), shown[n], value, k.d);
      shown[n] = value;
      let text = 'начало наблюдения';
      if (prev) {
        const diff = k.d ? value - k.get(prev) : (value / k.get(prev) - 1) * 100;
        text = `${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff), k.d)}${k.d ? '' : '%'} к ${['', 'июню', 'июлю'][i]}`;
      }
      card.querySelector('small').textContent = text;
    });
  };
  $$('[data-m]').forEach(b => b.addEventListener('click', () => setMonth(+b.dataset.m)));
  setMonth(2);

  /* 4. Воронка: толщина потока равна доле дошедших до шага */
  const notes = {
    warm: 'Главная потеря – между диалогом и заказом: из 64 начавших диалог деньги вносят 18. До полной оплаты доходят 7 из 100.',
    hot: 'Из 100 горячих заявок полностью оплачивают 43. При этом 18 даже не начинают диалог: здесь быстрый ответ особенно важен.',
  };
  const box = $('#funnelBars'), flow = $('#funnelFlow');
  box.insertAdjacentHTML('beforeend', DATA.funnelSteps.map((name, i) =>
    `<div class="step" data-i="${i}" data-peek="stage"><b></b><span>${name}</span><small></small></div>`).join(''));
  flow.innerHTML = `<defs><linearGradient id="fw"><stop stop-color="#cf6a16"/><stop offset="1" stop-color="#f3ad58"/></linearGradient><linearGradient id="fh"><stop stop-color="#8f231b"/><stop offset="1" stop-color="#e0604f"/></linearGradient></defs>
    <path class="lost"/><path class="body"/><path class="shine"/>`;
  let now = [100, 100, 100, 100];
  const drawFlow = () => {
    const tall = innerWidth < 720, W = flow.clientWidth, H = flow.clientHeight;
    const len = tall ? H : W, wide = (tall ? W : H) / 2 - 6, part = len / 4;
    const pt = (a, c) => tall ? `${(wide + 6 + c).toFixed(1)} ${a.toFixed(1)}` : `${a.toFixed(1)} ${(wide + 6 + c).toFixed(1)}`;
    // Контур: плоские участки в середине ячеек и плавные переходы между ними
    const outline = (v, k) => {
      const half = v.map(x => x / 100 * wide * k), hold = part * .2;
      const side = sign => {
        let d = '';
        for (let i = 0; i < 4; i++) {
          const mid = part * (i + .5), a = i ? mid - hold : 0, b = i < 3 ? mid + hold : len;
          if (i) { const from = part * (i - .5) + hold, m = (from + a) / 2; d += `C${pt(m, sign * half[i - 1])} ${pt(m, sign * half[i])} ${pt(a, sign * half[i])}`; }
          d += `L${pt(b, sign * half[i])}`;
        }
        return d;
      };
      const back = [];
      for (let i = 3; i >= 0; i--) {
        const mid = part * (i + .5), a = i ? mid - hold : 0;
        back.push(`L${pt(a, half[i])}`);
        if (i) { const to = part * (i - .5) + hold, m = (a + to) / 2; back.push(`C${pt(m, half[i])} ${pt(m, half[i - 1])} ${pt(to, half[i - 1])}`); }
      }
      return `M${pt(0, -half[0])}${side(-1)}L${pt(len, half[3])}${back.join('')}Z`;
    };
    flow.setAttribute('viewBox', `0 0 ${W} ${H}`);
    flow.querySelector('.lost').setAttribute('d', outline([100, 100, 100, 100], 1));
    flow.querySelector('.body').setAttribute('d', outline(now, 1));
    flow.querySelector('.shine').setAttribute('d', outline(now, .34));
  };
  const setFunnel = key => {
    const { steps } = DATA.funnel[key], start = now.slice();
    STATE.funnel = key;
    press($$('[data-f]'), $(`[data-f=${key}]`));
    box.classList.toggle('hot', key === 'hot');
    tween(flow, 0, 1, t => { now = start.map((v, i) => v + (steps[i] - v) * t); drawFlow(); });
    $$('.step').forEach((cell, i) => {
      grow(cell.querySelector('b'), start[i], steps[i]);
      cell.querySelector('small').textContent = i ? `${fmt(steps[i] / steps[i - 1] * 100)}% от прошлого шага` : DATA.funnel[key].base.replace('100 ', '');
    });
    $('#funnelText').textContent = notes[key];
  };
  $$('[data-f]').forEach(b => b.addEventListener('click', () => setFunnel(b.dataset.f)));
  setFunnel('warm');
  new ResizeObserver(drawFlow).observe(flow);

  /* 5. Сценарий смены */
  const slider = $('#managers');
  const names = { deficit: 'Дефицит', balance: 'Баланс', reserve: 'Резерв' };
  const flows = { august: months[2].contacts, launch: DATA.launch.avg, peak: DATA.launch.peak };
  let load24 = 'august';
  $('#people').innerHTML = Array.from({ length: +slider.max }, (_, i) => `<i data-n="${i + 1}"></i>`).join('');
  const people = $$('#people i');
  const setShift = () => {
    const n = +slider.value, hours = CALC.hoursFor(flows[load24]);
    const { load, status, dayNeed, eveNeed } = CALC.shift(hours, n);
    const { hoursPerShift: max } = DATA.own, min = DATA.outsource.activeHours;
    slider.style.setProperty('--p', `${(n - slider.min) / (slider.max - slider.min) * 100}%`);
    slider.setAttribute('aria-valuetext', `${n}, ${names[status].toLowerCase()}`);
    $('#managersOut').textContent = n;
    $('#minus').disabled = n <= +slider.min;
    $('#plus').disabled = n >= +slider.max;
    $('#sim').className = `panel sim ${status}`;
    people.forEach((p, i) => { p.classList.toggle('in', i < n); p.style.setProperty('--lvl', `${Math.min(load / max, 1) * 100}%`); });
    $('#load').textContent = `${fmt(load, 1)} ч`;
    $('#status').textContent = names[status];
    // Три равные зоны шкалы: до 6,2 ч, 6,2–7 ч, от 7 ч
    const pos = load < min ? load / min : load <= max ? 1 + (load - min) / (max - min) : 2 + Math.min((load - max) / max, .96);
    $('#pin').style.left = `${pos / 3 * 100}%`;
    const base = `${fmt(hours)} ч работы ÷ ${n} = ${fmt(load, 1)} ч. `;
    $('#explain').textContent = base + {
      deficit: `Это выше нормы 7 ч. Не хватает менеджеров: ${dayNeed - n} на дневной объём, ${eveNeed - n} на вечерний пик.`,
      balance: `Дневной объём закрыт, но вечером нужно ${eveNeed} человек одновременно. Не хватает ${eveNeed - n}.`,
      reserve: `Дневной объём закрыт. Вечером нужно ${eveNeed} человек, смена справится, если все работают в эти часы.${load24 === 'august' ? '' : ` Из них ${CALC.ownShift} своих и ${eveNeed - CALC.ownShift} от подрядчика.`}`,
    }[status];
  };
  $('#people').addEventListener('click', e => { const n = e.target.dataset.n; if (n) { slider.value = Math.max(n, slider.min); setShift(); } });
  const step = d => { slider.value = +slider.value + d; setShift(); };
  slider.addEventListener('input', setShift);
  $('#minus').addEventListener('click', () => step(-1));
  $('#plus').addEventListener('click', () => step(1));
  const setFlow = key => { load24 = key; press($$('[data-l]'), $(`[data-l=${key}]`)); setShift(); };
  $$('[data-l]').forEach(b => b.addEventListener('click', () => setFlow(b.dataset.l)));
  setFlow('august');

  /* 6. Покрытие штатом: сравниваем с точностью до 0,1 человека */
  const tenth = x => Math.round(x * 10);
  const mark = ok => ok ? '<td class="yes">✓ да</td>' : '<td class="no">✕ нет</td>';
  $('#cover').innerHTML = [CALC.base, CALC.base + 1, CALC.full].map(n => {
    const p = CALC.present(n);
    return `<tr data-peek="cover" data-n="${n}"><td>${n}</td><td>${fmt(p, 1)}</td>${mark(tenth(p) >= tenth(CALC.perShift))}${mark(tenth(p) >= tenth(CALC.eveningNeed))}</tr>`;
  }).join('');

  /* 7. Этапы перехода: чья команда ведёт каждый поток */
  const PLAN = [['own', 'out', 'out'], ['own', 'own', 'out'], ['own', 'own', 'both']];
  const who = { own: 'Свои', out: 'Подрядчик', both: 'Вместе' };
  const setStep = n => {
    $$('[data-step]').forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    $('#stepText').textContent = $$('[data-step]')[n].querySelector('span span').textContent;
    $$('.lane').forEach((lane, i) => { lane.dataset.who = PLAN[n][i]; lane.querySelector('b').textContent = who[PLAN[n][i]]; });
  };
  $$('[data-step]').forEach((b, i) => b.addEventListener('click', () => setStep(i)));
  setStep(0);

  /* Окно рекомендации */
  const modal = $('#modal'), copy = $('#copy');
  $$('[data-open]').forEach(b => b.addEventListener('click', () => { copy.textContent = 'Скопировать вывод'; modal.showModal(); }));
  $('#close').addEventListener('click', () => modal.close());
  $('#toStaff').addEventListener('click', () => modal.close());
  modal.addEventListener('click', e => {
    if (e.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
  });
  copy.addEventListener('click', async () => {
    const text = [$('#modalTitle').textContent, ...$$('.modal-list p').map(p => p.textContent.trim())].join('\n');
    try { await navigator.clipboard.writeText(text); copy.textContent = 'Скопировано'; }
    catch { copy.textContent = 'Не удалось скопировать'; }
  });

  /* Активный раздел в шапке */
  const links = $$('.top nav a');
  const spy = new IntersectionObserver(items => items.forEach(({ isIntersecting, target }) => {
    if (isIntersecting) links.forEach(a => a.classList.toggle('on', a.hash === `#${target.id}`));
  }), { rootMargin: '-40% 0px -55% 0px' });
  $$('main > section').forEach(s => spy.observe(s));
}
