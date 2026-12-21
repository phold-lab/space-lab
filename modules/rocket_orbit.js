(function () {
  'use strict';
  const fmt = window.SpaceLabUI.fmt;
  const pi = Math.PI;

  // Distances from the centre in km, time in s. Signed tangential impulses in km/s.
  function transfer(mu, start, end) {
    const a = (start + end) / 2;
    const circular = r => Math.sqrt(mu / r);
    const speed = r => Math.sqrt(mu * (2 / r - 1 / a));
    const seconds = pi * Math.sqrt(a ** 3 / mu);
    const travel = circular(end) / end * seconds;
    const phase = Math.atan2(Math.sin(pi - travel), Math.cos(pi - travel));
    return { a, seconds, phase, travel, first:speed(start) - circular(start), second:circular(end) - speed(end) };
  }

  // At an apsis there is no radial velocity. An impulse changes the opposite apsis.
  function impulse(mu, here, opposite, delta) {
    const v = Math.sqrt(2*mu*opposite/(here*(here+opposite))) + delta;
    if (v <= 0) return {error:'Скорость должна остаться положительной.'};
    const k = v*v*here/mu;
    if (k>=2) return {error:'Аппарат покинет орбиту. Уменьши разгон.'};
    const other = here*k/(2-k);
    return {low:Math.min(here,other), high:Math.max(here,other), other};
  }

  function mount(box, sim) {
    box.replaceChildren();
    box.hidden = sim.outcome !== 'orbit';
    if (box.hidden) return;
    const {R_km:R, g0, hSafe} = sim.profile;
    const mu = g0 * R * R / 1000;
    let low = R + sim.hpKm, high = R + sim.haKm;
    let start = low, target = Math.ceil(low + R * 0.5), cost = 0, phase = 0;
    const dv = v => (v > 0 ? '+' : '') + fmt(v * 1000, 2) + ' м/с';
    const km = r => fmt(r - R, 1) + ' км';
    const $ = name => box.querySelector('[data-orb="' + name + '"]');
    box.innerHTML = `
      <h3>Орбитальные манёвры</h3>
      <p class="dim">Продолжи полёт с полученной орбиты. Условный буксир даёт мгновенные импульсы в плоскости орбиты. Считаем затраты скорости без расхода топлива ракеты.</p>
      <div class="rk-orbit-grid">
        <div>
          <svg viewBox="-160 -135 320 270" role="img" aria-label="Орбиты, аппарат и цель" data-orb="map"></svg>
          <div class="rk-key"><span>● Аппарат</span><span data-orb="beacon">◆ Маяк</span><span data-orb="track"></span></div>
          <label data-orb="timeRow">Время перелёта <output data-orb="elapsed"></output>
            <input type="range" min="0" max="1000" value="0" data-orb="time">
          </label>
        </div>
        <div>
          <strong data-orb="state" aria-live="polite"></strong>
          <div data-orb="pick" class="pill-group">
            <button class="pill" data-orb="low">Нижняя точка</button>
            <button class="pill" data-orb="high">Верхняя точка</button>
          </div>
          <details data-orb="manual">
            <summary>Задать свой импульс</summary>
            <label>Изменение скорости, м/с
              <input type="number" value="50" step="any" data-orb="delta">
            </label>
            <p class="dim">Плюс — разгон, минус — торможение. Как изменится противоположная точка?</p>
            <button class="pill" data-orb="apply">Дать импульс</button>
            <p data-orb="result" role="status"></p>
          </details>
          <div data-orb="targetRow">
            <label>Высота круговой орбиты маяка, км
              <input type="number" step="any" min="${hSafe}" data-orb="height">
            </label>
            <div class="pill-group">
              <button class="pill" data-orb="lower">Ниже</button>
              <button class="pill" data-orb="higher">Выше</button>
            </div>
          </div>
          <p data-orb="plan"></p>
          <button class="btn btn-primary" data-orb="burn"></button>
          <p data-orb="spent"></p>
          <button class="pill" data-orb="reset">К исходной орбите</button>
        </div>
      </div>
      <details><summary>Как рассчитаны импульсы и угол встречи</summary>
        <p>Радиусы r отсчитываем от центра планеты. Для эллипса с крайними радиусами r₁ и r₂ большая полуось a = (r₁ + r₂) / 2. На круге a = r. При μ = g₀R² скорость v = √(μ(2/r − 1/a)). Из скорости после импульса вычитаем скорость до него.</p>
        <p>Гомановский перелёт занимает полвитка, t = π√(a³/μ). Маяк движется по кругу с угловой скоростью ω = √(μ/r₂³). Ставим его на угол π − ωt от точки старта, чтобы встретиться через полвитка. Угол приведён к диапазону от −180° до 180°.</p>
      </details>`;

    function plot() {
      const end = phase === 0 ? (start === low ? high : low) : target;
      const {a,travel,phase:angle,seconds} = transfer(mu,start,end);
      const scale = 119 / Math.max(start,end);
      const u = phase === 2 ? Number($('time').value)/1000 : phase === 3 ? 1 : 0;
      // Kepler's equation with signed eccentricity, departure at the right apsis.
      const e = (end-start)/(end+start);
      let lo = 0, hi = pi;
      for (let i=0; i<38; i++) {
        const mid = (lo+hi)/2;
        if (mid - e*Math.sin(mid) < pi*u) lo = mid;
        else hi = mid;
      }
      const E = (lo+hi)/2;
      const x = a*(Math.cos(E)-e)*scale, y = -Math.sqrt(start*end)*Math.sin(E)*scale;
      const theta = angle + u*travel;
      const cx = Math.cos(theta)*end*scale, cy = -Math.sin(theta)*end*scale;
      $('elapsed').textContent = fmt(seconds*u/60,1) + ' / ' + fmt(seconds/60,1) + ' мин';
      $('map').innerHTML = `
        <defs><radialGradient id="rk-globe" cx=".32" cy=".25" r=".75"><stop stop-color="#459ad2"/><stop offset="1" stop-color="#142547"/></radialGradient></defs>
        <circle r="${R*scale}" fill="url(#rk-globe)"/>
        <g fill="none" stroke-width="1.6">
          <circle r="${start*scale}" stroke="${phase===0?'#ffce76':phase===1?'#8dedff':'#6584a7'}" stroke-dasharray="${phase===0?'4 4':'none'}"/>
          ${phase ? `<circle r="${end*scale}" stroke="${phase===3?'#8dedff':'#b49dff'}"/>` : ''}
          <ellipse cx="${(start-end)*scale/2}" rx="${a*scale}" ry="${Math.sqrt(start*end)*scale}" stroke="${phase===0?'#8dedff':'#ffce76'}" stroke-dasharray="${phase===0||phase===2?'none':'5 4'}"/>
        </g>
        ${phase ? `<path transform="translate(${cx} ${cy})" d="M0 -9L9 0L0 9L-9 0Z" stroke="#ccb3ff" stroke-width="2" fill="#382a59"/>` : ''}
        <circle cx="${x}" cy="${y}" r="5" fill="#8dedff" stroke="#0c152a" stroke-width="1.5"/>`;
    }

    function render() {
      const t = transfer(mu,start,target);
      const round = transfer(mu,start,start===low ? high : low).first * -1;
      $('beacon').hidden = phase === 0;
      $('track').textContent = ['╌ Будущий круг','╌ План перелёта','— Переходный эллипс','╌ Пройденный путь'][phase];
      $('pick').hidden = phase !== 0;
      $('manual').hidden = phase !== 0;
      $('low').textContent = 'Низ · ' + km(low);
      $('high').textContent = 'Верх · ' + km(high);
      $('low').setAttribute('aria-pressed', start===low);
      $('high').setAttribute('aria-pressed', start===high);
      $('targetRow').hidden = phase !== 1;
      $('timeRow').hidden = phase !== 2;
      $('spent').textContent = 'Потрачено Δv · ' + fmt(cost*1000,2) + ' м/с';
      $('state').textContent = ['Где сделать орбиту круговой?', 'Круговая орбита · ' + km(start),
        'Переходный эллипс', 'Встреча с маяком · ' + km(target)][phase];
      $('plan').textContent = [
        `В точке на высоте ${km(start)} нужно ${round>0?'разогнаться':'затормозить'} на ${fmt(Math.abs(round)*1000,2)} м/с. Противоположная точка окажется на той же высоте.`,
        `Первый импульс ${dv(t.first)}, второй ${dv(t.second)}. Полёт займёт ${fmt(t.seconds/60,1)} мин. Маяк на старте на ${fmt(Math.abs(t.phase)*180/pi,1)}° ${t.phase>=0?'впереди':'позади'}.`,
        `Перемещай ползунок времени или сразу перейди к встрече. Для выравнивания скорости потребуется ещё ${dv(t.second)}.`,
        `Скорости совпали. Период обращения ${fmt(2*pi*Math.sqrt(target**3/mu)/60,1)} мин. Попробуй вернуться или выбрать другую высоту.`
      ][phase];
      $('burn').textContent = ['Сделать круговой','Дать первый импульс',Number($('time').value)===1000?'Дать второй импульс':'До встречи','Новый перелёт'][phase];
      plot();
    }
    function choose(r) {
      $('lower').disabled = start-R<=hSafe+0.00001;
      target = r;
      $('height').value = Number((r-R).toFixed(5));
      $('burn').disabled = false;
      render();
    }
    $('apply').onclick = () => {
      const d = $('delta').valueAsNumber/1000;
      const feedback = $('result');
      if (!Number.isFinite(d) || d===0) {
        feedback.textContent = 'Введи ненулевое изменение скорости.';
        return;
      }
      const from = start===low ? high : low;
      const next = impulse(mu,start,from,d);
      if (next.error || next.low < R+hSafe) {
        feedback.textContent = next.error || (next.low < R ? 'Траектория пересечёт поверхность.' :
          `Нижняя точка ${km(next.low)} ниже границы ${hSafe} км.`);
        feedback.textContent += ' Импульс отменён.';
        return;
      }
      cost += Math.abs(d);
      low = next.low;
      high = next.high;
      feedback.textContent = `Импульс ${dv(d)}. Противоположная точка переместилась с ${km(from)} до ${km(next.other)}.`;
      render();
    };
    $('height').oninput = () => {
      const h = $('height').valueAsNumber;
      if (!Number.isFinite(h) || h<hSafe || h>Math.max(100*R,high*2) || Math.abs(R+h-start)<0.00001) {
        $('burn').disabled = true;
        $('plan').textContent = `Выбери другую высоту от ${hSafe} до ${Math.floor(Math.max(100*R,high*2))} км.`;
        return;
      }
      target = R+h;
      $('burn').disabled = false;
      render();
    };
    $('low').onclick = () => { $('result').textContent = ''; start = low; render(); };
    $('high').onclick = () => { $('result').textContent = ''; start = high; render(); };
    $('higher').onclick = () => choose(Math.ceil(start + R/2));
    $('lower').onclick = () => choose(R + hSafe);
    $('time').oninput = render;
    $('reset').onclick = () => mount(box,sim);
    $('burn').onclick = () => {
      const t = transfer(mu,start,target);
      if (phase === 0) {
        cost += Math.abs(transfer(mu,start,start===low ? high : low).first);
        phase = 1;
        choose(Math.ceil(start+R/2));
      } else if (phase === 1) {
        cost += Math.abs(t.first);
        phase = 2;
        $('time').value = 0;
      } else if (phase === 2 && Number($('time').value)<1000) {
        $('time').value = 1000;
      } else if (phase === 2) {
        cost += Math.abs(t.second);
        phase = 3;
      } else {
        [start,target] = [target,start];
        phase = 1;
        choose(target);
      }
      render();
    };
    render();
  }
  window.SpaceLabRocketOrbit = {transfer, impulse, mount};
})();
