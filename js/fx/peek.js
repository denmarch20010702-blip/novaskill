/* Всплывающие графики. Элемент получает data-peek="ключ", данные берутся из PEEKS в js/peeks.js */
const PEEK = (() => {
  const { fmt, clamp, calm, mouse } = FX;
  const box = document.createElement('div');
  box.className = 'peek'; box.id = 'peek'; box.setAttribute('role', 'tooltip');
  document.body.append(box);

  const val = (v, o) => `${fmt(v, Number.isInteger(v) ? 0 : 1)}${o.unit || ''}`;
  const kinds = {
    cols: o => {
      const max = Math.max(...o.rows.map(r => r[1]));
      return `<div class="p-cols ${o.tone || ''}">${o.rows.map(([n, v], i) => `<div class="${i === o.on ? 'on' : ''}"><b>${val(v, o)}</b><i style="--h:${v / max * 74}px;--i:${i}"></i><span>${n}</span></div>`).join('')}</div>`;
    },
    // o.max задаёт общую шкалу: полная дорожка равна этому числу
    bars: o => {
      const max = o.max || Math.max(...o.rows.map(r => r[1]));
      return `<div class="p-bars${o.max ? ' scale' : ''}">${o.rows.map(([n, v, c = ''], i) => `<div class="${c}"><span>${n}</span><b>${val(v, o)}</b><i style="--w:${v / max * 100}%;--i:${i}"></i></div>`).join('')}</div>`;
    },
    ring: o => `<div class="p-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42"/><circle class="v" cx="50" cy="50" r="42" pathLength="100" style="--v:${o.value}"/></svg><b>${o.value}%</b></div>`,
    dots: o => `<div class="p-dots ${o.tone || ''}">${Array.from({ length: 100 }, (_, i) => `<i class="${i < o.value ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</div>`,
  };

  let current = null, shownAt = 0, byKey = false;
  const pos = { x: 0, y: 0, tx: 0, ty: 0 };
  let raf = 0;
  const loop = () => {
    pos.x += (pos.tx - pos.x) * .18; pos.y += (pos.ty - pos.y) * .18;
    box.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) rotate(${clamp((pos.tx - pos.x) * .04, -4, 4)}deg)`;
    raf = Math.abs(pos.tx - pos.x) + Math.abs(pos.ty - pos.y) > .3 ? requestAnimationFrame(loop) : 0;
  };
  const place = (x, y, jump) => {
    const w = box.offsetWidth, h = box.offsetHeight, gap = 34;
    pos.tx = x + gap + w > innerWidth - 12 ? x - gap - w : x + gap;
    pos.tx = clamp(pos.tx, 12, Math.max(12, innerWidth - w - 12));
    pos.ty = clamp(y - h / 2, 12, Math.max(12, innerHeight - h - 12));
    // На узком экране окно встаёт над точкой касания или под ней
    if (innerWidth < 720) pos.ty = clamp(y - h - 24 > 12 ? y - h - 24 : y + 24, 12, Math.max(12, innerHeight - h - 12));
    if (jump || calm) { pos.x = pos.tx; pos.y = pos.ty; }
    if (!raf) raf = requestAnimationFrame(loop);
  };
  const hide = () => { current?.classList.remove('peeking'); current = null; box.classList.remove('on'); };
  const show = (el, x, y) => {
    if (current !== el) {
      const first = !current;
      current?.classList.remove('peeking');
      const get = PEEKS[el.dataset.peek], o = typeof get === 'function' ? get(el) : get;
      box.innerHTML = `<p class="p-title">${o.title}</p>${kinds[o.kind](o)}<p class="p-note">${o.note}</p>`;
      current = el; el.classList.add('peeking'); box.classList.add('on'); shownAt = scrollY;
      place(x, y, first);
    } else place(x, y);
  };
  const middle = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + (innerWidth < 720 ? 0 : r.height / 2)]; };

  document.querySelectorAll('[data-peek]').forEach(el => {
    if (!el.matches('button, a')) el.tabIndex = 0;
    el.setAttribute('aria-describedby', 'peek');
  });
  document.addEventListener('pointermove', e => {
    // Неподвижная мышь не должна закрывать график, открытый с клавиатуры
    if (e.pointerType === 'touch' || (byKey && !e.movementX && !e.movementY)) return;
    byKey = false;
    const el = e.target.closest?.('[data-peek]');
    if (el) show(el, e.clientX, e.clientY); else if (current) hide();
  }, { passive: true });
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-peek]');
    byKey = !e.detail;
    if (!el) { hide(); return; }
    // После нажатия данные могли измениться, поэтому график строится заново
    const again = current === el && !mouse && !el.matches('button');
    current?.classList.remove('peeking'); current = null;
    if (again) hide(); else show(el, ...(e.detail && mouse ? [e.clientX, e.clientY] : middle(el)));
  });
  document.addEventListener('focusin', e => { if (e.target.matches('[data-peek]:focus-visible')) { byKey = true; show(e.target, ...middle(e.target)); } });
  document.addEventListener('focusout', e => { if (e.target === current) hide(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  document.documentElement.addEventListener('pointerleave', hide);
  // С клавиатуры страница сама докручивается к ячейке: график следует за ней
  addEventListener('scroll', () => { if (current && byKey) place(...middle(current)); else if (current && Math.abs(scrollY - shownAt) > 30) hide(); }, { passive: true });
  return { hide };
})();
