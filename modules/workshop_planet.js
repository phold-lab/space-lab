(function () {
  'use strict';

  const C = window.SpaceLabCore;
  const UI = window.SpaceLabUI;

  // Controls and the scale comparison also work without the Canvas renderer.
  function mountScene(root) {
    const scene=root.querySelector('.scene');
    const globe=root.querySelector('#globe');
    const compare=root.querySelector('#compare');
    const expand=root.querySelector('#expand');
    const mini=root.querySelector('#mini canvas');
    let radius=1, renderer;
    function draw(action) {
      try {
        action();
      } catch (error) {
        console.warn('Space Lab: упрощённый вид',error);
        renderer=null;
        root.classList.add('simple-view');
        globe.removeAttribute('tabindex');
        globe.setAttribute('aria-label','Модель планеты без вращения');
        globe.onpointerdown=globe.onpointermove=globe.onkeydown=null;
      }
    }
    draw(() => { renderer=window.SpaceLabGlobe.mount(root); });
    function scale() {
      const paired=scene.classList.contains('paired');
      const factor=paired ? Math.max(1,radius) : 1;
      scene.style.setProperty('--scale',paired ? radius/factor : 1+.36*Math.tanh(Math.log2(radius/2)*.6));
      scene.style.setProperty('--earth',1/factor);
      root.querySelector('.gesture').lastChild.textContent = paired ? 'Радиусы в одном масштабе' :
        !root.querySelector('#uncompressed').hidden ? 'Пунктир — радиус при заданной плотности' :
        renderer ? 'Потяни, чтобы вращать' : 'Упрощённый вид · вращение недоступно';
    }
    compare.onclick=()=>{
      const paired=scene.classList.toggle('paired');
      if (paired && renderer) draw(() => renderer.compare());
      compare.setAttribute('aria-pressed',paired);
      scale();
    };
    function toggleExpand() {
      const open=scene.classList.toggle('expanded');
      expand.setAttribute('aria-pressed', open);
      expand.title=open?'Свернуть':'На весь экран';
      expand.setAttribute('aria-label',expand.title);
      document.body.classList.toggle('viewing',open);
      for (const el of document.querySelectorAll('.masthead,#mod-planet nav,.instruments,#pw-presets')) el.inert=open;
      expand.focus({preventScroll:true});
    }
    expand.onclick=toggleExpand;
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape' && scene.classList.contains('expanded')) toggleExpand();
    });
    const monitor=root.querySelector('#mini');
    if (window.IntersectionObserver) new IntersectionObserver(([entry])=>{
      monitor.classList.toggle('visible',entry.boundingClientRect.top<0 && entry.intersectionRatio<.5);
    },{threshold:.5}).observe(scene);
    monitor.onclick=()=>scene.scrollIntoView({block:'center'});
    return (type,r,reset)=>{
      radius=r;
      scene.classList.toggle('saturn',type==='saturn');
      scene.dataset.map=mini.dataset.map=type;
      mini.style.width=36+12*Math.tanh(Math.log2(r/2)*.6)+'px';
      if (renderer) draw(() => renderer.update(type,reset));
      scale();
    };
  }

  function mountRadiusLab($) {
    const input = $('my-radius');
    const result = $('radius-result');
    const next = $('bigger-world');
    const massChoices = next.querySelectorAll('[data-mass-scale]');
    let planet, previous, solved = false, auto = false;

    function gravity(value) {
      const units = planet.si ? ' м/с²' : ' g⊕';
      const g = planet.si ? value * C.EARTH_G_SI : value;
      return Number(g.toPrecision(5)).toLocaleString('ru-RU', {maximumSignificantDigits:5}) + units;
    }

    function radius(value) {
      return UI.fmt(value * (planet.si ? C.EARTH_RADIUS_KM : 1), 4) + $('radius-unit').textContent;
    }

    function clearComparison() {
      next.open = false;
      next.hidden = true;
      $('larger-result').textContent = '';
      massChoices.forEach(button => button.setAttribute('aria-pressed', false));
    }

    function display(calculated) {
      $('radius-lab').hidden = calculated;
      $('calculated-radius').hidden = !calculated;
      $('pw-workbench').classList.toggle('guessing-radius', !calculated && !solved);
      $('pw-lbl-g').lastChild.textContent = calculated ? 'Гравитация' : 'Нужная тяжесть';
      $('save-planet').hidden = !calculated && !solved;
      next.hidden = $('try-radius').hidden || !(calculated || solved);
      if (!next.hidden) {
        $('larger-goal').textContent = 'Радиус растёт с ' + radius(planet.radius) + ' до ' +
          radius(2 * planet.radius) + '. Как изменить массу, чтобы сохранить ' + gravity(planet.gravity) + '?';
      }
      if (!calculated) $('steps').open = false;
    }

    $('show-radius').onclick = () => {
      auto = true;
      display(true);
      $('steps').querySelector('summary').focus();
    };
    $('try-radius').onclick = () => {
      auto = false;
      next.open = false;
      display(false);
      input.focus();
    };
    input.oninput = () => {
      solved = false;
      clearComparison();
      display(false);
      result.textContent = '';
    };
    $('radius-attempt').onsubmit = event => {
      event.preventDefault();
      const value = UI.readNumber(input);
      const guess = planet.si ? value / C.EARTH_RADIUS_KM : value;
      if (!Number.isFinite(guess) || guess <= 0) {
        result.textContent = 'Введи радиус больше нуля.';
        return;
      }
      const trial = C.gravityExperiment(planet, 1, guess / planet.radius);
      if (!Number.isFinite(trial.gravity) || trial.gravity <= 0) {
        result.textContent = 'Радиус за пределами расчёта. Попробуй другое число.';
        return;
      }
      solved = Math.abs(trial.gravityFactor - 1) <= 0.005;
      const effect = input.value.trim() + $('radius-unit').textContent + ' → ' + gravity(trial.gravity);
      const prior = previous && previous !== effect ? ' Было ' + previous + '.' : '';
      previous = effect;
      const direction = trial.gravityFactor > 1 ? 'Тяжесть выше цели.' : 'Тяжесть ниже цели.';
      const prompt = solved
        ? (Math.abs(trial.gravityFactor - 1) < 1e-10 ? 'Точно в цель!' : 'В пределах 0,5 % от цели.')
        : direction + ' Как изменишь радиус?';
      result.textContent = effect + '. Цель ' + gravity(planet.gravity) + '. ' + prompt + prior;
      display(false);
    };
    next.ontoggle = () => {
      if (!next.open) return;
      for (const canvas of next.querySelectorAll('canvas')) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        ctx?.drawImage($('globe'), 0, 0, canvas.width, canvas.height);
      }
    };
    massChoices.forEach(button => {
      button.onclick = () => {
        const factor = Number(button.dataset.massScale);
        const trial = C.gravityExperiment(planet, factor, 2);
        massChoices.forEach(b => b.setAttribute('aria-pressed', b === button));
        const outcome = trial.gravityFactor === 1
          ? 'Тяжесть та же! А объём вырос в восемь раз. Что стало со средней плотностью?'
          : 'Цель ' + gravity(planet.gravity) + '. Попробуй другую массу.';
        $('larger-result').textContent = 'Тяжесть ' + gravity(trial.gravity) +
          '. Множитель ' + factor + ' / (2 × 2) = ' + UI.fmt(trial.gravityFactor) + '. ' + outcome;
      };
    });
    $('return-world').onclick = () => {
      next.open = false;
      if (auto) $('try-radius').focus();
      else input.focus();
    };
    return (base, byGravity, reset) => {
      if (reset) auto = false;
      solved = false;
      planet = base;
      previous = null;
      input.value = '';
      result.textContent = '';
      $('radius-unit').textContent = planet.si ? ' км' : ' R⊕';
      $('try-radius').hidden = !byGravity;
      clearComparison();
      display(auto || !byGravity);
    };
  }

  function mountPlanetWorkshop(container) {
    container.innerHTML = `
      <nav class="tabs" role="tablist" aria-label="Планета">
        <button class="tab-btn active" role="tab" aria-selected="true" data-tab="pw-workbench"><svg><use href="#tune"/></svg>Конструктор</button>
        <button class="tab-btn" role="tab" aria-selected="false" data-tab="pw-g-origin"><svg><use href="#orbit"/></svg>Гравитация</button>
        <button class="tab-btn" role="tab" aria-selected="false" data-tab="pw-compression"><svg><use href="#layers"/></svg>Сжатие недр</button>
        <button class="tab-btn" role="tab" aria-selected="false" data-tab="pw-challenges"><svg><use href="#flag"/></svg>Вызовы</button>
      </nav>
      <div id="pw-workbench" class="panel active">
        <div class="observatory">
          <div class="scene">
            <div class="scene-head">
              <div>
                <h1 id="world-name"></h1>
                <div id="kind"></div>
              </div>
              <div class="scene-tools">
                <button id="compare" aria-pressed="false"><svg><use href="#pair"/></svg>Сравнить с Землёй</button>
                <button id="expand" title="На весь экран" aria-pressed="false"><svg><use href="#arrows"/></svg></button>
              </div>
            </div>
            <div class="space">
              <div class="reference">
                <canvas id="earth" aria-hidden="true"></canvas>
                <span>Земля · 1 R⊕</span>
              </div>
              <div class="world">
                <div class="orb">
                  <canvas id="globe" tabindex="0" role="img" aria-label="Модель планеты. Вращай пальцем, мышью или стрелками влево и вправо"></canvas>
                  <div id="measure"></div>
                  <div id="uncompressed" hidden></div>
                </div>
                <span id="pair-label"></span>
              </div>
            </div>
            <div class="gesture"><svg><use href="#rotate"/></svg>Потяни, чтобы вращать</div>
          </div>
          <div id="pw-presets" aria-label="Выбери начальные параметры" role="group"></div>
        </div>

        <section class="instruments">
          <div class="row instrument-header">
            <h2>Параметры</h2>
            <button id="mini" aria-label="Вернуться к планете"><canvas width="96" height="96"></canvas><span></span> ↑</button>
            <button id="pw-reset"><svg><use href="#reset"/></svg>Сбросить</button>
          </div>
          <div class="segmented modes" role="group" aria-label="По чему считать радиус">
            <button id="pw-in-mg" class="active">Масса и гравитация</button>
            <button id="pw-in-mc">Масса и состав</button>
          </div>
          <div class="row units">
            <span>Единицы измерения</span>
            <div class="segmented" role="group" aria-label="Система единиц">
              <button id="pw-unit-earth" class="active">В Землях</button>
              <button id="pw-unit-si">СИ</button>
            </div>
          </div>
          <div class="slider-block">
            <div class="row">
              <label for="pw-inp-m" id="pw-mass-label"><svg><use href="#mass"/></svg>Масса</label>
              <div id="pw-mass-earth-box" class="number">
                <input id="pw-inp-m" type="text" data-min="0.01" data-max="10000" inputmode="decimal"> M⊕
              </div>
              <div id="pw-mass-si-box" class="number">
                <input id="pw-inp-m0" type="text" data-min="1" data-max="9.9999" aria-label="Множитель массы" inputmode="decimal">× 10
                <input id="pw-inp-k" type="text" data-min="22" data-max="28" aria-label="Степень десяти" inputmode="numeric"> кг
              </div>
            </div>
            <input id="pw-rng-m" aria-labelledby="pw-mass-label" type="range" min="-2" max="4" step="0.001">
            <div class="ticks" id="m-ticks"></div>
          </div>
          <div id="pw-ctrl-g">
            <div class="slider-block">
              <div class="row">
                <label id="pw-lbl-g" for="pw-inp-g"><svg><use href="#gravity"/></svg>Гравитация</label>
                <div class="number"><input id="pw-inp-g" type="text" inputmode="decimal"><span id="g-unit"></span></div>
              </div>
              <input id="pw-rng-g" aria-labelledby="pw-lbl-g" type="range" min="0" max="3" step="0.001">
              <div class="ticks" id="g-ticks"></div>
            </div>
            <div class="row constant">
              <button id="pw-jump-g" aria-label="Откуда взялась постоянная G?" title="Откуда взялась постоянная G?">Постоянная G <span>?</span></button>
              <div id="pw-kg-btns" role="group" aria-label="Множитель постоянной G">
                <button data-kg="0.25">¼×</button><button data-kg="1">1×</button><button data-kg="2">2×</button><button data-kg="4">4×</button>
              </div>
            </div>
          </div>
          <div id="pw-ctrl-comp" hidden>
            <div class="row">Материал</div>
            <div id="pw-comp-btns" role="group" aria-label="Материал">
              <button data-comp="iron">Железо</button><button data-comp="rock">Камень</button><button data-comp="ice">Лёд</button><button data-comp="gas">Газ</button>
            </div>
            <div class="segmented" role="group" aria-label="Сжатие недр">
              <button id="pw-phys-comp" class="active">По модели</button>
              <button id="pw-phys-naive">При заданной ρ</button>
            </div>
            <div id="gas-note" class="dim"></div>
          </div>
          <div role="status" id="input-note"></div>
          <div class="results" id="radius-lab">
            <form id="radius-attempt">
              <div class="row">
                <label for="my-radius">Мой радиус</label>
                <div class="number"><input id="my-radius" inputmode="decimal" autocomplete="off" placeholder="?"><span id="radius-unit"></span></div>
              </div>
              <div class="controls-row">
                <button class="btn btn-primary">Проверить</button>
                <button class="btn" type="button" id="show-radius">Рассчитать сразу</button>
              </div>
              <div id="radius-result" role="status"></div>
            </form>
          </div>
          <div class="results" id="calculated-radius">
            <div class="row">
              <span><svg><use href="#radius"/></svg>Радиус планеты</span>
              <strong id="pw-km"></strong>
            </div>
            <div class="row answer"><output id="pw-radius"></output><span id="equation"></span></div>
            <details id="steps">
              <summary>Как получилось?<svg><use href="#down"/></svg></summary>
              <div class="chain-steps" id="pw-chain"></div>
              <div class="controls-row">
                <button class="jump-chip" id="explore-g">Как радиус влияет на гравитацию?</button>
                <button class="jump-chip" id="pw-jump-roots">Как найти радиус по формуле?</button>
                <button class="jump-chip" id="pw-jump-comp">Почему сжимаются недра?</button>
              </div>
            </details>
            <button class="jump-chip" id="try-radius">Подобрать радиус самому</button>
          </div>
          <details id="bigger-world" hidden>
            <summary>Как удвоить радиус и сохранить тяжесть?</summary>
            <div id="world-pair" aria-hidden="true"><canvas width="144" height="144"></canvas><canvas width="144" height="144"></canvas></div>
            <p id="larger-goal"></p>
            <div class="controls-row" role="group" aria-label="Во сколько раз изменить массу">
              <button class="btn" data-mass-scale="1">Та же</button>
              <button class="btn" data-mass-scale="2">×2</button>
              <button class="btn" data-mass-scale="4">×4</button>
              <button class="btn" data-mass-scale="8">×8</button>
            </div>
            <div id="larger-result" role="status"></div>
            <button class="jump-chip" id="return-world">← К моей планете</button>
          </details>
          <button class="jump-chip" id="save-planet">Сохранить планету</button>
          <details class="properties">
            <summary>Другие свойства планеты<svg><use href="#down"/></svg></summary>
            <div id="pw-stats"></div>
            <div id="pw-reality"></div>
          </details>
        </section>
      </div>

      <!-- ЭКРАН 2: ВСКРЫТИЕ G (КАВЕНДИШ, СОКРАЩЕНИЕ, ШВАРЦШИЛЬД) -->
      <div id="pw-g-origin" class="panel">
        <div id="gravity-lab" data-experiment></div>
        <details class="gravity-more" id="cavendish">
          <summary>Откуда взялось число G?</summary>
        <div class="card">
          <h2 class="card-title">Как измерить притяжение в комнате? <span class="badge badge-cyan">Опыт Кавендиша, 1798</span></h2>
          <p class="muted" style="margin-top:0;">
            В 1798 году Кавендиш определил среднюю плотность Земли. Он наблюдал, как тяжёлые шары притягивают маленькие шарики на концах коромысла. По углу закручивания нити с известной упругостью можно найти силу. В современной записи из неё получают <strong>G = F · r² / (M · m)</strong>. Здесь r — расстояние между центрами шаров.
          </p>
          <p class="dim">Упрощённая схема. Поворот увеличен для наглядности, световая метка условна. Меняй массу больших шаров при неизменном расстоянии. Как изменится поворот?
          </p>
          <div class="controls-row">
            <label for="pw-cav-slider" class="dim">Масса каждого большого шара</label>
            <input id="pw-cav-slider" type="range" min="0" max="4" step="0.1" value="2" style="max-width:220px;">
            <span id="pw-cav-badge" class="badge badge-amber">Поворот нити виден по световому зайчику</span>
          </div>
          <div class="svg-stage">
            <svg id="pw-svg-cavendish" viewBox="0 0 700 210" width="100%" style="height:auto;" aria-label="Крутильные весы Кавендиша"></svg>
          </div>
          <p class="dim" style="margin:0;">
            Два однородных шара по <strong>1 кг</strong> на расстоянии <strong>1 м</strong> между центрами притягиваются с силой всего <span style="font-family:var(--font-mono);color:var(--cyan);">0,00000000006674 Н</span>.
            Как легко считать степени вроде <strong>10⁻¹¹ × 10²⁴</strong> через зачёркивание нулей — смотри в разделе <button class="jump-chip" id="pw-jump-zeros" style="padding:3px 8px;">Математика → Степени 10ⁿ</button>.
          </p>
        </div>

        </details>
        <details class="gravity-more">
          <summary>Почему в земных единицах G сокращается?</summary>
        <div class="grid-2" style="margin-top:16px;">
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <h3 class="card-title" style="margin:0;">Куда исчезает G?</h3>
              <div class="segmented" role="group">
                <button id="pw-frac-full">Целиком</button>
                <button id="pw-frac-cancel" class="active">Сократить G</button>
              </div>
            </div>
            <p class="muted" style="margin:8px 0 4px;">При сравнении планеты с эталоном Земли делим одну формулу на другую:</p>
            <div class="formula-box" id="pw-cancel-box"></div>
            <p class="dim" style="margin:0;">Одинаковое число G сверху и снизу сокращается — поэтому в земных единицах оно не нужно!</p>
          </div>

          <div class="card">
            <h3 class="card-title">Где понадобится G? <span class="badge badge-amber">СИ</span></h3>
            <ul class="muted" style="margin:6px 0 0; padding-left:20px;">
              <li><strong>Узнать массу планеты в килограммах:</strong> <span style="font-family:var(--font-mono);">M = g · R² / G</span> (для Земли получим массу около 5,97 × 10²⁴ кг).</li>
              <li><strong>Реальные скорости в км/с и секунды:</strong> 1-я космическая скорость <span style="font-family:var(--font-mono);">v = √(G·M / R) ≈ 7,9 км/с</span> или сближение двух астероидов в тоннах.</li>
              <li><strong>Чёрные дыры и сам движок Universe Sandbox:</strong> <span style="font-family:var(--font-mono);">R_g = 2·G·M / c²</span> (связь массы со скоростью света) и расчёт сил в симуляторе.</li>
            </ul>
          </div>
        </div>

        </details>
        <details class="gravity-more">
          <summary>Как считать в СИ и что такое радиус Шварцшильда?</summary>
        <div class="card" style="margin-top:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <h3 class="card-title" style="margin:0;">Пошаговый расчёт R = √(G·M / g) и радиус чёрной дыры R_g</h3>
              <p class="muted" style="margin:2px 0 0;">Выбери тело Солнечной системы и сравни его обычный радиус и гравитационный радиус Шварцшильда:</p>
            </div>
            <div class="pill-group" id="pw-si-body-btns"></div>
          </div>
          <div class="chain-steps" id="pw-si-steps"></div>
          <div id="pw-rg-summary" class="bridge-banner" style="margin-top:10px;"></div>
        </div>
        </details>
        <details class="gravity-more">
          <summary>Источники и точность</summary>
          <p>Закон и ускорение у поверхности — <a href="https://openstax.org/books/university-physics-volume-1/pages/13-key-equations" target="_blank" rel="noopener">OpenStax, University Physics 1, глава 13</a>. История опыта — <a href="https://collection.sciencemuseumgroup.org.uk/people/cp31615" target="_blank" rel="noopener">Science Museum Group</a>.</p>
          <p>Падение и круговая орбита — OpenStax, University Physics 1, <a href="https://openstax.org/books/university-physics-volume-1/pages/3-5-free-fall" target="_blank" rel="noopener">§ 3.5</a> и <a href="https://openstax.org/books/university-physics-volume-1/pages/13-4-satellite-orbits-and-energy" target="_blank" rel="noopener">§ 13.4</a>.</p>
          <p>В расчётах G ≈ 6,674 · 10⁻¹¹ Н·м²/кг². <a href="https://physics.nist.gov/cuu/pdf/RevModPhys.97.025002.pdf#page=44" target="_blank" rel="noopener">CODATA 2022</a> даёт более точное значение. Из-за округления земных констант результаты в СИ и в земных единицах могут немного отличаться.</p>
        </details>
      </div>

      <!-- ЭКРАН 3: СЖАТИЕ НЕДР И ГРАФИК МАССА -> РАДИУС -->
      <div id="pw-compression" class="panel">
        <div id="compression-lab" data-experiment></div>
        <details class="gravity-more" id="model-chart">
          <summary>График массы и радиуса для разных материалов</summary>
              <p class="muted" style="margin:2px 0 0;">Пунктир — расчёт при фиксированной плотности. Линии — учебные оценки. Белая точка — исходная планета из конструктора, если она попадает в шкалу. Оси логарифмические.</p>
            <div class="pill-group" id="pw-chart-comp-btns">
              <button class="pill" data-comp="iron">Железо</button>
              <button class="pill active" data-comp="rock">Камень / Земля</button>
              <button class="pill" data-comp="ice">Лёд / вода</button>
              <button class="pill" data-comp="gas">Газ H/He</button>
            </div>
          <div class="svg-stage">
            <svg id="pw-svg-chart" viewBox="0 0 760 380" width="100%" style="height:auto;" aria-label="Логарифмический график масса-радиус"></svg>
          </div>
        </details>
      </div>

      <!-- ЭКРАН 4: ВЫЗОВЫ И КРЮЧКИ ДЛЯ UNIVERSE SANDBOX -->
      <div id="pw-challenges" class="panel">
        <div class="card">
          <h2 class="card-title">Задачи о планетах <span class="badge badge-green">без оценок</span></h2>
          <p class="muted" style="margin-top:0;">Выбирай любую задачу. Разбор можно открыть сразу.</p>
          <div id="pw-challenges-grid"></div>
        </div>

        <details class="gravity-more">
          <summary>Что попробовать в Universe Sandbox</summary>
          <div class="hooks-grid">
            <div class="hook-item">
              <strong>1 · Суперземля 4 M⊕, 2 R⊕</strong>
              <p class="muted" style="margin:6px 0 0;">Задай планете массу <span style="font-family:var(--font-mono);">4 Earth</span> и радиус <span style="font-family:var(--font-mono);">2 Earth</span>. Убедись, что гравитация равна <span style="font-family:var(--font-mono);">1 g</span>, а средняя плотность — <span style="font-family:var(--font-mono);">0,5 ρ⊕</span>.</p>
            </div>
            <div class="hook-item">
              <strong>2 · Луна в СИ и множитель самой G</strong>
              <p class="muted" style="margin:6px 0 0;">Сверь расчёт радиуса Луны через G (~1 740 км) со свойствами Луны в симуляторе, а затем увеличь константу G в настройках симуляции в 4 раза.</p>
            </div>
            <div class="hook-item">
              <strong>3 · Сжатие суперземли 8 M⊕</strong>
              <p class="muted" style="margin:6px 0 0;">Возьми Землю, <strong>выключи Lock Density</strong> и поставь массу <span style="font-family:var(--font-mono);">8 Earth</span>. Сравни результат с двумя оценками — 1,75 R⊕ по модели и 2 R⊕ при средней плотности Земли.</p>
            </div>
            <div class="hook-item">
              <strong>4 · Радиус Юпитера (5× и 20×)</strong>
              <p class="muted" style="margin:6px 0 0;">Увеличь массу Юпитера до <span style="font-family:var(--font-mono);">5 Jupiter</span> и <span style="font-family:var(--font-mono);">20 Jupiter</span>. Как изменился радиус?</p>
            </div>
          </div>
        </details>
      </div>
    `;

    UI.bindInternalTabs(container);
    container.querySelector('#pw-challenges').addEventListener('activate', () => {
      const back = container.querySelector('#back-radius');
      if (back) back.hidden = true;
    });

    const $ = id => container.querySelector('#' + id);
    const presets = [
      ['Луна', .0123, .165, 'rock', 'moon'],
      ['Марс', .107, .38, 'rock', 'mars'],
      ['Земля', 1, 1, 'rock', 'earth'],
      ['Океан', 4, 1, 'ice', 'ice'],
      ['Суперземля', 8, 2, 'rock', 'rock'],
      ['Сатурн', 95.2, 1.06, 'gas', 'saturn'],
      ['Юпитер', 318, 2.53, 'gas', 'gas'],
      ['Карлик', 5000, 13, 'gas', 'exotic']
    ];
    const names = {rock:'Каменная планета', iron:'Железная планета', ice:'Ледяной мир', gas:'Газовый мир', exotic:'Сверхплотный мир'};
    $('pw-presets').innerHTML = presets.map(([name,,,,map]) =>
      `<button data-map="${map}"><span class="portrait"><canvas aria-hidden="true"></canvas></span>${name}</button>`
    ).join('');
    const choices = [...$('pw-presets').children];
    const renderGlobe = mountScene(container);
    const initial = {inputMode:'mg', unitMode:'earth', physicsMode:'comp', massEarth:8, gEarth:2, kG:1, comp:'rock'};
    const st = {...initial};
    const inpM = $('pw-inp-m'), rngM = $('pw-rng-m');
    const inpM0 = $('pw-inp-m0'), inpK = $('pw-inp-k');
    const inpG = $('pw-inp-g'), rngG = $('pw-rng-g');

    function setRange(input, value, label) {
      input.value = value;
      input.style.setProperty('--fill', 100*(input.value-input.min)/(input.max-input.min)+'%');
      input.setAttribute('aria-valuetext',label);
    }
    function syncInputsFromState() {
      const si = st.unitMode === 'si', mg = st.inputMode === 'mg';
      const sciM = C.toSci(st.massEarth * C.EARTH_MASS_KG);
      inpM.value = UI.fmt(st.massEarth,4);
      inpM0.value = UI.fmt(Math.min(sciM.m,9.9999),4);
      inpK.value = sciM.exp;
      setRange(rngM, Math.log10(st.massEarth), si ? inpM0.value+' × 10^'+inpK.value+' кг' : inpM.value+' M⊕');
      const factor = si ? C.EARTH_G_SI : 1;
      inpG.dataset.min = .05 * factor;
      inpG.dataset.max = 50 * factor;
      inpG.value = UI.fmt(st.gEarth * factor,si ? 4 : 3);
      $('g-unit').textContent = si ? 'м/с²' : 'g⊕';
      setRange(rngG, Math.log10(st.gEarth/.05), inpG.value+' '+$('g-unit').textContent);
      $('m-ticks').innerHTML = si ? '<span>5,97·10²²</span><span>5,97·10²⁸</span>' : '<span>0,01</span><span>10 000</span>';
      $('g-ticks').innerHTML = si ? '<span>0,4905</span><span>490,5</span>' : '<span>0,05</span><span>50</span>';
      $('pw-mass-label').htmlFor = si ? inpM0.id : inpM.id;
      $('pw-mass-earth-box').hidden = si;
      $('pw-mass-si-box').hidden = !si;
      $('pw-ctrl-g').hidden = !mg;
      $('pw-ctrl-comp').hidden = mg;
      const selected = [mg?'pw-in-mg':'pw-in-mc', si?'pw-unit-si':'pw-unit-earth', st.physicsMode==='comp'?'pw-phys-comp':'pw-phys-naive'];
      container.querySelectorAll('#pw-workbench .segmented button, [data-kg], [data-comp]').forEach(b => {
        const active = selected.includes(b.id) || +b.dataset.kg === st.kG || b.dataset.comp === st.comp;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active);
      });
    }

    let currentPlanet, chartComp;
    const radiusLab = mountRadiusLab($);
    $('pw-g-origin').addEventListener('activate', () => {
      window.SpaceLabGravity.show($('gravity-lab'), currentPlanet);
    });
    $('pw-compression').addEventListener('activate', () => {
      window.SpaceLabCompression.show($('compression-lab'), currentPlanet, () => openChallenge('pwc8'));
      renderMassRadiusChart();
    });
    function updateWorkbench(reset=false) {
      syncInputsFromState();
      $('input-note').textContent='';
      const chain = container.querySelector('#pw-chain');
      const stats = container.querySelector('#pw-stats');
      const reality = container.querySelector('#pw-reality');

      let rEarth, rKm, gEarth, rhoEarth, rhoGcm3, pCenter, mat, rNaive = null, gasWarn = '';
      let m = st.massEarth;
      const massKg = st.massEarth * C.EARTH_MASS_KG;
      const sciM = C.toSci(massKg);

      if (st.inputMode === 'mg') {
        if (st.unitMode === 'earth') {
          const res = C.computeFromMassAndGravity(st.massEarth, st.gEarth, st.kG);
          rEarth = res.radiusEarth; rKm = res.radiusKm; gEarth = res.gravityEarth;
          rhoEarth = res.densityEarth; rhoGcm3 = res.densityGcm3; pCenter = res.centerPressureEarth; mat = res.material;
          const kGPrefix = st.kG !== 1 ? `${UI.fmt(st.kG, 2)} · ` : '';
          chain.innerHTML = `
            <div class="chain-row"><span>1. Отношение ${st.kG !== 1 ? 'k_G·M / g' : 'M / g'}</span><span class="val">${kGPrefix}${UI.fmt(res.massEarth, 4)} / ${UI.fmt(res.gravityEarth, 3)} = ${UI.fmt(res.ratio, 5)}</span></div>
            <div class="chain-row"><span>2. Квадратный корень R = √(${UI.fmt(res.ratio, 5)})</span><span class="val">${UI.fmt(rEarth, 2)} R⊕ (${UI.fmtInt(rKm)} км)</span></div>
            <div class="chain-row"><span>3. Требуемая плотность ρ = M / R³</span><span class="val">${UI.fmt(rhoEarth, 2)} ρ⊕ (${UI.fmt(rhoGcm3, 2)} г/см³)</span></div>
          `;
        } else {
          const gSi = st.gEarth * C.EARTH_G_SI;
          const si = C.computeRadiusSI(sciM.m, sciM.exp, gSi, st.kG);
          rEarth = si.radiusEarth; rKm = si.radiusKm; gEarth = st.gEarth;
          rhoEarth = st.massEarth / Math.pow(rEarth, 3);
          rhoGcm3 = rhoEarth * C.EARTH_DENSITY_GCM3;
          pCenter = (st.kG * st.massEarth * st.massEarth) / Math.pow(rEarth, 4);
          mat = C.classifyMaterial(rhoEarth);
          chain.innerHTML = `
            <div class="chain-row"><span>1. G · M (${st.kG !== 1 ? UI.fmt(st.kG,2)+'×G' : 'G = 6,674·10⁻¹¹'})</span><span class="val">${UI.fmt(si.gmSci.m, 3)} × 10<sup>${si.gmSci.exp}</sup> м³/с²</span></div>
            <div class="chain-row"><span>2. R² = (G·M) / g (чётная степень)</span><span class="val" style="color:var(--violet);">${UI.fmt(si.r2Even.m, 2)} × 10<sup>${si.r2Even.exp}</sup> м²</span></div>
            <div class="chain-row"><span>3. R = √(R²)</span><span class="val" style="color:var(--green);">${UI.fmt(si.radiusSci.m, 3)} × 10<sup>${si.radiusSci.exp}</sup> м ≈ ${UI.fmtInt(rKm)} км</span></div>
          `;
        }
      } else {
        const compRes = C.computeCompression(st.massEarth, st.comp);
        m = compRes.effectiveMass;
        if (compRes.belowGasThreshold) {
          gasWarn = 'Модель газа начинается с 10 M⊕. Для расчёта взяты 10 M⊕.';
        }
        if (st.physicsMode === 'comp') {
          rEarth = compRes.rComp; rNaive = compRes.rNaive; gEarth = compRes.gComp;
          rhoEarth = compRes.rhoComp; rhoGcm3 = compRes.rhoCompGcm3; pCenter = compRes.centerPressureEarth;
          chain.innerHTML = `
            <div class="chain-row"><span>1. При заданной плотности ∛(M/ρ₀)</span><span class="val" style="color:var(--text-muted);">${UI.fmt(compRes.rNaive, 2)} R⊕</span></div>
            <div class="chain-row"><span>2. По учебной модели (${compRes.meta.name})</span><span class="val" style="color:var(--green);">${UI.fmt(rEarth, 2)} R⊕</span></div>
            <div class="chain-row"><span>3. Новая плотность и тяжесть g = M/R²</span><span class="val" style="color:var(--amber);">${UI.fmt(rhoEarth, 2)} ρ⊕ · ${UI.fmt(gEarth, 2)} g⊕</span></div>
          `;
        } else {
          rEarth = compRes.rNaive; gEarth = compRes.gNaive;
          rhoEarth = compRes.rhoNaive; rhoGcm3 = rhoEarth * C.EARTH_DENSITY_GCM3;
          pCenter = (compRes.effectiveMass * compRes.effectiveMass) / Math.pow(rEarth, 4);
          chain.innerHTML = `
            <div class="chain-row"><span>1. Объём при заданной плотности V = M / ρ₀</span><span class="val">${UI.fmt(compRes.effectiveMass / rhoEarth, 2)} V⊕</span></div>
            <div class="chain-row"><span>2. Кубический корень R = ∛V</span><span class="val" style="color:var(--violet);">${UI.fmt(rEarth, 2)} R⊕ (${UI.fmtInt(rEarth * C.EARTH_RADIUS_KM)} км)</span></div>
            <div class="chain-row"><span>3. Тяжесть на поверхности g = M / R²</span><span class="val" style="color:var(--amber);">${UI.fmt(gEarth, 2)} g⊕</span></div>
          `;
        }
        rKm = rEarth * C.EARTH_RADIUS_KM;
        mat = C.classifyMaterial(rhoEarth);
      }

      const mg = st.inputMode === 'mg', si = st.unitMode === 'si';
      const rg = C.computeSchwarzschild(m * C.EARTH_MASS_KG);
      const preset = presets.findIndex(([,mass,g,c]) => mass===st.massEarth && (mg ? g===st.gEarth && st.kG===1 : c===st.comp));
      choices.forEach((b,i)=>b.setAttribute('aria-pressed', i===preset));
      const material = mg ? mat.cls : st.comp;
      const map = preset>=0 ? presets[preset][4] : material;
      $('world-name').textContent = preset>=0 ? presets[preset][0] : 'Моя планета';
      $('kind').textContent = mg && preset>=0 ? ['Каменный спутник','Каменная планета','Каменная планета','Водный мир','Каменная планета','Газовый гигант','Газовый гигант','Коричневый карлик'][preset] : names[material];
      const radiusText = UI.fmt(rEarth, 2)+' R⊕', kmText = UI.fmtInt(rKm)+' км';
      $('measure').textContent = si ? kmText : radiusText;
      $('pair-label').textContent = radiusText;
      $('pw-km').textContent = '≈ '+(si ? radiusText : kmText);
      $('pw-radius').textContent = si ? kmText : radiusText;
      $('mini').querySelector('span').textContent=$('pw-radius').textContent;
      const multiplier = st.kG===1 ? '' : UI.fmt(st.kG)+' × ';
      $('equation').textContent = mg
        ? (si ? 'R = √('+multiplier+'G · M / g)' : '√('+multiplier+inpM.value+' / '+inpG.value+')')
        : (rNaive ? 'При ρ₀ = '+UI.fmt(C.COMP_META[st.comp].rho0)+' ρ⊕ · '+UI.fmt(rNaive)+' R⊕' : '∛('+UI.fmt(m,4)+' / '+UI.fmt(C.COMP_META[st.comp].rho0)+')');
      $('gas-note').textContent = gasWarn || (st.physicsMode==='naive'
        ? 'Для сравнения взята постоянная плотность '+UI.fmt(C.COMP_META[st.comp].rho0)+' ρ⊕.'
        : 'Радиус оценён по учебной кривой. Разница с расчётом при заданной плотности не измеряет сжатие.');
      const ring = $('uncompressed');
      ring.hidden = !rNaive || rNaive<=rEarth*1.01 || rNaive>rEarth*1.28;
      if (!ring.hidden) ring.style.transform = 'scale('+rNaive/rEarth+')';
      stats.innerHTML = [
        ['Гравитация', UI.fmt(gEarth, 3)+' g⊕ · '+UI.fmt(gEarth*C.EARTH_G_SI,2)+' м/с²'],
        ['Плотность', UI.fmt(rhoEarth,2)+' ρ⊕ · '+UI.fmt(rhoGcm3,2)+' г/см³'],
        ['Давление в центре', '≈ '+(pCenter<10?UI.fmt(pCenter,2):UI.fmtInt(pCenter))+' от земного'],
        ['Радиус Шварцшильда при обычной G', UI.fmtRg(rg)]
      ].map(([label,value])=>`<div class="row"><span>${label}</span><strong>${value}</strong></div>`).join('');
      reality.textContent = (mg ? 'По одной плотности можно только предположить состав. ' : 'Плотность для сравнения — '+UI.fmt(C.COMP_META[st.comp].rho0)+' ρ⊕. ') +
        'Поверхность показана условно. Для сравнения размеров в одном масштабе нажми «Сравнить с Землёй».';
      renderGlobe(map,rEarth,reset);
      currentPlanet={radius:rEarth,mass:m,gravity:gEarth,k:mg?st.kG:1,name:$('world-name').textContent,si:mg&&si};
      currentPlanet.name = window.SpaceLabJournal.usePlanet(currentPlanet,st);
      window.SpaceLabMotion.setPlanet(currentPlanet);
      $('pw-workbench').mathPlanet={...currentPlanet,cube:!mg};
      radiusLab(currentPlanet, mg, reset);
      if ($('pw-compression').classList.contains('active')) renderMassRadiusChart();
    }

    window.SpaceLabJournal.setup((world,point)=>{
      chartComp = null;
      Object.assign(st,world.settings);
      updateWorkbench(true);
      if (point?.kind==='coast' || point?.kind==='thrust') {
        window.SpaceLabFlight.recall(point);
        return;
      }
      const tab = !point ? 'pw-workbench' : point.kind==='density' ? 'pw-compression' : 'pw-g-origin';
      UI.navigateTo('planet',tab);
      if (point) $(tab).querySelector('[data-experiment]').recall(point);
    });
    $('pw-reset').onclick=()=>{
      chartComp = null;
      Object.assign(st,initial);
      updateWorkbench(true);
      $('pw-presets').scrollLeft=0;
    };
    choices.forEach((b,i)=>b.onclick=()=>{
      const [,massEarth,gEarth,comp]=presets[i];
      chartComp = null;
      Object.assign(st,{massEarth,gEarth,comp,kG:1});
      updateWorkbench(true);
    });

    // Обработчики переключателей Верстака
    container.querySelector('#pw-in-mg').addEventListener('click', () => { st.inputMode = 'mg'; updateWorkbench(); });
    container.querySelector('#pw-in-mc').addEventListener('click', () => { st.inputMode = 'mc'; updateWorkbench(); });
    container.querySelector('#pw-unit-earth').addEventListener('click', () => { st.unitMode = 'earth'; updateWorkbench(); });
    container.querySelector('#pw-unit-si').addEventListener('click', () => { st.unitMode = 'si'; updateWorkbench(); });
    container.querySelector('#pw-phys-comp').addEventListener('click', () => { st.physicsMode = 'comp'; updateWorkbench(); });
    container.querySelector('#pw-phys-naive').addEventListener('click', () => { st.physicsMode = 'naive'; updateWorkbench(); });

    rngM.oninput = () => {
      const mass=10**Number(rngM.value);
      st.massEarth=Number(mass.toFixed(mass<1?4:2));
      updateWorkbench();
    };
    rngG.oninput = () => {
      st.gEarth=Number((.05*10**Number(rngG.value)).toFixed(3));
      updateWorkbench();
    };
    for (const field of [inpM,inpM0,inpK,inpG]) {
      field.onkeydown = e => {
        if (e.key==='Enter') field.blur();
        if (e.key==='Escape') { syncInputsFromState(); field.blur(); }
      };
      field.onchange = () => {
        const value=UI.readNumber(field);
        const min=+field.dataset.min, max=+field.dataset.max;
        if (!Number.isFinite(value) || value<min || value>max || (field===inpK && !Number.isInteger(value))) {
          syncInputsFromState();
          $('input-note').textContent='Введи '+(field===inpK?'целое ':'')+'число от '+UI.fmt(min,4)+' до '+UI.fmt(max,4)+'. Пока оставили прежнее значение.';
          return;
        }
        if (field===inpM) st.massEarth=value;
        else if (field===inpG) st.gEarth=value/(st.unitMode==='earth'?1:C.EARTH_G_SI);
        else {
          const mass=UI.readNumber(inpM0)*10**UI.readNumber(inpK)/C.EARTH_MASS_KG;
          if (mass<.01 || mass>10000) {
            syncInputsFromState();
            $('input-note').textContent='Масса должна быть от 5,97·10²² до 5,97·10²⁸ кг. Пока оставили прежнее значение.';
            return;
          }
          st.massEarth=mass;
        }
        updateWorkbench();
      };
    }

    container.querySelectorAll('#pw-kg-btns button').forEach(b => {
      b.addEventListener('click', () => { st.kG = parseFloat(b.dataset.kg); updateWorkbench(); });
    });

    container.querySelectorAll('#pw-comp-btns button, #pw-chart-comp-btns button').forEach(b => {
      b.addEventListener('click', () => {
        if (b.closest('#pw-chart-comp-btns')) {
          chartComp = b.dataset.comp;
          renderMassRadiusChart();
        } else {
          chartComp = null;
          st.comp = b.dataset.comp;
          updateWorkbench();
        }
      });
    });

    // Контекстные кнопки «Вскрыть узел»
    container.querySelector('#pw-jump-roots').addEventListener('click', () => UI.navigateTo('math', 'mt-roots'));
    container.querySelector('#pw-jump-zeros').addEventListener('click', () => UI.navigateTo('math', 'mt-powers'));
    $('explore-g').onclick=()=>UI.navigateTo('planet','pw-g-origin');
    $('pw-jump-g').onclick=()=>{
      UI.navigateTo('planet','pw-g-origin');
      $('cavendish').open=true;
      $('cavendish').querySelector('summary').focus();
      $('cavendish').scrollIntoView();
    };
    container.querySelector('#pw-jump-comp').addEventListener('click', () => UI.navigateTo('planet', 'pw-compression'));

    // --- Экран 2: Кавендиш, сокращение G, тела в СИ ---
    function renderCavendish(sRaw) {
      const s = C.clamp(parseFloat(sRaw), 0, 4);
      const rad = ((s * 3.5) * Math.PI) / 180;
      const svg = container.querySelector('#pw-svg-cavendish');
      container.querySelector('#pw-cav-badge').textContent =
        s === 0 ? 'Шары убраны. Нить в покое' : `${UI.fmt(s*50)} кг · сила составляет ${UI.fmt(s*100)}% от силы при 50 кг`;

      const cx = 240, cy = 114, arm = 72;
      const dx = Math.cos(rad) * arm, dy = Math.sin(rad) * arm;
      const scaleX = 560, spotY = 114 + s * 14;
      svg.innerHTML = `
        <line x1="${cx}" y1="18" x2="${cx}" y2="${cy}" stroke="#9fb2d4" stroke-width="2" stroke-dasharray="4 3"/>
        <text x="${cx}" y="14" text-anchor="middle" fill="#9fb2d4" font-size="11" font-family="sans-serif">Упругая нить подвеса</text>
        <circle cx="${cx - 95}" cy="${cy - 42}" r="${(19 + s * 2.4).toFixed(1)}" fill="#475569" stroke="#fbbf24" stroke-width="1.5" opacity="${s === 0 ? 0.25 : 0.95}"/>
        <circle cx="${cx + 95}" cy="${cy + 42}" r="${(19 + s * 2.4).toFixed(1)}" fill="#475569" stroke="#fbbf24" stroke-width="1.5" opacity="${s === 0 ? 0.25 : 0.95}"/>
        <text x="${cx - 95}" y="${cy - 70}" text-anchor="middle" fill="#fbbf24" font-size="11" font-family="sans-serif">Большой шар</text>
        <line x1="${(cx - dx).toFixed(1)}" y1="${(cy - dy).toFixed(1)}" x2="${(cx + dx).toFixed(1)}" y2="${(cy + dy).toFixed(1)}" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="${(cx - dx).toFixed(1)}" cy="${(cy - dy).toFixed(1)}" r="9" fill="#38bdf8"/>
        <circle cx="${(cx + dx).toFixed(1)}" cy="${(cy + dy).toFixed(1)}" r="9" fill="#38bdf8"/>
        <rect x="${cx - 4}" y="${cy - 10}" width="8" height="20" fill="#e2e8f0" rx="2"/>
        <line x1="${cx + 4}" y1="${cy}" x2="${scaleX}" y2="${spotY.toFixed(1)}" stroke="#fb7185" stroke-width="2" stroke-dasharray="6 4"/>
        <line x1="${scaleX}" y1="28" x2="${scaleX}" y2="178" stroke="#385082" stroke-width="3"/>
        <circle cx="${scaleX}" cy="${spotY.toFixed(1)}" r="6" fill="#fb7185"/>
        <text x="${scaleX + 12}" y="40" fill="#9fb2d4" font-size="11.5" font-family="sans-serif">Условная шкала</text>
      `;
    }
    container.querySelector('#pw-cav-slider').addEventListener('input', e => renderCavendish(e.target.value));

    function renderCancelG(cancel) {
      container.querySelector('#pw-frac-cancel').classList.toggle('active', cancel);
      container.querySelector('#pw-frac-full').classList.toggle('active', !cancel);
      container.querySelector('#pw-cancel-box').innerHTML = !cancel
        ? `<div class="formula-main" style="font-size:18.5px;"><span class="fraction"><span class="num">R</span><span class="den">R⊕</span></span> = √( <span class="fraction"><span class="num">G · M / g</span><span class="den">G · M⊕ / g⊕</span></span> )</div>`
        : `<div class="formula-main" style="font-size:18.5px;"><span class="fraction"><span class="num">R</span><span class="den">R⊕</span></span> = √( <span class="fraction"><span class="num"><span class="cancel">G</span> · M / g</span><span class="den"><span class="cancel">G</span> · M⊕ / g⊕</span></span> ) = √( <span class="fraction"><span class="num">M / M⊕</span><span class="den">g / g⊕</span></span> )</div>`;
    }
    container.querySelector('#pw-frac-full').addEventListener('click', () => renderCancelG(false));
    container.querySelector('#pw-frac-cancel').addEventListener('click', () => renderCancelG(true));

    function renderSIBody(bodyId) {
      const btnBox = container.querySelector('#pw-si-body-btns');
      btnBox.innerHTML = '';
      C.BODIES.forEach(b => {
        const btn = document.createElement('button');
        btn.className = 'pill' + (b.id === bodyId ? ' active' : '');
        btn.textContent = b.name;
        btn.addEventListener('click', () => renderSIBody(b.id));
        btnBox.appendChild(btn);
      });
      const body = C.BODIES.find(b => b.id === bodyId) || C.BODIES[2];
      const res = C.computeRadiusSI(body.m0, body.k, body.g, 1);
      const rg = C.computeSchwarzschild(body.m0 * Math.pow(10, body.k));

      container.querySelector('#pw-si-steps').innerHTML = `
        <div class="chain-row"><span>1. Умножаем G · M = (6,674 · ${UI.fmt(body.m0, 2)}) × 10<sup>(${body.k} − 11)</sup></span><span class="val">${UI.fmt(res.gmSci.m, 3)} × 10<sup>${res.gmSci.exp}</sup> м³/с²</span></div>
        <div class="chain-row"><span>2. Делим на тяжесть g = ${UI.fmt(body.g, 2)} м/с² → чётная степень</span><span class="val" style="color:var(--violet);">${UI.fmt(res.r2Even.m, 2)} × 10<sup>${res.r2Even.exp}</sup> м²</span></div>
        <div class="chain-row"><span>3. Извлекаем корень: √(${UI.fmt(res.r2Even.m, 2)}) × 10<sup>${res.r2Even.exp / 2}</sup></span><span class="val" style="color:var(--green);">≈ ${UI.fmtInt(res.radiusKm)} км (справочный: ${UI.fmtInt(body.realKm)} км)</span></div>
      `;
      container.querySelector('#pw-rg-summary').innerHTML =
        `<strong>Гравитационный радиус Шварцшильда (${body.name}):</strong> <span style="font-family:var(--font-mono);color:var(--violet);">R_g = 2·G·M / c² ≈ ${UI.fmtRg(rg)}</span> — до такого размера (${body.cmp}) нужно сжать всю массу, чтобы получилась чёрная дыра.`;
    }

    function renderMassRadiusChart() {
      const material = chartComp || st.comp;
      $('pw-chart-comp-btns').querySelectorAll('button').forEach(b=>{
        b.classList.toggle('active', b.dataset.comp===material);
        b.setAttribute('aria-pressed', b.dataset.comp===material);
      });
      const svg = container.querySelector('#pw-svg-chart');
      if (!svg) return;
      const W = 760, H = 380, padL = 64, padR = 24, padT = 22, padB = 44;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const minLogM = -2, maxLogM = 4;
      const minLogR = Math.log10(0.2), maxLogR = Math.log10(20);
      const mapX = m => padL + ((Math.log10(m) - minLogM) / (maxLogM - minLogM)) * plotW;
      const mapY = r => padT + (1 - (Math.log10(r) - minLogR) / (maxLogR - minLogR)) * plotH;

      let html = '';
      [0.01, 0.1, 1, 10, 100, 1000, 10000].forEach(m => {
        const x = mapX(m);
        html += `<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${H - padB}" stroke="#1e2d4a" stroke-width="1"/>`;
        html += `<text x="${x.toFixed(1)}" y="${H - padB + 17}" text-anchor="middle" fill="#7488ad" font-size="11" font-family="monospace">${m < 1 ? UI.fmt(m, 2) : m}</text>`;
      });
      [0.2, 0.5, 1, 2, 5, 10, 20].forEach(r => {
        const y = mapY(r);
        html += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="${r === 1 ? '#385082' : '#1e2d4a'}" stroke-width="${r === 1 ? 1.5 : 1}"/>`;
        html += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#7488ad" font-size="11" font-family="monospace">${UI.fmt(r, r < 1 ? 1 : 0)}</text>`;
      });
      html += `<text x="${padL + plotW / 2}" y="${H - 7}" text-anchor="middle" fill="#9fb2d4" font-size="12" font-family="sans-serif">Масса M (в массах Земли M⊕)</text>`;
      html += `<text x="16" y="${padT + plotH / 2}" text-anchor="middle" transform="rotate(-90 16 ${padT + plotH / 2})" fill="#9fb2d4" font-size="12" font-family="sans-serif">Радиус R (в радиусах Земли R⊕)</text>`;

      // Пунктир фиксированной плотности для активного состава
      const rho0 = C.COMP_META[material].rho0;
      const mMinNaive = material === 'gas' ? 10 : 0.01;
      const ptsNaive = [];
      for (let i = 0; i <= 60; i++) {
        const lm = Math.log10(mMinNaive) + (i / 60) * (maxLogM - Math.log10(mMinNaive));
        const m = Math.pow(10, lm);
        const r = Math.cbrt(m / rho0);
        if (r >= 0.2 && r <= 20) ptsNaive.push(`${mapX(m).toFixed(1)},${mapY(r).toFixed(1)}`);
      }
      if (ptsNaive.length > 1) {
        html += `<polyline points="${ptsNaive.join(' ')}" fill="none" stroke="${C.COMP_META[material].color}" stroke-width="2" stroke-dasharray="6 5" opacity="0.55"/>`;
      }

      // 4 учебные кривые
      ['iron', 'rock', 'ice', 'gas'].forEach(c => {
        const mMin = c === 'gas' ? 10 : 0.01;
        const pts = [];
        for (let i = 0; i <= 80; i++) {
          const lm = Math.log10(mMin) + (i / 80) * (maxLogM - Math.log10(mMin));
          const m = Math.pow(10, lm);
          const r = C.compressedRadiusEarth(m, c);
          if (r >= 0.2 && r <= 20) pts.push(`${mapX(m).toFixed(1)},${mapY(r).toFixed(1)}`);
        }
        const isSel = c === material;
        html += `<polyline points="${pts.join(' ')}" fill="none" stroke="${C.COMP_META[c].color}" stroke-width="${isSel ? 3.2 : 1.6}" opacity="${isSel ? 1 : 0.45}"/>`;
      });

      // Солнечная система
      [
        { name: 'Луна', m: 0.0123, r: 0.273, dx: 6, dy: -8 },
        { name: 'Марс', m: 0.107, r: 0.532, dx: 6, dy: -8 },
        { name: 'Земля', m: 1, r: 1, dx: 8, dy: -8 },
        { name: 'Нептун', m: 17.1, r: 3.88, dx: -10, dy: -10 },
        { name: 'Сатурн', m: 95.2, r: 9.45, dx: -12, dy: -10 },
        { name: 'Юпитер', m: 317.8, r: 11.21, dx: 8, dy: -10 }
      ].forEach(p => {
        const x = mapX(p.m), y = mapY(p.r);
        html += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="#f97316" stroke="#080d1a" stroke-width="1"/>`;
        html += `<text x="${(x + p.dx).toFixed(1)}" y="${(y + p.dy).toFixed(1)}" fill="#fed7aa" font-size="11" font-family="sans-serif">${p.name}</text>`;
      });

      const plotR = currentPlanet.radius;
      const plotM = currentPlanet.mass;
      if (plotR >= 0.2 && plotR <= 20) {
        const cx = mapX(plotM), cy = mapY(plotR);
        html += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="7" fill="#ffffff" stroke="#38bdf8" stroke-width="3"/>`;
        html += `<text x="${Math.min(W - 95, cx + 10).toFixed(1)}" y="${Math.max(padT + 14, cy + 16).toFixed(1)}" fill="#ffffff" font-size="11.5" font-weight="bold" font-family="monospace">Твоя: ${UI.fmt(plotR, 2)} R⊕</text>`;
      }
      svg.innerHTML = html;
    }

    // --- Экран 4: 8 вызовов по планете ---
    function radiusChallenge(id, title, mass, goal) {
      const {ratio, radiusEarth} = C.computeFromMassAndGravity(mass, goal);
      let previous;
      return {
        id, title, tag: 'Земные ед.', unit: 'R⊕',
        mathPlanet: {name:title, mass, radius:radiusEarth, k:1, cube:false},
        prompt: `Планета в ${mass} раз массивнее Земли. Какой радиус выбрать, чтобы у поверхности тяжесть была ${goal === 1 ? 'как на Земле' : 'в ' + goal + ' раза больше земной'}? Введи число земных радиусов.`,
        explanation: `В земных единицах g = M / R². Чтобы получить ${goal} g⊕, нужно R² = ${mass} / ${goal} = ${ratio}. Радиус положительный, поэтому R = √${ratio} = ${radiusEarth} R⊕.`,
        setup(card) {
          const help = document.createElement('details');
          help.className = 'gravity-more';
          help.innerHTML = `<summary>Что меняется, когда растёт радиус?</summary>
            <p>Представь, что радиус остался земным. Тогда тяжесть выросла бы в ${mass} раз. Если увеличить радиус, поверхность окажется дальше от центра и притяжение ослабнет.</p>
            <p>В земных единицах делим массу на квадрат радиуса. На какое число нужно разделить ${mass}, чтобы получить ${goal}?</p>
            <button class="jump-chip" data-algebra>Как перейти от квадрата к радиусу? Разобрать эту задачу →</button>
            <p>На планете из конструктора можно проверить свою догадку.</p>
            <button class="jump-chip" data-predict>Предсказать эффект удвоения радиуса →</button>
            <button class="jump-chip">Почему квадрат? Разобрать на сфере →</button>`;
          help.onclick = event => {
            const button = event.target.closest('button');
            if (!button) return;
            if (button.hasAttribute('data-algebra')) return UI.navigateTo('math', 'mt-roots');
            UI.navigateTo('planet', 'pw-g-origin');
            const back = $('back-radius');
            back.hidden = false;
            back.onclick = () => {
              UI.navigateTo('planet', 'pw-challenges');
              card.querySelector('input').focus();
              card.scrollIntoView({block:'center'});
            };
            if (button.hasAttribute('data-predict')) {
              $('gravity-lab').predictRadius();
              return;
            }
            $('geometry').appendChild(back);
            $('geometry').open = true;
            $('geometry').querySelector('summary').focus();
            $('geometry').scrollIntoView({block:'center'});
          };
          card.appendChild(help);
        },
        check(radius, fb) {
          if (radius <= 0) {
            fb.classList.add('hint');
            fb.textContent = 'Радиус должен быть больше нуля.';
            return;
          }
          const trial = C.gravityExperiment({mass:1, radius:1, gravity:1}, mass, radius);
          if (!Number.isFinite(trial.gravity) || !Number.isFinite(trial.areaFactor)) {
            fb.classList.add('hint');
            fb.textContent = 'Такой радиус выходит за пределы расчёта. Попробуй число ближе к единице.';
            return;
          }
          const hit = radius === radiusEarth;
          const fmt = n => n < 1e-8 || n >= 1e8 ? n.toExponential(3).replace('.', ',') : UI.fmt(n, 4);
          const r = String(radius).replace('.', ',');
          const g = fmt(trial.gravity);
          const sign = Number(g.replace(',', '.')) === trial.gravity ? '=' : '≈';
          const result = `R = ${r} R⊕ → g ${sign} ${g} g⊕`;
          fb.classList.add(hit ? 'ok' : 'hint');
          fb.innerHTML = `<strong>${result}</strong><br>
            ${mass} / (${r} × ${r}) ${sign} ${g}. Цель — ${goal} g⊕.
            ${previous && previous !== result ? '<br>До этого ' + previous : ''}`;
          previous = result;
          const question = document.createElement('div');
          question.textContent = hit
            ? `Получилось! Почему квадрат радиуса должен был равняться ${ratio}?`
            : g === String(goal) ? 'Почти! Числа на экране округлены. Попробуй точный радиус.'
            : `Тяжесть ${trial.gravity > goal ? 'выше' : 'ниже'} цели. Увеличишь радиус или уменьшишь? Масса прежняя.`;
          fb.appendChild(question);
        }
      };
    }

    const planetChallenges = [
      radiusChallenge('pwc1', 'Вызов 1 · Земная тяжесть на гиганте', 9, 1),
      radiusChallenge('pwc2', 'Вызов 2 · Тройная тяжесть', 12, 3),
      { id: 'pwc3', tag: 'Постоянная G', tagCls: 'badge-amber', title: 'Вызов 3 · Радиус планеты в СИ', prompt: 'В единицах СИ получилось G·M = 4 × 10¹³, а тяжесть g = 10 м/с². Какой радиус R в километрах?', answer: 2000, tol: 1, unit: 'км', explanation: 'R² = 4 × 10¹² м² → R = 2 × 10⁶ м = 2 000 км.' },
      { id: 'pwc4', tag: 'Постоянная G', tagCls: 'badge-amber', title: 'Вызов 4 · Поменяли саму G', prompt: 'Увеличили константу G во Вселенной в 9 раз при тех же M и g. Во сколько раз вырастет нужный радиус R?', answer: 3, unit: 'раз', explanation: 'R = √(G·M/g) → при росте G в 9 раз радиус вырастет в √9 = 3 раза.' },
      { id: 'pwc5', tag: 'Сжатие', tagCls: 'badge-violet', title: 'Вызов 5 · Сжатая суперземля 8 M⊕', prompt: 'Для каменной планеты 8 M⊕ при средней плотности Земли ∛8 = 2 R⊕. Сколько выходит по модели (R ≈ M^0,27)?', answer: 1.75, tol: 0.05, unit: 'R⊕', explanation: '8^0,27 ≈ 1,75 R⊕ — радиус примерно на 12% меньше, чем при средней плотности Земли.' },
      { id: 'pwc6', tag: 'Сжатие', tagCls: 'badge-violet', title: 'Вызов 6 · Что стало с тяжестью?', prompt: 'Когда каменная планета 8 M⊕ сжалась с 2 R⊕ до 1,75 R⊕, тяжесть g на поверхности стала: (1 — меньше, 2 — больше, 3 — прежней)?', answer: 2, tol: 0.01, unit: '', explanation: 'Больше (2): поверхность ближе к центру, поэтому g = 8 / 1,75² ≈ 2,61 g⊕ вместо 2,0 g⊕.' },
      { id: 'pwc7', tag: 'Сжатие', tagCls: 'badge-violet', title: 'Вызов 7 · Оценка для гигантов', prompt: 'Какой радиус (в R⊕) даёт учебная кривая для газового гиганта в 10 раз тяжелее Юпитера (~3 180 M⊕)?', answer: 10, tol: 1.3, unit: 'R⊕', explanation: 'По таблице лаборатории около 10–11 R⊕. У настоящих гигантов радиус зависит также от возраста и нагрева.' },
      {
        id: 'pwc8', tag: 'Сжатие', tagCls: 'badge-green',
        title: 'Вызов 8 · Возвращаем радиус',
        prompt: 'Масса планеты осталась прежней, а средняя плотность выросла в 27 раз. Во сколько раз уменьшился радиус?',
        unit: 'раз',
        explanation: 'При той же массе объём уменьшился в 27 раз. Радиус, уменьшенный в 3 раза, даёт уменьшение объёма в 3 × 3 × 3 = 27 раз. Ищем этот множитель кубическим корнем ∛27.',
        setup(card) {
          const help = document.createElement('details');
          help.className = 'gravity-more';
          help.innerHTML = `<summary>Как связать плотность, объём и радиус?</summary>
            <p>Плотность — это масса, делённая на объём. При той же массе рост плотности в 27 раз означает, что осталось 1/27 исходного объёма.</p>
            <p>При сжатии шара уменьшаются три размера. Какое число нужно взять множителем трижды, чтобы получить 27?</p>`;
          card.appendChild(help);
        },
        check(shrink, feedback) {
          if (shrink < 1) {
            feedback.classList.add('hint');
            feedback.textContent = 'Во сколько раз уменьшаем радиус? Введи число не меньше 1. При 1 радиус останется прежним.';
            return;
          }
          const {volumeRatio} = C.compressionExperiment({mass:1, radius:1, gravity:1}, 1 / shrink);
          const growth = 1 / volumeRatio;
          if (!Number.isFinite(growth)) {
            feedback.classList.add('hint');
            feedback.textContent = 'Число слишком велико для расчёта. Попробуй меньший множитель.';
            return;
          }
          const entered = String(shrink).replace('.', ',');
          const shown = growth < 1e8 ? UI.fmt(growth, 4) : growth.toExponential(3).replace('.', ',');
          const hit = Math.abs(growth - 27) < 1e-10;
          feedback.classList.add(hit ? 'ok' : 'hint');
          const result = `При радиусе 1/${entered} от исходного плотность ×${shown}.`;
          if (hit) {
            feedback.textContent = `${result} Получилось! Как три изменившихся размера дали нужный объём?`;
          } else if (shown === '27') {
            feedback.textContent = `${result} Это округление. Какой множитель даст ровно 27?`;
          } else {
            const change = growth > 27 ? 'слабее' : 'сильнее';
            feedback.textContent = `${result} Цель ×27. Попробуй уменьшить радиус ${change}. Масса прежняя.`;
          }
        }
      }
    ];

    renderCavendish(2);
    renderCancelG(true);
    renderSIBody('earth');
    const chooseChallenge = UI.renderChallengeCards($('pw-challenges-grid'), planetChallenges, challenge => {
      $('pw-challenges').mathPlanet = challenge.mathPlanet;
    });
    function openChallenge(id) {
      chooseChallenge(planetChallenges.findIndex(challenge => challenge.id === id));
      UI.navigateTo('planet', 'pw-challenges');
      $(id+'-val').focus();
    }
    updateWorkbench();
  }

  window.SpaceLabModules = window.SpaceLabModules || {};
  window.SpaceLabModules.planet = { mount: mountPlanetWorkshop };
})();

