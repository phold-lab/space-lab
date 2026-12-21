(function () {
  'use strict';

  const C = window.SpaceLabCore;
  const UI = window.SpaceLabUI;

  function mountMathTools(container) {
    container.innerHTML = `
      <nav class="tabs" role="tablist" aria-label="Математика">
        <button class="tab-btn active" role="tab" aria-selected="true" data-tab="mt-roots">Формулы и корни</button>
        <button class="tab-btn" role="tab" aria-selected="false" data-tab="mt-fork">Оценка корня</button>
        <button class="tab-btn" role="tab" aria-selected="false" data-tab="mt-powers">Степени 10ⁿ</button>
      </nav>
      <!-- ИНСТРУМЕНТ 1: КОРНИ √ И ∛ -->
      <div id="mt-roots" class="panel active">
        <div class="row gravity-heading"><h1>Как найти радиус планеты?</h1><button class="btn" id="math-back"></button></div>
        <div class="grid-2 gravity-grid">
          <section id="planet-algebra" class="card"></section>
          <div class="card" id="model-sq">
            <h2 class="card-title">Квадратный корень <span class="badge badge-cyan">√x · 2D</span></h2>
            <p class="muted">Удвой радиус шара, и площадь поверхности вырастет в 4 раза. Так же меняется площадь квадрата. Выбери длину стороны и посчитай клетки.</p>
            <div class="controls-row">
              <span class="dim">Отдельный пример · сторона квадрата</span>
              <div class="pill-group" id="mt-sq-btns"></div>
            </div>
            <div class="svg-stage" style="min-height:220px;">
              <svg id="mt-svg-square" viewBox="0 0 240 210" width="100%" style="max-width:260px; height:auto;" aria-label="Сетка квадрата"></svg>
            </div>
            <div class="arrow-loop" id="mt-sq-loop"></div>
          </div>

          <div class="card" id="model-cube">
            <h2 class="card-title">Кубический корень <span class="badge badge-violet">∛x · 3D</span></h2>
            <p class="muted">Удвой радиус шара, и объём вырастет в 8 раз. Так же меняется объём куба. Выбери длину ребра и посчитай кубики по слоям.</p>
            <div class="controls-row">
              <span class="dim">Отдельный пример · ребро куба</span>
              <div class="pill-group" id="mt-cube-btns"></div>
            </div>
            <div class="svg-stage" style="min-height:220px;">
              <svg id="mt-svg-cube" viewBox="0 0 290 225" width="100%" style="max-width:300px; height:auto;" aria-label="Слои куба"></svg>
            </div>
            <div class="arrow-loop" id="mt-cube-loop"></div>
          </div>
        </div>

      </div>

      <!-- ИНСТРУМЕНТ 2: ВИЛКА-ЛИНЕЙКА -->
      <div id="mt-fork" class="panel">
        <div class="card">
          <h2 class="card-title">Между какими числами лежит корень?</h2>
          <p class="muted" style="margin-top:0;">Найди два соседних квадрата или куба, между которыми лежит твоё число.</p>
          <div class="controls-row">
            <div class="segmented" role="group">
              <button id="mt-fork-sqrt" class="active">Квадратный √N</button>
              <button id="mt-fork-cbrt">Кубический ∛N</button>
            </div>
            <label for="mt-fork-num" class="dim">Число N:</label>
            <input id="mt-fork-num" class="num-input" type="number" min="1" max="1000" step="1" value="50">
            <div class="pill-group" id="mt-fork-presets">
              <button class="pill" data-n="20">20</button>
              <button class="pill" data-n="50">50</button>
              <button class="pill" data-n="125">125</button>
              <button class="pill" data-n="318">318 (Юпитер)</button>
            </div>
          </div>
          <div id="root-ruler" aria-hidden="true"></div>
          <div id="mt-fork-summary" aria-live="polite"></div>
          <table class="table-clean" aria-label="Соседние степени"></table>
        </div>
      </div>

      <!-- ИНСТРУМЕНТ 3: СТЕПЕНИ ДЕСЯТКИ И ЗАЧЁРКИВАНИЕ НУЛЕЙ -->
      <div id="mt-powers" class="panel">
        <div class="card">
          <h2 class="card-title">Куда исчезают 11 нулей?</h2>
          <p class="muted" style="margin-top:0;">
            Минус в показателе степени означает <strong>деление</strong>, а не отрицательное число: <span class="math">10<sup>−11</sup> = <span class="mfrac"><span>1</span><span>10<sup>11</sup></span></span></span>. Возьмём степени десяти из <span class="math"><i>GM</i></span> и сократим дробь.
          </p>
          <div class="controls-row">
            <span class="dim">Степень десяти в записи массы (кг)</span>
            <div class="pill-group" id="mt-zeros-btns"></div>
          </div>
          <div class="formula-box" id="mt-zeros-visual"></div>
          <div class="formula-box" id="mt-zeros-short" style="margin-top:8px;"></div>
        </div>

        <details class="gravity-more">
          <summary>Как извлечь корень из степени десяти?</summary>
            <p class="muted">Квадратный корень делит чётное количество нулей ровно пополам:</p>
            <div class="controls-row">
              <div class="pill-group" id="mt-even-btns"></div>
            </div>
            <div class="formula-box" id="mt-even-result"></div>
            <p class="dim" style="margin:0;">Если нулей <strong>нечётное число</strong> (<span style="font-family:var(--font-mono);">4,06 × 10¹³</span>), отдай одну десятку числу спереди: <span style="font-family:var(--font-mono);color:var(--text);">40,6 × 10¹²</span> → <span style="font-family:var(--font-mono);color:var(--violet);">√40,6 × 10⁶ ≈ 6,37 × 10⁶</span>.</p>
        </details>
        <details class="gravity-more">
          <summary>Где эти числа на шкале степеней?</summary>
          <div id="mt-orders"></div>
        </details>
        <details class="gravity-more" id="math-tasks">
          <summary>Четыре задачи на корни и степени</summary>
          <div id="mt-challenges-grid"></div>
        </details>
      </div>
    `;

    UI.bindInternalTabs(container);
    window.SpaceLabPlanetMath.bind(container);

    // 1. Квадраты и кубы
    function renderSquare(n) {
      const box = container.querySelector('#mt-sq-btns');
      box.innerHTML = '';
      for (let i = 1; i <= 10; i++) {
        const b = document.createElement('button');
        b.className = 'pill' + (i === n ? ' active' : '');
        b.textContent = String(i);
        b.setAttribute('aria-pressed', i === n);
        b.addEventListener('click', () => {
          renderSquare(i);
          box.children[i-1].focus({preventScroll:true});
        });
        box.appendChild(b);
      }
      const svg = container.querySelector('#mt-svg-square');
      const maxSize = 156, cell = maxSize / n;
      const startX = (240 - n * cell) / 2, startY = (190 - n * cell) / 2 + 8;
      let html = '';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const fill = (r === 0 || c === 0) ? 'rgba(56,189,248,0.28)' : 'rgba(56,189,248,0.12)';
          html += `<rect x="${(startX + c * cell).toFixed(1)}" y="${(startY + r * cell).toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" fill="${fill}" stroke="#38bdf8" stroke-width="${n > 7 ? 1 : 1.4}"/>`;
        }
      }
      html += `<text x="120" y="${(startY - 6).toFixed(1)}" text-anchor="middle" fill="#9fb2d4" font-size="12" font-family="monospace">${n} × ${n} = ${n * n}</text>`;
      svg.innerHTML = html;
      container.querySelector('#mt-sq-loop').innerHTML = `
        <div class="arrow-step"><span class="big" style="color:var(--cyan);">${n}</span><span class="cap">сторона</span></div>
        <div class="dim">→ ² →</div>
        <div class="arrow-step"><span class="big">${n * n}</span><span class="cap">площадь (${n}·${n})</span></div>
        <div class="dim">→ √ →</div>
        <div class="arrow-step"><span class="big" style="color:var(--cyan);">${n}</span><span class="cap">√${n * n} = ${n}</span></div>
      `;
    }

    function renderCube(n) {
      const box = container.querySelector('#mt-cube-btns');
      box.innerHTML = '';
      for (let i = 1; i <= 6; i++) {
        const b = document.createElement('button');
        b.className = 'pill' + (i === n ? ' active-violet' : '');
        b.textContent = String(i);
        b.setAttribute('aria-pressed', i === n);
        b.addEventListener('click', () => {
          renderCube(i);
          box.children[i-1].focus({preventScroll:true});
        });
        box.appendChild(b);
      }
      const svg = container.querySelector('#mt-svg-cube');
      const dx = n <= 3 ? 19 : (n === 4 ? 15 : (n === 5 ? 12.5 : 10.5));
      const dy = dx * 0.54, dz = dx * 1.08;
      const totalH = 2 * n * dy + n * dz;
      const originX = 145, originY = 116 + totalH / 2 - n * dy;
      const iso = (x, y, z) => [originX + (x - y) * dx, originY + (x + y) * dy - z * dz];
      const poly = (pts, fill) => `<polygon points="${pts.map(p => p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')}" fill="${fill}" stroke="#ddd6fe" stroke-width="0.9" stroke-linejoin="round"/>`;

      let html = '';
      for (let z = 0; z < n; z++) {
        const top = z === n - 1;
        for (let x = 0; x < n; x++) {
          for (let y = 0; y < n; y++) {
            const p001 = iso(x, y, z + 1), p101 = iso(x + 1, y, z + 1), p111 = iso(x + 1, y + 1, z + 1), p011 = iso(x, y + 1, z + 1);
            const p100 = iso(x + 1, y, z), p110 = iso(x + 1, y + 1, z), p010 = iso(x, y + 1, z);
            html += poly([p001, p101, p111, p011], top ? '#a78bfa' : '#7c3aed');
            html += poly([p011, p111, p110, p010], top ? '#7c3aed' : '#5b21b6');
            html += poly([p101, p111, p110, p100], top ? '#5b21b6' : '#4c1d95');
          }
        }
      }
      const lw = n === 1 ? 'слой' : (n <= 4 ? 'слоя' : 'слоёв');
      html += `<text x="145" y="18" text-anchor="middle" fill="#9fb2d4" font-size="11.5" font-family="monospace">${n}×${n}×${n} = ${n * n * n} (${n} ${lw} по ${n * n})</text>`;
      svg.innerHTML = html;
      container.querySelector('#mt-cube-loop').innerHTML = `
        <div class="arrow-step"><span class="big" style="color:var(--violet);">${n}</span><span class="cap">ребро</span></div>
        <div class="dim">→ ³ →</div>
        <div class="arrow-step"><span class="big">${n * n * n}</span><span class="cap">объём (${n}·${n}·${n})</span></div>
        <div class="dim">→ ∛ →</div>
        <div class="arrow-step"><span class="big" style="color:var(--violet);">${n}</span><span class="cap">∛${n * n * n} = ${n}</span></div>
      `;
    }

    // 2. Вилка-линейка
    let forkKind = 'sqrt', forkN = 50;
    function renderFork() {
      const f = C.computeRootFork(forkN, forkKind);
      const sym = forkKind === 'sqrt' ? '√' : '∛', sup = forkKind === 'sqrt' ? '²' : '³';
      const ruler = container.querySelector('#root-ruler');
      const summary = container.querySelector('#mt-fork-summary');
      const label = n => `${n}${sup} = ${n**f.power}`;
      const pos = f.isExact ? 50 : (f.exact - f.low)*100;
      ruler.style.setProperty('--pos',pos+'%');
      ruler.innerHTML = f.isExact ? `<strong>${label(f.low)}</strong>` :
        `<span>${label(f.low)}</span><span>${label(f.high)}</span>`;
      const result = sym+f.n;
      summary.innerHTML = f.isExact ? `<strong>${result} = ${f.low}</strong> · точный корень` :
        `<strong>${result} ≈ ${UI.fmt(f.exact, f.power===3 && f.n>300 ? 3 : 2)}</strong> · между ${f.low} и ${f.high}, ближе к ${f.closer}`;
      for (const kind of ['sqrt','cbrt']) {
        const button = container.querySelector('#mt-fork-'+kind);
        button.classList.toggle('active',kind===forkKind);
        button.setAttribute('aria-pressed',kind===forkKind);
      }
      const count = compact.matches ? 5 : 10;
      const start = Math.max(1,Math.min(f.low-Math.floor((count-1)/2), (f.power===3?10:32)-count+1));
      const cells = Array.from({length:count},(_,i)=>start+i);
      const row = power => cells.map(n=>{
        const active = (n===f.low || n===f.high) && (power===1 || power===f.power);
        const tag = power===1?'th':'td';
        return `<${tag} class="${active?'near':''}">${n**power}</${tag}>`;
      }).join('');
      container.querySelector('#mt-fork table').innerHTML =
        `<thead><tr><th>n</th>${row(1)}</tr></thead><tbody>
         <tr><th scope="row">n²</th>${row(2)}</tr>
         <tr><th scope="row">n³</th>${row(3)}</tr></tbody>`;
    }
    const compact = matchMedia('(max-width: 680px)');
    compact.addEventListener('change',renderFork);
    for (const kind of ['sqrt','cbrt']) {
      container.querySelector('#mt-fork-'+kind).onclick = () => {forkKind=kind;renderFork();};
    }
    const forkInput = container.querySelector('#mt-fork-num');
    forkInput.oninput = () => {
      if (!forkInput.validity.valid || !forkInput.value) return;
      forkN = forkInput.valueAsNumber;
      renderFork();
    };
    forkInput.onblur = () => { forkInput.value = forkN; };
    container.querySelectorAll('#mt-fork-presets button').forEach(b => b.addEventListener('click', () => { forkN = parseFloat(b.dataset.n); container.querySelector('#mt-fork-num').value = forkN; renderFork(); }));

    // 3. Степени десятки и зачёркивание нулей
    function renderZeros(k) {
      const box = container.querySelector('#mt-zeros-btns');
      box.innerHTML = '';
      [{ k: 22, l: '22 (Луна)' }, { k: 23, l: '23 (Марс)' }, { k: 24, l: '24 (Земля)' }, { k: 27, l: '27 (Юпитер)' }].forEach(it => {
        const b = document.createElement('button');
        b.className = 'pill' + (it.k === k ? ' active-amber' : '');
        b.textContent = it.l;
        b.addEventListener('click', () => renderZeros(it.k));
        box.appendChild(b);
      });
      const keep = k - 11;
      const topZ = '<span class="zero-cancel">' + '0'.repeat(11) + '</span><span class="zero-keep">' + '0'.repeat(keep) + '</span>';
      const botZ = '<span class="zero-cancel">' + '0'.repeat(11) + '</span>';
      container.querySelector('#mt-zeros-visual').innerHTML = `
        <div class="fraction" style="align-items:flex-start;">
          <span class="num"><span class="zero-strip">1${topZ}</span> <span class="dim">(${k} нулей)</span></span>
          <span class="den"><span class="zero-strip">1${botZ}</span> <span class="dim">(11 нулей деления от G)</span></span>
        </div>
        = <strong style="color:var(--amber);">1${'0'.repeat(keep)}</strong> <span class="dim">(${keep} нулей осталось!)</span>
      `;
      container.querySelector('#mt-zeros-short').innerHTML = `10⁻¹¹ × 10<sup>${k}</sup> = 10<sup>(${k} − 11)</sup> = <strong style="color:var(--amber);">10<sup>${keep}</sup></strong>`;

      const orders = container.querySelector('#mt-orders');
      orders.innerHTML = [-11,0,keep,k].map(exponent=>
        `<span style="left:${(exponent+11)/(k+11)*100}%">10<sup>${exponent}</sup></span>`
      ).join('');
    }

    function renderEven(m2) {
      const box = container.querySelector('#mt-even-btns');
      box.innerHTML = '';
      [8, 10, 12, 14, 16].forEach(v => {
        const b = document.createElement('button');
        b.className = 'pill' + (v === m2 ? ' active-violet' : '');
        b.innerHTML = `10<sup>${v}</sup>`;
        b.addEventListener('click', () => renderEven(v));
        box.appendChild(b);
      });
      const half = m2 / 2;
      container.querySelector('#mt-even-result').innerHTML = `√(10<sup>${m2}</sup> м²) = 10<sup>(${m2} / 2)</sup> м = <strong style="color:var(--violet);">10<sup>${half}</sup> м</strong> = ${UI.fmtInt(Math.pow(10, half - 3))} км`;
    }

    const mathChallenges = [
      { id: 'mtc1', tag: 'Вилка √', tagCls: 'badge-cyan', title: 'Вызов 1 · Вилка для √20', prompt: 'Между какими соседними целыми лежит √20 и к какому из них ближе?', type: 'fork', low: 4, high: 5, closer: 4, explanation: '4² = 16, 5² = 25 → между 4 и 5, ближе к 4 (≈ 4,47).' },
      { id: 'mtc2', tag: 'Вилка ∛', tagCls: 'badge-violet', title: 'Вызов 2 · Вилка для ∛50', prompt: 'Между какими соседними целыми лежит ∛50 и к какому ближе?', type: 'fork', low: 3, high: 4, closer: 4, explanation: '3³ = 27, 4³ = 64 → между 3 и 4, ближе к 4 (≈ 3,68).' },
      { id: 'mtc3', tag: 'Нули', tagCls: 'badge-amber', title: 'Вызов 3 · Зачёркивание нулей', prompt: 'Умножаем 10²⁴ (24 нуля) на 10⁻¹¹ (деление на 11 нулей). Сколько нулей останется?', answer: 13, tol: 0.01, unit: 'нулей', explanation: '24 − 11 = 13 нулей (порядок 10¹³).' },
      { id: 'mtc4', tag: 'Нули', tagCls: 'badge-violet', title: 'Вызов 4 · Корень из 10¹²', prompt: 'Чему равен показатель степени в <span class="math">√(10<sup>12</sup>) = 10<sup>?</sup></span>', answer: 6, tol: 0.01, unit: '', explanation: 'Корень делит чётное число нулей пополам: 12 / 2 = 6.' }
    ];

    renderSquare(2);
    renderCube(2);
    renderFork();
    renderZeros(24);
    renderEven(12);
    UI.renderChallengeCards(container.querySelector('#mt-challenges-grid'), mathChallenges);
  }

  window.SpaceLabModules = window.SpaceLabModules || {};
  window.SpaceLabModules.math = { mount: mountMathTools };
})();

