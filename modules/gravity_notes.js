(function () {
  'use strict';
  const {fmt} = window.SpaceLabUI;
  const journal = window.SpaceLabJournal;

  function bind(root, base, factors, setFactor) {
    const point = f => ({kind:axis,axis,factor:f});
    root.innerHTML = `
      <summary>Мои замеры <span id="note-count"></span></summary>
      <div class="grid-2">
        <div>
          <p id="note-held"></p>
          <div id="note-table"></div>
          <small class="dim" id="note-storage"></small>
        </div>
        <div>
          <div id="note-plot"></div>
          <p id="note-comparison" role="status"></p>
          <details id="note-law"><summary>Как связать замеры формулой?</summary><p></p></details>
        </div>
      </div>`;
    const get = id => root.querySelector('#'+id);
    const save = document.getElementById('keep-sample');
    let axis, factor;
    save.onclick = () => {
      journal.save(point(factor));
      render(axis,factor);
      root.open = true;
      root.scrollIntoView({block:'nearest'});
    };
    root.onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.recall) setFactor(Number(button.dataset.recall));
      if (button.dataset.remove) {
        const removed = Number(button.dataset.remove);
        journal.remove(point(removed));
        render(axis,factor);
        (root.querySelector('[data-remove]') || root.querySelector('summary')).focus({preventScroll:true});
      }
    };

    function render(nextAxis, nextFactor) {
      if (axis !== nextAxis) get('note-law').open = false;
      axis = nextAxis;
      factor = nextFactor;
      const radial = axis === 'R';
      const points = factors.filter(f => journal.has(point(f)));
      const measured = points.includes(factor);
      save.disabled = measured;
      save.textContent = measured ? 'Замер записан ✓' : 'Записать замер';
      get('note-count').textContent = (radial?'Радиус':'Масса')+' · '+points.length+'/'+factors.length;
      get('note-held').textContent = radial ? 'Во всех строках M = '+fmt(base.mass,4)+' M⊕' : 'Во всех строках R = '+fmt(base.radius,4)+' R⊕';
      get('note-storage').textContent = journal.storageNote();
      const samples = points.map(f => ({
        f, ...window.SpaceLabCore.gravityExperiment(base,radial?1:f,radial?f:1)
      }));
      get('note-table').innerHTML = samples.length ? `
        <table aria-label="Сохранённые расчёты">
          <thead><tr><th>Множитель</th><th>${axis} (${axis}⊕)</th><th>g (g⊕)</th><th></th></tr></thead>
          <tbody>${samples.map(s=>`<tr>
            <td><button data-recall="${s.f}" aria-pressed="${s.f===factor}" aria-label="Вернуть ×${fmt(s.f)}">×${fmt(s.f)}</button></td>
            <td>${fmt(radial?s.radius:s.mass,4)}</td><td>${fmt(s.gravity,4)}</td>
            <td><button data-remove="${s.f}" aria-label="Убрать замер ×${fmt(s.f)}">×</button></td>
          </tr>`).join('')}</tbody>
        </table>` : '<p>Выбери множитель и нажми «Записать замер». Начни с ×1.</p>';
      get('note-plot').innerHTML = plot(samples, axis, factor);
      let comparison = 'Сохрани два разных значения, чтобы сравнить их.';
      if (samples.length > 1) {
        const a = samples[0], b = samples[samples.length-1];
        const ratio = b.f/a.f;
        const times = n => fmt(n,3)+(n >= 5 && Number.isInteger(n) ? ' раз' : ' раза');
        comparison = `От ×${fmt(a.f)} до ×${fmt(b.f)} ${radial?'радиус вырос':'масса выросла'} в ${times(ratio)}. `+
          (radial ? `Ускорение уменьшилось в ${times(ratio**2)}.` : `Ускорение выросло в ${times(ratio)}.`);
      }
      get('note-comparison').textContent = comparison;
      get('note-law').querySelector('p').textContent = radial
        ? 'При одной массе произведение g · R² одинаково в каждой строке. При увеличении R в 3 раза делим g на 3². Проверь это на своих числах.'
        : 'При одном радиусе отношение g / M одинаково в каждой строке. Раздели ускорение на массу в двух строках и сравни результаты.';
    }
    return render;
  }

  function plot(samples, axis, factor) {
    const x = f => 36 + 88*f;
    const y = g => 160 - 33*g;
    return `<svg viewBox="0 0 326 196" role="img" aria-label="Множители относительно исходной планеты. По горизонтали ${axis}, по вертикали ускорение. Значения в таблице.">
      ${[0,1,2,3,4].map(t=>`<path d="M36 ${y(t)}H307" stroke="#344362"/><text x="6" y="${y(t)+4}">×${t}</text>`).join('')}
      ${[1,2,3].map(t=>`<path d="M${x(t)} 28V160" stroke="#344362"/><text x="${x(t)-9}" y="181">×${t}</text>`).join('')}
      <text x="36" y="15">g</text><text x="44" y="181">${axis}</text>
      ${samples.map(s=>`<circle cx="${x(s.f)}" cy="${y(s.gravityFactor)}" r="6" fill="${s.f===factor?'#ffce7c':'#72dbff'}"/>`).join('')}
    </svg><small class="dim">Обе шкалы показывают, во сколько раз изменились величины относительно начала опыта.</small>`;
  }
  window.SpaceLabGravityNotes = {bind};
})();
