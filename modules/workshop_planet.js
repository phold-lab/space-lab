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
    let radius=1, previewMode='exact', renderer;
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
    function singleScale(r) {
      return 0.66 + 0.34 * Math.tanh(Math.log2(Math.max(0.05, r) / 1.5) * 0.35);
    }
    function scale() {
      const paired=scene.classList.contains('paired');
      const shown=previewMode==='hidden' ? 1 : radius;
      const factor=paired ? Math.max(1,shown) : 1;
      scene.style.setProperty('--scale',paired ? shown/factor : singleScale(shown));
      scene.style.setProperty('--earth',1/factor);
      mini.style.width=30+18*singleScale(shown)+'px';
      root.querySelector('.gesture').lastChild.textContent = paired
        ? (previewMode==='hidden' ? 'Введи радиус, чтобы сравнить масштаб с Землёй'
          : previewMode==='trial' ? 'Твоя проба и Земля в одном масштабе' : 'Радиусы в одном масштабе')
        : !root.querySelector('#uncompressed').hidden ? 'Пунктир — радиус при заданной плотности'
        : previewMode==='hidden' ? 'Потяни, чтобы вращать · размер обновится после проверки'
        : previewMode==='trial' ? 'Показан твой пробный радиус · масштаб условный'
        : renderer ? 'Потяни, чтобы вращать · масштаб условный' : 'Упрощённый вид · вращение недоступно';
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
    const sceneApi = (type,r,reset)=>{
      radius=r;
      previewMode='exact';
      scene.classList.toggle('saturn',type==='saturn');
      scene.dataset.map=mini.dataset.map=type;
      if (renderer) draw(() => renderer.update(type,reset));
      scale();
    };
    sceneApi.setPreview = (r, mode) => {
      radius = r;
      previewMode = mode;
      scale();
    };
    return sceneApi;
  }

  function mountRadiusLab($, onPreview) {
    const input = $('my-radius');
    const result = $('radius-result');
    const next = $('bigger-world');
    const massChoices = next.querySelectorAll('[data-mass-scale]');
    let planet, previous, solved = false, auto = false, trialRadius = null, switchedBack = false;

    function gravity(value) {
      const units = planet.si ? ' м/с²' : ' g⊕';
      const g = planet.si ? value * C.EARTH_G_SI : value;
      return Number(g.toPrecision(5)).toLocaleString('ru-RU', {maximumSignificantDigits:5}) + units;
    }

    function radius(value) {
      return (planet.si ? UI.fmtInt(value * C.EARTH_RADIUS_KM) : UI.fmt(value, 4)) + $('radius-unit').textContent;
    }

    const supDigits = n => String(n).replace(/-/g, '−').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);

    function massLabel() {
      if (!planet.si) return UI.fmt(planet.mass, 4) + ' M⊕';
      const sci = C.toSci(planet.mass * C.EARTH_MASS_KG);
      return UI.fmt(sci.m, 3) + ' × 10' + supDigits(sci.exp) + ' кг';
    }

    function clearComparison() {
      next.open = false;
      next.hidden = true;
      $('larger-result').textContent = '';
      massChoices.forEach(button => button.setAttribute('aria-pressed', false));
    }

    function display(calculated) {
      const unlocked = calculated || solved;
      const mode = unlocked ? 'exact' : (trialRadius !== null ? 'trial' : 'hidden');
      $('radius-lab').hidden = calculated;
      $('calculated-radius').hidden = !calculated;
      $('try-radius').classList.toggle('active', !calculated);
      $('try-radius').setAttribute('aria-pressed', !calculated);
      $('show-radius').classList.toggle('active', calculated);
      $('show-radius').setAttribute('aria-pressed', calculated);
      $('pw-workbench').classList.toggle('guessing-radius', !unlocked);
      $('pw-workbench').classList.toggle('no-radius-yet', mode === 'hidden');
      $('pw-lbl-g').lastChild.textContent = calculated ? 'Гравитация' : 'Нужная тяжесть';
      $('steps').hidden = !unlocked;
      $('save-planet').hidden = !unlocked;
      next.hidden = $('pw-radius-mode').hidden || !unlocked;
      if (!calculated) {
        const gScale = planet.k !== 1 ? ' (при G × ' + UI.fmt(planet.k, 2) + ')' : '';
        $('radius-goal').textContent = 'Подбери радиус для ' + massLabel() + gScale +
          ', чтобы тяжесть стала ' + gravity(planet.gravity) + '.' +
          (switchedBack ? ' Можешь изменить массу или тяжесть выше, чтобы загадать новую планету.' : '');
      }
      if (!next.hidden) {
        $('larger-goal').textContent = 'Радиус растёт с ' + radius(planet.radius) + ' до ' +
          radius(2 * planet.radius) + '. Как изменить массу, чтобы сохранить ' + gravity(planet.gravity) + '?';
      }
      if (!unlocked) $('steps').open = false;
      onPreview(mode === 'trial' ? trialRadius : planet.radius, mode, planet.si);
    }

    $('show-radius').onclick = () => {
      auto = true;
      switchedBack = false;
      display(true);
      $('steps').querySelector('summary').focus();
    };
    $('try-radius').onclick = () => {
      const wasAuto = auto;
      auto = false;
      solved = false;
      trialRadius = null;
      previous = null;
      switchedBack = wasAuto;
      input.value = '';
      result.textContent = '';
      clearComparison();
      $('steps').open = false;
      display(false);
      input.focus();
    };
    input.oninput = () => {
      solved = false;
      trialRadius = null;
      switchedBack = false;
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
      trialRadius = guess;
      switchedBack = false;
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
      trialRadius = null;
      switchedBack = false;
      planet = base;
      previous = null;
      input.value = '';
      result.textContent = '';
      $('radius-unit').textContent = planet.si ? ' км' : ' R⊕';
      $('pw-radius-mode').hidden = !byGravity;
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
          <div id="pw-radius-mode" class="segmented" role="group" aria-label="Режим работы с радиусом">
            <button id="try-radius" type="button" class="active" aria-pressed="true">Подбираю сам</button>
            <button id="show-radius" type="button" aria-pressed="false">Считать сразу</button>
          </div>
          <div class="results" id="radius-lab">
            <form id="radius-attempt">
              <p id="radius-goal"></p>
              <div class="row">
                <label for="my-radius">Мой радиус</label>
                <div class="number"><input id="my-radius" inputmode="decimal" autocomplete="off" placeholder="?"><span id="radius-unit"></span></div>
              </div>
              <div class="controls-row">
                <button class="btn btn-primary">Проверить</button>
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
          </div>
          <details id="steps" hidden>
            <summary>Как получилось?<svg><use href="#down"/></svg></summary>
            <div class="chain-steps" id="pw-chain"></div>
            <div class="controls-row">
              <button class="jump-chip" id="explore-g">Как радиус влияет на гравитацию?</button>
              <button class="jump-chip" id="pw-jump-roots">Как найти радиус по формуле?</button>
              <button class="jump-chip" id="pw-jump-comp">Почему сжимаются недра?</button>
            </div>
          </details>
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
            <details class="gravity-more" id="rg-explain">
              <summary>Откуда формула чёрной дыры и что такое c²?</summary>
              <div id="rg-story"></div>
              <button class="jump-chip" id="pw-jump-escape">Испытать отрыв от планеты в «Орбите» →</button>
            </details>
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
              <li><strong>Узнать массу планеты в килограммах:</strong> <span class="math"><i>M</i> = <span class="mfrac"><span><i>gR</i><sup>2</sup></span><span><i>G</i></span></span></span> (для Земли получим массу около 5,97 × 10<sup>24</sup> кг).</li>
              <li><strong>Реальные скорости в км/с и секунды:</strong> 1-я космическая скорость <span class="math"><i>v</i> = √(<span class="mfrac"><span><i>GM</i></span><span><i>R</i></span></span>) ≈ 7,9 км/с</span> или сближение двух астероидов в тоннах.</li>
              <li><strong>Чёрные дыры и сам движок Universe Sandbox:</strong> <span class="math"><i>R</i><sub>g</sub> = <span class="mfrac"><span>2<i>GM</i></span><span><i>c</i><sup>2</sup></span></span></span> (связь массы со скоростью света) и расчёт сил в симуляторе.</li>
            </ul>
          </div>
        </div>

        </details>
        <details class="gravity-more">
          <summary>Как считать в СИ и что такое радиус Шварцшильда?</summary>
        <div class="card" style="margin-top:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <h3 class="card-title" style="margin:0;">Пошаговый расчёт <span class="math"><i>R</i> = √(<i>GM</i> / <i>g</i>)</span> и радиус чёрной дыры <span class="math"><i>R</i><sub>g</sub></span></h3>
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
      container.querySelectorAll('#pw-workbench .segmented:not(#pw-radius-mode) button, [data-kg], [data-comp]').forEach(b => {
        const active = selected.includes(b.id) || +b.dataset.kg === st.kG || b.dataset.comp === st.comp;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active);
      });
    }

    let currentPlanet, chartComp;
    const radiusLab = mountRadiusLab($, (shownRadius, mode) => {
      renderGlobe.setPreview(shownRadius, mode);
      const rText = UI.fmt(shownRadius, 2) + ' R⊕';
      const kmText = UI.fmtInt(shownRadius * C.EARTH_RADIUS_KM) + ' км';
      const primary = st.unitMode === 'si' ? kmText : rText;
      if (mode === 'trial') {
        $('measure').textContent = 'Проба: ' + primary;
        $('pair-label').textContent = 'Проба · ' + rText;
        $('mini').querySelector('span').textContent = 'Проба ' + primary;
      } else if (mode === 'exact') {
        $('measure').textContent = primary;
        $('pair-label').textContent = rText;
        $('mini').querySelector('span').textContent = primary;
      }
    });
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

      let rEarth, rKm, gEarth, rhoEarth, rhoGcm3, pCenter, mat, rNaive = null, gasWarn = '', modelFormula = '';
      let m = st.massEarth;
      const massKg = st.massEarth * C.EARTH_MASS_KG;
      const sciM = C.toSci(massKg);
      const stepRows = items => items.map(([label, val, style], idx) =>
        `<div class="chain-row"><span>${idx + 1}. ${label}</span><span class="val"${style ? ` style="${style}"` : ''}>${val}</span></div>`
      ).join('');
      const frac = (num, den) => `<span class="mfrac"><span>${num}</span><span>${den}</span></span>`;
      const modelFormulaHtml = (massVal, comp) => {
        if (comp === 'iron') {
          if (massVal <= 1) return '<span class="math"><i>R</i> ≈ 0,785 <i>M</i><sup>0,295</sup></span>';
          if (massVal <= 30) return '<span class="math"><i>R</i> ≈ 0,785 <i>M</i><sup>0,255</sup></span>';
          return '<span class="math"><i>R</i> ≈ 0,785 · 30<sup>0,255</sup>(<i>M</i> / 30)<sup>0,21</sup></span>';
        }
        if (comp === 'rock') {
          if (massVal <= 1) return '<span class="math"><i>R</i> ≈ <i>M</i><sup>0,30</sup></span>';
          if (massVal <= 30) return '<span class="math"><i>R</i> ≈ <i>M</i><sup>0,27</sup></span>';
          return '<span class="math"><i>R</i> ≈ 30<sup>0,27</sup>(<i>M</i> / 30)<sup>0,22</sup></span>';
        }
        if (comp === 'ice') {
          if (massVal <= 1) return '<span class="math"><i>R</i> ≈ 1,26 <i>M</i><sup>0,30</sup></span>';
          if (massVal <= 30) return '<span class="math"><i>R</i> ≈ 1,26 <i>M</i><sup>0,265</sup></span>';
          return '<span class="math"><i>R</i> ≈ 1,26 · 30<sup>0,265</sup>(<i>M</i> / 30)<sup>0,22</sup></span>';
        }
        return 'таблица H/He (10–10 000 M⊕)';
      };

      if (st.inputMode === 'mg') {
        if (st.unitMode === 'earth') {
          const res = C.computeFromMassAndGravity(st.massEarth, st.gEarth, st.kG);
          rEarth = res.radiusEarth; rKm = res.radiusKm; gEarth = res.gravityEarth;
          rhoEarth = res.densityEarth; rhoGcm3 = res.densityGcm3; pCenter = res.centerPressureEarth; mat = res.material;
          const kGPrefix = st.kG !== 1 ? `${UI.fmt(st.kG, 2)} × ` : '';
          const ratioSym = st.kG !== 1 ? '<span class="math"><i>k</i><sub>G</sub><i>M</i> / <i>g</i></span>' : '<span class="math"><i>M</i> / <i>g</i></span>';
          chain.innerHTML = stepRows([
            [`Отношение ${ratioSym}`, `${kGPrefix}${UI.fmt(res.massEarth, 4)} / ${UI.fmt(res.gravityEarth, 3)} = ${UI.fmt(res.ratio, 5)}`],
            [`Квадратный корень <span class="math"><i>R</i> = √(${UI.fmt(res.ratio, 5)})</span>`, `${UI.fmt(rEarth, 2)} R⊕ (${UI.fmtInt(rKm)} км)`],
            ['Требуемая плотность <span class="math"><i>ρ</i> = <i>M</i> / <i>R</i><sup>3</sup></span>', `${UI.fmt(rhoEarth, 2)} ρ⊕ (${UI.fmt(rhoGcm3, 2)} г/см³)`]
          ]);
        } else {
          const gSi = st.gEarth * C.EARTH_G_SI;
          const si = C.computeRadiusSI(sciM.m, sciM.exp, gSi, st.kG);
          rEarth = si.radiusEarth; rKm = si.radiusKm; gEarth = st.gEarth;
          rhoEarth = st.massEarth / Math.pow(rEarth, 3);
          rhoGcm3 = rhoEarth * C.EARTH_DENSITY_GCM3;
          pCenter = (st.kG * st.massEarth * st.massEarth) / Math.pow(rEarth, 4);
          mat = C.classifyMaterial(rhoEarth);
          const gMult = st.kG !== 1 ? `${UI.fmt(st.kG, 2)} × ` : '';
          const gSym = st.kG !== 1 ? `${UI.fmt(st.kG, 2)}<i>GM</i>` : '<i>GM</i>';
          const evenShift = si.r2Sci.exp !== si.r2Even.exp
            ? ` = ${UI.fmt(si.r2Sci.m, 3)} × 10<sup>${si.r2Sci.exp}</sup> → чётная степень`
            : '';
          chain.innerHTML = stepRows([
            [`<span class="math">${gSym}</span> = ${gMult}6,674×10<sup>−11</sup> × ${UI.fmt(sciM.m, 3)}×10<sup>${sciM.exp}</sup>`, `${UI.fmt(si.gmSci.m, 3)} × 10<sup>${si.gmSci.exp}</sup> м³/с²`],
            [`<span class="math"><i>R</i><sup>2</sup> = ${gSym} / <i>g</i></span> = (${UI.fmt(si.gmSci.m, 3)}×10<sup>${si.gmSci.exp}</sup>) / ${UI.fmt(gSi, 3)}${evenShift}`, `${UI.fmt(si.r2Even.m, 2)} × 10<sup>${si.r2Even.exp}</sup> м²`, 'color:var(--violet);'],
            [`<span class="math"><i>R</i> = √(<i>R</i><sup>2</sup>)</span> = √(${UI.fmt(si.r2Even.m, 2)}) × 10<sup>${si.r2Even.exp / 2}</sup>`, `${UI.fmt(si.radiusSci.m, 3)} × 10<sup>${si.radiusSci.exp}</sup> м ≈ ${UI.fmtInt(rKm)} км`, 'color:var(--green);'],
            ['Требуемая плотность <span class="math"><i>ρ</i> = <i>M</i> / <i>R</i><sup>3</sup></span>', `${UI.fmt(rhoEarth, 2)} ρ⊕ (${UI.fmt(rhoGcm3, 2)} г/см³)`]
          ]) + '<div class="chain-note">Константы G = 6,674×10<sup>−11</sup>, M⊕ = 5,97×10<sup>24</sup> кг и g⊕ = 9,81 м/с² округлены, поэтому радиус в СИ может отличаться от расчёта в Землях на ~0,03%.</div>';
        }
      } else {
        const si = st.unitMode === 'si';
        const rows = [];
        if (st.physicsMode === 'comp') {
          const compRes = C.computeCompression(st.massEarth, st.comp);
          m = compRes.effectiveMass;
          modelFormula = modelFormulaHtml(m, st.comp);
          if (compRes.belowGasThreshold) {
            gasWarn = 'Модель газа начинается с 10 M⊕. Для расчёта взяты 10 M⊕.';
          }
          rEarth = compRes.rComp; rNaive = compRes.rNaive; gEarth = compRes.gComp;
          rhoEarth = compRes.rhoComp; rhoGcm3 = compRes.rhoCompGcm3; pCenter = compRes.centerPressureEarth;
          rKm = rEarth * C.EARTH_RADIUS_KM;
          mat = C.classifyMaterial(rhoEarth);
          if (si) {
            rows.push([
              `Перевод в земные массы <span class="math"><i>M</i></span> = (${UI.fmt(sciM.m, 3)}×10<sup>${sciM.exp}</sup> кг) / (5,97×10<sup>24</sup> кг)`,
              `${UI.fmt(st.massEarth, 4)} M⊕${compRes.belowGasThreshold ? ' → 10 M⊕' : ''}`
            ]);
          }
          rows.push(
            [`При заданной плотности <span class="math"><i>R</i><sub>0</sub> = ∛(<i>M</i> / <i>ρ</i><sub>0</sub>)</span> = ∛(${UI.fmt(m, 4)} / ${UI.fmt(compRes.rhoNaive, 2)})`, `${UI.fmt(compRes.rNaive, 2)} R⊕`, 'color:var(--text-muted);'],
            [`Учебная кривая (${compRes.meta.name}): ${modelFormula}`, `${UI.fmt(rEarth, 2)} R⊕ (${UI.fmtInt(rKm)} км)`, 'color:var(--green);'],
            ['Плотность <span class="math"><i>ρ</i> = <i>M</i> / <i>R</i><sup>3</sup></span> и тяжесть <span class="math"><i>g</i> = <i>M</i> / <i>R</i><sup>2</sup></span>', `${UI.fmt(rhoEarth, 2)} ρ⊕ · ${UI.fmt(gEarth, 2)} g⊕${si ? ` (${UI.fmt(gEarth * C.EARTH_G_SI, 2)} м/с²)` : ''}`, 'color:var(--amber);']
          );
          chain.innerHTML = stepRows(rows) + '<div class="chain-note">Учебная кривая приближённо оценивает радиус для выбранного состава; по этому R затем пересчитываются средняя плотность ρ = M / R³ и тяжесть g = M / R².</div>';
        } else {
          const meta = C.COMP_META[st.comp];
          const naiveRes = C.computeFromMassAndDensity(st.massEarth, meta.rho0);
          m = naiveRes.massEarth; rEarth = naiveRes.radiusEarth; rKm = naiveRes.radiusKm;
          gEarth = naiveRes.gravityEarth; rhoEarth = naiveRes.densityEarth; rhoGcm3 = naiveRes.densityGcm3;
          pCenter = (m * m) / Math.pow(rEarth, 4);
          mat = naiveRes.material;
          if (si) {
            rows.push([
              `Перевод в земные массы <span class="math"><i>M</i></span> = (${UI.fmt(sciM.m, 3)}×10<sup>${sciM.exp}</sup> кг) / (5,97×10<sup>24</sup> кг)`,
              `${UI.fmt(m, 4)} M⊕`
            ]);
          }
          rows.push(
            [`Объём при заданной плотности <span class="math"><i>V</i> = <i>M</i> / <i>ρ</i><sub>0</sub></span> = ${UI.fmt(m, 4)} / ${UI.fmt(rhoEarth, 2)}`, `${UI.fmt(naiveRes.volumeEarth, 2)} V⊕`],
            [`Кубический корень <span class="math"><i>R</i> = ∛<i>V</i></span> = ∛(${UI.fmt(naiveRes.volumeEarth, 2)})`, `${UI.fmt(rEarth, 2)} R⊕ (${UI.fmtInt(rKm)} км)`, 'color:var(--violet);'],
            [`Тяжесть на поверхности <span class="math"><i>g</i> = <i>M</i> / <i>R</i><sup>2</sup></span> = ${UI.fmt(m, 4)} / ${UI.fmt(rEarth, 2)}<sup>2</sup>`, `${UI.fmt(gEarth, 2)} g⊕${si ? ` (${UI.fmt(gEarth * C.EARTH_G_SI, 2)} м/с²)` : ''}`, 'color:var(--amber);']
          );
          chain.innerHTML = stepRows(rows);
        }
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
      $('equation').innerHTML = mg
        ? (si ? `<span class="math"><i>R</i> = √(${multiplier}<i>GM</i> / <i>g</i>)</span>` : `√(${multiplier}${inpM.value} / ${inpG.value})`)
        : (rNaive ? modelFormula : (si ? '<span class="math"><i>R</i> = ∛(<i>M</i> / <i>ρ</i><sub>0</sub>) · <i>R</i><sub>⊕</sub></span>' : `∛(${UI.fmt(m,4)} / ${UI.fmt(C.COMP_META[st.comp].rho0)})`));
      $('gas-note').textContent = gasWarn || (st.physicsMode==='naive'
        ? 'Для сравнения взята постоянная плотность '+UI.fmt(C.COMP_META[st.comp].rho0)+' ρ⊕.'
        : 'Радиус оценён по учебной кривой. При постоянной ρ₀ = '+UI.fmt(C.COMP_META[st.comp].rho0)+' ρ⊕ вышло бы '+UI.fmt(rNaive)+' R⊕; эта разница не измеряет сжатие.');
      const ring = $('uncompressed');
      ring.hidden = !rNaive || rNaive<=rEarth*1.01 || rNaive>rEarth*1.28;
      if (!ring.hidden) ring.style.transform = 'scale('+rNaive/rEarth+')';
      const scaledG = mg && st.kG !== 1;
      const gFormula = `<span class="math"><i>g</i> = ${frac(scaledG ? '<i>k</i><sub>G</sub><i>M</i>' : '<i>M</i>', '<i>R</i><sup>2</sup>')}</span>`;
      const rhoFormula = `<span class="math"><i>ρ</i> = ${frac('<i>M</i>', '<i>R</i><sup>3</sup>')}</span>`;
      const pFormula = `оценка <span class="math">~ ${frac(scaledG ? '<i>k</i><sub>G</sub><i>M</i><sup>2</sup>' : '<i>M</i><sup>2</sup>', '<i>R</i><sup>4</sup>')}</span>`;
      const rgLabel = scaledG ? 'Если сжать в чёрную дыру (при обычной G)' : 'Если сжать в чёрную дыру';
      const rgFormula = `радиус Шварцшильда <span class="math"><i>R</i><sub>g</sub> = ${frac('2<i>GM</i>', '<i>c</i><sup>2</sup>')}</span> <span>(<span class="math"><i>c</i></span> — скорость света)</span>`;
      stats.innerHTML = [
        ['Гравитация', gFormula, UI.fmt(gEarth, 3)+' g⊕ · '+UI.fmt(gEarth*C.EARTH_G_SI,2)+' м/с²'],
        ['Плотность', rhoFormula, UI.fmt(rhoEarth,2)+' ρ⊕ · '+UI.fmt(rhoGcm3,2)+' г/см³'],
        ['Давление в центре', pFormula, '≈ '+(pCenter<10?UI.fmt(pCenter,2):UI.fmtInt(pCenter))+' от земного'],
        [rgLabel, rgFormula, UI.fmtRg(rg)]
      ].map(([label,formula,value])=>`<div class="row"><span>${label}<small class="stat-formula">${formula}</small></span><strong>${value}</strong></div>`).join('');
      const v2SurfKm = Math.sqrt(2 * gEarth * C.EARTH_G_SI * rEarth * C.EARTH_RADIUS_M) / 1000;
      const cKm = C.C_SI / 1000;
      $('rg-story').innerHTML = `
        <p><span class="math"><i>c</i> ≈ 300 000 км/с</span> — скорость света, предельная скорость во Вселенной, а <span class="math"><i>c</i><sup>2</sup></span> — её квадрат.</p>
        <p>1. Чтобы навсегда оторваться от твоей планеты, нужна вторая космическая скорость <span class="math"><i>v</i><sub>2</sub> = √(${frac('2<i>GM</i>', '<i>R</i>')}) ≈ <strong>${UI.fmt(v2SurfKm, 2)} км/с</strong></span> (примерно в ${UI.fmtInt(cKm / Math.max(v2SurfKm, 1e-6))} раз меньше скорости света).</p>
        <p>2. Если сжать ту же массу в меньший радиус, скорость отрыва растёт. Когда она доходит до скорости света (<span class="math"><i>v</i><sub>2</sub> = <i>c</i></span>), даже свет не может вырваться наружу.</p>
        <p>3. Возводим в квадрат <span class="math"><i>c</i><sup>2</sup> = ${frac('2<i>GM</i>', '<i>R</i><sub>g</sub>')}</span> и выражаем радиус: <span class="math"><i>R</i><sub>g</sub> = ${frac('2<i>GM</i>', '<i>c</i><sup>2</sup>')} ≈ <strong>${UI.fmtRg(rg)}</strong></span>. <span class="dim">(Строго формула следует из общей теории относительности, но оценка через <i>v</i><sub>2</sub> = <i>c</i> даёт то же выражение.)</span></p>
      `;
      reality.textContent = (mg ? 'По одной плотности можно только предположить состав. ' : 'Плотность для сравнения — '+UI.fmt(C.COMP_META[st.comp].rho0)+' ρ⊕. ') +
        'Поверхность показана условно. Для сравнения размеров в одном масштабе нажми «Сравнить с Землёй».';
      renderGlobe(map,rEarth,reset);
      currentPlanet={radius:rEarth,mass:m,gravity:gEarth,k:mg?st.kG:1,name:$('world-name').textContent,si:mg&&si};
      currentPlanet.name = window.SpaceLabJournal.usePlanet(currentPlanet,st);
      window.SpaceLabMotion.setPlanet(currentPlanet);
      window.SpaceLabRocket?.setPlanet(currentPlanet);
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
          const m0 = UI.readNumber(inpM0), k = UI.readNumber(inpK);
          const mass = m0 * 10 ** k / C.EARTH_MASS_KG;
          if (mass < .01 || mass > 10000) {
            let note;
            if (field === inpK) {
              st.massEarth = C.clamp(mass, .01, 10000);
              note = mass < .01
                ? 'Массу ограничили нижней границей 5,97·10²² кг — теперь можно уточнить множитель.'
                : 'Массу ограничили верхней границей 5,97·10²⁸ кг — теперь можно уточнить множитель.';
            } else {
              const shiftedK = mass < .01 ? k + 1 : k - 1;
              st.massEarth = C.clamp(m0 * 10 ** shiftedK / C.EARTH_MASS_KG, .01, 10000);
              const sup = n => String(n).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
              note = `При степени 10${sup(k)} значение выходит за пределы — перенесли на 10${sup(shiftedK)} кг.`;
            }
            updateWorkbench();
            $('input-note').textContent = note;
            return;
          }
          st.massEarth = mass;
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
    $('pw-jump-escape').onclick = () => window.SpaceLabMotion.open('orbit', false, 141.5);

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
        `<strong>Гравитационный радиус Шварцшильда (${body.name}):</strong> <span class="math" style="color:var(--violet);"><i>R</i><sub>g</sub> = <span class="mfrac"><span>2<i>GM</i></span><span><i>c</i><sup>2</sup></span></span> ≈ ${UI.fmtRg(rg)}</span> (<span class="math"><i>c</i> ≈ 300 000 км/с</span> — скорость света) — до такого размера (${body.cmp}) нужно сжать всю массу, чтобы скорость отрыва достигла скорости света и получилась чёрная дыра.`;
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
      { id: 'pwc5', tag: 'Сжатие', tagCls: 'badge-violet', title: 'Вызов 5 · Сжатая суперземля 8 M⊕', prompt: 'Для каменной планеты 8 M⊕ при средней плотности Земли ∛8 = 2 R⊕. Сколько выходит по модели (<span class="math"><i>R</i> ≈ <i>M</i><sup>0,27</sup></span>)?', answer: 1.75, tol: 0.05, unit: 'R⊕', explanation: '8^0,27 ≈ 1,75 R⊕ — радиус примерно на 12% меньше, чем при средней плотности Земли.' },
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

