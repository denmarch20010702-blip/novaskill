/* Стеклянные часы суток: стрелка задаёт время контакта, красная дуга показывает ожидание ответа */
{
  const { fmt } = FX, { share, from, to } = DATA.evening, day = DATA.months[2].contacts;
  const WAIT = 8 + 40 / 60;                                   // медиана первого касания, ч
  const rate = { eve: day * share / (to - from), rest: day * (1 - share) / (24 - to + from) };
  const dial = document.querySelector('#dial'), out = document.querySelector('#dialOut');
  const point = (h, r) => { const a = h / 24 * 2 * Math.PI - Math.PI / 2; return [200 + Math.cos(a) * r, 200 + Math.sin(a) * r].map(n => n.toFixed(2)); };
  const arc = (a, b, r) => `M${point(a, r)}A${r} ${r} 0 ${b - a > 12 ? 1 : 0} 1 ${point(b, r)}`;
  const isEve = h => h >= from && h < to;
  const time = h => { const m = Math.round((h + 48) % 24 * 60) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  const ticks = Array.from({ length: 48 }, (_, i) => { const h = i / 2, e = isEve(h), len = (e ? 1 : rate.rest / rate.eve) * 36; return `<path class="${e ? 'eve' : ''}" data-h="${h}" d="M${point(h + .25, 150)}L${point(h + .25, 150 + len)}"/>`; }).join('');
  dial.innerHTML = `<defs>
      <radialGradient id="dg" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".6" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#8a6042" stop-opacity=".2"/></radialGradient>
      <linearGradient id="ds" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".3" stop-color="#b4b9c0"/><stop offset=".5" stop-color="#fff"/><stop offset=".75" stop-color="#9aa0a8"/><stop offset="1" stop-color="#fff"/></linearGradient>
    </defs>
    <circle class="face" cx="200" cy="200" r="143" fill="url(#dg)" stroke="url(#ds)" stroke-width="3"/>
    <path class="sector" d="${arc(from, to, 139)}L200 200Z"/>
    <g class="ticks">${ticks}</g>
    ${[0, 6, 12, 18].map(h => { const [x, y] = point(h, 92); return `<text class="hour" x="${x}" y="${+y + 6}">${h}</text>`; }).join('')}
    <circle class="rail" cx="200" cy="200" r="118"/><path class="wait-arc"/><circle class="reply" r="7"/>
    <text class="now" x="200" y="214"></text>
    <g class="hand"><circle r="19" fill="url(#ds)"/><circle r="7" class="dot"/></g>`;
  const q = s => dial.querySelector(s);
  let hour = 20;
  const set = h => {
    hour = (Math.round(h * 4) / 4 + 24) % 24;
    const [x, y] = point(hour, 118), [rx, ry] = point(hour + WAIT, 118), eve = isEve(hour);
    q('.hand').setAttribute('transform', `translate(${x} ${y})`);
    q('.reply').setAttribute('cx', rx); q('.reply').setAttribute('cy', ry);
    q('.wait-arc').setAttribute('d', arc(hour, hour + WAIT, 118));
    q('.now').textContent = time(hour);
    dial.classList.toggle('is-eve', eve);
    dial.setAttribute('aria-valuenow', hour);
    dial.setAttribute('aria-valuetext', `${time(hour)}, первое касание в ${time(hour + WAIT)}`);
    out.innerHTML = `<div><span>Клиент написал</span><b>${time(hour)}</b></div><div class="late"><span>Первое касание</span><b>${time(hour + WAIT)}</b></div><div><span>Темп, контактов в час</span><b>${fmt(eve ? rate.eve : rate.rest)}</b></div>`;
  };
  const turn = e => {
    const r = dial.getBoundingClientRect();
    set((Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) + Math.PI / 2) / (2 * Math.PI) * 24);
  };
  // Палец крутит часы только за стрелку и кольцо, через остальную часть страница листается
  const onRing = e => {
    const r = dial.getBoundingClientRect(), k = 384 / r.width, x = (e.clientX - r.left - r.width / 2) * k, y = (e.clientY - r.top - r.height / 2) * k;
    const [hx, hy] = point(hour, 118).map(n => n - 200);
    return Math.abs(Math.hypot(x, y) - 118) < 20 || Math.hypot(x - hx, y - hy) < 34;
  };
  dial.addEventListener('touchstart', e => { if (e.touches.length === 1 && onRing(e.touches[0])) e.preventDefault(); }, { passive: false });
  dial.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !onRing(e)) return; dial.setPointerCapture(e.pointerId); dial.classList.add('drag'); turn(e); });
  dial.addEventListener('pointermove', e => { if (dial.classList.contains('drag')) turn(e); });
  ['pointerup', 'pointercancel'].forEach(t => dial.addEventListener(t, () => dial.classList.remove('drag')));
  dial.addEventListener('keydown', e => {
    const d = { ArrowRight: .5, ArrowUp: .5, ArrowLeft: -.5, ArrowDown: -.5, PageUp: 3, PageDown: -3 }[e.key];
    if (d) { e.preventDefault(); set(hour + d); }
  });
  set(hour);
}
