(function () {
  'use strict';
  const C = window.SpaceLabCore;
  const UI = window.SpaceLabUI;
  const journal = window.SpaceLabJournal;
  const fmt = n => UI.fmt(n,2);
  const eq = (n, digits = 2) => Math.abs(n - Number(n.toFixed(digits))) < 1e-9 ? '=' : '≈';
  const frac = (a, b) => `<span class="mfrac"><span>${a}</span><span>${b}</span></span>`;
  let pause = () => {}, recall;

  function bind(root) {
    const get = id=>root.querySelector('#'+id);
    const force = get('flight-force');
    const lab = document.createElement('div');
    lab.className = 'flight-lab';
    lab.innerHTML = `
      <h1 id="flight-question">Что произойдёт, когда двигатель выключится?</h1>
      <div class="grid-2 gravity-grid">
        <section>
          <div class="flight-scene">
            <div class="row"><span>Путь твоего зонда</span><strong id="flight-distance"></strong></div>
            <div class="flight-track">
              <div id="flight-marks"></div>
              <div id="flight-probe" aria-hidden="true"><i></i><b></b></div>
              <div class="row flight-scale"><span>0 м</span><span id="flight-end"></span></div>
            </div>
            <div class="flight-ghost-head row">
              <span>Без тяги (только инерция с <span class="math"><i>v</i><sub>0</sub></span>)</span>
              <span id="flight-ghost-dist"></span>
            </div>
            <div class="flight-track flight-ghost-track">
              <div id="flight-ghost-marks"></div>
              <div id="flight-ghost-probe" aria-hidden="true"></div>
            </div>
            <div class="flight-key">Жёлтые точки — работает двигатель (шаги растут). Голубые — тяги нет (шаги равные, зонд не тормозит).</div>
          </div>
          <div class="row">
            <label for="flight-clock">Время <span class="math"><i>t</i></span> <output id="flight-time"></output></label>
            <button class="btn" id="rewind">В начало</button>
          </div>
          <input type="range" id="flight-clock" min="0" max="6" step="0.1" value="6">
          <div class="row">
            <button class="btn btn-primary" id="fly">Запустить сначала</button>
            <button class="btn" id="record-flight" data-record></button>
          </div>
          <div id="flight-values"></div>
        </section>
        <section class="card">
          <label for="flight-initial"><span id="speed-label">Начальная скорость <span class="math"><i>v</i><sub>0</sub></span></span><output></output></label>
          <input id="flight-initial" type="range" min="0" max="10" value="4">
          <div id="engine">
            <label for="flight-force-value"><span>Тяга двигателя <span class="math"><i>F</i></span></span><output></output></label>
            <input id="flight-force-value" type="range" min="0" max="12" value="6">
            <label for="flight-mass"><span>Масса зонда <span class="math"><i>m</i></span></span><output></output></label>
            <input id="flight-mass" type="range" min="1" max="6" value="3">
            <div class="segmented" aria-label="Время работы двигателя" role="group">
              <button data-burn="0">Без тяги</button><button data-burn="3">Первые 3 с</button><button data-burn="6">Все 6 с</button>
            </div>
          </div>
          <div class="flight-law" id="flight-result"></div>
          <details class="gravity-more" id="flight-sq-sec">
            <summary>Откуда берутся «секунды в квадрате» (м/с²)?</summary>
            <p>Никакой «квадратной секунды» не существует. Ускорение показывает, на сколько <strong>м/с</strong> меняется скорость <strong>за каждую 1 с</strong>:</p>
            <p><span class="math">${frac('м/с', 'с')} = ${frac('м', 'с × с')} = <strong>м/с<sup>2</sup></strong></span></p>
            <p id="flight-sec-example"></p>
          </details>
          <details class="gravity-more" id="flight-guess">
            <summary>Проверь догадку: что будет после отсечки на 3-й секунде?</summary>
            <p id="flight-prompt">Начальная скорость 4 м/с, масса 3 кг, тяга 6 Н. Что произойдёт, когда через 3 секунды двигатель выключится?</p>
            <div id="flight-choices" class="controls-row"></div>
            <p role="status" id="flight-verdict"></p>
          </details>
          <p id="flight-insight"></p>
          <details class="gravity-more" id="flight-calculation"><summary>Как получился путь?</summary><p></p></details>
          <button class="jump-chip" id="flight-next">К падению на моей планете →</button>
        </section>
      </div>
      <details class="gravity-more" id="flight-explain"><summary>Разобрать формулу и единицы</summary>
        <div id="coast-law"></div><div id="force-law"></div>
        <p>Считаем в открытом космосе без сопротивления воздуха. Масса зонда постоянна. Учитываем только тягу двигателя вдоль пути.</p>
        <a href="https://openstax.org/books/university-physics-volume-1/pages/3-4-motion-with-constant-acceleration" target="_blank" rel="noopener">Движение с постоянным ускорением · OpenStax § 3.4</a>
        <a href="https://openstax.org/books/university-physics-volume-1/pages/5-3-newtons-second-law" target="_blank" rel="noopener">Второй закон Ньютона · § 5.3</a>
      </details>`;
    force.append(lab);
    const clock = get('flight-clock');
    const play = get('fly');
    const firstLaw = window.SpaceLabFormulas.bind(get('coast-law'),'coast');
    const secondLaw = window.SpaceLabFormulas.bind(get('force-law'),'thrust');
    let burn = 3, frame = 0, end = 120;

    function settings() {
      const initial = get('flight-initial').valueAsNumber;
      const time = clock.valueAsNumber;
      return {
        kind: 'thrust', initial, time, burn,
        force: get('flight-force-value').valueAsNumber,
        mass: get('flight-mass').valueAsNumber
      };
    }
    journal.record(get('record-flight'), settings);

    function setupPrediction() {
      const options = ['Остановится', 'Сохранит скорость', 'Продолжит ускоряться'];
      get('flight-choices').replaceChildren();
      options.forEach((text, index) => {
        const b = document.createElement('button');
        b.className = 'btn';
        b.textContent = text;
        b.onclick = () => {
          pause();
          get('flight-initial').value = 4;
          clock.value = 6;
          burn = 3;
          get('flight-force-value').value = 6;
          get('flight-mass').value = 3;
          draw();
          const correct = index === 1;
          get('flight-verdict').textContent = (correct ? 'Точно! ' : 'Посмотри на голубые точки справа. ') +
            'За первые 3 с (жёлтые точки) скорость выросла с 4 до 10 м/с. После выключения двигателя зонд не тормозит — последние 3 с голубые точки идут ровно через каждые 10 м.';
        };
        get('flight-choices').append(b);
      });
    }

    function display(time) {
      const p = settings();
      const positionNow = C.probeFlight({...p, time});
      const ghostNow = C.probeFlight({initial: p.initial, force: 0, mass: p.mass, burn: 0, time});
      const position = s => Math.min(100, (100 * s) / end) + '%';
      get('flight-probe').style.left = position(positionNow.distance);
      get('flight-probe').classList.toggle('firing', positionNow.acceleration > 0);
      get('flight-ghost-probe').style.left = position(ghostNow.distance);
      if (frame && time < 6 && get('flight-time').dataset.tick === clock.value) return;
      get('flight-time').dataset.tick = clock.value;
      time = clock.valueAsNumber;
      const x = C.probeFlight({...p, time});
      const gNow = C.probeFlight({initial: p.initial, force: 0, mass: p.mass, burn: 0, time});
      get('flight-distance').textContent = fmt(x.distance) + ' м';
      get('flight-ghost-dist').textContent = fmt(gNow.distance) + ' м';
      get('flight-time').textContent = fmt(time) + ' с';
      get('flight-values').innerHTML = [
        ['Скорость сейчас', fmt(x.speed) + ' м/с'],
        ['Ускорение сейчас', fmt(x.acceleration) + ' м/с²'],
        ['Путь за ' + fmt(time) + ' с', fmt(x.distance) + ' м']
      ].map(([name, v]) => `<div>${name}<strong>${v}</strong></div>`).join('');

      const result = get('flight-result');
      const insight = get('flight-insight');
      firstLaw(gNow);
      secondLaw(x);

      const aBurn = p.force / p.mass;
      if (burn === 0 || p.force === 0) {
        const dSign = eq(x.distance);
        result.innerHTML = `<div class="flight-eq">Двигатель выключен: <span class="math"><i>s</i> = <i>v</i><sub>0</sub> × <i>t</i> = ${fmt(p.initial)} м/с × ${fmt(time)} с ${dSign} <strong>${fmt(x.distance)} м</strong></span></div>` +
          `<div class="flight-eq-note">Сила 0 Н → ускорение 0 м/с², скорость сохраняется по инерции.</div>`;
      } else {
        const active = x.acceleration > 0;
        const aSign = eq(aBurn);
        const aText = fmt(aBurn);
        result.innerHTML = `<div class="flight-eq">При работе двигателя: <span class="math"><i>a</i> = ${frac('<i>F</i>', '<i>m</i>')} = ${frac(p.force + ' Н', p.mass + ' кг')} ${aSign} <strong>${aText} м/с<sup>2</sup></strong></span></div>` +
          `<div class="flight-eq-note">${active
            ? `+${aText} м/с к скорости каждую секунду <span class="math">(${frac('м/с', 'с')} = м/с<sup>2</sup>)</span>`
            : `После ${burn} с двигатель выключен: ускорение 0, зонд летит дальше по инерции со скоростью ${fmt(x.speed)} м/с.`}</div>`;
      }

      const seq = [0, 1, 2, 3, 4].map(s => {
        const vAt = p.initial + aBurn * Math.min(s, burn);
        return `${s} с → ${fmt(vAt)} м/с`;
      }).join(' · ');
      get('flight-sec-example').textContent = aBurn > 0 && burn > 0
        ? `На твоих числах (+${fmt(aBurn)} м/с каждую секунду работы двигателя): ${seq}.`
        : `Сейчас ускорение 0 м/с², поэтому скорость каждую секунду остаётся ${fmt(p.initial)} м/с.`;

      const duration = Math.min(burn, time);
      const vAfterBurn = p.initial + aBurn * duration;
      const average = (p.initial + vAfterBurn) / 2;
      const remaining = time - duration;
      get('flight-calculation').querySelector('p').textContent =
        duration === 0 || !p.force
          ? `Скорость постоянна. Путь равен ${fmt(x.speed)} м/с × ${fmt(time)} с ${eq(x.distance)} ${fmt(x.distance)} м.`
          : `За ${fmt(duration)} с разгона средняя скорость ${eq(average)} (${fmt(p.initial)} + ${fmt(vAfterBurn)}) / 2 = ${fmt(average)} м/с. ` +
            `Весь путь ${eq(x.distance)} ${fmt(average)} × ${fmt(duration)}${remaining > 0 ? ` + ${fmt(vAfterBurn)} × ${fmt(remaining)}` : ''} ${eq(x.distance)} ${fmt(x.distance)} м.`;

      insight.textContent = burn === 0 || p.force === 0
        ? (p.initial ? `Силы нет — зонд идёт строго вровень с нижней дорожкой инерции (${fmt(p.initial)} м каждую секунду).` : 'Нет ни начальной скорости, ни тяги — зонд стоит на месте.')
        : burn === 3
        ? `Сравни верхнюю и нижнюю дорожки: за первые 3 с тяга разогнала зонд до ${fmt(p.initial + aBurn * 3)} м/с, а потом он без топлива улетает всё дальше от нижней дорожки.`
        : `При постоянной тяге на все 6 с промежутки между точками непрерывно растут. Переключи на «Первые 3 с», чтобы увидеть момент отсечки двигателя.`;
    }

    function draw() {
      const p = settings();
      const maxS = C.probeFlight({...p, time: 6}).distance;
      // Fixed 120 m scale for typical runs so changing F or m visibly moves the probe!
      end = maxS <= 120 ? 120 : Math.ceil(maxS / 60) * 60;
      get('flight-end').textContent = end + ' м';
      get('flight-marks').innerHTML = Array.from({length: 7}, (_, sec) => {
        const s = C.probeFlight({...p, time: sec}).distance;
        const burning = p.force > 0 && sec > 0 && sec <= burn;
        return `<i class="${burning ? 'burning' : ''}" style="left:${(100 * s / end).toFixed(2)}%"></i>`;
      }).join('');
      get('flight-ghost-marks').innerHTML = Array.from({length: 7}, (_, sec) => {
        const s = C.probeFlight({initial: p.initial, force: 0, mass: p.mass, burn: 0, time: sec}).distance;
        return `<i style="left:${(100 * s / end).toFixed(2)}%"></i>`;
      }).join('');
      for (const [id, unit] of [['flight-initial', 'м/с'], ['flight-force-value', 'Н'], ['flight-mass', 'кг']]) {
        const control = get(id);
        control.labels[0].querySelector('output').textContent = control.value + ' ' + unit;
      }
      get('flight-verdict').textContent = '';
      lab.querySelectorAll('[data-burn]').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.burn) === burn));
      display(p.time);
      play.textContent = p.time === 6 ? 'Запустить сначала' : p.time === 0 ? 'Запустить' : 'Продолжить';
      journal.refreshButtons();
    }

    pause = () => {
      if (!frame) return;
      cancelAnimationFrame(frame);
      frame = 0;
      get('record-flight').disabled = false;
      draw();
    };
    play.onclick = () => {
      if (frame) return pause();
      const start = performance.now();
      const offset = clock.valueAsNumber === 6 ? 0 : clock.valueAsNumber;
      play.textContent = 'Пауза';
      get('record-flight').disabled = true;
      function tick(now) {
        const time = Math.min(6, offset + Math.max(0, now - start) / 1000);
        clock.value = time;
        display(time);
        if (time === 6) pause();
        else frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    };
    lab.oninput = () => { pause(); draw(); };
    get('rewind').onclick = () => { pause(); clock.value = 0; draw(); };
    lab.querySelectorAll('[data-burn]').forEach(b => b.onclick = () => {
      pause();
      burn = Number(b.dataset.burn);
      draw();
    });
    force.addEventListener('activate', () => { pause(); draw(); });
    get('flight-next').onclick = () => UI.navigateTo('motion', 'flight-fall');

    recall = p => {
      UI.navigateTo('motion', 'flight-force');
      get('flight-initial').value = p.initial;
      clock.value = p.time;
      if (p.kind === 'coast') {
        burn = 0;
      } else {
        burn = p.burn;
        get('flight-force-value').value = p.force;
        get('flight-mass').value = p.mass;
      }
      draw();
    };
    setupPrediction();
    draw();
  }
  window.SpaceLabFlight = {bind, pause: () => pause(), recall: p => recall(p)};
})();
