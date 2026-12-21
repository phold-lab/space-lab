(function () {
  'use strict';
  const C = window.SpaceLabCore;
  const {fmt, eqSign, frac} = window.SpaceLabUI;

  function show(root, base, openRadiusChallenge) {
    if (root.planet === base) return;
    const get = id => root.querySelector('#'+id);
    root.innerHTML = `
      <div class="row gravity-heading">
        <h1>Куда девается объём при сжатии?</h1>
        <button class="btn" id="density-back">← В конструктор</button>
      </div>
      <div class="grid-2 gravity-grid">
        <section class="gravity-view">
          <div class="row"><strong class="experiment-name"></strong><span>Масса · ${fmt(base.mass,4)} M⊕</span></div>
          <svg class="section-ball" viewBox="0 0 380 260" role="img" aria-label="Условный разрез планеты. Пунктиром отмечена исходная поверхность">
            <defs>
              <radialGradient id="mantle">
                <stop stop-color="#fff5bd"/><stop offset=".27" stop-color="#ffce68"/>
                <stop offset=".28" stop-color="#ff9747"/><stop offset=".54" stop-color="#d95135"/>
                <stop offset=".55" stop-color="#a43c41"/><stop offset=".82" stop-color="#572d4c"/>
                <stop offset=".83" stop-color="#394065"/><stop offset=".96" stop-color="#182341"/>
                <stop offset=".97" stop-color="#5989a8"/><stop offset="1" stop-color="#c4edff"/>
              </radialGradient>
              <pattern id="specks" width="13" height="17" patternUnits="userSpaceOnUse">
                <circle cx="3" cy="4" r="1" fill="#fff9"/><circle cx="10" cy="13" r=".7" fill="#fff9"/>
              </pattern>
            </defs>
            <g transform="translate(190 130)">
              <g id="dense-body">
                <circle r="114" fill="url(#mantle)"/><circle r="114" fill="url(#specks)"/>
                <g stroke="#ffdbb0" fill="none" opacity=".48">
                  <circle r="31"/><circle r="62"/><circle r="94"/>
                </g>
                <path d="M0 0H114" stroke="white" stroke-width="1.5"/>
                <circle r="3" fill="white"/><circle cx="114" r="3" fill="white"/>
              </g>
              <circle r="116" fill="none" stroke="#bcb4ff" stroke-dasharray="4 5" stroke-width="1.6"/>
            </g>
          </svg>
          <div class="field-key">Пунктир — исходный размер. Слои показаны условно.</div>
          <div id="density-values" class="grav-values" aria-live="polite"></div>
        </section>
        <section class="card experiment">
          <h2>Та же масса в меньшем шаре</h2>
          <details id="density-guess">
            <summary>Что будет, если уменьшить радиус вдвое?</summary>
            <p>Масса планеты остаётся прежней. Во сколько раз вырастет средняя плотность?</p>
            <div class="controls-row" id="density-bets" role="group" aria-label="Прогноз роста плотности">${[2,4,8].map(n=>`<button class="btn" data-bet="${n}" aria-pressed="false">×${n}</button>`).join('')}</div>
            <p role="status" id="density-verdict"></p>
            <details class="gravity-more" id="density-hint" hidden>
              <summary>Сравнить площадь и объём</summary>
              <p>Представь куб, разрезанный пополам по ширине, высоте и глубине.</p>
              <div class="density-layers">
                <figure>
                  <div class="density-layer" aria-hidden="true"><b></b><span></span><span></span><span></span></div>
                  <figcaption>Передний слой</figcaption>
                </figure>
                <figure>
                  <div class="density-layer" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
                  <figcaption>Задний слой</figcaption>
                </figure>
              </div>
              <p>На передней грани видно 2 × 2 квадрата. За ней есть ещё один слой. У выделенного кубика ширина, высота и глубина вдвое меньше исходных. Какую часть всего объёма он занимает?</p>
              <p>При уменьшении всех размеров вдвое объём шара меняется в том же отношении. Вся прежняя масса теперь занимает меньший объём. Оставишь свой прогноз или изменишь его?</p>
            </details>
            <button class="btn btn-primary" id="test-density" hidden>Проверить в опыте</button>
            <button class="btn" id="repeat-density" hidden>Сделать новый прогноз</button>
          </details>
          <div class="row"><label for="radius-part">Доля исходного радиуса</label><output id="radius-percent"></output></div>
          <input id="radius-part" type="range" min="50" max="100" step="1" value="100">
          <div class="row density-presets">
            <button class="btn" data-part="50">Половина</button>
            <button class="btn" data-part="80">80%</button>
            <button class="btn" data-part="100">Сначала</button>
          </div>
          <div id="density-result"></div>
          <div class="controls-row">
            <button class="btn" data-record id="record-density"></button>
            <button class="jump-chip" id="try-density-radius">Подобрать радиус по плотности →</button>
          </div>
        </section>
      </div>
      <p class="law-scope dim">Это мысленный опыт. Размер задаёшь ты. Чтобы узнать, насколько на самом деле сожмётся вещество, нужно знать, как его плотность зависит от давления и температуры. Конструктор сохраняет исходные числа.</p>
      <details class="gravity-more" id="density-litre">
        <summary>Что означает средняя плотность?</summary>
        <p>Представь, что всю массу планеты равномерно распределили по её объёму. Сколько килограммов тогда пришлось бы на один литр?</p>
        <div id="density-formula"></div>
        <div class="formula-box" id="litre-value" aria-live="polite"></div>
        <p>Отдельный литр породы или газа может иметь другую массу. Передвинь ползунок радиуса и проследи за массой одного литра при той же массе всей планеты.</p>
      </details>
      <details class="gravity-more" id="density-steps">
        <summary>Откуда берутся куб и кубический корень?</summary>
        <p>Представь куб со стороной 2. В нём два слоя по четыре маленьких кубика. Если уменьшить каждую сторону вдвое, останется место для одного кубика из восьми. У шара тоже меняются сразу три размера.</p>
        <div class="formula-box"><span class="math"><i>V</i> = ${frac('4', '3')}<i>πR</i><sup>3</sup></span> &nbsp; · &nbsp; <span class="math"><i>ρ</i> = ${frac('<i>M</i>', '<i>V</i>')}</span></div>
        <p>У куба объём просто <span class="math"><i>a</i><sup>3</sup></span>, а у шара добавляется геометрический множитель <span class="math">${frac('4', '3')}<i>π</i></span>. Когда делим объём планеты на объём Земли, общий множитель <span class="math">${frac('4', '3')}<i>π</i></span> сокращается — и в земных единицах остаётся просто <span class="math"><i>V</i> = <i>R</i><sup>3</sup></span>.</p>
        <div id="density-chain" class="chain-steps"></div>
        <button class="jump-chip" id="compression-math">Разобрать ∛ на этих числах →</button>
        <p>Чтобы найти радиус, нужна <strong>средняя плотность всего шара</strong>. Если она изменилась, в формулу подставляем новое значение.</p>
      </details>
      <details class="gravity-more">
        <summary>Почему давление растёт к центру?</summary>
        <p>Гравитация тянет вещество к центру. Чем глубже слой, тем больше вещества над ним. Давление снизу сильнее, чем сверху. В равновесии эта разница удерживает слой от дальнейшего падения.</p>
        <label for="depth">Опусти датчик в однородный шар</label>
        <input type="range" min="0" max="100" id="depth" value="50">
        <div class="row dim"><span>Поверхность</span><span>Центр</span></div>
        <div id="sensor" class="formula-box" aria-live="polite"></div>
        <p>В центре окружающее вещество тянет одинаково во все стороны. Ускорение там равно нулю, а давление максимально. Датчик показывает расчёт для отдельной модели с постоянной плотностью и нулевым давлением на поверхности.</p>
      </details>
      <details class="gravity-more">
        <summary>Почему Сатурн больше расчёта, а гиганты тяжелее Юпитера перестают расти?</summary>
        <p>Возьмём массу Сатурна 95,2 M⊕. Если задать среднюю плотность 0,24 земной, получится ∛(95,2 / 0,24) ≈ 7,35 R⊕. Учебная кривая для газа даёт около 9,2 R⊕ — ей соответствует меньшая средняя плотность (~0,12 земной), потому что газ легко раздувается теплом и слабее сжат при меньшей массе.</p>
        <p>А вот когда масса газового гиганта переваливает за массу Юпитера (и растёт в 5–20 раз), давление внутри становится таким огромным, что газ сжимается быстрее, чем добавляется новый объём. Поэтому на графике ниже кривая газа перестаёт идти вверх и даже загибается вниз — гигант тяжелее Юпитера в 10 раз остаётся почти того же размера (~10–11 R⊕).</p>
      </details>
      <details class="gravity-more">
        <summary>Что проверено и откуда взялись числа?</summary>
        <p><a href="https://openstax.org/books/college-physics/pages/11-section-summary" target="_blank" rel="noopener">OpenStax, глава 11</a> — плотность и давление. Для однородного шара внутри радиуса r масса пропорциональна r³, поэтому ускорение пропорционально r. Из равновесия слоёв dP/dr = −ρg(r) следует P(r)/P(0) = 1 − (r/R)².</p>
        <p><a href="https://arxiv.org/abs/1512.08827" target="_blank" rel="noopener">Zeng, Sasselov и Jacobsen</a> — для двухслойной каменной планеты с долей массы ядра около трети в диапазоне 1–8 M⊕ их оценка близка к R ≈ M⁰·²⁷ в земных единицах.</p>
        <p><a href="https://science.nasa.gov/saturn/facts/" target="_blank" rel="noopener">NASA о Сатурне</a> и <a href="https://arxiv.org/abs/astro-ph/0601317" target="_blank" rel="noopener">Arras и Bildsten о газовых гигантах</a>. Радиус гиганта зависит и от нагрева, и от возраста. Остальные участки кривых и таблица газа — приближённые иллюстрации лаборатории. Их точность не установлена.</p>
      </details>`;

    const slider=get('radius-part');
    const densityFormula = window.SpaceLabFormulas.bind(get('density-formula'),'density');
    window.SpaceLabJournal.record(get('record-density'),()=>({kind:'density',percent:slider.valueAsNumber}));
    function update(percent) {
      slider.value=percent;
      window.SpaceLabJournal.refreshButtons();
      const x=C.compressionExperiment(base,percent/100);
      root.closest('.panel').mathPlanet={...base,...x,cube:true};
      get('radius-percent').textContent=percent+'%';
      get('dense-body').style.transform='scale('+x.factor+')';
      get('density-values').innerHTML=[
        ['Радиус',fmt(x.radius,3)+' R⊕'],['Объём',fmt(x.volume,3)+' V⊕'],['Плотность',fmt(x.density,3)+' ρ⊕']
      ].map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join('');
      get('density-result').innerHTML=percent===100?'Сейчас радиус и плотность исходные.':
        `<strong>Объём · ${fmt(x.volumeRatio*100,3)}% от исходного</strong>
        Радиус × ${fmt(x.factor)} → объём × ${fmt(x.factor)}³.<br>
        Плотность × ${fmt(1/x.volumeRatio,3)}. Ускорение у поверхности × ${fmt(x.gravityFactor,3)}.`;
      densityFormula(x);
      const kgPerL = x.density * C.EARTH_DENSITY_GCM3;
      get('litre-value').textContent = fmt(x.density,4)+' ρ⊕ '+eqSign(kgPerL,4)+' '+fmt(kgPerL,4)+' кг/л';
      get('density-chain').innerHTML=[
        ['Объём <span class="math"><i>V</i> = <i>R</i><sup>3</sup></span>', `${fmt(x.radius,4)}<sup>3</sup> ${eqSign(x.volume,4)} ${fmt(x.volume,4)} V⊕`],
        ['Плотность <span class="math"><i>ρ</i> = <i>M</i> / <i>V</i></span>', `${fmt(base.mass,4)} / ${fmt(x.volume,4)} ${eqSign(x.density,4)} ${fmt(x.density,4)} ρ⊕`],
        ['Радиус <span class="math"><i>R</i> = ∛(<i>M</i> / <i>ρ</i>)</span>', `∛(${fmt(base.mass,4)} / ${fmt(x.density,4)}) ${eqSign(x.radius,4)} ${fmt(x.radius,4)} R⊕`]
      ].map(([label,v])=>`<div class="chain-row"><span>${label}</span><span class="val">${v}</span></div>`).join('');
      root.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.part===percent));
      return x;
    }

    const guess = get('density-guess');
    const bets = [...guess.querySelectorAll('[data-bet]')];
    const hint = get('density-hint');
    const verdict = get('density-verdict');
    const test = get('test-density');
    const repeat = get('repeat-density');
    let firstGuess, prediction;
    function resetPrediction() {
      firstGuess = prediction = null;
      verdict.textContent = '';
      hint.open = false;
      hint.hidden = test.hidden = repeat.hidden = true;
      get('density-bets').hidden = false;
      bets.forEach(button => button.setAttribute('aria-pressed', false));
    }
    function explore(percent) {
      guess.open = false;
      resetPrediction();
      update(percent);
    }
    root.recall = point => explore(point.percent);
    slider.oninput = () => explore(slider.valueAsNumber);
    root.querySelectorAll('[data-part]').forEach(button => {
      button.onclick = () => explore(Number(button.dataset.part));
    });
    guess.querySelector('summary').onclick = () => {
      if (!guess.open && prediction === null && slider.valueAsNumber !== 100) update(100);
    };
    function predictionText() {
      if (firstGuess === prediction) return `Твой прогноз ×${prediction}.`;
      return `Сначала ×${firstGuess}, теперь ×${prediction}.`;
    }
    bets.forEach(button => {
      button.onclick = () => {
        prediction = Number(button.dataset.bet);
        firstGuess ??= prediction;
        bets.forEach(choice => choice.setAttribute('aria-pressed', choice === button));
        verdict.textContent = predictionText();
        hint.hidden = test.hidden = false;
      };
    });
    test.onclick = () => {
      const result = update(50);
      const densityFactor = 1 / result.volumeRatio;
      verdict.textContent = `${predictionText()} В опыте плотность ×${fmt(densityFactor)}. Площадь поверхности уменьшилась в 4 раза (2 × 2), объём — в 8 раз (2 × 2 × 2). Вся масса оказалась в ${fmt(result.volumeRatio * 100)}% прежнего объёма.`;
      hint.hidden = test.hidden = get('density-bets').hidden = true;
      repeat.hidden = false;
      repeat.focus({preventScroll:true});
      verdict.scrollIntoView({block:'nearest'});
    };
    repeat.onclick = () => {
      resetPrediction();
      update(100);
      bets[0].focus();
    };
    get('depth').oninput=()=>{
      const d=+get('depth').value;
      const reading=C.uniformSphere(d/100);
      get('sensor').textContent='Глубина · '+d+'% радиуса. Давление · '+fmt(100*reading.pressure)+'% центрального. Ускорение · '+fmt(100*reading.gravity)+'% поверхностного.';
    };
    get('depth').oninput();
    get('density-back').onclick=()=>window.SpaceLabUI.navigateTo('planet','pw-workbench');
    get('try-density-radius').onclick = openRadiusChallenge;
    explore(100);
    get('compression-math').onclick=()=>window.SpaceLabUI.navigateTo('math','mt-roots');
    root.planet=base;
  }
  window.SpaceLabCompression={show};
})();
