(function () {
  'use strict';
  const C = window.SpaceLabCore;
  const UI = window.SpaceLabUI;
  const number = n => n.toLocaleString('ru-RU',{maximumSignificantDigits:4});
  const ASCENT_END = 0.22;
  const PRESET_IDS = ['moon', 'mars', 'earth', 'jupiter'];

  function bodyFromId(id) {
    const b = C.BODIES.find(item => item.id === id);
    if (!b) return null;
    return {
      name: b.name,
      mass: b.massEarth,
      radius: b.realKm / C.EARTH_RADIUS_KM,
      gravity: b.g / C.EARTH_G_SI,
      k: 1
    };
  }

  let planet, update, restore, setOrbitSpeed, selectCustomPlanet, stop = () => {};
  let context = {axis:'R', factor:1};
  function setPlanet(values,axis='R',factor=1) {
    planet = values;
    context = {axis,factor};
    selectCustomPlanet?.();
    update?.();
  }
  function open(kind, weight=false, speedPct=null) {
    window.SpaceLabUI.navigateTo('motion','flight-'+kind);
    if (kind === 'orbit' && speedPct !== null) {
      selectCustomPlanet?.();
      setOrbitSpeed?.(speedPct);
    }
    if (weight) {
      const mass = document.getElementById('stone-mass');
      mass.closest('details').open=true;
      mass.focus();
      mass.scrollIntoView({block:'center'});
    }
  }
  function mount(root) {
    root.innerHTML = `
      <nav class="tabs" role="tablist" aria-label="Орбита и движение">
        <button class="tab-btn active" role="tab" aria-selected="true" data-tab="flight-orbit">Орбита и запуск</button>
        <button class="tab-btn" role="tab" aria-selected="false" data-tab="flight-force">Сила и разгон</button>
        <button class="tab-btn" role="tab" aria-selected="false" data-tab="flight-fall">Падение и вес</button>
      </nav>
      <div id="flight-force" class="panel"></div>
      <div id="gravity-motion">
        <section class="panel active" id="flight-orbit">
          <div class="orbit-planet-bar">
            <div class="row orbit-planet-head">
              <div>
                <div class="orbit-planet-title" id="orbit-planet-title"></div>
                <div class="dim" id="orbit-planet-specs"></div>
              </div>
              <button class="btn" id="orbit-open-builder">← Конструктор</button>
            </div>
            <div class="pill-group orbit-body-picker" id="orbit-body-picker" role="group" aria-label="С какой планеты запускаем">
              <button class="pill active" type="button" data-orbit-body="custom" aria-pressed="true">Моя планета</button>
              <button class="pill" type="button" data-orbit-body="moon" aria-pressed="false">Луна</button>
              <button class="pill" type="button" data-orbit-body="mars" aria-pressed="false">Марс</button>
              <button class="pill" type="button" data-orbit-body="earth" aria-pressed="false">Земля</button>
              <button class="pill" type="button" data-orbit-body="jupiter" aria-pressed="false">Юпитер</button>
            </div>
          </div>
          <div class="grid-2 gravity-grid"><div>
          <h2>Запуск ракеты на орбиту и отрыв</h2>
          <p>Ракета стартует с поверхности планеты, разгоняется до выбранной скорости на высоте <span class="math"><i>h</i></span>, выключает двигатель и дальше летит только под действием гравитации.</p>
          <svg viewBox="0 0 320 260" aria-label="Старт ракеты с поверхности планеты, выключение двигателя и дальнейшая траектория" role="img">
            <defs><radialGradient id="orbit-globe" cx=".3" cy=".25" r=".75"><stop stop-color="#73d6ff"/><stop offset=".6" stop-color="#2460a5"/><stop offset="1" stop-color="#131a41"/></radialGradient></defs>
            <circle cx="160" cy="130" id="orbit-ref" fill="none" stroke="#3c4b75" stroke-dasharray="3 4"/>
            <path id="orbit-ascent-guide" fill="none" stroke="#fbbf2466" stroke-width="1.6" stroke-dasharray="3 3"/>
            <path id="orbit-track" fill="none" stroke="#74e1ff" stroke-width="1.8" stroke-dasharray="5 4" stroke-opacity="0.55" stroke-linecap="round"/>
            <path id="orbit-ascent-trail" fill="none" stroke="#fbbf24" stroke-width="2.6" stroke-linecap="round"/>
            <path id="orbit-flown" fill="none" stroke="#74e1ff" stroke-width="2.8" stroke-linecap="round"/>
            <circle cx="160" cy="130" id="orbit-planet" r="27" fill="url(#orbit-globe)" stroke="#98dafa"/>
            <circle id="orbit-pad" r="3.4" fill="#fbbf24" stroke="#0b1024" stroke-width="1.2"/>
            <circle id="orbit-meco" r="3.4" fill="#e2e8f0" stroke="#0b1024" stroke-width="1.2"/>
            <g id="orbit-impact" hidden>
              <path d="M-5 -5L5 5M5 -5L-5 5" stroke="#fb7185" stroke-width="2.4" stroke-linecap="round"/>
            </g>
            <g id="satellite">
              <path id="orbit-v-arrow" fill="none" stroke="#74e1ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <path id="orbit-g-arrow" fill="none" stroke="#ffcc84" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <g id="rocket-body">
                <path id="rocket-flame" d="M-7 0 L-16 -3.2 L-13 0 L-16 3.2 Z" fill="#fb923c" hidden/>
                <path d="M8 0 L1 -3.8 L-5 -3.8 L-7 -5.5 L-7 5.5 L-5 3.8 L1 3.8 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="0.9"/>
                <circle cx="1.5" cy="0" r="1.4" fill="#38bdf8"/>
              </g>
            </g>
          </svg>
          <div id="orbit-stage" class="orbit-stage" aria-live="polite"></div>
          <div id="orbit-regime" class="orbit-regime" aria-live="polite"></div>
          <div id="orbit-values" aria-live="polite"></div>
          </div><div class="card">
          <h2>Параметры запуска</h2>
          <label for="orbit-speed" id="speed-label-orbit"></label>
          <input type="range" id="orbit-speed" min="0" max="165" step="0.5" value="100">
          <div class="pill-group orbit-speed-presets" role="group" aria-label="Характерные скорости запуска">
            <button class="pill" type="button" data-speed-preset="70">0,7·v₁ Падение</button>
            <button class="pill" type="button" data-speed-preset="100">v₁ Круг</button>
            <button class="pill" type="button" data-speed-preset="120">1,2·v₁ Эллипс</button>
            <button class="pill" type="button" data-speed-preset="141.5">v₂ Отрыв</button>
          </div>
          <p id="orbit-story" class="orbit-story" aria-live="polite"></p>
          <label for="orbit-radius" id="orbit-label"></label>
          <input type="range" id="orbit-radius" min="125" max="400" step="5" value="150">
          <div id="orbit-height" class="dim"></div>
          <p id="orbit-comparison" aria-live="polite"></p>
          <label for="orbit-phase" id="phase-label"></label>
          <input type="range" id="orbit-phase" min="0" max="100" value="0">
          <div class="motion-playback">
            <button class="btn btn-primary" id="play-orbit">Запустить ракету</button>
            <button class="btn" data-record id="record-orbit"></button>
          </div>
          <details class="gravity-more">
            <summary>Формулы: круговая орбита и отрыв от планеты</summary>
            <div class="orbit-formulas">
              <p><strong>1-я космическая (круг):</strong> <span class="math"><i>v</i><sub>1</sub> = √(<span class="mfrac"><span><i>GM</i></span><span><i>r</i></span></span>)</span> = <span class="math">√(<i>g</i>(<i>r</i>) · <i>r</i>)</span></p>
              <p><strong>2-я космическая (отрыв навсегда):</strong> <span class="math"><i>v</i><sub>2</sub> = √(<span class="mfrac"><span>2<i>GM</i></span><span><i>r</i></span></span>)</span> = <span class="math">√2 · <i>v</i><sub>1</sub> ≈ 1,41 · <i>v</i><sub>1</sub></span></p>
              <p class="dim">Чтобы улететь от планеты навсегда, достаточно разогнаться всего на 41% быстрее круговой орбиты.</p>
            </div>
            <div id="orbit-formula"></div>
          </details>
          <details class="gravity-more" id="orbit-bh">
            <summary>А если даже свет не сможет оторваться? (чёрная дыра)</summary>
            <div id="orbit-bh-body"></div>
            <button class="jump-chip" id="orbit-to-planet">← К моей планете в конструкторе</button>
          </details>
          <small class="dim">Этап взлёта и разворота (жёлтая дуга) показан схематично до выключения двигателя на высоте старта; дальнейший полёт считается точно по закону Ньютона без атмосферы.</small>
          </div></div>
        </section>
        <section class="panel" id="flight-fall">
          <div class="orbit-planet-bar">
            <div class="row orbit-planet-head">
              <div>
                <div class="orbit-planet-title" id="fall-planet-title"></div>
                <div class="dim" id="fall-planet-specs"></div>
              </div>
              <button class="btn" id="fall-open-builder">← Конструктор</button>
            </div>
            <div class="pill-group orbit-body-picker" role="group" aria-label="На какой планете бросаем камни">
              <button class="pill active" type="button" data-orbit-body="custom" aria-pressed="true">Моя планета</button>
              <button class="pill" type="button" data-orbit-body="moon" aria-pressed="false">Луна</button>
              <button class="pill" type="button" data-orbit-body="mars" aria-pressed="false">Марс</button>
              <button class="pill" type="button" data-orbit-body="earth" aria-pressed="false">Земля</button>
              <button class="pill" type="button" data-orbit-body="jupiter" aria-pressed="false">Юпитер</button>
            </div>
          </div>
          <div class="grid-2 gravity-grid"><div>
          <h2>Падение рядом с Землёй (в одном масштабе)</h2>
          <p>Два камня (1 кг и 10 кг) отпустили одновременно без воздуха на выбранной планете — рядом для сравнения падает камень на Земле.</p>
          <div class="drop-tower">
            <div class="drop-ruler"><span>0 м</span><span id="drop-max-h"></span></div>
            <div class="drop-lane">
              <div class="drop-lane-head" id="drop-world-head"></div>
              <div class="drop-shaft" id="fall-track">
                <div id="fall-marks"></div>
                <div class="drop-pair" id="fall-pair">
                  <span class="stone-sm" title="1 кг">1 кг</span>
                  <span class="stone-lg" title="10 кг">10 кг</span>
                </div>
              </div>
              <div class="drop-lane-foot" id="drop-world-dist"></div>
            </div>
            <div class="drop-lane drop-lane-earth">
              <div class="drop-lane-head">Земля<br><span class="dim">9,81 м/с²</span></div>
              <div class="drop-shaft" id="fall-earth-track">
                <div id="fall-earth-marks"></div>
                <div class="drop-earth-ball" id="fall-earth-ball"></div>
              </div>
              <div class="drop-lane-foot" id="drop-earth-dist"></div>
            </div>
          </div>
          <p id="fall-compare-note" class="orbit-story" aria-live="polite"></p>
          <label for="drop-time">Время от начала падения <span class="math"><i>t</i></span></label>
          <input type="range" id="drop-time" min="0" max="120" value="60">
          <div class="row dim"><span>0 с</span><span id="max-time"></span></div>
          <div class="motion-playback">
            <button class="btn btn-primary" id="play-fall">Отпустить камни</button>
            <button class="btn" data-record id="record-fall"></button>
          </div>
          </div><div class="card"><h2>Почему камни разгоняются и летят вровень?</h2>
          <div id="fall-values" aria-live="polite"></div>
          <p id="fall-explain"></p>
          <details class="gravity-more"><summary>Разобрать скорость и путь по знакам</summary>
            <div id="speed-formula"></div><div id="distance-formula"></div>
          </details>
          <details class="gravity-more"><summary>Масса и вес: что покажут весы?</summary>
            <label for="stone-mass">Масса камня <span class="math"><i>m</i></span> <output id="stone-value"></output></label>
            <input id="stone-mass" type="range" min="1" max="10" value="1">
            <p id="weight-reading" aria-live="polite"></p>
            <p>Вес — сила, с которой камень давит на опору. Если отпустить камень вместе с весами, оба падают с одинаковым ускорением. Весы показывают ноль, хотя масса сохраняется — именно поэтому на орбите невесомость.</p>
          </details>
          </div></div>
        </section>
      </div>`;
    window.SpaceLabUI.bindInternalTabs(root);
    window.SpaceLabFlight.bind(root);
    root.querySelectorAll('.motion-source button').forEach(button=>{
      button.onclick=()=>window.SpaceLabUI.navigateTo('planet','pw-g-origin');
    });
    const get = id => root.querySelector('#'+id);
    const speedLaw = window.SpaceLabFormulas.bind(get('speed-formula'),'speed');
    const distanceLaw = window.SpaceLabFormulas.bind(get('distance-formula'),'distance');
    const orbitLaw = window.SpaceLabFormulas.bind(get('orbit-formula'),'orbit');

    const journal = window.SpaceLabJournal;
    journal.record(get('record-fall'),()=>({kind:'fall',...context,
      time:get('drop-time').valueAsNumber, mass:get('stone-mass').valueAsNumber}));
    journal.record(get('record-orbit'),()=>({kind:'orbit',...context,
      radius:get('orbit-radius').valueAsNumber, phase:get('orbit-phase').valueAsNumber}));
    let orbitBodyId = 'custom';
    selectCustomPlanet = () => { orbitBodyId = 'custom'; };

    function activeOrbitPlanet() {
      if (orbitBodyId !== 'custom' && PRESET_IDS.includes(orbitBodyId)) {
        return bodyFromId(orbitBodyId);
      }
      const label = document.getElementById('world-name')?.textContent || 'Моя планета';
      return {
        ...planet,
        name: label + (context.factor === 1 ? '' : ' · ' + journal.factorLabel(context))
      };
    }

    function ascentPoint(factor, u) {
      const a = -32 * Math.PI / 180;
      const p0x = Math.cos(a), p0y = Math.sin(a);
      const L1 = 0.45 * (factor - 1) + 0.14;
      const p1x = p0x + L1 * Math.cos(a), p1y = p0y + L1 * Math.sin(a);
      const L2 = 0.42 * factor * Math.sin(-a) + 0.10 * (factor - 1);
      const p2x = factor, p2y = -L2;
      const p3x = factor, p3y = 0;
      const t = C.clamp(u, 0, 1), m = 1 - t;
      const x = m**3*p0x + 3*m**2*t*p1x + 3*m*t**2*p2x + t**3*p3x;
      const y = m**3*p0y + 3*m**2*t*p1y + 3*m*t**2*p2y + t**3*p3y;
      const dx = 3*m**2*(p1x - p0x) + 6*m*t*(p2x - p1x) + 3*t**2*(p3x - p2x);
      const dy = 3*m**2*(p1y - p0y) + 6*m*t*(p2y - p1y) + 3*t**2*(p3y - p2y);
      const norm = Math.hypot(dx, dy) || 1;
      return {x, y, vx: dx / norm, vy: dy / norm, r: Math.hypot(x, y)};
    }

    restore = point => {
      open(point.kind);
      const falling = point.kind==='fall';
      if (falling) {
        get('drop-time').value=point.time;
        get('stone-mass').value=point.mass;
        get('stone-mass').closest('details').open=true;
      } else {
        orbitBodyId = 'custom';
        get('orbit-radius').value=point.radius;
        get('orbit-phase').value=point.phase;
        get('orbit-speed').value=100;
      }
      draw();
      const control = get(falling?'drop-time':'orbit-radius');
      control.scrollIntoView({block:'center'});
      control.focus({preventScroll:true});
    };
    setOrbitSpeed = pct => {
      stop();
      get('orbit-speed').value = pct;
      get('orbit-phase').value = 0;
      get('play-orbit').textContent = 'Запустить ракету';
      draw();
      get('orbit-speed').focus({preventScroll:true});
    };
    root.querySelectorAll('[data-speed-preset]').forEach(btn => {
      btn.onclick = () => setOrbitSpeed(Number(btn.dataset.speedPreset));
    });
    root.querySelectorAll('[data-orbit-body]').forEach(btn => {
      btn.onclick = () => {
        stop();
        orbitBodyId = btn.dataset.orbitBody;
        get('orbit-phase').value = 0;
        get('play-orbit').textContent = 'Запустить ракету';
        draw();
      };
    });
    get('orbit-open-builder').onclick = () => window.SpaceLabUI.navigateTo('planet', 'pw-workbench');
    get('fall-open-builder').onclick = () => window.SpaceLabUI.navigateTo('planet', 'pw-workbench');
    get('orbit-to-planet').onclick = () => window.SpaceLabUI.navigateTo('planet', 'pw-workbench');

    function arrowPath(dx, dy, len) {
      if (len < 3) return '';
      const ex = dx * len, ey = dy * len;
      const hx = -dx * 6, hy = -dy * 6;
      const px = -dy * 4.2, py = dx * 4.2;
      return `M0 0L${ex.toFixed(1)} ${ey.toFixed(1)}M${(ex + hx + px).toFixed(1)} ${(ey + hy + py).toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}L${(ex + hx - px).toFixed(1)} ${(ey + hy - py).toFixed(1)}`;
    }

    const regimeColors = {impact:'#fb7185', circle:'#74e1ff', ellipse:'#a78bfa', escape:'#34d399'};
    let currentOrbit, currentPxPerR = 27;

    function buildAscentPath(factor, pxPerR, upTo) {
      const steps = Math.max(2, Math.round(28 * upTo));
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const pt = ascentPoint(factor, (i / steps) * upTo);
        const x = 160 + pt.x * pxPerR;
        const y = 130 - pt.y * pxPerR;
        pts.push((i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1));
      }
      return pts.join('');
    }

    function buildCoastPath(orbit, pxPerR, upTo) {
      if (upTo <= 0) return '';
      const steps = orbit.speedRatio < 0.02 ? Math.max(2, Math.round(12 * upTo)) : Math.max(2, Math.round(120 * upTo));
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const pt = orbit.pointAt((i / steps) * upTo);
        const x = 160 + (pt.x / orbit.planetRadius) * pxPerR;
        const y = 130 - (pt.y / orbit.planetRadius) * pxPerR;
        pts.push((i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1));
      }
      return pts.join('');
    }

    function positionProbe(orbit, phase, pxPerR) {
      const ascending = phase < ASCENT_END;
      const launching = phase > 0 && ascending;
      const tAscent = Math.min(1, phase / ASCENT_END);
      const tCoast = ascending ? 0 : (phase - ASCENT_END) / (1 - ASCENT_END);

      get('orbit-ascent-trail').setAttribute('d', phase > 0 ? buildAscentPath(orbit.radiusFactor, pxPerR, tAscent) : '');
      const flown = get('orbit-flown');
      flown.setAttribute('d', tCoast > 0 ? buildCoastPath(orbit, pxPerR, tCoast) : '');
      flown.setAttribute('stroke', regimeColors[orbit.regime]);
      get('rocket-flame').hidden = !launching;

      let sx, sy, vx, vy, rx, ry, rRatio, vLen;
      if (ascending) {
        const pt = ascentPoint(orbit.radiusFactor, tAscent);
        sx = 160 + pt.x * pxPerR;
        sy = 130 - pt.y * pxPerR;
        vx = pt.vx;
        vy = -pt.vy;
        rx = pt.x;
        ry = pt.y;
        rRatio = pt.r / orbit.radiusFactor;
        vLen = phase === 0 ? 0 : Math.min(34, 8 + 22 * tAscent * Math.max(0.5, orbit.speedRatio));
      } else {
        const pt = orbit.pointAt(tCoast);
        sx = 160 + (pt.x / orbit.planetRadius) * pxPerR;
        sy = 130 - (pt.y / orbit.planetRadius) * pxPerR;
        vx = pt.vx;
        vy = -pt.vy;
        rx = pt.x / orbit.planetRadius;
        ry = pt.y / orbit.planetRadius;
        rRatio = pt.r / orbit.radius;
        vLen = orbit.speedRatio < 0.02 ? 0 : Math.min(36, 14 + 16 * orbit.speedRatio);
      }

      get('satellite').setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`);
      const angleDeg = Math.atan2(vy, vx) * 180 / Math.PI;
      get('rocket-body').setAttribute('transform', `rotate(${angleDeg.toFixed(1)})`);
      get('orbit-v-arrow').setAttribute('d', arrowPath(vx, vy, vLen));
      const rNorm = Math.hypot(rx, ry) || 1;
      const gx = -rx / rNorm, gy = ry / rNorm;
      const gLen = phase === 0 ? 0 : Math.max(12, Math.min(30, 26 / Math.pow(Math.max(0.5, rRatio), 1.2)));
      get('orbit-g-arrow').setAttribute('d', arrowPath(gx, gy, gLen));
    }

    function draw() {
      journal.refreshButtons();
      const customName = document.getElementById('world-name')?.textContent || 'Моя планета';
      const world = activeOrbitPlanet();
      const worldG = world.gravity * C.EARTH_G_SI;
      const worldSpecs = `${number(world.mass)} M⊕ · ${number(world.radius)} R⊕ (${UI.fmtInt(world.radius * C.EARTH_RADIUS_KM)} км) · g = ${number(worldG)} м/с²`;
      get('orbit-planet-title').textContent = `Планета запуска: ${world.name}`;
      get('orbit-planet-specs').textContent = worldSpecs;
      get('fall-planet-title').textContent = `Падение на планете: ${world.name}`;
      get('fall-planet-specs').textContent = worldSpecs;
      root.querySelectorAll('[data-orbit-body]').forEach(btn => {
        const active = btn.dataset.orbitBody === orbitBodyId;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active);
        if (btn.dataset.orbitBody === 'custom') btn.textContent = `Моя (${customName})`;
      });
      get('record-orbit').hidden = orbitBodyId !== 'custom';
      get('record-fall').hidden = orbitBodyId !== 'custom';

      const fraction = get('drop-time').valueAsNumber / 120;
      const fall = C.freeFall(world, fraction);
      const {g, duration, time, speed, distance} = fall;
      const earthDist = 0.5 * C.EARTH_G_SI * time * time;
      const maxH = Math.max(10, 0.5 * Math.max(g, C.EARTH_G_SI) * duration * duration);
      speedLaw(fall);
      distanceLaw(fall);
      get('drop-max-h').textContent = number(maxH) + ' м';
      get('drop-world-head').innerHTML = `${world.name}<br><span class="dim">${number(g)} м/с²</span>`;
      get('drop-world-dist').textContent = number(distance) + ' м';
      get('drop-earth-dist').textContent = number(earthDist) + ' м';
      const marksFor = gVal => [0, 1, 2, 3].filter(s => s <= duration + 1e-6).map(s => {
        const pct = Math.min(100, (0.5 * gVal * s * s / maxH) * 100);
        return `<i style="top:${pct.toFixed(2)}%" title="${s} с"></i>`;
      }).join('');
      get('fall-marks').innerHTML = marksFor(g);
      get('fall-earth-marks').innerHTML = marksFor(C.EARTH_G_SI);
      get('fall-pair').style.top = Math.min(100, (distance / maxH) * 100).toFixed(2) + '%';
      get('fall-earth-ball').style.top = Math.min(100, (earthDist / maxH) * 100).toFixed(2) + '%';

      const ratioG = g / C.EARTH_G_SI;
      get('fall-compare-note').textContent = time === 0
        ? 'Нажми «Отпустить камни» или сдвинь время — увидишь, как камни 1 кг и 10 кг падают строго вровень и обгоняют или отстают от Земли.'
        : Math.abs(ratioG - 1) < 0.02
        ? `За ${number(time)} с камни 1 кг и 10 кг пролетели ${number(distance)} м — точно вровень друг с другом и с Землёй.`
        : ratioG > 1
        ? `За ${number(time)} с оба камня (1 кг и 10 кг) улетели вниз на ${number(distance)} м — в ${number(ratioG)} раза дальше, чем на Земле (${number(earthDist)} м)!`
        : `За ${number(time)} с оба камня (1 кг и 10 кг) пролетели всего ${number(distance)} м — в ${number(1 / ratioG)} раза меньше, чем на Земле (${number(earthDist)} м).`;

      get('fall-values').innerHTML = `<span class="math"><i>g</i> ≈ ${number(g)} м/с<sup>2</sup></span> <span class="dim">(+${number(g)} м/с за 1 с)</span><br>` +
        `<span class="math"><i>t</i> = ${number(time)} с</span>` +
        `<strong><span class="math"><i>v</i> = <i>gt</i> ≈ ${number(speed)} м/с</span></strong>` +
        `<strong><span class="math"><i>s</i> = <span class="mfrac"><span><i>gt</i><sup>2</sup></span><span>2</span></span> ≈ ${number(distance)} м</span></strong>`;
      get('fall-explain').innerHTML = `Без воздуха ускорение <span class="math"><i>g</i></span> не зависит от массы камня: каждую секунду скорость и 1 кг, и 10 кг растёт на <strong>${number(g)} м/с</strong> (единица <span class="math"><span class="mfrac"><span>м/с</span><span>с</span></span> = м/с<sup>2</sup></span>). За двойное время камень проходит вчетверо больший путь: <span class="math"><i>s</i> = <span class="mfrac"><span><i>gt</i><sup>2</sup></span><span>2</span></span></span>.`;
      get('max-time').textContent = number(duration)+' с';
      get('drop-time').setAttribute('aria-valuetext',number(time)+' с');
      const mass = get('stone-mass').valueAsNumber;
      get('stone-value').textContent = mass+' кг';
      get('weight-reading').textContent = `На неподвижной опоре вес P = m × g ≈ ${number(mass*g)} Н. В свободном падении вес равен 0 Н. За ${number(time)} с камень любой массы пролетит ${number(distance)} м.`;

      const factor = get('orbit-radius').valueAsNumber/100;
      const speedRatio = get('orbit-speed').valueAsNumber/100;
      const phase = get('orbit-phase').valueAsNumber/100;
      const orbit = C.launchOrbit(world, factor, speedRatio);
      currentOrbit = orbit;
      orbitLaw(orbit);

      const maxExtent = orbit.regime === 'ellipse'
        ? Math.min(5.2, Math.max(factor * 1.15, orbit.rMax / orbit.planetRadius))
        : orbit.regime === 'escape'
        ? Math.min(4.8, Math.max(factor * 1.9, 2.6))
        : Math.max(factor * 1.15, 2.2);
      const pxPerR = Math.max(16, 110 / maxExtent);
      currentPxPerR = pxPerR;
      get('orbit-planet').setAttribute('r', Math.max(12, pxPerR).toFixed(1));
      get('orbit-ref').setAttribute('r', (factor * pxPerR).toFixed(1));

      const pad = ascentPoint(factor, 0);
      get('orbit-pad').setAttribute('cx', (160 + pad.x * pxPerR).toFixed(1));
      get('orbit-pad').setAttribute('cy', (130 - pad.y * pxPerR).toFixed(1));
      get('orbit-meco').setAttribute('cx', (160 + factor * pxPerR).toFixed(1));
      get('orbit-meco').setAttribute('cy', '130');
      get('orbit-ascent-guide').setAttribute('d', buildAscentPath(factor, pxPerR, 1));

      const track = get('orbit-track');
      track.setAttribute('d', buildCoastPath(orbit, pxPerR, 1));
      track.setAttribute('stroke', regimeColors[orbit.regime]);

      const impact = get('orbit-impact');
      impact.hidden = orbit.regime !== 'impact';
      if (!impact.hidden) {
        const endPt = orbit.pointAt(1);
        const ix = 160 + (endPt.x / orbit.planetRadius) * pxPerR;
        const iy = 130 - (endPt.y / orbit.planetRadius) * pxPerR;
        impact.setAttribute('transform', `translate(${ix.toFixed(1)} ${iy.toFixed(1)})`);
      }
      positionProbe(orbit, phase, pxPerR);

      root.querySelectorAll('[data-speed-preset]').forEach(btn => {
        const target = Number(btn.dataset.speedPreset) / 100;
        const active = Math.abs(orbit.speedRatio - target) < 0.015;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active);
      });

      const regimeMeta = {
        impact: ['badge-rose', 'Прогноз: падение на планету', 'Скорости не хватает, чтобы «промахнуться» мимо горизонта — после выключения двигателя ракета падает на поверхность. Прибавь скорость и запусти снова!'],
        circle: ['badge-cyan', 'Прогноз: круговая орбита · 1-я космическая', 'На высоте старта набрана скорость v₁ = √(g(r) · r). После выключения двигателя ракета падает к центру ровно настолько, насколько уходит горизонт — получается круг.'],
        ellipse: ['badge-violet', 'Прогноз: эллиптическая орбита', orbit.speedRatio < 1
          ? 'Ракета чуть не дотянула до круговой скорости, но высота старта спасла от падения — орбита проседает ближе к планете с обратной стороны.'
          : 'Скорость выше круговой, но меньше скорости отрыва v₂. Планета не отпускает ракету: она улетает к дальней точке и возвращается назад.'],
        escape: ['badge-green', 'Прогноз: отрыв навсегда · 2-я космическая', 'Набрана скорость отрыва v₂ = √2 · v₁ (всего на 41% быстрее круговой). После выключения двигателя притяжение уже не успеет вернуть ракету — она улетает в космос навсегда!']
      };
      const [badgeCls, title, story] = regimeMeta[orbit.regime];
      const stageText = phase === 0
        ? 'На стартовой площадке · нажми «Запустить ракету»'
        : phase < ASCENT_END
        ? `Этап 1 · Взлёт и разгон двигателем (${Math.round((phase / ASCENT_END) * 100)}% до отсечки)`
        : (orbit.regime === 'impact' && phase >= 0.995)
        ? 'Этап 2 · Ракета упала на поверхность'
        : 'Этап 2 · Двигатель выключен, свободный полёт по гравитации';
      get('orbit-stage').textContent = stageText;
      get('orbit-regime').innerHTML = `<span class="badge ${badgeCls}">${title}</span>`;
      get('orbit-story').textContent = story;

      get('speed-label-orbit').textContent = `Скорость после разгона v ≈ ${number(orbit.launchSpeed/1000)} км/с (${number(orbit.speedRatio)} × v₁)`;
      get('orbit-speed').setAttribute('aria-valuetext', `${number(orbit.launchSpeed/1000)} км/с`);
      get('orbit-label').textContent = 'Высота выхода на орбиту r = '+number(factor)+' R ≈ '+UI.fmtInt(orbit.radius/1000)+' км от центра';
      get('orbit-height').textContent = 'Над поверхностью h = r − R ≈ '+UI.fmtInt((orbit.radius-orbit.planetRadius)/1000)+' км';
      get('orbit-comparison').textContent = `На поверхности планеты g = ${number(worldG)} м/с². На высоте выхода делим на ${number(factor)}² → ${number(orbit.acceleration)} м/с² (${number(100/factor**2)}%).`;
      get('orbit-phase').setAttribute('aria-valuetext',Math.round(phase*100)+'% полёта');
      get('orbit-radius').setAttribute('aria-valuetext',number(factor)+' радиуса');
      const tCoast = Math.max(0, (phase - ASCENT_END) / (1 - ASCENT_END));
      get('phase-label').textContent = phase === 0
        ? 'Ход запуска: ракета на старте (0%)'
        : phase < ASCENT_END
        ? `Ход запуска: подъём и разгон (${Math.round((phase / ASCENT_END) * 100)}%)`
        : orbit.period
        ? 'Свободный полёт: '+number(orbit.period*tCoast/60)+' мин из '+number(orbit.period/60)+' мин (период)'
        : (orbit.regime === 'impact' ? 'Свободный полёт до падения: '+Math.round(tCoast*100)+'%' : 'Удаление от планеты: '+Math.round(tCoast*100)+'%');

      const liveSpeedKm = phase < ASCENT_END
        ? (orbit.launchSpeed * (phase / ASCENT_END)) / 1000
        : orbit.launchSpeed / 1000;
      const extraLine = orbit.regime === 'impact'
        ? `Точка падения: угол ${Math.round(orbit.thetaMax * 180 / Math.PI)}° от отсечки`
        : orbit.regime === 'escape'
        ? (orbit.vInf > 50 ? `Уходит вдаль со скоростью v∞ ≈ ${number(orbit.vInf/1000)} км/с` : 'Точная граница отрыва (парабола, v∞ = 0)')
        : `Высота орбиты от ${UI.fmtInt((orbit.rMin - orbit.planetRadius)/1000)} до ${UI.fmtInt((orbit.rMax - orbit.planetRadius)/1000)} км`;
      get('orbit-values').innerHTML = `<strong>${phase < ASCENT_END ? 'Текущая скорость разгона' : 'Скорость выхода'} v ${phase === 0 ? '=' : '≈'} ${number(liveSpeedKm)} км/с</strong>
        <strong>1-я косм. v₁ ≈ ${number(orbit.v1/1000)} км/с · отрыв v₂ ≈ ${number(orbit.v2/1000)} км/с</strong>
        <span class="dim">${extraLine}</span>`;

      const rg = C.computeSchwarzschild(world.mass * C.EARTH_MASS_KG);
      const v2SurfKm = orbit.v2Surface / 1000;
      const ratioToC = (C.C_SI / 1000) / Math.max(v2SurfKm, 1e-6);
      get('orbit-bh-body').innerHTML = `
        <p>У поверхности <strong>${world.name}</strong> скорость отрыва <span class="math"><i>v</i><sub>2</sub> ≈ <strong>${number(v2SurfKm)} км/с</strong></span> — это примерно в ${UI.fmtInt(ratioToC)} раз меньше скорости света (<span class="math"><i>c</i> ≈ 300 000 км/с</span>).</p>
        <p>Если сжимать ту же массу в всё меньший радиус <span class="math"><i>R</i></span>, скорость отрыва <span class="math"><i>v</i><sub>2</sub> = √(<span class="mfrac"><span>2<i>GM</i></span><span><i>R</i></span></span>)</span> растёт. Когда <span class="math"><i>v</i><sub>2</sub></span> доходит до скорости света <span class="math"><i>c</i></span>, не вырывается даже свет:</p>
        <p><span class="math"><i>c</i><sup>2</sup> = <span class="mfrac"><span>2<i>GM</i></span><span><i>R</i><sub>g</sub></span></span></span> &nbsp;→&nbsp; <span class="math"><i>R</i><sub>g</sub> = <span class="mfrac"><span>2<i>GM</i></span><span><i>c</i><sup>2</sup></span></span> ≈ <strong>${UI.fmtRg(rg)}</strong></span>.</p>
      `;
    }
    function playback(kind,slider,duration) {
      const play = get('play-'+kind);
      const record = get('record-'+kind);
      const label = play.textContent;
      let frame = 0, paused = false;
      play.onclick = () => {
        if (frame) return stop();
        if (!paused || slider.valueAsNumber >= Number(slider.max)) {
          slider.value = 0;
          draw();
        }
        const start = performance.now();
        const resume = paused && slider.valueAsNumber < Number(slider.max);
        play.textContent = 'Пауза';
        record.disabled = true;
        let offset = resume ? slider.valueAsNumber / Number(slider.max) : 0;
        stop = () => {
          cancelAnimationFrame(frame);
          frame = 0;
          record.disabled = false;
          draw();
          paused = slider.valueAsNumber > 0 && slider.valueAsNumber < Number(slider.max);
          play.textContent = paused ? 'Продолжить' : label;
          stop = () => {};
        };
        function tick(now) {
          const progress = Math.min(1, offset + Math.max(0, now - start) / (duration() * 1000));
          const previous = slider.value;
          slider.value = progress * Number(slider.max);
          if (slider.value !== previous) draw();
          if (kind === 'orbit') {
            positionProbe(currentOrbit, progress, currentPxPerR);
          } else {
            const world = activeOrbitPlanet();
            const f = C.freeFall(world, progress);
            const maxH = Math.max(10, 0.5 * Math.max(f.g, C.EARTH_G_SI) * f.duration * f.duration);
            get('fall-pair').style.top = Math.min(100, (f.distance / maxH) * 100).toFixed(2) + '%';
            get('fall-earth-ball').style.top = Math.min(100, (0.5 * C.EARTH_G_SI * f.time * f.time / maxH) * 100).toFixed(2) + '%';
          }
          if (progress < 1) frame = requestAnimationFrame(tick);
          else {
            stop();
            paused = false;
            play.textContent = label;
          }
        }
        frame = requestAnimationFrame(tick);
      };
    }
    playback('fall',get('drop-time'),()=>C.freeFall(activeOrbitPlanet(),1).duration);
    playback('orbit',get('orbit-phase'),()=>currentOrbit?.regime==='impact' ? 5.5 : currentOrbit?.regime==='escape' ? 6.5 : 10);
    root.querySelectorAll('.panel').forEach(panel=>panel.addEventListener('activate',()=>stop()));
    get('gravity-motion').oninput = () => {stop();draw();};
    update = draw;
    draw();
  }
  window.SpaceLabMotion = {setPlanet,open,pause:()=>stop(),recall:point=>restore(point)};
  window.SpaceLabModules.motion = {mount};
})();
