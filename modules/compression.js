(function () {
  'use strict';
  const C = window.SpaceLabCore;
  const {fmt} = window.SpaceLabUI;

  function show(root, base) {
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
          <p>Представь, что планета стала меньше, сохранив всё вещество. Что изменится сильнее — радиус или объём?</p>
          <div class="row"><label for="radius-part">Доля исходного радиуса</label><output id="radius-percent"></output></div>
          <input id="radius-part" type="range" min="50" max="100" step="1" value="100">
          <div class="row density-presets">
            <button class="btn" data-part="50">Половина</button>
            <button class="btn" data-part="80">80%</button>
            <button class="btn" data-part="100">Сначала</button>
          </div>
          <div id="density-result"></div>
          <button class="btn" data-record id="record-density"></button>
          <details id="density-guess">
            <summary>Проверить догадку</summary>
            <p>Если радиус уменьшить вдвое, во сколько раз вырастет средняя плотность?</p>
            <div class="controls-row">${[2,4,8].map(n=>`<button class="btn" data-bet="${n}">В ${n} ${n===8?'раз':'раза'}</button>`).join('')}</div>
            <p role="status" id="density-verdict"></p>
          </details>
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
        <div class="formula-box">V = 4πR³ / 3 &nbsp; · &nbsp; ρ = M / V</div>
        <p>Делим объём шара на объём Земли. Общий множитель 4π/3 сокращается. Если все величины выражены в земных единицах, получаем V = R³.</p>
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
        <summary>Почему Сатурн оказался больше расчёта?</summary>
        <p>Возьмём массу 95,2 M⊕. Если задать среднюю плотность 0,24 земной, получится ∛(95,2 / 0,24) ≈ 7,35 R⊕. Учебная кривая для газа даёт около 9,2 R⊕. Ей соответствует меньшая средняя плотность, около 0,12 земной.</p>
        <p>Мы сравнили два предположения о плотности. По этой разнице нельзя судить, насколько Сатурн сжался. Даже у очень разреженного в среднем мира давление внутри может быть огромным.</p>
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
    root.recall = point => update(point.percent);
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
      get('density-result').innerHTML=percent===100?'Сейчас радиус и плотность исходные. Передвинь ползунок или сделай прогноз ниже.':
        `<strong>Объём · ${fmt(x.volumeRatio*100,3)}% от исходного</strong>
        Радиус × ${fmt(x.factor)} → объём × ${fmt(x.factor)}³.<br>
        Плотность × ${fmt(1/x.volumeRatio,3)}. Ускорение у поверхности × ${fmt(x.gravityFactor,3)}.`;
      densityFormula(x);
      get('litre-value').textContent = fmt(x.density,4)+' ρ⊕ ≈ '+fmt(x.density*C.EARTH_DENSITY_GCM3,4)+' кг/л';
      get('density-chain').innerHTML=[
        ['Объём V = R³',fmt(x.radius,4)+'³ ≈ '+fmt(x.volume,4)+' V⊕'],
        ['Плотность ρ = M / V',fmt(base.mass,4)+' / '+fmt(x.volume,4)+' ≈ '+fmt(x.density,4)+' ρ⊕'],
        ['Радиус R = ∛(M / ρ)','∛('+fmt(base.mass,4)+' / '+fmt(x.density,4)+') ≈ '+fmt(x.radius,4)+' R⊕']
      ].map(([label,v])=>`<div class="chain-row"><span>${label}</span><span class="val">${v}</span></div>`).join('');
      get('density-verdict').textContent='';
      root.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.part===percent));
    }
    slider.oninput=()=>update(+slider.value);
    root.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>update(+b.dataset.part));
    get('density-guess').querySelector('summary').onclick=()=>{if(!get('density-guess').open) update(100);};
    root.querySelectorAll('[data-bet]').forEach(b=>b.onclick=()=>{
      update(50);
      get('density-verdict').textContent='Твой прогноз ×'+b.dataset.bet+'. '+(+b.dataset.bet===8?'Совпало! ':'')+'Объём стал в 2 × 2 × 2 = 8 раз меньше. Та же масса в восьмой части объёма даёт плотность ×8.';
    });
    get('depth').oninput=()=>{
      const d=+get('depth').value;
      const reading=C.uniformSphere(d/100);
      get('sensor').textContent='Глубина · '+d+'% радиуса. Давление · '+fmt(100*reading.pressure)+'% центрального. Ускорение · '+fmt(100*reading.gravity)+'% поверхностного.';
    };
    get('depth').oninput();
    get('density-back').onclick=()=>window.SpaceLabUI.navigateTo('planet','pw-workbench');
    update(100);
    get('compression-math').onclick=()=>window.SpaceLabUI.navigateTo('math','mt-roots');
    root.planet=base;
  }
  window.SpaceLabCompression={show};
})();
