(function () {
  'use strict';

  const C = window.SpaceLabCore;
  const UI = window.SpaceLabUI;
  const PRESET_BODIES = ['moon', 'mars', 'earth', 'jupiter'];

  function bodyFromId(id) {
    const b = C.BODIES.find(item => item.id === id);
    if (!b) return null;
    return {
      name: b.name,
      mass: b.massEarth,
      radius: b.realKm / C.EARTH_RADIUS_KM,
      gravity: b.g / C.EARTH_G_SI
    };
  }

  let customPlanet = { name: 'Земля', mass: 1, radius: 1, gravity: 1 };
  let onPlanetChange = () => {};
  let stopPlayback = () => {};

  function setPlanet(p) {
    if (!p) return;
    customPlanet = { ...p };
    onPlanetChange();
  }

  function mount(root) {
    const num = (v, d = 2) => UI.fmt(v, d);
    const frac = UI.frac;

    let bodyId = 'earth';
    let activePresetId = 'earth_leo';
    let activeMissionId = null;
    let showRefTrail = true;
    let camMode = 'auto'; // 'auto' | 'orbit'
    let chartMode = 'g';  // 'g' | 'vh' | 'q'
    let playSpeed = 4;
    let sim = null;
    let refSimCache = {};
    let bet = null;
    let playTime = 0, reportTime = 0;
    let rafId = 0;
    let lastStamp = 0;

    let cfg = { ...C.ROCKET_PRESETS[0].cfg };

    root.innerHTML = `
      <nav class="tabs" role="tablist" aria-label="Разделы ракет">
        <button class="tab-btn active" role="tab" aria-selected="true" data-tab="rk-tab-sim">Запуск на орбиту (2D)</button>
        <button class="tab-btn" role="tab" aria-selected="false" data-tab="rk-tab-exp">Экспедиция: Планета ↔ Луна</button>
      </nav>
      <section class="panel active" id="rk-tab-sim">
      <div class="rk-shell">
        <div class="rk-dock">
          <button class="pill" id="rk-build">Ангар</button>
          <button class="pill" id="rk-flight">Полёт</button>
          <button class="pill" id="rk-report" disabled>Разбор</button>
          <button class="pill" id="rk-library">Мои ракеты</button>
          <span id="rk-summary"></span>
          <button class="btn btn-primary" id="rk-go">ПУСК</button>
        </div>
        <dialog id="rk-log" aria-label="Мои ракеты">
          <form method="dialog"><button class="btn">Закрыть</button></form>
          <h2>Мои ракеты</h2>
          <form id="rk-save"><input aria-label="Название ракеты" maxlength="36" placeholder="Название ракеты"><button class="btn">Сохранить проект</button></form>
          <p id="rk-storage" role="status"></p>
          <div id="rk-compare"></div>
          <div id="rk-records"></div>
        </dialog>
        <header class="rk-top card">
          <div class="rk-bars">
            <div class="rk-bar-group">
              <span class="rk-bar-label">Эталоны</span>
              <div class="pill-group" id="rk-presets" role="group" aria-label="Эталонные пуски">
                ${C.ROCKET_PRESETS.map(p => `<button class="pill" type="button" data-rk-preset="${p.id}">${p.name.replace('Эталон · ', '')}</button>`).join('')}
              </div>
            </div>
            <div class="rk-bar-group">
              <span class="rk-bar-label">Миссии</span>
              <div class="pill-group" id="rk-missions" role="group" aria-label="Инженерные миссии">
                ${C.ROCKET_MISSIONS.map((m, i) => `<button class="pill" type="button" data-rk-mission="${m.id}">Миссия ${i + 1}</button>`).join('')}
                <button class="pill" type="button" data-rk-mission="free">Свободный</button>
              </div>
            </div>
          </div>
        </header>
        <div class="rk-banner" id="rk-banner" aria-live="polite"></div>

        <div class="rk-workspace">
          <div class="rk-left">
            <section class="card rk-model">
              <div class="rk-stage-head"><strong id="rk-site"></strong><button class="pill" id="rk-to-planet">Конструктор планет ↗</button></div>
              <div class="rk-assembly">
                <div id="rk-blueprint"></div>
                <div id="rk-parts" aria-label="Выбор детали"></div>
              </div>
              <div id="rk-palette"></div>
              <div class="rk-mass-strip">
                <div class="rk-mass-bar" id="rk-mass-bar"></div>
                <div class="rk-mass-legend" id="rk-mass-legend"></div>
              </div>
              <div id="rk-predict-box" class="rk-predict-box">
                <div class="rk-predict-title">Как закончится полёт? Прогноз по желанию</div>
                <div class="rk-bets" role="group" aria-label="Прогноз запуска">
                  <button class="pill" type="button" data-rk-bet="no_liftoff" aria-pressed="false">Не оторвётся</button>
                  <button class="pill" type="button" data-rk-bet="suborbital" aria-pressed="false">Не удержится на орбите</button>
                  <button class="pill" type="button" data-rk-bet="orbit" aria-pressed="false">Выйдет на орбиту</button>
                  <button class="pill" type="button" data-rk-bet="escape" aria-pressed="false">Улетит навсегда</button>
                </div>
              </div>

            </section>
            <section class="card rk-stage-card">
              <div class="rk-stage-head">
                <div>
                  <div class="rk-planet-title" id="rk-planet-title"></div>
                  <div class="dim rk-planet-specs" id="rk-planet-specs"></div>
                </div>
                <div class="pill-group rk-cam-pills" role="group" aria-label="Режим камеры">
                  <button class="pill active" type="button" data-rk-cam="auto" aria-pressed="true">Авто-камера</button>
                  <button class="pill" type="button" data-rk-cam="orbit" aria-pressed="false">Вся орбита</button>
                </div>
              </div>

              <div class="rk-canvas-wrap">
                <canvas id="rk-canvas" width="680" height="430" aria-label="2D-симуляция взлёта ракеты, разделения ступеней и орбиты"></canvas>
                <div class="rk-hud-badge" id="rk-phase-badge"></div>
              </div>

              <div class="rk-forces" id="rk-forces" hidden title="Стрелки показывают направление. Малые силы увеличены для видимости.">
                <span>Тяга <b data-force="thrustKn"></b></span>
                <span>Тяжесть <b data-force="weightKn"></b></span>
                <span>Воздух <b data-force="dragKn"></b></span>
              </div>
              <div class="rk-playback">
                <button class="btn btn-primary rk-launch-btn" type="button" id="rk-launch">ПУСК</button>
                <button class="btn" type="button" id="rk-replay" hidden>Заново</button>
                <div class="pill-group rk-speed-group" role="group" aria-label="Скорость воспроизведения">
                  <button class="pill" type="button" data-rk-speed="1">×1</button>
                  <button class="pill active" type="button" data-rk-speed="4">×4</button>
                  <button class="pill" type="button" data-rk-speed="10">×10</button>
                </div>
                <label class="rk-ref-toggle"><input type="checkbox" id="rk-show-ref" checked> След эталона</label>
              </div>

              <div class="rk-scrub-row">
                <span class="dim" id="rk-t-cur">T+0 с</span>
                <input type="range" id="rk-scrubber" min="0" max="1000" value="0" aria-label="Время полёта">
                <span class="dim" id="rk-t-end">T+0 с</span>
              </div>

              <div class="rk-telemetry" id="rk-telemetry" aria-live="polite">
                <div class="rk-tel-cell"><span>Высота</span><strong id="rk-tel-h">0 км</strong></div>
                <div class="rk-tel-cell"><span>Скорость</span><strong id="rk-tel-v">0 км/с</strong></div>
                <div class="rk-tel-cell"><span>Перегрузка</span><strong id="rk-tel-g">1,0 g</strong></div>
                <div class="rk-tel-cell"><span>Ступень / топливо</span><strong id="rk-tel-fuel">1-я · 100%</strong></div>
                <div class="rk-tel-cell"><span>Напор воздуха</span><strong id="rk-tel-q">0 кПа</strong></div>
                <div class="rk-tel-cell"><span>Орбита</span><strong id="rk-tel-orb">—</strong></div>
              </div>

            </section>

            <section class="card rk-outcome-card">
              <div id="rk-verdict" class="rk-verdict" aria-live="polite"></div>
              <div id="rk-events"></div>
              <section id="rk-transfer" hidden></section>
              <div class="rk-chart-box">
                <div class="rk-chart-head">
                  <span class="dim">Профиль разгона</span>
                  <div class="pill-group rk-chart-pills" role="group" aria-label="График телеметрии">
                    <button class="pill active" type="button" data-rk-chart="g" aria-pressed="true">Перегрузка g</button>
                    <button class="pill" type="button" data-rk-chart="vh" aria-pressed="false">Скорость / высота</button>
                    <button class="pill" type="button" data-rk-chart="q" aria-pressed="false">Напор Max-Q</button>
                  </div>
                </div>
                <canvas id="rk-chart" width="600" height="120" aria-label="График перегрузки, скорости и напора воздуха во время разгона"></canvas>
              </div>



              <div class="rk-dv-account" id="rk-dv-account">
                <h3>Баланс скорости в модели · <span class="math">Δ<i>v</i></span></h3>
                <div class="rk-dv-rows" id="rk-dv-rows"></div>
                <div class="rk-dv-sum" id="rk-dv-sum"></div>
              </div>
            </section>
          </div>

          <div class="rk-right">
            <div class="rk-algo-head">
              <button class="pill" data-step="1">Планета</button>
              <button class="pill" data-step="2">Ступени</button>
              <button class="pill" data-step="3">Разгон</button>
              <button class="pill" data-step="4">Разворот</button>
            </div>

            <section class="card rk-step" id="rk-step-1">
              <div class="rk-step-title"><i id="rk-dot-1">1</i><div><h2>Цель и планета</h2><span class="dim">Сначала узнаём, сколько скорости требует планета</span></div></div>
              <div class="pill-group rk-body-picker" id="rk-body-picker" role="group" aria-label="Планета старта">
                <button class="pill" type="button" data-rk-body="custom">Моя планета</button>
                <button class="pill" type="button" data-rk-body="moon">Луна</button>
                <button class="pill" type="button" data-rk-body="mars">Марс</button>
                <button class="pill active" type="button" data-rk-body="earth">Земля</button>
                <button class="pill" type="button" data-rk-body="jupiter">Юпитер</button>
              </div>
              <div class="rk-step-info" id="rk-step1-info"></div>
            </section>

            <section class="card rk-step" id="rk-step-2">
              <div class="rk-step-title"><i id="rk-dot-2">2</i><div><h2>Груз и 2-я ступень</h2><span class="dim">Собираем верх ракеты — его понесёт 1-я ступень</span></div></div>

              <div class="rk-toggles-grid">
                <div>
                  <div class="rk-group-label">Ступени</div>
                  <div class="segmented" role="group" aria-label="Количество ступеней">
                    <button type="button" data-rk-stages="1">1 ступень</button>
                    <button type="button" class="active" data-rk-stages="2">2 ступени</button>
                  </div>
                </div>
                <div>
                  <div class="rk-group-label">Топливо</div>
                  <div class="segmented" role="group" aria-label="Тип топлива">
                    <button type="button" class="active" data-rk-prop="kerosene">Керосин</button>
                    <button type="button" data-rk-prop="hydrogen">Водород</button>
                  </div>
                </div>
              </div>

              <label class="rk-slider-label" for="rk-payload"><span>Масса груза</span><output id="rk-payload-out"></output></label>
              <input type="range" id="rk-payload" min="0.5" max="15" step="0.5" value="3">

              <div id="rk-s2-controls">
                <label class="rk-slider-label" for="rk-fuel2"><span>Топливо 2-й ступени</span><output id="rk-fuel2-out"></output></label>
                <input type="range" id="rk-fuel2" min="2" max="80" step="1" value="36">

                <label class="rk-slider-label" for="rk-thrust2"><span>Тяга двигателя 2-й ступени</span><output id="rk-thrust2-out"></output></label>
                <input type="range" id="rk-thrust2" min="40" max="1000" step="10" value="340">
              </div>

              <div class="rk-step-info" id="rk-step2-info"></div>
            </section>

            <section class="card rk-step" id="rk-step-3">
              <div class="rk-step-title"><i id="rk-dot-3">3</i><div><h2>Первая (разгонная) ступень</h2><span class="dim">Поднимаем всю ракету со стартового стола</span></div></div>

              <label class="rk-slider-label" for="rk-fuel1"><span>Топливо 1-й ступени</span><output id="rk-fuel1-out"></output></label>
              <input type="range" id="rk-fuel1" min="1" max="260" step="1" value="125">

              <label class="rk-slider-label" for="rk-thrust1"><span>Тяга двигателей 1-й ступени</span><output id="rk-thrust1-out"></output></label>
              <input type="range" id="rk-thrust1" min="10" max="6000" step="10" value="2550">
              <div id="rk-last" class="dim"></div>

              <div class="rk-twr-box" id="rk-step3-info"></div>
            </section>

            <section class="card rk-step" id="rk-step-4">
              <div class="rk-step-title"><i id="rk-dot-4">4</i><div><h2>Программа разворота</h2><span class="dim">Компромисс: потери на гравитацию против воздуха</span></div></div>

              <label class="rk-slider-label" for="rk-turn"><span>Начало разворота на высоте</span><output id="rk-turn-out"></output></label>
              <input type="range" id="rk-turn" min="0.5" max="40" step="0.5" value="4">

              <label class="rk-slider-label" for="rk-horiz"><span>Полный горизонт на высоте</span><output id="rk-horiz-out"></output></label>
              <input type="range" id="rk-horiz" min="20" max="280" step="5" value="195">

              <div class="rk-step-info" id="rk-step4-info"></div>
            </section>

            <details class="card gravity-more rk-glassbox">
              <summary>Стеклянный ящик: формулы и как считать на бумаге</summary>
              <div id="rk-glassbox-body"></div>
            </details>
          </div>
        </div>
      </div>
      </section>
      <section class="panel" id="rk-tab-exp"></section>
    `;

    UI.bindInternalTabs(root);

    const $ = id => root.querySelector('#' + id);
    const canvas = $('rk-canvas');
    const ctx = canvas.getContext('2d');
    const chartCanvas = $('rk-chart');
    const cctx = chartCanvas.getContext('2d');

    const shell = root.querySelector('.rk-shell');
    const logKey = 'spaceLab.rockets.v1';
    let savedPlanet = null, recorded = false, records = [], persistent = true;
    try {
      const data = JSON.parse(localStorage.getItem(logKey) || '[]');
      if (Array.isArray(data)) records = data.filter(r => r?.cfg && r.planet);
    } catch { persistent = false; }

    function complete() {
      return Boolean(sim && playTime >= sim.tTotal);
    }

    function selectStep(n) {
      root.querySelectorAll('.rk-step').forEach(el => el.hidden = el.id !== 'rk-step-' + n);
      root.querySelectorAll('[data-step]').forEach(el => el.setAttribute('aria-pressed', el.dataset.step === String(n)));
    }

    function view(name, scroll = true) {
      if (name !== 'flight') stop();
      shell.dataset.view = name;
      for (const id of ['build','flight','report']) {
        $('rk-' + id).setAttribute('aria-pressed', name === id);
      }
      $('rk-go').textContent = name === 'build' ? 'ПУСК' : name === 'report' ? 'Изменить' : complete() ? 'К разбору' : sim ? 'К итогу' : 'ПУСК';
      renderCanvas();
      renderChart();
      if (scroll) {
        const target = name === 'build' && matchMedia('(max-width: 900px)').matches
          ? root.querySelector('.rk-right') : shell;
        target.scrollIntoView({block:'start'});
      }
    }

    function prepare(step) {
      savedPlanet = null;
      part = step===3 ? 'fuel1' : 'payloadTons';
      if (activeMissionId === 'm4_relay') cfg.load = 'Спутник связи';
      selectStep(step);
      markDirty(true);
      view('build', false);
    }

    function finish() {
      if (!recorded) {
        window.SpaceLabRocketOrbit.mount($('rk-transfer'), sim);
        flightReport();
        storeRecord('');
        recorded = true;
      }
      renderOutcomeAndBanner();
      updateBuilderUI();
      view('report');
    }

    function storeRecord(name) {
      const result = !name ? { peak: sim.maxG, orbit: sim.hpKm, outcome: sim.outcome==='suborbital' && sim.periPt ? 'low' : sim.outcome } : null;
      records.unshift({name, result, cfg:{...cfg}, bodyId, planet:getActivePlanet(),
        mission:activeMissionId, mass:C.rocketMassBudget(getProfile(), cfg).m0});
      let flights = 0;
      records = records.filter(r => !r.result || ++flights <= 20);
      try { localStorage.setItem(logKey, JSON.stringify(records)); }
      catch { persistent = false; }
    }

    function showRecords() {
      $('rk-storage').textContent = persistent ? 'Проекты и последние 20 испытаний хранятся в этом браузере.' : 'Хранилище недоступно. Новые записи действуют до перезагрузки.';
      const box = $('rk-records');
      box.replaceChildren();
      const chosen = new Set();
      const comparison = $('rk-compare');
      comparison.textContent = 'Отметь две записи для сравнения.';
      function compare() {
        comparison.replaceChildren();
        if (chosen.size < 2) {
          comparison.textContent = chosen.size ? 'Выбери ещё одну запись.' : 'Отметь две записи для сравнения.';
          return;
        }
        const table = document.createElement('table');
        const fields = [
          ['Проект', r => r.name || 'Пуск ' + (records.length - records.indexOf(r))],
          ['Мир', r => r.planet.name], ['Топливо', r => r.cfg.propellant === 'kerosene' ? 'Керосин' : 'Водород'], ['Масса, т', r => num(r.mass,1)],
          ['Груз', r => cargo(r.cfg).name + ' · ' + num(r.cfg.payloadTons,1) + ' т'],
          ['Баки, т топлива', r => [r.cfg.fuel1, r.cfg.fuel2].slice(0,r.cfg.stages).map(v => num(v,1)).join(' + ')],
          ['Тяга, кН', r => [r.cfg.thrust1,r.cfg.thrust2].slice(0,r.cfg.stages).join(' / ')],
          ['Разворот, км', r => r.cfg.turnAltKm + '–' + r.cfg.horizAltKm],
          ['Пик, g', r => r.result && r.result.outcome !== 'no_liftoff' ? num(r.result.peak,2) : '—'],
          ['Итог', r => r.result ? outcome[r.result.outcome] : 'Проект']
        ];
        for (const [label,read] of fields) {
          const row = table.insertRow();
          row.insertCell().textContent = label;
          for (const item of chosen) row.insertCell().textContent = read(item);
          if (row.cells[1].textContent !== row.cells[2].textContent) row.className = 'different';
        }
        comparison.append(table);
        comparison.scrollIntoView({block:'nearest'});
      }
      const outcome = {orbit:'Орбита',escape:'Улёт',no_liftoff:'Без отрыва',suborbital:'Падение',low:'Низкая орбита'};
      records.forEach(r => {
        const row = document.createElement('article');
        const title = document.createElement('strong');
        const info = document.createElement('p');
        const open = document.createElement('button');
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.onchange = () => {
          if (checkbox.checked) chosen.add(r);
          else chosen.delete(r);
          box.querySelectorAll('input').forEach(el => el.disabled = chosen.size === 2 && !el.checked);
          compare();
        };
        label.append(checkbox,' Сравнить');
        title.textContent = (r.name || outcome[r.result.outcome] || 'Испытание') + ' · ' + r.planet.name;
        info.textContent = cargo(r.cfg).name + ' · ' + num(r.cfg.payloadTons,1) + ' т · старт ' + num(r.mass,1) + ' т · тяга ' + num(r.cfg.thrust1,0) + ' кН · ' +
          (r.cfg.propellant === 'kerosene' ? 'керосин' : 'водород') + ' · топливо ' + num(r.cfg.fuel1,1) +
          (r.cfg.stages === 2 ? ' + ' + num(r.cfg.fuel2,1) : '') + ' т · разворот ' + r.cfg.turnAltKm + '–' + r.cfg.horizAltKm + ' км' +
          (r.result && r.result.outcome !== 'no_liftoff' ? ' · пик ' + num(r.result.peak,2) + ' g' : '') +
          (r.result?.outcome === 'orbit' ? ' · перицентр ' + num(r.result.orbit,0) + ' км' : '');
        open.className = 'pill';
        open.textContent = 'В ангар';
        open.onclick = () => {
          cfg = {...r.cfg};
          bodyId = r.bodyId;
          activeMissionId = r.mission;
          savedPlanet = bodyId === 'custom' ? r.planet : null;
          syncSlidersToPlanetAndCfg();
          selectStep(1);
          markDirty();
          $('rk-log').close();
          view('build');
        };
        row.append(title,info,open,label);
        box.append(row);
      });
    }

    $('rk-library').onclick = () => { showRecords(); $('rk-log').showModal(); };
    $('rk-save').onsubmit = e => {
      e.preventDefault();
      const input = e.target.querySelector('input');
      storeRecord(input.value.trim() || 'Проект ' + (records.filter(r => r.name).length + 1));
      input.value = '';
      showRecords();
    };
    root.querySelectorAll('[data-step]').forEach(el => el.onclick = () => selectStep(el.dataset.step));
    $('rk-build').onclick = () => {
      view('build',false);
      shell.scrollIntoView({block:'start'});
    };
    $('rk-flight').onclick = () => view('flight');
    $('rk-report').onclick = () => view('report');
    $('rk-go').onclick = () => {
      if (shell.dataset.view === 'report') view('build');
      else if (shell.dataset.view === 'build' || !sim) runLaunch();
      else {
        stop();
        playTime = sim.tTotal;
        updateTelemetry();
        finish();
        updatePlaybackButtons();
      }
    };

    const loads = [
      {name:'Зонд', tons:0.5, purpose:'Измерить состав атмосферы', icon:'<circle cx="16" cy="18" r="8"/><path d="M16 10V2M4 7l6 6M28 7l-6 6M12 24l-4 6m12-6 4 6"/>'},
      {name:'Спутник связи', tons:3, purpose:'Передавать сигналы с орбиты', icon:'<path d="M1 11h8v10H1zm22 0h8v10h-8zM9 16h14M16 9V4M11 2q5 7 10 0"/><rect x="11" y="9" width="10" height="15" rx="2"/>'},
      {name:'Телескоп', tons:6, purpose:'Снимать далёкие звёзды', icon:'<path d="M6 6h20v17H6zM6 11h20M9 23l-4 6m18-6 4 6M16 23v7"/><ellipse cx="16" cy="6" rx="10" ry="3"/>'},
      {name:'Модуль станции', tons:12, purpose:'Доставить научную лабораторию', icon:'<path d="M2 12h28v9H2zM9 4h14v24H9zM9 9h14M9 23h14"/><circle cx="16" cy="16" r="4"/>'}
    ];
    const cargo = design => loads.find(l => l.name === design.load && l.tons === design.payloadTons) ||
      {name:'Свой груз',icon:'<path d="M4 7h24v19H4zM4 12h24M16 7v19"/>'};
    const parts = [
      ['payloadTons','Груз'], ['fuel2','Бак 2'], ['thrust2','Двигатель 2'],
      ['fuel1','Бак 1'], ['thrust1','Двигатели 1']
    ];
    let part = 'payloadTons';
    const controls = $('rk-parts');
    const palette = $('rk-palette');
    function showParts() {
      const relay = activeMissionId === 'm4_relay';
      if (relay || (part.endsWith('2') && cfg.stages===1)) part = 'fuel1';
      const load = cargo(cfg);
      for (const button of controls.children) {
        const key = button.dataset.part;
        const absent = key.endsWith('2') && cfg.stages===1;
        button.hidden = absent && key==='thrust2';
        button.disabled = relay && key!=='fuel1';
        button.setAttribute('aria-pressed',key===part);
        button.querySelector('strong').textContent = absent ? '+ Ступень 2' :
          key==='payloadTons' ? load.name : parts.find(([k]) => k===key)[1];
        button.querySelector('span').textContent = absent ? 'Установить' :
          num(cfg[key],1) + (key.startsWith('thrust') ? ' кН' : ' т');
      }
      const lunar = bodyId==='moon';
      const kits = {fuel1:lunar?[2,3,4,5]:[60,125,160,230], fuel2:[12,24,36,60],
        thrust1:lunar?[20,30,60,120]:[1500,2250,2550,3600], thrust2:[160,280,340,520]};
      const active = document.activeElement;
      const index = [...palette.querySelectorAll('button')].indexOf(active);
      const choices = part==='payloadTons' ? loads.map((l,i) => `
        <button class="pill" data-load="${i}" aria-pressed="${load===l}">
          <svg viewBox="0 0 32 32" aria-hidden="true">${l.icon}</svg>${l.name} · ${num(l.tons,1)} т
        </button>`).join('') :
        kits[part].map(v=>`<button class="pill" data-install="${v}" aria-pressed="${v===cfg[part]}">${v} ${part.startsWith('fuel')?'т':'кН'}</button>`).join('');
      palette.innerHTML = `<div class="rk-kit-head"><strong>${parts.find(([k])=>k===part)[1]}</strong>
        <button class="pill" data-fine>Точная настройка ↓</button></div>
        <div class="rk-kits">${choices}</div>
        <p class="dim">${part==='payloadTons' ? (load.purpose || 'Выбери груз или задай массу вручную.') : part.startsWith('fuel') ? 'Выбери бак с топливом. Чем он больше, тем тяжелее его стенки.' : 'Более мощный двигатель добавляет тягу и массу.'}</p>
        ${part.endsWith('2') ? '<button class="pill" data-remove>Снять вторую ступень</button>' : ''}`;
      if (index>=0) palette.querySelectorAll('button')[index]?.focus({preventScroll:true});
    }

    function editPart(key) {
      const id = key==='payloadTons' ? 'payload' : key;
      selectStep(id==='payload' || id.endsWith('2') ? 2 : id.endsWith('1') ? 3 : 4);
      view('build',false);
      const field = $('rk-'+id);
      field.focus({preventScroll:true});
      field.scrollIntoView({block:'center'});
    }

    for (const [key,name] of parts) {
      const button = document.createElement('button');
      button.className = 'rk-part';
      button.dataset.part = key;
      button.innerHTML = '<strong>'+name+'</strong><span></span>';
      button.onclick = () => {
        part = key;
        if (key==='fuel2' && cfg.stages===1) setStages(2);
        else showParts();
        if (palette.getBoundingClientRect().bottom > innerHeight || root.querySelector('.rk-assembly').getBoundingClientRect().top < 90) {
          root.querySelector('.rk-assembly').scrollIntoView({block:'start'});
        }
      };
      controls.append(button);
    }
    palette.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.hasAttribute('data-fine')) return editPart(part);
      if (btn.hasAttribute('data-remove')) {
        setStages(1);
        controls.querySelector('[data-part=fuel2]').focus({preventScroll:true});
        return;
      }
      if (btn.dataset.load!==undefined) {
        const l = loads[Number(btn.dataset.load)];
        cfg.load = l.name;
        cfg.payloadTons = l.tons;
      } else cfg[part] = Number(btn.dataset.install);
      syncSlidersToPlanetAndCfg();
      markDirty();
    };

    function flightReport() {
      const box = $('rk-events');
      const off = sim.outcome==='no_liftoff';
      const low = sim.outcome==='suborbital' && sim.periPt;
      const relay = activeMissionId==='m4_relay';
      const peak = sim.frames.reduce((a,f) => f.gLoad>a.gLoad ? f : a);
      const risk = sim.overG || (activeMissionId==='m1_liftoff' && sim.maxG>5.5);
      function adjustment() {
        if (relay) return 'fuel1';
        if (off || activeMissionId==='m1_liftoff') return 'thrust1';
        if (activeMissionId==='m3_turn') return 'turn';
        if (activeMissionId==='m2_staging') {
          if (cfg.stages===1) return 'fuel2';
          return cfg.payloadTons<3 ? 'payloadTons' : 'fuel1';
        }
        if (risk) return 'thrust'+peak.stage;
        return sim.outcome==='suborbital' ? 'turn' : 'fuel1';
      }
      const key = adjustment();
      const labels = {payloadTons:'Изменить груз',thrust1:'Тяга первой ступени',thrust2:'Тяга второй ступени',turn:'Настроить разворот',fuel1:'Запас топлива',fuel2:'Сравнить ступени'};
      const points = sim.frames.concat(sim.coastPoints);
      const high = Math.max(1, ...points.map(f=>f.h/1000),sim.profile.hSafe);
      const y = km => 106 - 87 * Math.sqrt(Math.max(0,km)/high);
      const x = i => 14 + 292*i/Math.max(1,points.length-1);
      const events = [];
      const add = (i,label,value) => events.push({i,label,value});
      if (!off) {
        if (sim.maxQ_kPa>0.01) {
          const q = sim.frames.reduce((a,f)=>f.qKpa>a.qKpa?f:a);
          add(sim.frames.indexOf(q),'Напор',num(q.qKpa,1)+' кПа');
        }
        if (sim.sepT!==null) add(sim.frames.findIndex(f=>f.t>=sim.sepT),'Сброс',num(sim.sepAltKm,1)+' км');
        add(sim.frames.indexOf(peak),'Перегрузка',num(peak.gLoad,2)+' g');
        add(sim.frames.length-1,sim.crashed?'Удар':'Отсечка',num(sim.cutoffVKm,2)+' км/с');
        if (sim.impactPt) add(points.length-1,'Падение','0 км');
        if (low) {
          const min = sim.coastPoints.reduce((a,f)=>a.h<f.h?a:f);
          add(points.indexOf(min),'Низкая точка',num(sim.hpKm,1)+' км');
        }
        events.sort((a,b)=>a.i-b.i);
      }
      const bar = (name,v,color) => `<div>${name} · ${num(v,1)} кН<div class="rk-bar"><i style="width:${100*v/Math.max(sim.budget.weightKn,sim.budget.thrust1)}%;background:${color}"></i></div></div>`;
      const line = points.map((f,i)=>x(i)+','+y(f.h/1000)).join(' ');
      box.innerHTML = `<div class="rk-kit-head"><h3>${off?'На стартовом столе':'Ход полёта'}</h3>
        <button class="pill" id="rk-fix">${labels[key]} →</button></div>
        ${off ? bar('Тяга',sim.budget.thrust1,'#ffc45e')+bar('Вес',sim.budget.weightKn,'#87dfff') :
          `<svg viewBox="0 0 320 120" aria-label="Профиль высоты по ходу полёта" role="img">
            <path d="M14 106H306" stroke="#607aa1"/>
            <polyline points="${line}" stroke="#8be6ff" stroke-width="2" fill="none"/>
            ${events.map(({i})=>`<circle cx="${x(i)}" cy="${y(points[i].h/1000)}" r="4" fill="${points[i]===peak&&risk||i===points.length-1?'#ff887d':'#ffc966'}"/>`).join('')}
            <circle id="rk-cursor" r="8" fill="none" stroke="white" stroke-width="1.6"/>
          </svg>
          <div class="rk-events-row">${events.map(({label,value},j)=>`<button class="pill" data-event="${j}">${label}<strong>${value}</strong></button>`).join('')}</div>
          <p role="status" id="rk-moment"></p>
          <button class="pill" id="rk-frame">Показать кадр</button>
          <small class="dim">Выбери событие под графиком. Высота показана в нелинейном масштабе, по горизонтали идут кадры полёта.</small>`}
        ${risk && !off ? `<p class="rk-warn-note">Пик перегрузки пришёлся на ступень ${peak.stage}.</p>`:''}`;
      $('rk-fix').onclick = () => {
        if (key==='fuel2' && cfg.stages===1) {
          view('build',false);
          selectStep(2);
          const toggle=root.querySelector('[data-rk-stages="2"]');
          toggle.focus({preventScroll:true});
          toggle.scrollIntoView({block:'center'});
        } else editPart(key);
      };
      if (off) return;
      function inspect(j) {
        const event = events[j], frame = points[event.i];
        reportTime = frame.t ?? sim.tBurn;
        $('rk-frame').onclick = () => {
          stop();
          playTime = frame.t ?? sim.tBurn + frame.u * sim.coastVisualSec;
          updateTelemetry();
          renderOutcomeAndBanner();
          updatePlaybackButtons();
          view('flight');
        };
        renderChart();
        const cursor = $('rk-cursor');
        cursor.setAttribute('cx',x(event.i));
        cursor.setAttribute('cy',y(frame.h/1000));
        box.querySelectorAll('[data-event]').forEach((btn,i)=>btn.setAttribute('aria-pressed',j===i));
        $('rk-moment').textContent = [frame.t===undefined?'Свободный полёт':'T+'+num(frame.t,2)+' с',
          event.label, num(frame.h/1000,2)+' км',num(frame.v/1000,2)+' км/с',
          frame.burning?'Ступень '+frame.stage:'Без тяги'].join(' · ');
      }
      box.querySelectorAll('[data-event]').forEach((btn,j)=>btn.onclick=()=>inspect(j));
      inspect(events.length-1);
    }

    function drawBlueprint(b, profile) {
      showParts();
      $('rk-site').textContent = profile.name + ' · ' + (cfg.stages === 2 ? '2 ступени' : '1 ступень');
      $('rk-summary').textContent = num(b.m0,1) + ' т   ·   TWR ' + num(b.twr1,2);
      const h1 = 62 + 79 * Math.sqrt(cfg.fuel1 / 260);
      const h2 = cfg.stages === 2 ? 48 + 40 * Math.sqrt(cfg.fuel2 / 80) : 0;
      const base = 322, joint = base - h1, top = joint - h2;
      function stage(i,y,h,w,color) {
        const nozzle = 8 + Math.min(13, Math.sqrt(cfg["thrust"+i])/5);
        return `<g transform="translate(210 ${y})">
          <rect x="${-w}" width="${2*w}" height="${h-13}" fill="url(#rk-metal)" rx="4"/>
          <rect x="${-w}" y="5" width="${2*w}" height="7" fill="${color}"/>
          <rect x="-5" y="17" width="10" height="${h-34}" rx="4" fill="#162540"/>
          <rect x="-3" y="19" width="6" height="${h-38}" rx="3" fill="${color}"/>
          <path d="M-8 ${h-14}h16L${nozzle} ${h}H${-nozzle}Z" fill="url(#rk-metal)" stroke="#526985"/>
          <path stroke="#d3ebff" d="M${-w} 16h${2*w}M${-w} ${h-20}h${2*w}" opacity=".42"/>
          <path d="M-6 17v${h-35}M6 17v${h-35}" stroke="#223356" opacity=".8"/>
        </g>`;
      }
      $('rk-blueprint').innerHTML = `<svg viewBox="0 0 420 352" role="img" aria-label="Схема ракеты. Масса топлива и тяга по ступеням">
        <defs><linearGradient id="rk-metal"><stop stop-color="#657c9d"/><stop offset=".32" stop-color="#fff"/><stop offset=".62" stop-color="#d5e5f6"/><stop offset="1" stop-color="#526685"/></linearGradient></defs>
        <path d="M28 323H392M90 331H330M149 340H271" stroke="#618ab9" stroke-width="2"/>
        <path d="M164 322V${top+6}h22 M152 322V${top+6}h12" stroke="#506991" fill="none" stroke-width="3"/>
        <path d="M190 ${top}q0 -32 20 -50q20 18 20 50Z" fill="url(#rk-metal)"/>
        <g transform="translate(199 ${top-27}) scale(.7)" fill="#163454" stroke="#89edff" stroke-width="2">${cargo(cfg).icon}</g>
        ${h2 ? stage(2, joint-h2,h2,20,'#c4abff') : ''}
        <path d="M186 276l-20 38h88l-20 -38" fill="#6a83ad"/>
        ${stage(1,joint,h1,25,'#ffca64')}
        <path stroke="#89a4cb" fill="none" opacity=".65" d="M113 69H147L192 ${top-12}
          M114 203H138L185 ${joint+25} M111 270H149L193 315
          ${h2 ? `M305 104H277L230 ${top+20} M310 175H280L224 ${joint-7}` : ''}"/>
      </svg>`;
      $('rk-blueprint').querySelector('svg').onclick = e => {
        const svg = e.currentTarget;
        const pos = new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        if (Math.abs(pos.x-210)>50) return;
        const key = pos.y<top ? 'payloadTons' : pos.y<joint ? (pos.y<joint-18?'fuel2':'thrust2') :
          pos.y<base-20?'fuel1':'thrust1';
        controls.querySelector(`[data-part="${key}"]`).click();
      };
      const prev = records.find(r => r.result && r.bodyId === bodyId && (bodyId !== 'custom' ||
        (r.planet.mass === getActivePlanet().mass && r.planet.radius === getActivePlanet().radius)) && r.mission === activeMissionId);
      const limit = activeMissionId === 'm1_liftoff' ? 'Цель · TWR > 1,2 и пик ≤ 5,5 g. ' : '';
      $('rk-last').textContent = limit + (prev ? 'Прошлый пуск · ' + num(prev.cfg.thrust1,0) + ' кН · ' + num(prev.cfg.fuel1,1) + ' т топлива · ' +
        (prev.result.outcome === 'no_liftoff' ? 'без отрыва' : 'пик ' + num(prev.result.peak,2) + ' g') : '');
    }

    function getActivePlanet() {
      if (savedPlanet) return savedPlanet;
      if (bodyId !== 'custom' && PRESET_BODIES.includes(bodyId)) return bodyFromId(bodyId);
      const customName = savedPlanet?.name || document.getElementById('world-name')?.textContent || customPlanet.name || 'Моя планета';
      return { ...customPlanet, name: customName };
    }

    function getProfile() {
      return C.rocketPlanetProfile(getActivePlanet(), bodyId);
    }

    function getRefSim(bId) {
      const preset = bId === 'moon' ? C.ROCKET_PRESETS[1] : (bId === 'earth' ? C.ROCKET_PRESETS[0] : null);
      if (!preset) return null;
      if (!refSimCache[preset.id]) {
        refSimCache[preset.id] = C.simulateRocketLaunch(getActivePlanet(), preset.bodyId, preset.cfg);
      }
      return refSimCache[preset.id];
    }

    function stop() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      lastStamp = 0;
      updatePlaybackButtons();
    }
    stopPlayback = stop;

    function syncSlidersToPlanetAndCfg() {
      const isMoon = bodyId === 'moon';
      const isMars = bodyId === 'mars';
      const f1 = $('rk-fuel1'), t1 = $('rk-thrust1'), hSlider = $('rk-horiz');
      if (isMoon) {
        f1.min = '1'; f1.max = '40'; f1.step = '0.1';
        t1.min = '10'; t1.max = '400'; t1.step = '2';
        hSlider.min = '15'; hSlider.max = '150'; hSlider.step = '5';
      } else if (isMars) {
        f1.min = '5'; f1.max = '160'; f1.step = '1';
        t1.min = '40'; t1.max = '2000'; t1.step = '10';
        hSlider.min = '30'; hSlider.max = '220'; hSlider.step = '5';
      } else {
        f1.min = '5'; f1.max = '260'; f1.step = '1';
        t1.min = '100'; t1.max = '6000'; t1.step = '10';
        hSlider.min = '40'; hSlider.max = '280'; hSlider.step = '5';
      }
      // Keep transferred designs representable even outside the body's usual slider range.
      for (const [slider,value] of [[f1,cfg.fuel1],[t1,cfg.thrust1],[hSlider,cfg.horizAltKm]]) {
        slider.min = Math.min(Number(slider.min), value);
        slider.max = Math.max(Number(slider.max), value);
        if (!Number.isInteger((value - Number(slider.min)) / Number(slider.step))) slider.step = '0.1';
      }
      $('rk-payload').step = Number.isInteger(cfg.payloadTons * 2) ? '0.5' : '0.1';
      $('rk-payload').value = cfg.payloadTons;
      $('rk-fuel2').value = cfg.fuel2;
      $('rk-thrust2').value = cfg.thrust2;
      f1.value = C.clamp(cfg.fuel1, Number(f1.min), Number(f1.max));
      t1.value = C.clamp(cfg.thrust1, Number(t1.min), Number(t1.max));
      $('rk-turn').value = C.clamp(cfg.turnAltKm, 0.5, 40);
      hSlider.value = C.clamp(cfg.horizAltKm, Number(hSlider.min), Number(hSlider.max));
    }

    function updatePlaybackButtons() {
      const btn = $('rk-launch');
      $('rk-replay').hidden = !sim || complete();
      btn.textContent = rafId ? 'Пауза' : sim && playTime > 0 && !complete() ? 'Продолжить' : 'ПУСК';
    }

    function stateAtTime(s, t) {
      if (!s || !s.frames.length) return null;
      if (t <= 0) return { ...s.frames[0], coasting: false, coastFrac: 0 };
      if (t <= s.tBurn || !s.coastPoints || s.coastPoints.length < 2) {
        const clampedT = Math.min(t, s.tBurn);
        if (clampedT >= s.tBurn) return { ...s.frames[s.frames.length - 1], coasting: false, coastFrac: 0 };
        let lo = 0, hi = s.frames.length - 1;
        while (lo + 1 < hi) {
          const mid = (lo + hi) >> 1;
          if (s.frames[mid].t <= clampedT) lo = mid;
          else hi = mid;
        }
        const a = s.frames[lo], b = s.frames[hi];
        const u = b.t > a.t ? (clampedT - a.t) / (b.t - a.t) : 0;
        return {
          t: clampedT,
          x: a.x + (b.x - a.x) * u,
          y: a.y + (b.y - a.y) * u,
          vx: a.vx + (b.vx - a.vx) * u,
          vy: a.vy + (b.vy - a.vy) * u,
          thx: a.thx + (b.thx - a.thx) * u,
          thy: a.thy + (b.thy - a.thy) * u,
          h: a.h + (b.h - a.h) * u,
          v: a.v + (b.v - a.v) * u,
          vr: a.vr + (b.vr - a.vr) * u,
          vt: a.vt + (b.vt - a.vt) * u,
          pitch: a.pitch + (b.pitch - a.pitch) * u,
          stage: a.stage,
          burning: a.burning,
          fuelFrac: a.stage===b.stage ? a.fuelFrac + (b.fuelFrac - a.fuelFrac) * u : a.fuelFrac,
          thrustKn: a.thrustKn, dragKn: a.dragKn, weightKn: a.weightKn,
          gLoad: a.gLoad + (b.gLoad - a.gLoad) * u,
          qKpa: a.qKpa + (b.qKpa - a.qKpa) * u,
          dvT: a.dvT + (b.dvT - a.dvT) * u,
          dvG: a.dvG + (b.dvG - a.dvG) * u,
          dvD: a.dvD + (b.dvD - a.dvD) * u,
          dvS: a.dvS + (b.dvS - a.dvS) * u,
          coasting: false,
          coastFrac: 0
        };
      }

      // Free Keplerian coasting phase (tBurn < t <= tTotal)
      const cFrac = C.clamp((t - s.tBurn) / Math.max(1, s.coastVisualSec), 0, 1);
      const pts = s.coastPoints;
      const fIdx = cFrac * (pts.length - 1);
      const i0 = Math.min(pts.length - 2, Math.floor(fIdx));
      const u = fIdx - i0;
      const a = pts[i0], b = pts[i0 + 1];
      const cx = a.x + (b.x - a.x) * u;
      const cy = a.y + (b.y - a.y) * u;
      const cvx = a.vx + (b.vx - a.vx) * u;
      const cvy = a.vy + (b.vy - a.vy) * u;
      const cv = Math.hypot(cvx, cvy);
      const lastBurn = s.frames[s.frames.length - 1];
      return {
        t,
        x: cx, y: cy, vx: cvx, vy: cvy,
        thx: cv > 1 ? cvx / cv : 0, thy: cv > 1 ? cvy / cv : 1,
        h: a.h + (b.h - a.h) * u,
        v: cv,
        vr: a.vr + (b.vr - a.vr) * u,
        vt: a.vt + (b.vt - a.vt) * u,
        pitch: Math.PI / 2,
        stage: lastBurn.stage,
        burning: false,
        fuelFrac: 0,
        gLoad: 0,
        qKpa: 0,
        dvT: s.dvThrust, dvG: s.dvGrav, dvD: s.dvDrag, dvS: s.dvSteer,
        coasting: true,
        coastFrac: cFrac
      };
    }

    function boosterPosAtTime(s, t) {
      if (!s || !s.stage1Drop || !s.stage1Drop.length || s.sepT === null || t < s.sepT) return null;
      const arr = s.stage1Drop;
      if (t >= arr[arr.length - 1].t) return null;
      for (let i = 0; i < arr.length - 1; i++) {
        if (arr[i].t <= t && t <= arr[i + 1].t) {
          const u = (t - arr[i].t) / Math.max(0.01, arr[i + 1].t - arr[i].t);
          return { x: arr[i].x + (arr[i + 1].x - arr[i].x) * u, y: arr[i].y + (arr[i + 1].y - arr[i].y) * u };
        }
      }
      return null;
    }

    function drawArrow(c, x1, y1, dx, dy, len, color) {
      if (len < 6) return;
      const ex = x1 + dx * len, ey = y1 + dy * len;
      const hx = -dx * 6, hy = -dy * 6;
      const px = -dy * 3.8, py = dx * 3.8;
      c.save();
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(ex, ey);
      c.moveTo(ex + hx + px, ey + hy + py);
      c.lineTo(ex, ey);
      c.lineTo(ex + hx - px, ey + hy - py);
      c.stroke();
      c.restore();
    }

    function drawMapTag(c, sx, sy, text, color, W, H) {
      c.save();
      c.font = '600 11px system-ui, -apple-system, sans-serif';
      const padX = 6, tw = c.measureText(text).width + padX * 2, th = 19;
      const tx = C.clamp(sx + 8, 8, W - tw - 8);
      const ty = C.clamp(sy - th - 6, H < 270 ? 52 : 40, H - th - 26);
      c.fillStyle = 'rgba(7, 13, 30, 0.86)';
      c.strokeStyle = color;
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(tx, ty, tw, th, 6);
      c.fill();
      c.stroke();
      c.fillStyle = color;
      c.fillText(text, tx + padX, ty + 13);
      c.restore();
    }

    function renderCanvas() {
      if (shell.dataset.view !== 'flight') return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const W = Math.max(260, Math.round(rect.width || 640));
      const H = Math.max(230, Math.round(rect.height || 400));
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      ctx.save();
      ctx.scale(dpr, dpr);

      const frame = sim && stateAtTime(sim,playTime);
      const sky = frame && sim.profile.rho0 > 0 && camMode === 'auto' && !frame.coasting
        ? Math.exp(-Math.max(0,frame.h)/14000) : 0;
      const bg = ctx.createRadialGradient(W * 0.45, H * 0.25, 10, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
      bg.addColorStop(0, `rgb(19,${36+sky*64},${75+sky*95})`);
      bg.addColorStop(0.55, '#091127');
      bg.addColorStop(1, '#050814');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(210, 232, 255, 0.55)';
      for (let i = 0; i < 42; i++) {
        const sx = ((i * 197 + 43) % 997) / 997 * W;
        const sy = ((i * 313 + 71) % 991) / 991 * H;
        const sr = (i % 4 === 0) ? 1.4 : 0.9;
        ctx.fillRect(sx, sy, sr, sr);
      }

      const profile = sim ? sim.profile : getProfile();
      const R = profile.R_km * 1000;
      const readySim = Boolean(sim);
      const f = frame || {
        t: 0, x: 0, y: R, vx: 0, vy: 0, thx: 0, thy: 1, h: 0, v: 0, vr: 0, vt: 0, pitch: 0,
        stage: 1, burning: false, fuelFrac: 1, gLoad: profile.g0 / C.EARTH_G_SI, qKpa: 0,
        dvT: 0, dvG: 0, dvD: 0, dvS: 0, coasting: false, coastFrac: 0
      };

      const isPostCutoff = readySim && playTime >= sim.tBurn - 0.1 && sim.tBurn > 0;
      const useOrbitView = camMode === 'orbit' || isPostCutoff || (f.h > R * 0.045);

      let cx, cy, scale;
      if (!useOrbitView) {
        const viewH = Math.min(R * 0.45, f.h * 2.4 + 2600);
        scale = (H * 0.72) / viewH;
        const rocketScreenY = H * 0.76 - Math.min(H * 0.36, (f.h / viewH) * H * 0.55);
        cx = W * 0.36 - f.x * scale;
        cy = rocketScreenY + f.y * scale;
      } else {
        let maxR = R * 1.25;
        if (readySim) {
          for (const pt of sim.frames) maxR = Math.max(maxR, Math.hypot(pt.x, pt.y));
          for (const pt of sim.coastPoints) maxR = Math.max(maxR, Math.min(R * 2.6, Math.hypot(pt.x, pt.y)));
        }
        const pad = 28;
        scale = (Math.min(W, H) * 0.5 - pad) / (maxR * 1.08);
        cx = W * 0.5;
        cy = H * 0.52;
      }

      const toScreen = (wx, wy) => [cx + wx * scale, cy - wy * scale];
      const rPx = R * scale;

      // Atmosphere glow
      if (profile.rho0 > 0) {
        const atmOuter = (R + profile.H_km * 1000 * 6.5) * scale;
        const atmGrad = ctx.createRadialGradient(cx, cy, Math.max(1, rPx * 0.99), cx, cy, Math.max(2, atmOuter));
        const alpha = Math.min(0.42, 0.14 + profile.rho0 * 0.16);
        atmGrad.addColorStop(0, `rgba(96, 185, 255, ${alpha})`);
        atmGrad.addColorStop(0.55, `rgba(56, 140, 240, ${alpha * 0.45})`);
        atmGrad.addColorStop(1, 'rgba(20, 60, 140, 0)');
        ctx.fillStyle = atmGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, atmOuter, 0, Math.PI * 2);
        ctx.fill();
      }

      // Safe orbit dashed ring
      const safeRpx = (R + profile.hSafe * 1000) * scale;
      if (safeRpx - rPx > 3 && safeRpx < 40000) {
        ctx.save();
        ctx.strokeStyle = 'rgba(116, 225, 255, 0.30)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(cx, cy, safeRpx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Planet sphere
      const planetColors = {
        moon: ['#cbd5e1', '#64748b', '#1e293b'],
        mars: ['#f59e6c', '#b4532a', '#3b150c'],
        earth: ['#67d5ff', '#2563a8', '#0d1d42'],
        jupiter: ['#f6cf9b', '#b87444', '#3d2213'],
        custom: ['#7dd3fc', '#3b6cb7', '#131d44']
      }[profile.id] || ['#7dd3fc', '#3b6cb7', '#131d44'];

      ctx.save();
      const pGrad = ctx.createRadialGradient(cx - rPx * 0.28, cy - rPx * 0.35, rPx * 0.1, cx, cy, Math.max(2, rPx));
      pGrad.addColorStop(0, planetColors[0]);
      pGrad.addColorStop(0.58, planetColors[1]);
      pGrad.addColorStop(1, planetColors[2]);
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(6, rPx), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();

      // Close-up altitude scale + launch pad
      if (!useOrbitView) {
        ctx.save();
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = 'rgba(186, 215, 255, 0.65)';
        ctx.strokeStyle = 'rgba(148, 195, 255, 0.16)';
        ctx.lineWidth = 1;
        const marks = profile.id === 'moon' ? [5, 15, 25, 50] : [10, 30, 60, 100, 140];
        for (const km of marks) {
          const [, my] = toScreen(0, R + km * 1000);
          if (my > 56 && my < H - 18) {
            ctx.beginPath();
            ctx.moveTo(0, my);
            ctx.lineTo(W, my);
            ctx.stroke();
            ctx.fillText(km + ' км' + (km === profile.hSafe ? ' (безопасная орбита)' : ''), 10, my - 4);
          }
        }
        const [px0, py0] = toScreen(0, R);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px0 - 16, py0 + 2);
        ctx.lineTo(px0 + 16, py0 + 2);
        ctx.moveTo(px0 - 11, py0 + 2);
        ctx.lineTo(px0 - 11, py0 - 24);
        ctx.lineTo(px0 - 4, py0 - 20);
        ctx.stroke();
        ctx.restore();
      }

      // Faint reference launch comparison trail
      const refSim = showRefTrail ? getRefSim(bodyId) : null;
      if (refSim) {
        ctx.save();
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.34)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        refSim.frames.forEach((pt, idx) => {
          const [sx, sy] = toScreen(pt.x, pt.y);
          if (idx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
        if (useOrbitView && refSim.coastPoints.length > 1) {
          ctx.beginPath();
          refSim.coastPoints.forEach((pt, idx) => {
            const [sx, sy] = toScreen(pt.x, pt.y);
            if (idx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
          });
          ctx.stroke();
        }
        ctx.restore();
      }

      // Flown ascent trail + Keplerian coasting orbit
      if (readySim && sim.frames.length > 1) {
        const burnT = Math.min(playTime, sim.tBurn);
        const drawSeg = (stageNum, color) => {
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          let started = false;
          for (const pt of sim.frames) {
            if (pt.t > burnT) break;
            if (pt.stage !== stageNum && !(stageNum === 1 && pt.t <= (sim.sepT ?? Infinity) + 0.3)) continue;
            const [sx, sy] = toScreen(pt.x, pt.y);
            if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
          }
          if (started && !f.coasting && f.stage === stageNum) {
            const [fx, fy] = toScreen(f.x, f.y);
            ctx.lineTo(fx, fy);
          }
          if (started) ctx.stroke();
          ctx.restore();
        };
        drawSeg(1, '#fbbf24');
        if (sim.budget.stages === 2) drawSeg(2, '#a78bfa');

        // Separation point + label
        if (sim.sepT !== null && playTime >= sim.sepT) {
          const sepF = stateAtTime(sim, sim.sepT);
          if (sepF) {
            const [sx, sy] = toScreen(sepF.x, sepF.y);
            ctx.save();
            ctx.fillStyle = '#fde68a';
            ctx.beginPath();
            ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            if (!useOrbitView) drawMapTag(ctx, sx, sy, `Сброс ${Math.round(sim.sepAltKm)} км`, '#fde68a', W, H);
          }
        }

        // Tumbling jettisoned Stage 1 booster
        const bPos = boosterPosAtTime(sim, playTime);
        if (bPos) {
          const [bx, by] = toScreen(bPos.x, bPos.y);
          ctx.save();
          ctx.translate(bx, by);
          // Spread overlapping symbols during release. World positions stay on the track.
          if (!useOrbitView) {
            const away = Math.hypot(f.x-bPos.x,f.y-bPos.y)*scale;
            const gap = Math.min(1,(playTime-sim.sepT)/4) * Math.max(0,40-away);
            ctx.translate(-gap*f.thx,gap*f.thy);
          }
          if (!useOrbitView) ctx.scale(1.7, 1.7);
          ctx.rotate((playTime - sim.sepT) * 0.08);
          ctx.fillStyle = '#94a3b8';
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1;
          ctx.fillRect(-3, -7, 6, 14);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(-3,-6,6,3);
          ctx.fillStyle = '#344864';
          ctx.fillRect(-2,7,4,2);
          ctx.restore();
        }

        // Exact analytic Keplerian coasting curve: full dashed guide + glowing flown segment!
        if (isPostCutoff && sim.coastPoints.length > 1) {
          const orbColor = sim.outcome === 'orbit' ? '#74e1ff' : sim.outcome === 'escape' ? '#34d399' : '#fb7185';
          // Guide curve
          ctx.save();
          ctx.strokeStyle = orbColor;
          ctx.globalAlpha = 0.36;
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          sim.coastPoints.forEach((pt, idx) => {
            const [sx, sy] = toScreen(pt.x, pt.y);
            if (idx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
          });
          ctx.stroke();
          ctx.restore();

          // Flown coast portion up to current coastFrac
          if (f.coastFrac > 0.005) {
            ctx.save();
            ctx.strokeStyle = orbColor;
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            const limitIdx = Math.floor(f.coastFrac * (sim.coastPoints.length - 1));
            for (let i = 0; i <= limitIdx; i++) {
              const [sx, sy] = toScreen(sim.coastPoints[i].x, sim.coastPoints[i].y);
              if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
            }
            const [fx, fy] = toScreen(f.x, f.y);
            ctx.lineTo(fx, fy);
            ctx.stroke();
            ctx.restore();
          }

          // Orbit landmarks (Periapsis, Apoapsis, Impact)
          if (sim.periPt && sim.outcome !== 'escape') {
            const [px, py] = toScreen(sim.periPt.x, sim.periPt.y);
            ctx.save();
            ctx.fillStyle = sim.hpKm >= profile.hSafe ? '#74e1ff' : '#fb7185';
            ctx.beginPath();
            ctx.arc(px, py, 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            drawMapTag(ctx, px, py, `Перицентр ${UI.fmtInt(sim.periPt.altKm)} км`, sim.hpKm >= profile.hSafe ? '#74e1ff' : '#fda4af', W, H);
          }
          if (sim.apoPt && sim.outcome !== 'escape') {
            const [ax, ay] = toScreen(sim.apoPt.x, sim.apoPt.y);
            if (ax > -20 && ax < W + 20 && ay > -20 && ay < H + 20) {
              ctx.save();
              ctx.fillStyle = '#c4b5fd';
              ctx.beginPath();
              ctx.arc(ax, ay, 3.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
              drawMapTag(ctx, ax, ay, `Апоцентр ${UI.fmtInt(sim.apoPt.altKm)} км`, '#c4b5fd', W, H);
            }
          }
          if (sim.impactPt) {
            const [ix, iy] = toScreen(sim.impactPt.x, sim.impactPt.y);
            ctx.save();
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(ix - 5, iy - 5); ctx.lineTo(ix + 5, iy + 5);
            ctx.moveTo(ix + 5, iy - 5); ctx.lineTo(ix - 5, iy + 5);
            ctx.stroke();
            ctx.restore();
            drawMapTag(ctx, ix, iy, 'Падение', '#fda4af', W, H);
          }
        }
      }

      // Rocket position + live velocity & thrust vectors in close-up view
      const [rx, ry] = toScreen(f.x, f.y);
      if (!useOrbitView && readySim && f.burning && f.thrustKn!==undefined) {
        // Diagram apart from the vehicle so opposing vectors remain visible.
        const ox = W*.73, oy = H*.58;
        const r = Math.hypot(f.x,f.y);
        const scaleF = Math.min(48,H*.18)/Math.max(f.thrustKn,f.weightKn,f.dragKn);
        const vector = (x,y,force,color,dx) => {
          if (force<=0) return;
          drawArrow(ctx,ox+dx,oy,x,y,Math.max(7,force*scaleF),color);
        };
        vector(f.thx,-f.thy,f.thrustKn,'#ffca64',0);
        vector(-f.x/r,f.y/r,f.weightKn,'#87dfff',-5);
        if (f.v>0.1) vector(-f.vx/f.v,f.vy/f.v,f.dragKn,'#ff8a9f',5);
        ctx.fillStyle = '#fff';
        ctx.beginPath();ctx.arc(ox,oy,3,0,Math.PI*2);ctx.fill();
      }

      // Rocket sprite heading
      let rocketHeading;
      if (f.coasting && Math.hypot(f.vx, f.vy) > 1) {
        rocketHeading = Math.atan2(-f.vy, f.vx);
      } else {
        const localUpAngle = Math.atan2(-f.y, f.x);
        rocketHeading = localUpAngle + f.pitch;
      }

      ctx.save();
      const zoom = 1.5 + 3.5 * Math.exp(-Math.max(0, f.h) / 2800);
      ctx.translate(rx, ry - (useOrbitView ? 0 : 10 * (zoom - 1)));
      ctx.rotate(rocketHeading + Math.PI / 2);
      if (!useOrbitView) ctx.scale(zoom, zoom);

      if (f.qKpa > 8) {
        const qAlpha = Math.min(0.85, f.qKpa / 45);
        ctx.strokeStyle = `rgba(251, 146, 60, ${qAlpha})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, -10, 9, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }

      const showStage1Body = f.stage === 1 && !f.coasting;
      const bodyLen = showStage1Body ? (cfg.stages === 2 ? 20 : 16) : 11;

      if (f.burning && readySim) {
        ctx.save();
        ctx.shadowColor = cfg.propellant==='hydrogen' ? '#6bd1ff' : '#ff9f39';
        ctx.shadowBlur = 12;
        const flick = 0.82 + 0.36 * Math.abs(Math.sin(playTime * 19));
        const plumeLen = (showStage1Body ? 17 : 13) * flick;
        if (!useOrbitView && profile.rho0>0 && f.h < 350) {
          // Exhaust disperses around the pad as the vehicle clears the tower.
          for (let i=0; i<28; i++) {
            const u = (i/28 + playTime*.26)%1;
            ctx.fillStyle = `rgba(191,213,230,${.23*(1-u)*(1-f.h/350)})`;
            ctx.beginPath();
            ctx.arc((i%2?1:-1)*u*17,bodyLen*.5+5-u*4+Math.sin(i*3.5),1+u*5,0,Math.PI*2);
            ctx.fill();
          }
        }
        const plumeGrad = ctx.createLinearGradient(0, bodyLen * 0.5, 0, bodyLen * 0.5 + plumeLen);
        if (cfg.propellant === 'hydrogen') {
          plumeGrad.addColorStop(0, '#ffffff');
          plumeGrad.addColorStop(0.4, '#7dd3fc');
          plumeGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        } else {
          plumeGrad.addColorStop(0, '#ffffff');
          plumeGrad.addColorStop(0.38, showStage1Body ? '#fbbf24' : '#c4b5fd');
          plumeGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        }
        ctx.fillStyle = plumeGrad;
        ctx.beginPath();
        ctx.moveTo(-3.2, bodyLen * 0.5);
        ctx.lineTo(0, bodyLen * 0.5 + plumeLen);
        ctx.lineTo(3.2, bodyLen * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const hull = ctx.createLinearGradient(-3.6,0,3.6,0);
      hull.addColorStop(0,'#7590b3');
      hull.addColorStop(.35,'#fff');
      hull.addColorStop(1,'#acc6de');
      ctx.fillStyle = hull;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -bodyLen * 0.62);
      ctx.lineTo(3.6, -bodyLen * 0.22);
      ctx.lineTo(3.6, bodyLen * 0.5);
      ctx.lineTo(-3.6, bodyLen * 0.5);
      ctx.lineTo(-3.6, -bodyLen * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (showStage1Body) {
        if (cfg.stages===2) {
          ctx.fillStyle = '#aa91e8';
          ctx.fillRect(-3.4, -2, 6.8, 2);
          ctx.fillStyle = '#273852';
          ctx.fillRect(-3.5, 0, 7, 1);
        }
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-3.4, 1, 6.8, 3.2);
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.moveTo(-3.6, bodyLen * 0.25); ctx.lineTo(-7, bodyLen * 0.55); ctx.lineTo(-3.6, bodyLen * 0.5);
        ctx.moveTo(3.6, bodyLen * 0.25); ctx.lineTo(7, bodyLen * 0.55); ctx.lineTo(3.6, bodyLen * 0.5);
        ctx.fill();
      } else {
        ctx.fillStyle = '#a78bfa';
        ctx.fillRect(-3.4, -1, 6.8, 3);
      }
      ctx.fillStyle = '#183a61';
      ctx.beginPath();
      ctx.arc(0, -bodyLen * 0.26, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (!useOrbitView && readySim && f.burning) {
        const tank = H * 0.35;
        ctx.fillStyle = '#060e21';
        ctx.fillRect(W-29, H*0.33, 12, tank);
        ctx.fillStyle = f.stage === 1 ? '#fbbf24' : '#c4abff';
        ctx.fillRect(W-27, H*0.33 + tank*(1-f.fuelFrac), 8, tank*f.fuelFrac);
        ctx.font = '12px system-ui';
        ctx.textAlign = 'right';
        ctx.fillText('Бак ' + f.stage + ' · ' + Math.round(100*f.fuelFrac) + '%', W-14, H*0.33-8);
        ctx.textAlign = 'left';
      }

      // Legend bottom-left
      ctx.save();
      ctx.font = '11px system-ui, -apple-system, sans-serif';
      const items = [
        ['#fbbf24', W < 340 ? 'Тяга' : !useOrbitView ? '1-я ст. / тяга' : '1-я ст.'],
        ...(cfg.stages === 2 ? [['#a78bfa', '2-я ст.']] : []),
        ...(refSim ? [['#34d399', 'Эталон']] : [])
      ];
      let lx = 10, ly = H - 10;
      for (const [col, txt] of items) {
        ctx.fillStyle = col;
        ctx.fillRect(lx, ly - 7, 10, 3);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
        ctx.fillText(txt, lx + 14, ly - 2);
        lx += ctx.measureText(txt).width + 24;
      }
      ctx.restore();

      ctx.restore();
    }

    function renderChart() {
      if (shell.dataset.view !== 'report') return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = chartCanvas.getBoundingClientRect();
      const W = Math.max(220, Math.round(rect.width || 560));
      const H = Math.max(96, Math.round(rect.height || 115));
      if (chartCanvas.width !== Math.round(W * dpr) || chartCanvas.height !== Math.round(H * dpr)) {
        chartCanvas.width = Math.round(W * dpr);
        chartCanvas.height = Math.round(H * dpr);
      }
      cctx.save();
      cctx.scale(dpr, dpr);
      cctx.fillStyle = '#0b1228';
      cctx.fillRect(0, 0, W, H);

      const readySim = sim && sim.tBurn > 0 && sim.frames.length > 1;
      if (!readySim) {
        cctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
        cctx.font = '12px system-ui, -apple-system, sans-serif';
        cctx.fillText('Нажми «ПУСК», чтобы увидеть график перегрузки, скорости и напора Max-Q.', 12, H * 0.54);
        cctx.restore();
        return;
      }

      const padL = 38, padR = 12, padT = 14, padB = 20;
      const pw = W - padL - padR, ph = H - padT - padB;
      const frames = sim.frames;
      const tMax = sim.tBurn;
      const xOf = t => padL + (C.clamp(t, 0, tMax) / tMax) * pw;

      // Grid & axes
      cctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      cctx.lineWidth = 1;
      cctx.beginPath();
      cctx.moveTo(padL, padT);
      cctx.lineTo(padL, H - padB);
      cctx.lineTo(W - padR, H - padB);
      cctx.stroke();

      // Stage 1 separation vertical line
      if (sim.sepT !== null) {
        const sx = xOf(sim.sepT);
        cctx.save();
        cctx.strokeStyle = 'rgba(253, 230, 138, 0.5)';
        cctx.setLineDash([3, 3]);
        cctx.beginPath();
        cctx.moveTo(sx, padT);
        cctx.lineTo(sx, H - padB);
        cctx.stroke();
        cctx.fillStyle = '#fde68a';
        cctx.font = '10px system-ui, -apple-system, sans-serif';
        cctx.fillText('Сброс', Math.min(W - 40, sx + 3), padT + 9);
        cctx.restore();
      }

      cctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      if (chartMode === 'g') {
        const gLimit = activeMissionId === 'm1_liftoff' ? 5.5 : 6.5;
        const yMax = Math.max(gLimit + 1.5, Math.ceil(sim.maxG + 0.8));
        const yOf = v => padT + ph - (C.clamp(v, 0, yMax) / yMax) * ph;

        // Danger threshold line
        const ly = yOf(gLimit);
        cctx.save();
        cctx.strokeStyle = 'rgba(251, 113, 133, 0.65)';
        cctx.setLineDash([4, 4]);
        cctx.beginPath();
        cctx.moveTo(padL, ly);
        cctx.lineTo(W - padR, ly);
        cctx.stroke();
        cctx.fillStyle = '#fda4af';
        cctx.fillText(`${num(gLimit, 1)} g`, 4, ly + 3);
        cctx.restore();

        // Sawtooth g-load curve
        cctx.strokeStyle = '#fbbf24';
        cctx.lineWidth = 2;
        cctx.beginPath();
        frames.forEach((pt, idx) => {
          const x = xOf(pt.t), y = yOf(pt.gLoad);
          if (idx === 0) cctx.moveTo(x, y); else cctx.lineTo(x, y);
        });
        cctx.stroke();
        cctx.fillStyle = '#cbd5e1';
        if (ly - padT > 14) cctx.fillText(num(yMax, 0) + 'g', 4, padT + 6);
        cctx.fillText('0', 18, H - padB + 3);
      } else if (chartMode === 'vh') {
        const vMax = Math.max(2, sim.cutoffVKm * 1.15, sim.budget.v1SurfKm * 1.1);
        const hMax = Math.max(30, ...frames.map(f => f.h / 1000)) * 1.15;
        const yV = v => padT + ph - (v / vMax) * ph;
        const yH = h => padT + ph - (h / hMax) * ph;

        // v1 reference
        const v1y = yV(sim.budget.v1SafeKm);
        cctx.save();
        cctx.strokeStyle = 'rgba(116, 225, 255, 0.35)';
        cctx.setLineDash([4, 4]);
        cctx.beginPath();
        cctx.moveTo(padL, v1y);
        cctx.lineTo(W - padR, v1y);
        cctx.stroke();
        cctx.restore();

        // Speed curve (cyan)
        cctx.strokeStyle = '#74e1ff';
        cctx.lineWidth = 2;
        cctx.beginPath();
        frames.forEach((pt, idx) => {
          const x = xOf(pt.t), y = yV(pt.v / 1000);
          if (idx === 0) cctx.moveTo(x, y); else cctx.lineTo(x, y);
        });
        cctx.stroke();

        // Altitude curve (violet)
        cctx.strokeStyle = '#a78bfa';
        cctx.lineWidth = 1.8;
        cctx.beginPath();
        frames.forEach((pt, idx) => {
          const x = xOf(pt.t), y = yH(pt.h / 1000);
          if (idx === 0) cctx.moveTo(x, y); else cctx.lineTo(x, y);
        });
        cctx.stroke();

        cctx.fillStyle = '#74e1ff';
        cctx.fillText(num(vMax, 1), 4, padT + 6);
        cctx.fillStyle = '#a78bfa';
        cctx.fillText(`h до ${Math.round(hMax / 1.15)} км`, W - 92, padT + 9);
      } else {
        const qMax = Math.max(10, sim.maxQ_kPa * 1.2);
        const yOf = q => padT + ph - (q / qMax) * ph;
        cctx.strokeStyle = '#fb7185';
        cctx.fillStyle = 'rgba(251, 113, 133, 0.16)';
        cctx.lineWidth = 2;
        cctx.beginPath();
        frames.forEach((pt, idx) => {
          const x = xOf(pt.t), y = yOf(pt.qKpa);
          if (idx === 0) cctx.moveTo(x, y); else cctx.lineTo(x, y);
        });
        cctx.stroke();
        cctx.lineTo(xOf(tMax), H - padB);
        cctx.lineTo(padL, H - padB);
        cctx.closePath();
        cctx.fill();
        cctx.fillStyle = '#fda4af';
        cctx.fillText(Math.round(qMax) + 'кПа', 2, padT + 6);
        cctx.fillText(`пик ${num(sim.maxQ_kPa, 1)} кПа`, W - 86, padT + 9);
      }

      // Time axis labels
      cctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
      cctx.fillText('0с', padL, H - 5);
      cctx.fillText(`${Math.round(tMax)}с`, W - 36, H - 5);

      // Vertical playhead synced to current playTime
      const curX = xOf(Math.min(reportTime, tMax));
      cctx.strokeStyle = '#ffffff';
      cctx.lineWidth = 1.5;
      cctx.beginPath();
      cctx.moveTo(curX, padT);
      cctx.lineTo(curX, H - padB);
      cctx.stroke();
      cctx.restore();
    }

    function updateTelemetry() {
      const profile = sim ? sim.profile : getProfile();
      const readySim = Boolean(sim);
      const f = readySim ? stateAtTime(sim, playTime) : null;
      const tEnd = readySim ? sim.tTotal : 0;

      $('rk-t-cur').textContent = readySim
        ? (f.coasting ? `Отсечка + полёт ${Math.round(f.coastFrac * 100)}%` : `T+${Math.round(playTime)} с`)
        : 'T+0 с';
      $('rk-t-end').textContent = complete()
        ? (sim.coastVisualSec > 0 ? `Разгон ${Math.round(sim.tBurn)} с + орбита` : `T+${Math.round(sim.tBurn)} с`)
        : 'Конец';
      $('rk-scrubber').value = (readySim && tEnd > 0) ? Math.round((playTime / tEnd) * 1000) : 0;
      $('rk-scrubber').disabled = !readySim || tEnd <= 0;

      const forces = $('rk-forces');
      forces.hidden = !f || f.coasting || !f.burning || f.thrustKn === undefined;
      if (!forces.hidden) {
        for (const key of ['thrustKn','weightKn','dragKn']) {
          forces.querySelector('[data-force="'+key+'"]').textContent = num(f[key],1)+' кН';
        }
      }
      if (!f) {
        $('rk-phase-badge').textContent = 'На старте · нажми «ПУСК»';
        $('rk-tel-h').textContent = '0 км';
        $('rk-tel-v').textContent = '0 км/с';
        $('rk-tel-g').textContent = num(profile.g0 / C.EARTH_G_SI, 1) + ' g';
        $('rk-tel-g').className = '';
        $('rk-tel-fuel').textContent = '1-я · 100%';
        $('rk-tel-q').textContent = '0 кПа';
        $('rk-tel-orb').textContent = '—';
        return;
      }

      const burnDone = playTime >= sim.tBurn - 0.1;
      const finished = playTime >= sim.tTotal - 0.1;
      $('rk-phase-badge').textContent = sim.crashed && finished ? 'Столкновение при разгоне' : sim.outcome === 'no_liftoff'
        ? 'Двигатели работают, но ракета не отрывается!'
        : f.coasting
        ? (sim.outcome === 'orbit'
          ? (finished ? 'Виток завершён · Устойчивая орбита!' : `Свободный полёт по орбите (${Math.round(f.coastFrac * 100)}%)`)
          : sim.outcome === 'escape'
          ? `Улёт от планеты навсегда (v∞ = ${num(sim.vInfKm, 2)} км/с)`
          : sim.periPt ? 'Низкая орбита · ниже безопасной границы'
          : (finished ? 'Ракета упала на поверхность' : `Свободный полёт · падение (${Math.round(f.coastFrac * 100)}%)`))
        : f.stage === 1
        ? `1-я ступень работает · наклон ${Math.round(f.pitch * 180 / Math.PI)}°`
        : `2-я ступень работает (1-я сброшена на ${num(sim.sepAltKm, 0)} км!)`;

      $('rk-tel-h').textContent = num(Math.max(0, f.h / 1000), 1) + ' км';
      $('rk-tel-v').textContent = num(f.v / 1000, 2) + ' км/с';
      const gEl = $('rk-tel-g');
      const gShow = burnDone ? sim.maxG : f.gLoad;
      gEl.textContent = burnDone ? `0 g (пик ${num(sim.maxG, 1)} g)` : num(f.gLoad, 1) + ' g';
      gEl.className = gShow > 6.5 ? 'rk-val-danger' : gShow > 5.5 ? 'rk-val-warn' : '';
      $('rk-tel-fuel').textContent = sim.crashed && burnDone ? 'Удар' : burnDone ? 'Выкл · 0%' : `${f.stage}-я · ${Math.round(f.fuelFrac * 100)}%`;
      $('rk-tel-q').textContent = num(f.qKpa, 1) + ' кПа';
      if (sim.outcome === 'no_liftoff') {
        $('rk-tel-orb').textContent = 'Без отрыва';
        $('rk-tel-fuel').textContent = '1-я · 100%';
      } else if (burnDone) {
        $('rk-tel-orb').textContent = sim.outcome === 'escape'
          ? `Отрыв · v∞=${num(sim.vInfKm, 1)} км/с`
          : sim.hpKm < 0
          ? `Упадёт (апоцентр ${UI.fmtInt(sim.haKm)} км)`
          : `${UI.fmtInt(sim.hpKm)} × ${UI.fmtInt(sim.haKm)} км`;
      } else {
        $('rk-tel-orb').textContent = 'разгон…';
      }

      if (!complete()) return;
      // Exact 4-term Δv accounting (always adds up to exact speed at burnout!)
      const shownV = burnDone ? sim.cutoffVKm : (f.v / 1000);
      const maxBar = Math.max(1.5, sim.dvThrust, profile.v1SafeKm || 8);
      const dvRows = [
        ['Двигатели дали (Δv)', `+${num(f.dvT, 2)} км/с`, (f.dvT / maxBar) * 100, 'dv-pos'],
        ['Потери на гравитацию', `−${num(f.dvG, 2)} км/с`, (Math.max(0, f.dvG) / maxBar) * 100, 'dv-grav'],
        ['Потери на воздух', `−${num(f.dvD, 2)} км/с`, (f.dvD / maxBar) * 100, 'dv-drag'],
        ['Потери на поворот вектора', `−${num(f.dvS, 2)} км/с`, (f.dvS / maxBar) * 100, 'dv-steer'],
        [burnDone ? 'Скорость у отсечки' : 'Текущая скорость', `${num(shownV, 2)} км/с`, (shownV / maxBar) * 100, 'dv-net']
      ];
      $('rk-dv-rows').innerHTML = dvRows.map(([label, val, pct, cls]) => `
        <div class="rk-dv-row">
          <div class="row"><span>${label}</span><strong>${val}</strong></div>
          <div class="rk-bar"><i class="${cls}" style="width:${C.clamp(pct, 0, 100).toFixed(1)}%"></i></div>
        </div>
      `).join('');
      $('rk-dv-sum').innerHTML = `Проверка баланса: <span class="math">${num(f.dvT, 2)} − ${num(f.dvG, 2)} − ${num(f.dvD, 2)} − ${num(f.dvS, 2)} = <strong>${num(shownV, 2)} км/с</strong></span>`;
    }

    function updateStepIndicators(b) {
      const setDot = (n, state) => {
        const el = $('rk-dot-' + n);
        if (!el) return;
        el.className = state ? 'rk-dot-' + state : '';
      };
      setDot(1, b.impossibleChemical ? 'err' : '');
      const s2Bad = (cfg.stages === 2 && b.gEnd2 > 6.5) || (activeMissionId === 'm2_staging' && cfg.stages === 1);
      const s2Warn = cfg.stages === 2 && b.gEnd2 > 5.5 && !s2Bad;
      setDot(2, s2Bad ? 'err' : s2Warn ? 'warn' : '');

      const gLim = activeMissionId === 'm1_liftoff' ? 5.5 : 6.5;
      const s3Bad = b.twr1 <= 1.01 || b.gEnd1 > gLim;
      const s3Warn = !s3Bad && (b.twr1 < 1.2 || b.gEnd1 > 5.5);
      setDot(3, s3Bad ? 'err' : s3Warn ? 'warn' : 'ok');

      const readySim = complete();
      const s4Warn = readySim && sim.outcome === 'suborbital' && (sim.dvDrag > 0.65 || sim.dvGrav > 2.3 || sim.dvSteer > 0.9);
      setDot(4, s4Warn ? 'warn' : (readySim && sim.outcome === 'orbit' ? 'ok' : ''));
    }

    function renderOutcomeAndBanner() {
      const banner = $('rk-banner');
      const preset = C.ROCKET_PRESETS.find(p => p.id === activePresetId);
      const mission = C.ROCKET_MISSIONS.find(m => m.id === activeMissionId);
      const readySim = complete();
      $('rk-report').disabled = !readySim;

      if (mission) {
        const passed = readySim && mission.check(sim);
        banner.className = 'rk-banner ' + (passed ? 'rk-banner-ok' : 'rk-banner-mission');
        let mHint = '';
        if (readySim && (!passed || mission.id === "m1_liftoff")) {
          if (mission.id === 'm1_liftoff') {
            mHint = `TWR ${num(sim.budget.twr1, 2)} · ${sim.budget.twr1 > 1.2 ? 'запас тяги есть' : 'мал запас тяги'}. ${sim.outcome === 'no_liftoff' ? 'Полёта не было.' : 'Пик ' + num(sim.maxG,2) + ' g · ' + (sim.maxG <= 5.5 ? 'в пределах нормы.' : 'выше лимита.')}`;
            if (passed) mHint += ' В этой миссии достаточно безопасного старта. Орбиту проверим во второй.';
          } else if (mission.id === 'm2_staging') {
            mHint = `Пока не выполнено: ${sim.outcome === 'orbit' ? 'орбита есть' : 'нет орбиты (перицентр ' + UI.fmtInt(sim.hpKm) + ' км)'}, стартовая масса ${num(sim.budget.m0, 1)} т (лимит 190 т). ${cfg.stages === 1 ? 'Сравни с двумя ступенями.' : sim.budget.m0 > 190 ? 'Где можно убрать ' + num(sim.budget.m0 - 190, 1) + ' т?' : sim.budget.payload < 3 ? 'Верни спутник массой 3 т.' : 'Сравни запас скорости и потери.'}`;
          } else if (mission.id === 'm4_relay') {
            mHint = sim.outcome === 'escape' ? 'Спутник улетел. Как снизить скорость у отсечки?' :
              sim.outcome === 'no_liftoff' ? 'Сравни вес полной ракеты с тягой.' : sim.periPt ? 'Нижняя точка орбиты слишком низко. Сравни её с границей безопасности.' : 'Спутник вернулся на поверхность. Хватило ли ему скорости?';
          } else {
            const wrongRocket = sim.budget.stages !== 2 || sim.budget.propellant !== 'kerosene' || Math.abs(sim.budget.m0 - 178.1) >= 0.4;
            mHint = wrongRocket
              ? `Условие миссии нарушено: масса или топливо изменены (сейчас ${num(sim.budget.m0, 1)} т, нужно оставить исходную ракету 178,1 т на керосине и настроить только разворот в разделе «Разворот»). <button class="btn rk-mini-btn" type="button" id="rk-reset-m3">Вернуть ракету миссии</button>`
              : `Перицентр ${UI.fmtInt(sim.hpKm)} км (нужно ≥ ${sim.profile.hSafe} км). Потери: гравитация −${num(sim.dvGrav, 2)}, воздух −${num(sim.dvDrag, 2)}, поворот −${num(sim.dvSteer, 2)} км/с.`;
          }
        }
        banner.innerHTML = `
          <div><strong>${mission.title}</strong> ${passed ? '<span class="badge badge-green">Миссия выполнена!</span>' : ''}</div>
          <p>${mission.goal}</p>
          ${mHint ? `<p class="rk-mission-hint">${mHint}</p>` : ''}
        `;
        const resetM3 = banner.querySelector('#rk-reset-m3');
        if (resetM3) resetM3.onclick = () => applyMission('m3_turn');
      } else if (preset) {
        banner.className = 'rk-banner rk-banner-preset';
        banner.textContent = readySim ? preset.note : '';
      } else {
        banner.className = 'rk-banner';
        banner.textContent = readySim ? '' : 'Свободный конструктор · меняй планету, ступени, топливо и траекторию.';
      }



      const verdictEl = $('rk-verdict');
      if (!readySim) {
        verdictEl.replaceChildren();
        $('rk-dv-rows').replaceChildren();
        $('rk-dv-sum').textContent = '';
        return;
      }

      const b = sim.budget;
      const p = sim.profile;
      $('rk-dv-account').hidden = sim.outcome === 'no_liftoff';
      root.querySelector('.rk-chart-box').hidden = sim.outcome === 'no_liftoff';
      const overNote = sim.outcome === 'no_liftoff' ? '' : sim.overG
        ? `<p class="rk-warn-note">Внимание: пиковая перегрузка <strong>${num(sim.maxG, 1)} g</strong> (выше 6,5 g — спутник и экипаж в опасности).</p>`
        : `<p class="dim">Пиковая перегрузка: <strong>${num(sim.maxG, 1)} g</strong> · Max-Q: <strong>${num(sim.maxQ_kPa, 1)} кПа</strong>${sim.sepAltKm !== null ? ` · сброс 1-й ст. на <strong>${num(sim.sepAltKm, 0)} км</strong>` : ''}${sim.orbitPeriodSec && sim.outcome === 'orbit' ? ` · период <strong>${Math.round(sim.orbitPeriodSec / 60)} мин</strong>` : ''}.</p>`;

      let badge = '', title = '', explain = '';
      if (sim.outcome === 'no_liftoff') {
        badge = 'badge-rose';
        title = 'Не оторвалась от старта';
        explain = b.impossibleChemical
          ? `${p.name} · гравитация слишком велика (${num(p.g0, 1)} м/с²), а первая космическая ${num(b.v1SurfKm, 1)} км/с недостижима для химического топлива: при выбранной тяге TWR₁ = ${num(b.twr1, 2)} ≤ 1.`
          : `Тяга 1-й ступени (${UI.fmtInt(b.thrust1)} кН) не превышает вес ракеты (${UI.fmtInt(b.weightKn)} кН), поэтому TWR₁ = ${num(b.twr1, 2)} ≤ 1. Сравни тягу с весом в разделе «Разгон».`;
      } else if (sim.outcome === 'orbit') {
        badge = 'badge-cyan';
        title = `Устойчивая орбита · ${UI.fmtInt(sim.hpKm)} × ${UI.fmtInt(sim.haKm)} км`;
        explain = `Нижняя точка орбиты (перицентр ${UI.fmtInt(sim.hpKm)} км) выше безопасной границы ${p.hSafe} км. Скорость у отсечки ${num(sim.cutoffVKm, 2)} км/с, эксцентриситет e = ${num(sim.eccentricity, 2)}.`;
      } else if (sim.outcome === 'escape') {
        badge = 'badge-green';
        title = 'Отрыв от планеты навсегда (2-я космическая!)';
        explain = `Скорость у отсечки ${num(sim.cutoffVKm, 2)} км/с превысила местную скорость отрыва — траектория разомкнулась в гиперболу (e = ${num(sim.eccentricity, 2)}, остаточная скорость вдали v∞ = ${num(sim.vInfKm, 2)} км/с).`;
      } else {
        badge = 'badge-amber';
        title = `Суборбитальный полёт · падение`;
        const diagnosis = b.stages === 1 && p.id === 'earth'
          ? 'Одна ступень тащит огромный пустой бак до самой отсечки — сравни с вариантом из двух ступеней.'
          : sim.dvDrag > 0.65
          ? `Слишком сильное торможение воздухом (−${num(sim.dvDrag, 2)} км/с): начни разворот выше в разделе «Разворот», чтобы сначала пройти плотные слои.`
          : sim.dvGrav > 2.3
          ? `Слишком велики потери на гравитацию (−${num(sim.dvGrav, 2)} км/с): начни разворот ниже в разделе «Разворот» или повысь TWR₁.`
          : sim.hpKm >= 0
          ? `Ракета облетела планету, но нижняя точка орбиты (${UI.fmtInt(sim.hpKm)} км) задевает атмосферу (нужно ≥ ${p.hSafe} км). Чуть подними горизонт или добавь топлива!`
          : `Перицентр под поверхностью (${UI.fmtInt(sim.hpKm)} км) — скорости у отсечки (${num(sim.cutoffVKm, 2)} км/с) не хватило. Добавь топливо, перейди на водород или подстрой разворот.`;
        explain = `Отсечка на ${num(sim.cutoffAltKm, 0)} км при скорости ${num(sim.cutoffVKm, 2)} км/с. ${diagnosis}`;
      }

      if (activeMissionId === 'm4_relay' && sim.outcome === 'suborbital') {
        explain = 'После отсечки скорость составила ' + num(sim.cutoffVKm,2) + ' км/с. Сравни с лунной орбитальной скоростью ' + num(b.v1SafeKm,2) + ' км/с.';
      }
      if (sim.outcome==='suborbital' && sim.periPt) {
        title = 'Слишком низкая орбита';
        explain = `Нижняя точка на высоте ${num(sim.hpKm,1)} км. Для устойчивой орбиты в этой модели нужно не менее ${p.hSafe} км. Дальнейшее торможение после отсечки не моделируется.`;
      } else if (sim.crashed) {
        title = 'Столкновение во время разгона';
        explain = 'Ракета вернулась к поверхности до выработки топлива. Проверь тягу и момент разворота.';
      }
      const betNote = bet
        ? (bet === sim.outcome
          ? `<div class="rk-bet-hit">Твой прогноз совпал!</div>`
          : `<div class="rk-bet-miss">Твой прогноз не совпал — разбери по балансу Δv ниже, что именно перевесило.</div>`)
        : '';

      verdictEl.innerHTML = `<span class="badge ${badge}">${title}</span><p>${explain}</p>${overNote}${betNote}`;
      if (sim.outcome==='orbit') {
        const next = document.createElement('button');
        next.className = 'btn btn-primary';
        next.id = 'rk-maneuver';
        next.textContent = 'Изменить орбиту →';
        next.onclick = () => $('rk-transfer').scrollIntoView({block:'start'});
        verdictEl.append(next);
      }
    }

    function updateBuilderUI() {
      const profile = getProfile();
      const b = C.rocketMassBudget(profile, cfg);
      drawBlueprint(b, profile);
      const relay = activeMissionId === 'm4_relay';
      root.querySelectorAll('.rk-step input, [data-rk-stages], [data-rk-prop]').forEach(el => {
        el.disabled = relay && el.id !== 'rk-fuel1';
      });
      const customName = savedPlanet?.name || document.getElementById('world-name')?.textContent || customPlanet.name || 'Моя планета';

      $('rk-show-ref').parentElement.hidden = !['earth','moon'].includes(bodyId);
      $('rk-planet-title').textContent = `Космодром: ${profile.name}`;
      $('rk-planet-specs').textContent = `g₀ = ${num(profile.g0, 2)} м/с² · v₁ = ${num(b.v1SurfKm, 2)} км/с · v₂ = ${num(b.v2SurfKm, 2)} км/с · ${profile.atmLabel}`;

      root.querySelectorAll('[data-rk-body]').forEach(btn => {
        const active = !savedPlanet && btn.dataset.rkBody === bodyId;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active);
        if (btn.dataset.rkBody === 'custom') btn.textContent = savedPlanet ? 'Моя сейчас' : `Моя (${customName})`;
      });
      root.querySelectorAll('[data-rk-preset]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.rkPreset === activePresetId);
      });
      root.querySelectorAll('[data-rk-mission]').forEach(btn => {
        const active = activeMissionId ? btn.dataset.rkMission === activeMissionId : (btn.dataset.rkMission === 'free' && !activePresetId);
        btn.classList.toggle('active', active);
      });
      root.querySelectorAll('[data-rk-stages]').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.rkStages) === cfg.stages);
      });
      root.querySelectorAll('[data-rk-prop]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.rkProp === cfg.propellant);
      });

      const payPct = (b.payload / b.m0) * 100;
      const tankPct = (b.totalTank / b.m0) * 100;
      const engPct = (b.totalEng / b.m0) * 100;
      const fuelPct = (b.totalFuel / b.m0) * 100;
      $('rk-mass-bar').innerHTML = `
        <span class="seg-pay" style="width:${payPct.toFixed(1)}%" title="Спутник"></span>
        <span class="seg-tank" style="width:${tankPct.toFixed(1)}%" title="Баки"></span>
        <span class="seg-eng" style="width:${engPct.toFixed(1)}%" title="Двигатели"></span>
        <span class="seg-fuel" style="width:${fuelPct.toFixed(1)}%" title="Топливо"></span>
      `;
      $('rk-mass-legend').innerHTML = `
        <span><i class="seg-pay"></i>Груз ${num(b.payload, 1)} т (${num(payPct, 1)}%)</span>
        <span><i class="seg-tank"></i>Баки ${num(b.totalTank, 1)} т</span>
        <span><i class="seg-eng"></i>Двигатели ${num(b.totalEng, 1)} т</span>
        <span><i class="seg-fuel"></i>Топливо ${num(b.totalFuel, 1)} т (${num(fuelPct, 0)}%)</span>
      `;

      // Step 1
      const recDv = profile.rho0 === 0 ? `${num(b.v1SafeKm + 0.25, 1)}–${num(b.v1SafeKm + 0.5, 1)}` : `${num(b.v1SafeKm + 1.5, 1)}–${num(b.v1SafeKm + 2.3, 1)}`;
      $('rk-step1-info').innerHTML = `
        <div>Безопасная орбита: выше <strong>${profile.hSafe} км</strong> · <span class="math"><i>v</i><sub>1</sub> ≈ ${num(b.v1SafeKm, 2)} км/с</span> · отрыв <span class="math"><i>v</i><sub>2</sub> ≈ ${num(b.v2SurfKm, 2)} км/с</span>.</div>
        ${b.impossibleChemical
          ? `<div class="rk-impossible">Физический предел: для <strong>${profile.name}</strong> нужно ${num(b.v1SurfKm, 1)} км/с — это в ${num(b.v1SurfKm / b.ve2, 1)} раз быстрее струи даже водородного двигателя (${num(b.ve2, 1)} км/с). Химическая ракета с такой планеты не взлетит: масса топлива превысила бы массу планеты!</div>`
          : `<div class="dim">Ориентир для инженера: двигателям нужно выдать примерно <strong>${recDv} км/с</strong> (с запасом на подъём против гравитации${profile.rho0 > 0 ? ' и воздуха' : ', воздуха здесь нет'}).</div>`}
      `;

      // Step 2 — transparent inline calculations!
      const engDiv = Math.round(b.engKnPerTon);
      $('rk-payload-out').textContent = num(cfg.payloadTons, 1) + ' т';
      $('rk-s2-controls').hidden = cfg.stages !== 2;
      $('rk-fuel2-out').textContent = num(cfg.fuel2, 0) + ' т';
      $('rk-thrust2-out').textContent = UI.fmtInt(cfg.thrust2) + ' кН';
      const g2Cls = b.gEnd2 > 6.5 ? 'rk-val-danger' : b.gEnd2 > 5.5 ? 'rk-val-warn' : '';
      $('rk-step2-info').innerHTML = cfg.stages === 2
        ? `<div class="rk-calc-list">
             <div><span>Бак (7% топлива):</span> <span class="math">0,07 × ${num(b.fuel2, 0)} = <strong>${num(b.tank2, 1)} т</strong></span> · <span>Двигатель:</span> <span class="math">${UI.fmtInt(b.thrust2)} / ${engDiv} = <strong>${num(b.eng2, 2)} т</strong></span></div>
             <div><span>Похудение:</span> <span class="math">${frac(num(b.m0_2, 1), num(b.m1_2, 1))} = <strong>${num(b.ratio2, 2)}×</strong></span> → <span class="math">Δ<i>v</i><sub>2</sub> = ${num(b.ve2, 2)}·ln(${num(b.ratio2, 2)}) = <strong>${num(b.dv2, 2)} км/с</strong></span></div>
             <div><span>Расход:</span> <span class="math">${UI.fmtInt(b.thrust2)} / ${num(b.ve2, 2)} = <strong>${Math.round(b.mdot2)} кг/с</strong></span> → <span>горение</span> <strong>${Math.round(b.burn2)} с</strong></div>
             <div><span>Перегрузка 2-й ст.:</span> <strong class="${g2Cls}">${num(b.gStart2, 1)} g → ${num(b.gEnd2, 1)} g</strong> <span class="dim">(растёт, когда бак пустеет!)</span></div>
           </div>
           <div class="rk-handoff">→ Всё вместе сверху весит <strong>${num(b.upperMass, 1)} т</strong> — это «груз» для 1-й ступени!</div>`
        : `<div class="rk-handoff">→ Без 2-й ступени 1-я ступень несёт только спутник <strong>${num(b.payload, 1)} т</strong>, но тащит свой пустой бак до самой орбиты.</div>`;

      // Step 3 — transparent inline calculations + start/end g-load!
      $('rk-fuel1-out').textContent = num(cfg.fuel1, 1) + ' т';
      $('rk-thrust1-out').textContent = UI.fmtInt(cfg.thrust1) + ' кН';
      const twrCls = b.twr1 <= 1.01 ? 'badge-rose' : b.twr1 < 1.2 ? 'badge-amber' : b.twr1 <= 2.4 ? 'badge-green' : 'badge-cyan';
      const twrText = b.twr1 <= 1.01 ? 'Не оторвётся' : b.twr1 < 1.2 ? 'Еле ползёт вверх' : b.twr1 <= 2.4 ? 'Хороший старт' : 'Резкий старт';
      const g1Cls = b.gEnd1 > 6.5 ? 'rk-val-danger' : b.gEnd1 > 5.5 ? 'rk-val-warn' : '';
      $('rk-step3-info').innerHTML = `
        <div class="row">
          <span>Стартовая масса <span class="math"><i>m</i><sub>0</sub> = <strong>${num(b.m0, 1)} т</strong></span></span>
          <span class="badge ${twrCls}">TWR₁ = ${num(b.twr1, 2)} · ${twrText}</span>
        </div>
        <div class="rk-calc-list">
          <div><span>Бак (6,5%):</span> <span class="math">0,065 × ${num(b.fuel1, bodyId === 'moon' ? 1 : 0)} = <strong>${num(b.tank1, 1)} т</strong></span> · <span>Двигатель:</span> <span class="math">${UI.fmtInt(b.thrust1)} / ${engDiv} = <strong>${num(b.eng1, 2)} т</strong></span></div>
          <div><span>Вес на столе:</span> <span class="math">${num(b.m0, 1)} × ${num(profile.g0, 2)} = <strong>${UI.fmtInt(b.weightKn)} кН</strong></span> · <span class="math">TWR₁ = ${frac(UI.fmtInt(b.thrust1), UI.fmtInt(b.weightKn))} = <strong>${num(b.twr1, 2)}</strong></span></div>
          <div><span>Похудение:</span> <span class="math">${frac(num(b.m0, 1), num(b.m1_1, 1))} = <strong>${num(b.ratio1, 2)}×</strong></span> → <span class="math">Δ<i>v</i><sub>1</sub> = <strong>${num(b.dv1, 2)} км/с</strong></span> (всего <strong>${num(b.dvIdeal, 2)} км/с</strong>)</div>
          <div><span>Расход:</span> <span class="math">${UI.fmtInt(b.thrust1)} / ${num(b.ve1, 2)} = <strong>${Math.round(b.mdot1)} кг/с</strong></span> → <span>горение</span> <strong>${Math.round(b.burn1)} с</strong></div>
          <div><span>Перегрузка 1-й ст.:</span> <strong class="${g1Cls}">${num(b.gStart1, 1)} g → ${num(b.gEnd1, 1)} g</strong> <span class="dim">(к моменту сброса)</span></div>
        </div>
      `;

      // Step 4
      $('rk-turn-out').textContent = num(cfg.turnAltKm, 1) + ' км';
      $('rk-horiz-out').textContent = UI.fmtInt(cfg.horizAltKm) + ' км';
      $('rk-step4-info').innerHTML = profile.rho0 === 0
        ? `<div class="dim"><strong>${profile.name}</strong> · атмосферы нет, начинай разворот почти сразу (1–2 км), чтобы не тратить топливо на «висение» против гравитации.</div>`
        : `<div class="dim"><strong>${profile.name}</strong> · плотный слой воздуха до ~${Math.round(profile.H_km * 3)} км. При раннем развороте растёт напор воздуха, при позднем — потери на подъём.</div>`;

      // Glass Box (D-155 two-layer formulas)
      const s1 = b.stageList[0];
      const s2 = b.stageList[1];
      $('rk-glassbox-body').innerHTML = `
        <div class="rk-glass-layer">
          <h3>Слой 1 · Как прикинуть на бумаге (весы, доли и удвоения)</h3>
          <p>1. <strong>Проверка отрыва (весы):</strong> вес = <span class="math">${num(b.m0, 1)} × ${num(profile.g0, 2)} ≈ <strong>${UI.fmtInt(b.weightKn)} кН</strong></span>. Тяга ${UI.fmtInt(b.thrust1)} кН должна быть больше веса (<span class="math">TWR<sub>1</sub> = ${frac('F₁', 'm₀·g₀')} ≈ <strong>${num(b.twr1, 2)}</strong></span>).</p>
          <p>2. <strong>Почему перегрузка растёт к концу:</strong> тяга постоянна, а масса падает в <strong>${num(b.ratio1, 1)} раза</strong>, поэтому ускорение <span class="math"><i>a</i> = ${frac('F', 'm')}</span> к концу ступени вырастает во столько же раз (<span class="math">${num(b.gStart1, 1)} g → ${num(b.gEnd1, 1)} g</span>).</p>
          <p>3. <strong>Правило удвоений (вместо логарифма):</strong> стала легче в <strong>2×</strong> → +<strong>0,69 · v<sub>ист</sub></strong> (≈ ${num(0.69 * b.ve1, 2)} км/с); в <strong>4×</strong> → +<strong>1,39 · v<sub>ист</sub></strong>; в <strong>8×</strong> → +<strong>2,08 · v<sub>ист</sub></strong>. Сброс пустой 1-й ступени заново запускает это деление для маленькой 2-й ступени!</p>
        </div>
        <div class="rk-glass-layer">
          <h3>Слой 2 · Точные формулы инженера (что считает симулятор)</h3>
          <p><strong>Циолковский (1-я ст.):</strong> <span class="math">Δ<i>v</i><sub>1</sub> = <i>v</i><sub>ист</sub> · ln(${frac('m₀', 'm₁')})</span> <span class="math">= ${num(s1.ve, 2)} · ln(${frac(num(s1.m0, 1), num(s1.m1, 1))})</span> <span class="math">≈ <strong>${num(s1.dv, 2)} км/с</strong></span></p>
          ${s2 ? `<p><strong>Циолковский (2-я ст.):</strong> <span class="math">Δ<i>v</i><sub>2</sub> = ${num(s2.ve, 2)} · ln(${frac(num(s2.m0, 1), num(s2.m1, 1))})</span> <span class="math">≈ <strong>${num(s2.dv, 2)} км/с</strong></span></p>` : ''}
          <p><strong>Расход и время горения:</strong> <span class="math"><i>ṁ</i> = ${frac('F', 'v<sub>ист</sub>')}</span>, <span class="math"><i>t</i><sub>гор</sub> = ${frac('m<sub>топл</sub>', 'ṁ')}</span>. <strong>Атмосфера:</strong> <span class="math"><i>F</i><sub>возд</sub> = ${frac('1', '2')}·<i>ρ</i>(<i>h</i>)·<i>v</i><sup>2</sup>·<i>C</i><sub>x</sub>·<i>S</i></span>.</p>
          <p><strong>Точный баланс скорости:</strong> <span class="math"><i>v</i> = Δ<i>v</i><sub>тяги</sub> − Δ<i>v</i><sub>грав</sub> − Δ<i>v</i><sub>возд</sub> − Δ<i>v</i><sub>пов</sub></span>. После выключения двигателя орбита строится аналитически по Кеплеру: <span class="math"><i>r</i>(<i>ν</i>) = ${frac('p', '1 + e·cos ν')}</span>.</p>
          <p class="dim rk-scope">Границы модели: плоская 2D-орбита без учёта вращения планеты; тяга ступени постоянна без дросселирования; площадь сечения <span class="math"><i>S</i> ∝ <i>m</i><sub>0</sub><sup>2/3</sup></span>.</p>
        </div>
      `;

      updateStepIndicators(b);
    }

    function startAnimationLoop() {
      lastStamp = performance.now();
      function tick(now) {
        const dtReal = Math.min(0.08, (now - lastStamp) / 1000);
        lastStamp = now;
        const rate = playSpeed === 1 ? 12 : playSpeed === 4 ? 48 : 130;
        const separating = sim.sepT != null && playTime >= sim.sepT - 6 && playTime < sim.sepT + 9;
        playTime = Math.min(sim.tTotal, playTime + dtReal * (separating ? 6 : playTime<7 ? Math.min(8,rate) : rate));
        updateTelemetry();
        renderCanvas();
        if (playTime < sim.tTotal) {
          rafId = requestAnimationFrame(tick);
        } else {
          rafId = 0;
          finish();
          updatePlaybackButtons();
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    function runLaunch() {
      stop();
      sim = C.simulateRocketLaunch(getActivePlanet(), bodyId, cfg);
      playTime = 0;
      recorded = false;
      view('flight');
      updateBuilderUI();
      renderOutcomeAndBanner();
      updateTelemetry();
      renderCanvas();
      renderChart();

      if (sim.tTotal > 0) startAnimationLoop();
      else finish();
      updatePlaybackButtons();
    }

    function markDirty(keepPreset = false) {
      stop();
      sim = null;
      playTime = 0;
      bet = null;
      root.querySelectorAll('[data-rk-bet]').forEach(b => b.setAttribute('aria-pressed', 'false'));
      if (!keepPreset) activePresetId = null;
      updateBuilderUI();
      renderOutcomeAndBanner();
      updateTelemetry();
      renderCanvas();
      renderChart();
      updatePlaybackButtons();
    }

    function applyPreset(presetId) {
      const p = C.ROCKET_PRESETS.find(x => x.id === presetId);
      if (!p) return;
      activePresetId = p.id;
      activeMissionId = null;
      bodyId = p.bodyId;
      cfg = { ...p.cfg };
      bet = null;
      syncSlidersToPlanetAndCfg();
      prepare(1);
    }

    function applyMission(missionId) {
      if (missionId === 'free') {
        activeMissionId = null;
        activePresetId = null;
        updateBuilderUI();
        renderOutcomeAndBanner();
        return;
      }
      const m = C.ROCKET_MISSIONS.find(x => x.id === missionId);
      if (!m) return;
      activeMissionId = m.id;
      activePresetId = null;
      bodyId = m.bodyId;
      cfg = { ...m.start };
      bet = null;
      syncSlidersToPlanetAndCfg();
      prepare({m1_liftoff:3, m2_staging:2, m3_turn:4, m4_relay:3}[m.id]);
    }

    // Event bindings
    $('rk-to-planet').onclick = () => UI.navigateTo('planet', 'pw-workbench');

    root.querySelectorAll('[data-rk-preset]').forEach(btn => {
      btn.onclick = () => applyPreset(btn.dataset.rkPreset);
    });
    root.querySelectorAll('[data-rk-mission]').forEach(btn => {
      btn.onclick = () => applyMission(btn.dataset.rkMission);
    });
    root.querySelectorAll('[data-rk-body]').forEach(btn => {
      btn.onclick = () => {
        savedPlanet = null;
        bodyId = btn.dataset.rkBody;
        if (C.ROCKET_MISSIONS.find(m => m.id === activeMissionId)?.bodyId !== bodyId) activeMissionId = null;
        activePresetId = null;
        syncSlidersToPlanetAndCfg();
        markDirty();
      };
    });
    root.querySelectorAll('[data-rk-cam]').forEach(btn => {
      btn.onclick = () => {
        camMode = btn.dataset.rkCam;
        root.querySelectorAll('[data-rk-cam]').forEach(b => {
          const a = b.dataset.rkCam === camMode;
          b.classList.toggle('active', a);
          b.setAttribute('aria-pressed', a);
        });
        renderCanvas();
      };
    });
    root.querySelectorAll('[data-rk-chart]').forEach(btn => {
      btn.onclick = () => {
        chartMode = btn.dataset.rkChart;
        root.querySelectorAll('[data-rk-chart]').forEach(b => {
          const a = b.dataset.rkChart === chartMode;
          b.classList.toggle('active', a);
          b.setAttribute('aria-pressed', a);
        });
        renderChart();
      };
    });
    root.querySelectorAll('[data-rk-speed]').forEach(btn => {
      btn.onclick = () => {
        playSpeed = Number(btn.dataset.rkSpeed);
        root.querySelectorAll('[data-rk-speed]').forEach(b => b.classList.toggle('active', Number(b.dataset.rkSpeed) === playSpeed));
      };
    });
    $('rk-show-ref').onchange = e => {
      showRefTrail = e.target.checked;
      renderCanvas();
    };
    root.querySelectorAll('[data-rk-bet]').forEach(btn => {
      btn.onclick = () => {
        bet = btn.dataset.rkBet;
        root.querySelectorAll('[data-rk-bet]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rkBet === bet ? 'true' : 'false'));
      };
    });

    $('rk-launch').onclick = () => {
      if (rafId) {
        stop();
      } else if (sim && playTime > 0 && playTime < sim.tTotal) {
        startAnimationLoop();
        updatePlaybackButtons();
      } else {
        runLaunch();
      }
    };
    $('rk-replay').onclick = () => runLaunch();

    $('rk-scrubber').oninput = e => {
      if (!sim) return;
      stop();
      playTime = (Number(e.target.value) / 1000) * sim.tTotal;
      if (complete()) finish();
      else {
        renderOutcomeAndBanner();
        $('rk-go').textContent = 'К итогу';
      }
      updateTelemetry();
      renderCanvas();
      renderChart();
      updatePlaybackButtons();
    };

    function setStages(count) {
      cfg.stages = count;
      if (count === 2 && cfg.fuel2 < 2) { cfg.fuel2 = 36; cfg.thrust2 = 340; }
      syncSlidersToPlanetAndCfg();
      markDirty();
    }
    root.querySelectorAll('[data-rk-stages]').forEach(btn => {
      btn.onclick = () => setStages(Number(btn.dataset.rkStages));
    });
    root.querySelectorAll('[data-rk-prop]').forEach(btn => {
      btn.onclick = () => {
        cfg.propellant = btn.dataset.rkProp;
        markDirty();
      };
    });

    const bindSlider = (id, key) => {
      $(id).oninput = e => {
        cfg[key] = Number(e.target.value);
        if (key==='payloadTons') delete cfg.load;
        if (key === 'horizAltKm' && cfg.horizAltKm < cfg.turnAltKm + 10) {
          cfg.turnAltKm = cfg.horizAltKm - 10;
          $('rk-turn').value = cfg.turnAltKm;
        }
        if (key === 'turnAltKm' && cfg.horizAltKm < cfg.turnAltKm + 10) {
          cfg.horizAltKm = Math.min(Number($('rk-horiz').max), 5 * Math.ceil((cfg.turnAltKm + 10) / 5));
          $('rk-horiz').value = cfg.horizAltKm;
        }
        markDirty();
      };
    };
    bindSlider('rk-payload', 'payloadTons');
    bindSlider('rk-fuel2', 'fuel2');
    bindSlider('rk-thrust2', 'thrust2');
    bindSlider('rk-fuel1', 'fuel1');
    bindSlider('rk-thrust1', 'thrust1');
    bindSlider('rk-turn', 'turnAltKm');
    bindSlider('rk-horiz', 'horizAltKm');

    const expApi = window.SpaceLabExpedition ? window.SpaceLabExpedition.mount($('rk-tab-exp'), {
      getCustomPlanet: () => {
        const customName = document.getElementById('world-name')?.textContent || customPlanet.name || 'Моя планета';
        return { ...customPlanet, name: customName };
      },
      testIn2D: (bId, simCfg) => {
        bodyId = bId;
        activePresetId = null;
        activeMissionId = null;
        cfg = {
          payloadTons: simCfg.payloadTons,
          stages: simCfg.stages,
          fuel1: simCfg.fuel1,
          thrust1: simCfg.thrust1,
          fuel2: simCfg.fuel2,
          thrust2: simCfg.thrust2,
          propellant: simCfg.propellant,
          turnAltKm: simCfg.turnAltKm,
          horizAltKm: simCfg.horizAltKm
        };
        UI.activateInternalTab(root, 'rk-tab-sim');
        syncSlidersToPlanetAndCfg();
        prepare(2);
        shell.scrollIntoView();
      }
    }) : { update: () => {} };

    onPlanetChange = () => {
      updateBuilderUI();
      expApi.update();
      if (bodyId === 'custom' && !savedPlanet) prepare(1);
    };

    $('rk-tab-sim').addEventListener('activate', () => {
      updateBuilderUI();
      renderCanvas();
      renderChart();
    });
    $('rk-tab-exp').addEventListener('activate', () => {
      stop();
      expApi.update();
    });

    root.addEventListener('activate', () => {
      updateBuilderUI();
      expApi.update();
      renderCanvas();
      renderChart();
    });
    window.addEventListener('resize', () => {
      if (root.classList.contains('active')) {
        renderCanvas();
        renderChart();
      }
    });

    syncSlidersToPlanetAndCfg();
    applyPreset('earth_leo');
  }

  window.SpaceLabRocket = { setPlanet, pause: () => stopPlayback() };
  window.SpaceLabModules.rocket = { mount };
})();
