(function () {
  'use strict';

  const C = window.SpaceLabCore;
  const UI = window.SpaceLabUI;

  function mount(container, hooks) {
    const num = (v, d = 2) => UI.fmt(v, d);

    let level = 'landing'; // 'orbit' | 'flyby' | 'landing'
    let checkMode = 'paper'; // 'paper' | 'show'
    let planetChoice = 'earth'; // 'custom' | 'earth' | 'mars' | 'moon'
    let planetAtmOverride = null; // null = auto, true/false = manual toggle
    let moonPresetId = 'luna';
    let moon = { ...C.MISSION_MOON_PRESETS[0] };
    let distR = 60;
    let capsuleTons = 3;
    let propellant = 'hydrogen';

    // Track which paper checks were passed or revealed for current config
    let solved = {};

    container.innerHTML = `
      <div class="exp-shell">
        <section class="card exp-head">
          <div class="exp-head-row">
            <div>
              <h2>Экспедиция на бумаге: Планета ↔ Луна</h2>
              <p class="dim">Посчитай полёт со своей планеты к своей луне и обратно без логарифмов и школьной физики — только умножение, корень <span class="math">√</span> и две таблицы инженера.</p>
            </div>
            <a class="btn exp-pdf-btn" href="cards/rocket_mission_card.pdf" target="_blank" rel="noopener">Печатный бланк и шпаргалка · PDF ↗</a>
          </div>
          <div class="exp-controls-top">
            <div class="pill-group" role="group" aria-label="Уровень сложности маршрута">
              <button class="pill" type="button" data-exp-level="orbit">Уровень 1 · На орбиту</button>
              <button class="pill" type="button" data-exp-level="flyby">Уровень 2 · Облёт луны</button>
              <button class="pill active" type="button" data-exp-level="landing">Уровень 3 · Посадка и возврат</button>
            </div>
            <div class="segmented exp-mode-seg" role="group" aria-label="Режим работы">
              <button type="button" class="active" data-exp-mode="paper">Сверь мой расчёт на бумаге</button>
              <button type="button" data-exp-mode="show">Показать весь план</button>
            </div>
          </div>
        </section>

        <div class="exp-grid">
          <div class="exp-left">
            <section class="card exp-passport">
              <h3>Паспорт твоей системы (исходные числа)</h3>
              <div class="exp-group-label">1. Планета старта и возврата</div>
              <div class="pill-group" role="group" aria-label="Выбор планеты">
                <button class="pill" type="button" data-exp-planet="custom">Моя планета</button>
                <button class="pill active" type="button" data-exp-planet="earth">Земля</button>
                <button class="pill" type="button" data-exp-planet="mars">Марс</button>
                <button class="pill" type="button" data-exp-planet="moon">Луна</button>
              </div>
              <div class="exp-planet-row" id="exp-planet-summary"></div>

              <div id="exp-moon-block">
                <div class="exp-group-label">2. Луна (цель экспедиции)</div>
                <div class="pill-group" role="group" aria-label="Заготовки лун">
                  ${C.MISSION_MOON_PRESETS.map(m => `<button class="pill${m.id === 'luna' ? ' active' : ''}" type="button" data-exp-moon="${m.id}">${m.name}</button>`).join('')}
                </div>
                <div class="exp-moon-sliders">
                  <label class="rk-slider-label" for="exp-m-g"><span>Тяжесть луны <span class="math"><i>g</i><sub>л</sub></span></span><output id="exp-m-g-out"></output></label>
                  <input type="range" id="exp-m-g" min="0.2" max="6" step="0.05" value="1.62">
                  <label class="rk-slider-label" for="exp-m-r"><span>Радиус луны <span class="math"><i>R</i><sub>л</sub></span></span><output id="exp-m-r-out"></output></label>
                  <input type="range" id="exp-m-r" min="200" max="4000" step="20" value="1740">
                  <label class="rk-slider-label" for="exp-dist"><span>Дальность луны <span class="math"><i>D</i> / <i>R</i><sub>пл</sub></span></span><output id="exp-dist-out"></output></label>
                  <input type="range" id="exp-dist" min="5" max="80" step="1" value="60">
                  <label class="rk-ref-toggle exp-atm-check"><input type="checkbox" id="exp-m-atm"> У луны есть плотная атмосфера (парашют!)</label>
                </div>
              </div>

              <div class="exp-group-label">3. Капсула возврата и топливо</div>
              <label class="rk-slider-label" for="exp-cap"><span>Масса капсулы (вернётся домой)</span><output id="exp-cap-out"></output></label>
              <input type="range" id="exp-cap" min="0.5" max="10" step="0.5" value="3">
              <div class="segmented exp-prop-seg" role="group" aria-label="Топливо миссии">
                <button type="button" data-exp-prop="kerosene">Керосин</button>
                <button type="button" class="active" data-exp-prop="hydrogen">Водород</button>
              </div>
            </section>

            <details class="card gravity-more exp-tables" open>
              <summary>Две таблицы инженера (вместо логарифмов)</summary>
              <div class="exp-tables-body">
                <h4>Таблица 1 · Коэффициенты перелёта к луне по дальности <span class="math"><i>D</i> / <i>R</i><sub>пл</sub></span></h4>
                <table class="table-clean exp-tbl">
                  <thead><tr><th>Дальность</th><th>Разгон <span class="math"><i>c</i><sub>1</sub></span></th><th>Подлёт <span class="math"><i>c</i><sub>2</sub></span></th></tr></thead>
                  <tbody>
                    ${C.MISSION_TRANSFER_TABLE.map(r => `<tr><td>${r.label}</td><td><strong>${num(r.c1, 2)}</strong></td><td>${num(r.c2, 2)}</td></tr>`).join('')}
                  </tbody>
                </table>
                <h4>Таблица 2 · «Таблица матрёшки» (во сколько раз ступень тяжелее груза)</h4>
                <table class="table-clean exp-tbl">
                  <thead><tr><th><span class="math">Δ<i>v</i></span> ступени</th><th>Керосин (<span class="math"><i>K</i></span>)</th><th>Водород (<span class="math"><i>K</i></span>)</th></tr></thead>
                  <tbody>
                    ${C.MISSION_STAGE_TABLE.map(r => `<tr><td>${num(r.dv, 1)} км/с</td><td>${r.kerosene > 25 ? '<span class="rk-val-danger">делить!</span>' : '× ' + num(r.kerosene, 1)}</td><td>× ${num(r.hydrogen, 1)}</td></tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </details>
          </div>

          <div class="exp-right">
            <section class="card exp-step-card">
              <div class="rk-step-title"><i>1</i><div><h3>Главные скорости <span class="math"><i>v</i><sub>1</sub></span> (через корень <span class="math">√</span>)</h3><span class="dim">Формула: <span class="math"><i>v</i><sub>1</sub> = √(<i>g</i> · <i>R</i><sub>км</sub> / 1000)</span> км/с</span></div></div>
              <div id="exp-step1-body"></div>
            </section>

            <section class="card exp-step-card">
              <div class="rk-step-title"><i>2</i><div><h3>Карта дороги (<span class="math">Δ<i>v</i></span>-метро)</h3><span class="dim">Цена каждого участка маршрута в км/с · атмосфера экономит топливо бесплатно</span></div></div>
              <div id="exp-metro"></div>
              <div id="exp-step2-check"></div>
            </section>

            <section class="card exp-step-card">
              <div class="rk-step-title"><i>3</i><div><h3>Матрёшка ракеты (считаем с конца к старту!)</h3><span class="dim">Берём капсулу и на каждом участке умножаем массу на <span class="math"><i>K</i></span> из Таблицы 2</span></div></div>
              <div id="exp-matryoshka"></div>
              <div class="exp-handoff-row" id="exp-handoff"></div>
            </section>
          </div>
        </div>
      </div>
    `;

    const $ = id => container.querySelector('#' + id);

    function activePlanetData() {
      if (planetChoice === 'custom') {
        const cp = hooks.getCustomPlanet();
        const prof = C.rocketPlanetProfile(cp, 'custom');
        return {
          bodyId: 'custom',
          name: prof.name,
          g0: prof.g0,
          rKm: prof.R_km,
          atm: planetAtmOverride !== null ? planetAtmOverride : prof.rho0 > 0
        };
      }
      const prof = C.rocketPlanetProfile(hooks.getCustomPlanet(), planetChoice);
      return {
        bodyId: planetChoice,
        name: prof.name,
        g0: prof.g0,
        rKm: prof.R_km,
        atm: planetAtmOverride !== null ? planetAtmOverride : prof.rho0 > 0
      };
    }

    function resetSolved() {
      solved = {};
    }

    function renderCheckInput(key, label, targetVal, unit, formulaHint, tolFrac = 0.09) {
      const st = solved[key];
      if (checkMode === 'show' || st === 'ok' || st === 'shown') {
        return `<div class="exp-ans-ok"><span>${label}:</span> <strong>${num(targetVal, targetVal >= 100 ? 0 : 2)} ${unit}</strong> <span class="dim">(${formulaHint})</span></div>`;
      }
      return `
        <div class="exp-check-row" data-check-key="${key}">
          <div class="exp-check-prompt"><strong>${label}:</strong> <span class="dim">${formulaHint}</span></div>
          <div class="exp-check-controls">
            <input type="text" inputmode="decimal" placeholder="Твой ответ…" aria-label="${label}">
            <span class="dim">${unit}</span>
            <button class="btn btn-primary" type="button" data-exp-verify="${key}" data-target="${targetVal}" data-tol="${tolFrac}">Проверить</button>
            <button class="btn" type="button" data-exp-reveal="${key}">Показать</button>
          </div>
          <div class="exp-check-fb" role="status">${st === 'miss' ? 'Пока не сошлось — проверь вычисление или округли чуть точнее (допуск ±' + Math.round(tolFrac * 100) + '%).' : ''}</div>
        </div>
      `;
    }

    function render() {
      const p = activePlanetData();
      const plan = C.computeExpeditionPlan({
        planet: p,
        moon,
        distR,
        level,
        capsuleTons,
        propellant
      });

      // Sync buttons & sliders
      container.querySelectorAll('[data-exp-level]').forEach(b => b.classList.toggle('active', b.dataset.expLevel === level));
      container.querySelectorAll('[data-exp-mode]').forEach(b => b.classList.toggle('active', b.dataset.expMode === checkMode));
      container.querySelectorAll('[data-exp-planet]').forEach(b => {
        b.classList.toggle('active', b.dataset.expPlanet === planetChoice);
        if (b.dataset.expPlanet === 'custom') {
          const cname = hooks.getCustomPlanet().name || 'Моя планета';
          b.textContent = `Моя (${cname})`;
        }
      });
      container.querySelectorAll('[data-exp-moon]').forEach(b => b.classList.toggle('active', b.dataset.expMoon === moonPresetId));
      container.querySelectorAll('[data-exp-prop]').forEach(b => b.classList.toggle('active', b.dataset.expProp === propellant));

      $('exp-moon-block').hidden = level === 'orbit';
      $('exp-m-g-out').textContent = num(moon.g0, 2) + ' м/с²';
      $('exp-m-r-out').textContent = UI.fmtInt(moon.rKm) + ' км';
      $('exp-dist-out').textContent = `${Math.round(distR)} R (${UI.fmtInt(distR * p.rKm)} км)`;
      $('exp-m-atm').checked = moon.atm;
      $('exp-cap-out').textContent = num(capsuleTons, 1) + ' т';

      $('exp-planet-summary').innerHTML = `
        <div class="dim"><strong>${p.name}</strong>: <span class="math"><i>g</i> = ${num(p.g0, 2)} м/с²</span> · <span class="math"><i>R</i> = ${UI.fmtInt(p.rKm)} км</span></div>
        <label class="rk-ref-toggle exp-atm-check"><input type="checkbox" id="exp-p-atm" ${p.atm ? 'checked' : ''}> Атмосфера дома (тепловой щит на возврате)</label>
      `;
      $('exp-p-atm').onchange = e => {
        planetAtmOverride = e.target.checked;
        resetSolved();
        render();
      };

      // Step 1: v1 of planet (& moon)
      const pHint = `√(${num(p.g0, 2)} × ${UI.fmtInt(p.rKm)} / 1000)`;
      let s1Html = renderCheckInput('v1p', `v₁ планеты (${p.name})`, plan.v1Planet, 'км/с', pHint, 0.08);
      if (level !== 'orbit') {
        const mHint = `√(${num(moon.g0, 2)} × ${UI.fmtInt(moon.rKm)} / 1000)`;
        s1Html += renderCheckInput('v1m', `v₁ луны (${moon.name})`, plan.v1Moon, 'км/с', mHint, 0.08);
      }
      $('exp-step1-body').innerHTML = s1Html;

      // Step 2: Δv Subway Map
      const showLegs = checkMode === 'show' || solved.dvTotal === 'ok' || solved.dvTotal === 'shown';
      const points = level === 'landing' ? [[73,42],[156,22],[247,33],[275,69],[247,104],[159,117],[68,93]]
        : level === 'flyby' ? [[73,42],[156,22],[68,93]] : [[73,42]];
      $('exp-metro').innerHTML = `
        <div class="exp-route">
          <svg viewBox="0 0 320 140" aria-hidden="true">
            <defs><radialGradient id="exp-sea" cx=".3" cy=".3" r=".75"><stop stop-color="#83ecff"/><stop offset="1" stop-color="#254393"/></radialGradient></defs>
            <circle cx="43" cy="69" r="32" fill="url(#exp-sea)"/>
            ${level === 'orbit' ? '<ellipse cx="55" cy="69" rx="45" ry="43" stroke="#89e7ff" fill="none"/>' :
              '<circle cx="275" cy="69" r="18" fill="#aebeda"/><path d="M58 54Q132 -5 247 33C317 54 302 95 247 104Q150 135 68 93" fill="none" stroke="#9cdfff" stroke-width="2" stroke-dasharray="5 4"/>'}
          </svg>
          ${plan.legs.map((leg,i) => `<button type="button" aria-label="${i+1}. ${leg.title}" style="left:${points[i][0]/3.2}%;top:${points[i][1]/1.4}%">${i+1}</button>`).join('')}
        </div>
        <p class="dim">Выбери номер участка на схеме, чтобы найти его расчёт.</p>
        <div class="exp-metro-track">
          ${plan.legs.map((leg, idx) => `
            <div class="exp-leg${leg.freeAero ? ' exp-leg-free' : ''}">
              <span class="exp-leg-num">${idx + 1}</span>
              <div class="exp-leg-main">
                <strong>${leg.title}</strong>
                <span class="dim">${leg.formula}</span>
              </div>
              <div class="exp-leg-dv">${leg.freeAero ? '0 км/с (щит!)' : (showLegs ? num(leg.dv, 2) + ' км/с' : '? км/с')}</div>
            </div>
          `).join('')}
        </div>
        ${plan.dvSavedAero > 0 ? `<div class="exp-aero-banner">Атмосфера бесплатно сэкономила <strong>${num(plan.dvSavedAero, 1)} км/с</strong> торможения — попробуй снять галочку «Атмосфера дома» и посмотри, во сколько раз вырастет ракета!</div>` : ''}
      `;
      const legs = container.querySelectorAll('.exp-leg');
      container.querySelectorAll('.exp-route button').forEach((button,i) => {
        button.onclick = () => {
          legs.forEach((el,j) => el.classList.toggle('chosen', i === j));
          legs[i].tabIndex = -1;
          legs[i].focus({preventScroll:true});
          legs[i].scrollIntoView({block:'center'});
        };
      });
      $('exp-step2-check').innerHTML = renderCheckInput(
        'dvTotal',
        'Итоговая цена маршрута Δv',
        plan.dvTotal,
        'км/с',
        `сумма всех ${plan.legs.length} отрезков карты`,
        0.10
      );

      // Step 3: Matryoshka Top-Down Stack
      const maxMass = Math.max(1, ...plan.stack.map(s => Number.isFinite(s.massOut) ? s.massOut : 0));
      let mHtml = `<div class="exp-mat-cap">Вершина: возвращаемая капсула <strong>${num(capsuleTons, 1)} т</strong></div>`;
      plan.stack.forEach((st, idx) => {
        const key = 'st_' + idx;
        if (!Number.isFinite(st.massOut)) {
          mHtml += `<div class="exp-mat-row exp-mat-err"><strong>${st.title}</strong> — невозможно на химическом топливе (требуется ${num(st.dv, 1)} км/с за 1 ступень).</div>`;
          return;
        }
        const widthPct = Math.max(12, Math.min(100, (Math.log10(st.massOut + 1) / Math.log10(maxMass + 1)) * 100));
        const revealed = checkMode === 'show' || solved[key] === 'ok' || solved[key] === 'shown';
        mHtml += `
          <div class="exp-mat-row">
            <div class="exp-mat-head">
              <strong>${idx + 1}. ${st.title}</strong>
              <span class="badge badge-cyan">Δv = ${num(st.dv, 2)} км/с · K ≈ ×${num(st.mult, 1)}</span>
            </div>
            ${revealed
              ? `<div class="exp-mat-bar"><i style="width:${widthPct.toFixed(0)}%"></i></div>
                 <div class="exp-mat-nums">
                   <span>${num(st.massIn, 1)} т × ${num(st.mult, 1)} = <strong>${num(st.massOut, st.massOut >= 100 ? 0 : 1)} т</strong></span>
                   <span class="dim">Топливо ≈ ${num(st.fuelMass, st.fuelMass >= 100 ? 0 : 1)} т · тяга F ≈ ${UI.fmtInt(st.thrustKn)} кН</span>
                 </div>`
              : renderCheckInput(key, `Масса после ступени (${num(st.massIn, 1)} т × K)`, st.massOut, 'т', `смотри K для ${num(st.dv, 1)} км/с в Таблице 2`, 0.14)}
          </div>
        `;
      });
      const allStagesDone = checkMode === 'show' || plan.stack.every((_, i) => solved['st_' + i] === 'ok' || solved['st_' + i] === 'shown');
      if (Number.isFinite(plan.liftoffMass) && allStagesDone) {
        const ratioTotal = plan.liftoffMass / capsuleTons;
        mHtml += `<div class="exp-mat-total">Стартовая масса ракеты: <strong>${UI.fmtInt(plan.liftoffMass)} т</strong> <span class="dim">(в ${UI.fmtInt(ratioTotal)} раз тяжелее капсулы ${num(capsuleTons, 1)} т!)</span></div>`;
      } else if (Number.isFinite(plan.liftoffMass)) {
        mHtml += `<div class="exp-mat-total">Стартовая масса откроется после проверки последней ступени (или в режиме «Показать весь план»).</div>`;
      }
      $('exp-matryoshka').innerHTML = mHtml;

      // Handoff button to 2D launch simulator
      if (plan.simLaunchCfg && !plan.impossible) {
        const scaleNote = plan.simLaunchCfg.simScale < 0.99
          ? `<span class="dim">Масштаб для 2D-стенда: 1:${num(1 / plan.simLaunchCfg.simScale, 1)} В ангаре масса баков и двигателей пересчитывается, параметры округляются и ограничены диапазоном стенда.</span>`
          : `<span class="dim">Масштаб 1:1. В ангаре масса баков и двигателей пересчитывается, параметры округляются в пределах стенда.</span>`;
        $('exp-handoff').innerHTML = `
          <button class="btn btn-primary" type="button" id="exp-test-2d">В ангар · ${p.name} →</button>
          ${scaleNote}
        `;
        $('exp-test-2d').onclick = () => hooks.testIn2D(p.bodyId, plan.simLaunchCfg);
      } else {
        $('exp-handoff').innerHTML = `<div class="rk-impossible">Для такой комбинации химическая ракета физически не взлетит — попробуй переключить топливо на Водород, включить атмосферу дома или выбрать более лёгкую планету.</div>`;
      }

      // Bind paper check buttons
      container.querySelectorAll('[data-exp-verify]').forEach(btn => {
        const row = btn.closest('.exp-check-row');
        const input = row.querySelector('input');
        const key = btn.dataset.expVerify;
        const target = Number(btn.dataset.target);
        const tol = Number(btn.dataset.tol);
        const check = () => {
          const val = UI.readNumber(input);
          if (!Number.isFinite(val)) {
            row.querySelector('.exp-check-fb').textContent = 'Впиши число (например, 7,9) или нажми «Показать».';
            return;
          }
          const relErr = Math.abs(val - target) / Math.max(0.2, Math.abs(target));
          if (relErr <= tol) {
            solved[key] = 'ok';
            render();
          } else {
            solved[key] = 'miss';
            render();
          }
        };
        btn.onclick = check;
        input.onkeydown = e => { if (e.key === 'Enter') check(); };
      });
      container.querySelectorAll('[data-exp-reveal]').forEach(btn => {
        btn.onclick = () => {
          solved[btn.dataset.expReveal] = 'shown';
          render();
        };
      });
    }

    // Bind static controls
    container.querySelectorAll('[data-exp-level]').forEach(btn => {
      btn.onclick = () => { level = btn.dataset.expLevel; resetSolved(); render(); };
    });
    container.querySelectorAll('[data-exp-mode]').forEach(btn => {
      btn.onclick = () => { checkMode = btn.dataset.expMode; render(); };
    });
    container.querySelectorAll('[data-exp-planet]').forEach(btn => {
      btn.onclick = () => { planetChoice = btn.dataset.expPlanet; planetAtmOverride = null; resetSolved(); render(); };
    });
    container.querySelectorAll('[data-exp-moon]').forEach(btn => {
      btn.onclick = () => {
        const found = C.MISSION_MOON_PRESETS.find(m => m.id === btn.dataset.expMoon);
        if (!found) return;
        moonPresetId = found.id;
        moon = { ...found };
        distR = found.distR;
        $('exp-m-g').value = moon.g0;
        $('exp-m-r').value = moon.rKm;
        $('exp-dist').value = distR;
        resetSolved();
        render();
      };
    });
    container.querySelectorAll('[data-exp-prop]').forEach(btn => {
      btn.onclick = () => { propellant = btn.dataset.expProp; resetSolved(); render(); };
    });
    $('exp-m-g').oninput = e => { moon.g0 = Number(e.target.value); moon.name = 'Моя луна'; moonPresetId = null; resetSolved(); render(); };
    $('exp-m-r').oninput = e => { moon.rKm = Number(e.target.value); moon.name = 'Моя луна'; moonPresetId = null; resetSolved(); render(); };
    $('exp-dist').oninput = e => { distR = Number(e.target.value); resetSolved(); render(); };
    $('exp-m-atm').onchange = e => { moon.atm = e.target.checked; resetSolved(); render(); };
    $('exp-cap').oninput = e => { capsuleTons = Number(e.target.value); resetSolved(); render(); };

    render();
    return { update: render };
  }

  window.SpaceLabExpedition = { mount };
})();
