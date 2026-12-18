(function () {
  'use strict';
  const C = window.SpaceLabCore;
  const number = n => n.toLocaleString('ru-RU',{maximumSignificantDigits:4});

  let planet, update, restore, stop = () => {};
  let context = {axis:'R', factor:1};
  function setPlanet(values,axis='R',factor=1) {
    planet = values;
    context = {axis,factor};
    update?.();
  }
  function open(kind, weight=false) {
    window.SpaceLabUI.navigateTo('motion','flight-'+kind);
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
        <button class="tab-btn active" role="tab" aria-selected="true" data-tab="flight-path">Путь и скорость</button>
        <button class="tab-btn" role="tab" aria-selected="false" data-tab="flight-force">Сила и разгон</button>
        <button class="tab-btn" role="tab" aria-selected="false" data-tab="flight-fall">Падение</button>
        <button class="tab-btn" role="tab" aria-selected="false" data-tab="flight-orbit">Орбита</button>
      </nav>
      <div id="flight-path" class="panel active"></div>
      <div id="flight-force" class="panel"></div>
      <div id="gravity-motion">
        <section class="panel" id="flight-fall">
          <div class="row motion-source"><span></span><button class="btn">← Гравитация</button></div>
          <div class="grid-2 gravity-grid"><div>
          <h2>Камень отпустили без толчка</h2>
          <p>Передвигай время. Сравни путь за первую и вторую половины падения. Метки сделаны через одинаковые промежутки времени.</p>
          <div class="fall-view">
            <div id="fall-track">${[0,.25,.5,.75,1].map(t=>`<i style="top:${100*t*t}%"></i>`).join('')}<b></b></div>
            <div id="fall-values" aria-live="polite"></div>
          </div>
          <label for="drop-time">Время от начала падения</label>
          <input type="range" id="drop-time" min="0" max="120" value="60">
          <div class="row dim"><span>0 с</span><span id="max-time"></span></div>
          <div class="motion-playback">
            <button class="btn btn-primary" id="play-fall">Показать падение</button>
            <button class="btn" data-record id="record-fall"></button>
          </div>
          </div><div class="card"><h2>Почему растёт путь за секунду?</h2>
          <p>Без воздуха у поверхности считаем g постоянным. За каждую секунду скорость растёт на одну и ту же величину. Средняя скорость равна половине конечной, поэтому s = v · t / 2.</p>
          <details class="gravity-more"><summary>Разобрать скорость и путь по знакам</summary>
            <div id="speed-formula"></div><div id="distance-formula"></div>
          </details>
          <details class="gravity-more"><summary>Что покажут весы?</summary>
            <label for="stone-mass">Масса камня <output id="stone-value"></output></label>
            <input id="stone-mass" type="range" min="1" max="10" value="1">
            <p id="weight-reading" aria-live="polite"></p>
            <p>Вес — сила, с которой камень давит на опору. Если отпустить камень вместе с весами, оба падают с одинаковым ускорением. Весы показывают ноль, масса сохраняется.</p>
          </details>
          </div></div>
        </section>
        <section class="panel" id="flight-orbit">
          <div class="row motion-source"><span></span><button class="btn">← Гравитация</button></div>
          <div class="grid-2 gravity-grid"><div>
          <h2>Спутник летит по кругу</h2>
          <p>Он движется вперёд и всё время падает к центру. Выбери расстояние от центра и проследи, куда направлены скорость и ускорение.</p>
          <svg viewBox="0 0 300 236" aria-label="Скорость направлена по касательной, ускорение к центру" role="img">
            <defs><radialGradient id="orbit-globe" cx=".3" cy=".25" r=".75"><stop stop-color="#73d6ff"/><stop offset=".6" stop-color="#2460a5"/><stop offset="1" stop-color="#131a41"/></radialGradient></defs>
            <circle cx="150" cy="118" r="27" fill="url(#orbit-globe)" stroke="#98dafa"/>
            <circle cx="150" cy="118" id="orbit-path" fill="none" stroke="#7d8bb8" stroke-dasharray="3 4"/>
            <g id="satellite">
              <path d="M0 0V-32m-5 6 5-6 5 6" fill="none" stroke="#74e1ff" stroke-width="2"/>
              <path d="M0 0H-27m6-5-6 5 6 5" fill="none" stroke="#ffcc84" stroke-width="2"/>
              <circle r="5" fill="white"/>
            </g>
          </svg>
          <div id="orbit-values" aria-live="polite"></div>
          </div><div class="card">
          <h2>Высота и время оборота</h2>
          <label for="orbit-radius" id="orbit-label"></label>
          <input type="range" id="orbit-radius" min="125" max="400" step="5" value="200">
          <div id="orbit-height" class="dim"></div>
          <p id="orbit-comparison" aria-live="polite"></p>
          <label for="orbit-phase" id="phase-label"></label>
          <input type="range" id="orbit-phase" min="0" max="100" value="0">
          <div class="motion-playback">
            <button class="btn btn-primary" id="play-orbit">Показать оборот</button>
            <button class="btn" data-record id="record-orbit"></button>
          </div>
          <small class="dim">На экране полный оборот занимает 12 секунд. На шкале указано время на орбите.</small>
          <p>Стрелки показывают направления. На расстоянии r ускорение g(r) = g · (R / r)², где g измерено у поверхности. Для круговой орбиты v² / r = g(r). Отсюда v = √(g(r) · r). Длина круга равна 2πr. Раздели её на скорость, чтобы получить время оборота.</p>
          <details class="gravity-more"><summary>Разобрать формулу скорости</summary><div id="orbit-formula"></div></details>
          <small class="dim">Считаем для лёгкого спутника без сопротивления атмосферы и притяжения других тел.</small>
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
    restore = point => {
      open(point.kind);
      const falling = point.kind==='fall';
      if (falling) {
        get('drop-time').value=point.time;
        get('stone-mass').value=point.mass;
        get('stone-mass').closest('details').open=true;
      } else {
        get('orbit-radius').value=point.radius;
        get('orbit-phase').value=point.phase;
      }
      draw();
      const control = get(falling?'drop-time':'orbit-radius');
      control.scrollIntoView({block:'center'});
      control.focus({preventScroll:true});
    };
    function draw() {
      journal.refreshButtons();
      root.querySelectorAll('.motion-source span').forEach(el=>{
        el.textContent = document.getElementById('world-name').textContent+
          (context.factor===1?'':' · '+context.axis+' × '+number(context.factor))+
          ' · R ≈ '+number(planet.radius*C.EARTH_RADIUS_KM)+' км';
      });
      const fraction = get('drop-time').valueAsNumber / 120;
      const fall = C.freeFall(planet,fraction);
      const {g,duration,time,speed,distance} = fall;
      speedLaw(fall);
      distanceLaw(fall);
      get('fall-track').querySelector('b').style.top = 100*fraction**2+'%';
      get('fall-values').innerHTML = `g ≈ ${number(g)} м/с²<br>t = ${number(time)} с
        <strong>v = gt ≈ ${number(speed)} м/с</strong><strong>s = gt² / 2 ≈ ${number(distance)} м</strong>`;
      get('max-time').textContent = number(duration)+' с';
      get('drop-time').setAttribute('aria-valuetext',number(time)+' с');
      const mass = get('stone-mass').valueAsNumber;
      get('stone-value').textContent = mass+' кг';
      get('weight-reading').textContent = `На неподвижной опоре вес P = m · g ≈ ${number(mass*g)} Н. В свободном падении вес равен 0 Н. За ${number(time)} с камень любой массы пролетит ${number(distance)} м.`;

      const factor = get('orbit-radius').valueAsNumber/100;
      const phase = get('orbit-phase').valueAsNumber/100;
      const orbit = C.circularOrbit(planet,factor);
      orbitLaw(orbit);
      get('orbit-path').setAttribute('r',27*factor);
      get('satellite').setAttribute('transform',`translate(150 118) rotate(${-360*phase}) translate(${27*factor} 0)`);
      get('orbit-label').textContent = 'От центра r = '+number(factor)+' R ≈ '+number(orbit.radius/1000)+' км';
      get('orbit-height').textContent = 'Высота над поверхностью h = r − R ≈ '+number((orbit.radius-planet.radius*C.EARTH_RADIUS_M)/1000)+' км';
      get('orbit-comparison').textContent = 'На поверхности '+number(g)+' м/с². На орбите делим это число на '+
        number(factor)+'² и получаем '+number(orbit.acceleration)+' м/с² ('+number(100/factor**2)+'% от исходного).';
      get('orbit-phase').setAttribute('aria-valuetext',number(phase*100)+'% оборота');
      get('orbit-radius').setAttribute('aria-valuetext',number(factor)+' радиуса');
      get('phase-label').textContent = 'Прошло '+number(orbit.period*phase/60)+' мин из '+number(orbit.period/60);
      get('orbit-values').innerHTML = `<strong>Скорость v ≈ ${number(orbit.speed/1000)} км/с</strong>
        <strong>Ускорение g(r) ≈ ${number(orbit.acceleration)} м/с²</strong>`;
    }
    function playback(kind,slider,duration) {
      const play = get('play-'+kind);
      const record = get('record-'+kind);
      const label = play.textContent;
      let frame = 0, paused = false;
      play.onclick = () => {
        if (frame) return stop();
        const start = performance.now();
        const resume = paused;
        play.textContent = 'Пауза';
        record.disabled = true;
        let offset = 0;
        stop = () => {
          cancelAnimationFrame(frame);
          frame = 0;
          record.disabled = false;
          draw();
          paused = true;
          play.textContent = 'Продолжить';
          stop = () => {};
        };
        function tick(now) {
          const progress = Math.min(1,offset+Math.max(0,now-start)/(duration()*1000));
          const previous = slider.value;
          slider.value = progress*Number(slider.max);
          if (slider.value!==previous) draw();
          if (kind==='orbit') {
            const r = get('orbit-path').getAttribute('r');
            get('satellite').setAttribute('transform',`translate(150 118) rotate(${-360*progress}) translate(${r} 0)`);
          } else {
            get('fall-track').querySelector('b').style.top = 100*progress**2+'%';
          }
          if (progress<1) frame=requestAnimationFrame(tick);
          else {
            stop();
            paused = false;
            play.textContent = label;
          }
        }
        if (resume && slider.valueAsNumber<Number(slider.max)) offset = slider.valueAsNumber/Number(slider.max);
        frame=requestAnimationFrame(tick);
      };
    }
    playback('fall',get('drop-time'),()=>C.freeFall(planet,1).duration);
    playback('orbit',get('orbit-phase'),()=>12);
    root.querySelectorAll('.panel').forEach(panel=>panel.addEventListener('activate',()=>stop()));
    get('gravity-motion').oninput = () => {stop();draw();};
    update = draw;
    draw();
  }
  window.SpaceLabMotion = {setPlanet,open,pause:()=>stop(),recall:point=>restore(point)};
  window.SpaceLabModules.motion = {mount};
})();
