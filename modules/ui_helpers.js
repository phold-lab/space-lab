(function () {
  'use strict';

  function readNumber(field) {
    const text = field.value.trim().replace(',', '.');
    return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : NaN;
  }

  function fmt(num, digits = 2) {
    if (!Number.isFinite(num)) return '0';
    if (num && Math.abs(num)<0.1) digits = Math.max(digits,1-Math.floor(Math.log10(Math.abs(num))));
    return Number(num.toFixed(digits)).toString().replace('.', ',');
  }

  function fmtInt(num) {
    if (!Number.isFinite(num)) return '0';
    return Math.round(num).toLocaleString('ru-RU');
  }

  function eqSign(num, digits = 4) {
    if (!Number.isFinite(num)) return '=';
    if (num && Math.abs(num) < 0.1) digits = Math.max(digits, 1 - Math.floor(Math.log10(Math.abs(num))));
    return Math.abs(num - Number(num.toFixed(digits))) < 1e-9 ? '=' : '≈';
  }

  function frac(num, den) {
    return `<span class="mfrac"><span>${num}</span><span>${den}</span></span>`;
  }

  function fmtRg(rg) {
    if (rg.rgMeters < 1) return fmt(rg.rgMm, 2) + ' мм';
    if (rg.rgMeters < 1000) return fmt(rg.rgMeters, 2) + ' м';
    return fmt(rg.rgKm, 2) + ' км';
  }

  function bindTabs(nav, activate) {
    const buttons = [...nav.querySelectorAll('[role=tab]')];
    buttons.forEach((b,i) => {
      const id = b.dataset.tab || 'mod-'+b.dataset.module;
      b.id = 'tab-'+id;
      b.setAttribute('aria-controls',id);
      const panel = document.getElementById(id);
      panel.setAttribute('role','tabpanel');
      panel.setAttribute('aria-labelledby',b.id);
      b.tabIndex = b.classList.contains('active') ? 0 : -1;
      b.onclick = () => activate(b);
      b.onkeydown = e => {
        const n = buttons.length;
        const next = {ArrowLeft:(i+n-1)%n, ArrowRight:(i+1)%n, Home:0, End:n-1}[e.key];
        if (next===undefined) return;
        e.preventDefault();
        buttons[next].focus();
        buttons[next].click();
      };
    });
  }

  function bindInternalTabs(rootEl) {
    bindTabs(rootEl.querySelector('nav.tabs'), b => activateInternalTab(rootEl,b.dataset.tab));
  }

  function activateInternalTab(rootEl, tabId) {
    rootEl.querySelectorAll('nav.tabs .tab-btn').forEach(b => {
      const active = b.dataset.tab === tabId;
      b.classList.toggle('active', active);
      b.tabIndex = active ? 0 : -1;
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    rootEl.querySelectorAll('.panel').forEach(p => {
      p.classList.toggle('active', p.id === tabId);
      if (p.id === tabId) p.dispatchEvent(new Event('activate'));
    });
  }

  function navigateTo(moduleId, tabId) {
    document.querySelectorAll('.module-btn').forEach(b => {
      if (b.disabled) return;
      const active = b.dataset.module === moduleId;
      b.classList.toggle('active', active);
      b.tabIndex = active ? 0 : -1;
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('.module-view').forEach(v => {
      v.classList.toggle('active', v.id === 'mod-' + moduleId);
    });
    if (moduleId !== 'motion') {
      window.SpaceLabFlight?.pause();
      window.SpaceLabMotion?.pause();
    }
    if (moduleId !== 'rocket') {
      window.SpaceLabRocket?.pause();
    }
    if (moduleId === 'rocket') document.getElementById('mod-rocket').dispatchEvent(new Event('activate'));
    if (moduleId === 'journal') document.getElementById('mod-journal').dispatchEvent(new Event('activate'));
    if (moduleId === 'planet' && !tabId) document.querySelector('#mod-planet .panel.active').dispatchEvent(new Event('activate'));
    if (moduleId === 'math' && !tabId) {
      activateInternalTab(document.getElementById('mod-math'), 'mt-roots');
    }
    if (tabId) {
      const targetView = document.getElementById('mod-' + moduleId);
      activateInternalTab(targetView, tabId);
      document.getElementById('tab-'+tabId).focus({preventScroll:true});
    }
    window.scrollTo(0,0);
  }

  function renderChallengeCards(container, list, onChoose) {
    container.className = 'challenge-list';
    container.innerHTML = `<div class="task-nav">
      <button class="btn" aria-label="Предыдущая задача">←</button>
      <div class="task-picker"><span aria-hidden="true"></span><select aria-label="Выбрать задачу"></select></div>
      <button class="btn" aria-label="Следующая задача">→</button>
    </div>`;
    const picker = container.querySelector('select');
    const [prev,next] = container.querySelectorAll('button');
    const cards = [];
    function choose(index) {
      picker.selectedIndex = (index + list.length) % list.length;
      picker.previousElementSibling.textContent = 'Задача '+(picker.selectedIndex+1)+' из '+list.length+' ⌄';
      cards.forEach((card,i) => {card.hidden = i !== picker.selectedIndex;});
      onChoose?.(list[picker.selectedIndex]);
    }
    prev.onclick = () => choose(picker.selectedIndex - 1);
    next.onclick = () => choose(picker.selectedIndex + 1);
    picker.onchange = () => choose(picker.selectedIndex);
    list.forEach(ch => {
      picker.add(new Option(ch.title.replace('Вызов ',''), ch.id));
      const card = document.createElement('div');
      card.className = 'challenge-card';
      cards.push(card);
      let inputsHtml = '';
      if (ch.type === 'fork') {
        inputsHtml =
          `<span class="dim">между</span> <input type="text" id="${ch.id}-low" placeholder="?"> ` +
          `<span class="dim">и</span> <input type="text" id="${ch.id}-high" placeholder="?"> ` +
          `<span class="dim">ближе к</span> <input type="text" id="${ch.id}-closer" placeholder="?">`;
      } else {
        inputsHtml =
          `<input type="text" id="${ch.id}-val" placeholder="?"> ` +
          (ch.unit ? `<span class="dim">${ch.unit}</span>` : '');
      }

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong aria-live="polite">${ch.title.split(' · ').pop()}</strong>
          ${ch.tag ? `<span class="badge ${ch.tagCls || 'badge-cyan'}">${ch.tag}</span>` : ''}
        </div>
        <p class="muted" style="margin:0;">${ch.prompt}</p>
        <div class="challenge-inputs">${inputsHtml}</div>
        <div class="controls-row" style="margin:0;">
          <button class="btn btn-primary" id="${ch.id}-check">Проверить</button>
          <button class="btn" id="${ch.id}-show">Показать разбор</button>
        </div>
        <div role="status" class="feedback" id="${ch.id}-fb"></div>
      `;
      container.appendChild(card);
      ch.setup?.(card);
      card.querySelectorAll('input').forEach((input,i) => {
        const field = ch.type==='fork' ? ['нижняя граница','верхняя граница','ближайшее целое'][i] : 'ответ';
        input.setAttribute('aria-label',ch.title+', '+field);
        input.inputMode = 'decimal';
        input.onkeydown = e => { if (e.key==='Enter') card.querySelector('.btn-primary').click(); };
        input.oninput = () => { fb.className = 'feedback'; };
      });

      const fb = card.querySelector(`#${ch.id}-fb`);
      card.querySelector(`#${ch.id}-check`).addEventListener('click', () => {
        fb.className = 'feedback show';
        if (ch.type === 'fork') {
          const low = readNumber(card.querySelector(`#${ch.id}-low`));
          const high = readNumber(card.querySelector(`#${ch.id}-high`));
          const closer = readNumber(card.querySelector(`#${ch.id}-closer`));
          if (!Number.isFinite(low) || !Number.isFinite(high) || !Number.isFinite(closer)) {
            fb.classList.add('hint');
            fb.textContent = 'Заполни все три поля или сразу открой разбор.';
            return;
          }
          if (low === ch.low && high === ch.high && closer === ch.closer) {
            fb.classList.add('ok');
            fb.textContent = 'Верно! ' + ch.explanation;
          } else {
            fb.classList.add('hint');
            fb.textContent = 'Пока не сошлось — проверь квадраты или кубы соседних целых чисел или открой разбор.';
          }
        } else {
          const val = readNumber(card.querySelector(`#${ch.id}-val`));
          if (!Number.isFinite(val)) {
            fb.classList.add('hint');
            fb.textContent = 'Впиши число для проверки или открой разбор.';
            return;
          }
          if (ch.check) {
            ch.check(val, fb);
            return;
          }
          const tol = ch.tol ?? 0.05;
          if (Math.abs(val - ch.answer) <= tol) {
            fb.classList.add('ok');
            fb.textContent = 'Точно! ' + ch.explanation;
          } else {
            fb.classList.add('hint');
            fb.textContent = 'Пока не сходится — попробуй пересчитать или посмотри разбор.';
          }
        }
      });

      card.querySelector(`#${ch.id}-show`).addEventListener('click', () => {
        fb.className = 'feedback show info';
        fb.textContent = ch.explanation;
      });
    });
    choose(0);
    return choose;
  }

  window.SpaceLabUI = {
    readNumber,
    fmt,
    fmtInt,
    eqSign,
    frac,
    fmtRg,
    bindTabs,
    bindInternalTabs,
    activateInternalTab,
    navigateTo,
    renderChallengeCards
  };
})();

