(function () {
  'use strict';
  const C = window.SpaceLabCore;
  const UI = window.SpaceLabUI;
  const journal = window.SpaceLabJournal;
  const fmt = n => UI.fmt(n,2);
  let pause = () => {}, recall;

  function bind(root) {
    const get = id=>root.querySelector('#'+id);
    const path = get('flight-path');
    const force = get('flight-force');
    const lab = document.createElement('div');
    lab.className = 'flight-lab';
    lab.innerHTML = `
      <h1 id="flight-question"></h1>
      <div class="grid-2 gravity-grid">
        <section>
          <div class="flight-scene">
            <div class="row"><span>Путь зонда</span><strong id="flight-distance"></strong></div>
            <div class="flight-track">
              <div id="flight-marks"></div>
              <div id="flight-probe" aria-hidden="true"><i></i><b></b></div>
              <div class="row flight-scale"><span>0 м</span><span id="flight-end"></span></div>
            </div>
            <div class="flight-key">Метки показывают положение зонда через каждую секунду</div>
          </div>
          <div class="row">
            <label for="flight-clock">Время <output id="flight-time"></output></label>
            <button class="btn" id="rewind">В начало</button>
          </div>
          <input type="range" id="flight-clock" min="0" max="6" step="0.1" value="3">
          <div class="row">
            <button class="btn btn-primary" id="fly">Продолжить</button>
            <button class="btn" id="record-flight" data-record></button>
          </div>
          <div id="flight-values"></div>
        </section>
        <section class="card">
          <label for="flight-initial"><span id="speed-label"></span><output></output></label>
          <input id="flight-initial" type="range" min="0" max="10" value="4">
          <div id="engine">
            <label for="flight-force-value">Тяга при работе <output></output></label>
            <input id="flight-force-value" type="range" min="0" max="12" value="6">
            <label for="flight-mass">Масса зонда m <output></output></label>
            <input id="flight-mass" type="range" min="1" max="6" value="3">
            <div class="segmented" aria-label="Время работы двигателя" role="group">
              <button data-burn="0">Без тяги</button><button data-burn="3">Первые 3 с</button><button data-burn="6">Все 6 с</button>
            </div>
          </div>
          <div class="flight-law" id="flight-result"></div>
          <details class="gravity-more" id="flight-guess">
            <summary>Опыт с заданными числами</summary>
            <p id="flight-prompt"></p>
            <div id="flight-choices" class="controls-row"></div>
            <p role="status" id="flight-verdict"></p>
          </details>
          <p id="flight-insight"></p>
          <details class="gravity-more" id="flight-calculation"><summary>Как получился путь?</summary><p></p></details>
          <button class="jump-chip" id="flight-next"></button>
        </section>
      </div>
      <details class="gravity-more" id="flight-explain"><summary>Разобрать формулу и единицы</summary>
        <div id="coast-law"></div><div id="force-law"></div>
        <p>Считаем в системе отсчёта, где свободное тело движется прямо с постоянной скоростью. Масса зонда постоянна. Учитываем только тягу вдоль пути.</p>
        <a href="https://openstax.org/books/university-physics-volume-1/pages/3-4-motion-with-constant-acceleration" target="_blank" rel="noopener">Движение с постоянным ускорением · OpenStax § 3.4</a>
        <a href="https://openstax.org/books/university-physics-volume-1/pages/5-3-newtons-second-law" target="_blank" rel="noopener">Второй закон Ньютона · § 5.3</a>
      </details>`;
    path.append(lab);
    const clock = get('flight-clock');
    const play = get('fly');
    const firstLaw = window.SpaceLabFormulas.bind(get('coast-law'),'coast');
    const secondLaw = window.SpaceLabFormulas.bind(get('force-law'),'thrust');
    let powered = false, burn = 6, frame = 0, end = 60;
    function settings() {
      const initial = get('flight-initial').valueAsNumber;
      const time = clock.valueAsNumber;
      if (!powered) return {kind:'coast',initial,time};
      return {kind:'thrust',initial,time,burn,
        force:get('flight-force-value').valueAsNumber, mass:get('flight-mass').valueAsNumber};
    }
    journal.record(get('record-flight'),settings);
    function prediction() {
      const guess = get('flight-guess');
      guess.open = false;
      get('flight-verdict').textContent = '';
      const options = powered ? ['Остановится','Сохранит скорость','Ускорится'] : ['Вдвое меньше','Столько же','Вдвое больше'];
      get('flight-prompt').textContent = powered
        ? 'Начальная скорость 4 м/с, масса 3 кг, тяга 6 Н. Что произойдёт, когда через 3 секунды двигатель выключится?'
        : 'При скорости 4 м/с за 3 секунды зонд проходит 12 м. Какой путь он пройдёт за 6 секунд?';
      get('flight-choices').replaceChildren();
      options.forEach((text,index)=>{
        const b = document.createElement('button');
        b.className = 'btn';
        b.textContent = text;
        b.onclick = () => {
          pause();
          get('flight-initial').value = 4;
          clock.value = 6;
          if (powered) {
            burn = 3;
            get('flight-force-value').value = 6;
            get('flight-mass').value = 3;
          }
          draw();
          const correct = index===(powered?1:2);
          get('flight-verdict').textContent = (correct?'Совпало! ':'Проверь по меткам. ')+(powered
            ? 'При тяге 6 Н и массе 3 кг скорость выросла до 10 м/с. Последние три секунды метки идут через 10 м.'
            : 'За 6 секунд зонд прошёл 24 м. Время удвоилось, и путь тоже.');
        };
        get('flight-choices').append(b);
      });
    }
    function display(time) {
      const p = settings();
      const positionNow = C.probeFlight({...p,time});

      const position = s=>100*s/end+'%';
      get('flight-probe').style.left = position(positionNow.distance);
      get('flight-probe').classList.toggle('firing',positionNow.acceleration>0);
      if (frame && time<6 && get('flight-time').dataset.tick===clock.value) return;
      get('flight-time').dataset.tick=clock.value;
      time=clock.valueAsNumber;
      const x = C.probeFlight({...p,time});
      get('flight-distance').textContent = fmt(x.distance)+' м';
      get('flight-time').textContent = fmt(time)+' с';
      get('flight-values').innerHTML = [
        ['Скорость',fmt(x.speed)+' м/с'],['Ускорение',fmt(x.acceleration)+' м/с²'],['Путь',fmt(x.distance)+' м']
      ].map(([name,v])=>`<div>${name}<strong>${v}</strong></div>`).join('');
      const result = get('flight-result');
      const insight = get('flight-insight');
      if (powered) {
        secondLaw(x);
        result.textContent = 'a = F / m = '+x.force+' / '+x.mass+' ≈ '+fmt(x.acceleration)+' м/с²';
        const duration = Math.min(burn,time);
        const average = (p.initial+x.speed)/2;
        const remaining = time-duration;
        get('flight-calculation').querySelector('p').textContent =
          duration===0 || !p.force ? 'Скорость постоянна. Путь равен '+fmt(x.speed)+' · '+fmt(time)+' = '+fmt(x.distance)+' м.' :
          'При постоянной тяге средняя скорость за время разгона ≈ ('+
          fmt(p.initial)+' + '+fmt(x.speed)+') / 2 = '+fmt(average)+' м/с. '+
          'Путь за весь опыт ≈ '+fmt(average)+' · '+fmt(duration)+' + '+fmt(x.speed)+' · '+fmt(remaining)+' ≈ '+fmt(x.distance)+' м.';
        insight.textContent = x.force===0
          ? 'Суммарная сила равна нулю. Зонд '+(x.speed?'продолжает лететь со скоростью '+fmt(x.speed)+' м/с.':'остаётся в покое.')
          : 'За секунду работы двигателя скорость возрастает на '+fmt(x.acceleration)+' м/с. Что будет со скоростью, если выключить двигатель через 3 секунды?';
      } else {
        firstLaw(x);
        result.textContent = 's = v · t = '+fmt(x.speed)+' · '+fmt(time)+' = '+fmt(x.distance)+' м';
        insight.textContent = x.speed ? 'За каждую секунду зонд проходит '+fmt(x.speed)+' м. Сравни путь за 3 и за 6 секунд при одной скорости.' : 'Время идёт, а зонд остаётся в точке старта. Придай ему начальную скорость.';
      }
    }
    function draw() {
      const p = settings();
      end = Math.max(60,Math.ceil(C.probeFlight({...p,time:6}).distance/30)*30);
      get('flight-end').textContent = end+' м';
      get('flight-marks').innerHTML = Array.from({length:7},(_,time)=>{
        const s = C.probeFlight({...p,time}).distance;
        return `<i style="left:${100*s/end}%"></i>`;
      }).join('');
      for (const [id,unit] of [['flight-initial','м/с'],['flight-force-value','Н'],['flight-mass','кг']]) {
        const control=get(id);
        control.labels[0].querySelector('output').textContent=control.value+' '+unit;
      }
      get('flight-verdict').textContent='';
      lab.querySelectorAll('[data-burn]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.burn)===burn));
      display(p.time);
      play.textContent=p.time===6?'Повторить':p.time===0?'Запустить':'Продолжить';
      journal.refreshButtons();
    }
    pause = () => {
      if (!frame) return;
      cancelAnimationFrame(frame);
      frame=0;
      get('record-flight').disabled=false;
      draw();
    };
    play.onclick = () => {
      if (frame) return pause();
      const start = performance.now();
      const offset = clock.valueAsNumber===6?0:clock.valueAsNumber;
      play.textContent='Пауза';
      get('record-flight').disabled=true;
      function tick(now) {
        const time = Math.min(6,offset+Math.max(0,now-start)/1000);
        clock.value=time;
        display(time);
        if (time===6) pause();
        else frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);
    };
    lab.oninput = () => {pause();draw();};
    get('rewind').onclick=()=>{pause();clock.value=0;draw();};
    lab.querySelectorAll('[data-burn]').forEach(b=>b.onclick=()=>{
      pause();
      burn=Number(b.dataset.burn);
      draw();
    });
    function show(panel) {
      pause();
      panel.append(lab);
      powered=panel===force;
      prediction();
      get('engine').hidden=!powered;
      get('flight-calculation').hidden=!powered;
      get('coast-law').hidden=powered;
      get('force-law').hidden=!powered;
      get('flight-question').textContent=powered?'Что произойдёт, когда тяга исчезнет?':'Сколько метров пролетит зонд за 6 секунд?';
      get('speed-label').textContent=powered?'Начальная скорость':'Скорость зонда';
      get('flight-next').textContent=powered?'К свободному падению →':'Добавить тягу →';
      draw();
    }
    get('flight-next').onclick=()=>UI.navigateTo('motion',powered?'flight-fall':'flight-force');
    root.querySelectorAll('.panel').forEach(panel=>panel.addEventListener('activate',()=>{
      if (panel===path || panel===force) show(panel);
      else pause();
    }));
    recall = p=>{
      UI.navigateTo('motion',p.kind==='coast'?'flight-path':'flight-force');
      clock.value=p.time;
      get('flight-initial').value=p.initial;
      if (powered) {
        burn=p.burn;
        get('flight-force-value').value=p.force;
        get('flight-mass').value=p.mass;
      }
      draw();
    };
    show(path);
  }
  window.SpaceLabFlight = {bind,pause:()=>pause(),recall:p=>recall(p)};
})();
