(function () {
  'use strict';
  const C = window.SpaceLabCore;
  const UI = window.SpaceLabUI;
  const storageKey = 'space-lab.journal.v1';
  const factors = [.5, 1, 1.5, 2, 3];
  const number = value => value.toLocaleString('ru-RU', {maximumSignificantDigits:5});
  const series = {
    coast: ['Равномерное движение','t (с)','Путь (м)'],
    thrust: ['Разгон','t (с)','v (м/с)'],
    R: ['Радиус и притяжение','R (R⊕)','g (g⊕)'],
    MR: ['Масса и радиус вместе','Общий множитель','g (g⊕)'],
    M: ['Масса и притяжение','M (M⊕)','g (g⊕)'],
    density: ['Сжатие недр','R (R⊕)','ρ (ρ⊕)'],
    fall: ['Падение','t (с)','Путь (м)'],
    orbit: ['Круговая орбита','r (км)','v (км/с)']
  };
  let worlds = [], current, selected, restore, activeSeries, persistent = true;
  const between = (n,min,max) => Number.isFinite(n) && n>=min && n<=max;
  function validPoint(p) {
    if (!p) return false;
    if (p.kind==='coast' || p.kind==='thrust') {
      if (!between(p.time,0,6) || !between(p.initial,0,10)) return false;
      return p.kind==='coast' || (between(p.mass,1,6) && between(p.force,0,12) && [0,3,6].includes(p.burn));
    }
    if (p.kind==='density') return Number.isInteger(p.percent) && between(p.percent,50,100);
    if (!['M','R','MR'].includes(p.axis) || !factors.includes(p.factor)) return false;
    if (p.kind===p.axis) return true;
    if (p.kind==='fall') return between(p.time,0,120) && between(p.mass,1,10);
    return p.kind==='orbit' && between(p.radius,125,400) && between(p.phase,0,100);
  }
  function validWorld(w) {
    const s = w?.settings;
    return s && ['mg','mc'].includes(s.inputMode) && ['earth','si'].includes(s.unitMode)
      && ['naive','comp'].includes(s.physicsMode) && Object.hasOwn(C.COMP_META,s.comp)
      && between(s.massEarth,.01,10000) && between(s.gEarth,.05,50) && [.25,1,2,4].includes(s.kG)
      && [w.mass,w.radius,w.gravity].every(n=>Number.isFinite(n) && n>0)
      && typeof w.name==='string' && Array.isArray(w.points) && w.points.every(validPoint);
  }
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(data)) worlds = data.filter(validWorld);
  } catch {
    persistent = false;
  }
  function persist() {
    try {
      localStorage.setItem(storageKey,JSON.stringify(worlds));
      persistent = true;
    } catch {
      persistent = false;
    }
    refreshButtons();
  }
  function usePlanet(base,settings) {
    const previous = worlds.find(w=>Object.keys(settings).every(k=>w.settings[k]===settings[k]));
    current = previous || {...base,settings:{...settings},points:[]};
    if (!previous) {
      // Old notes used a key computed from the exact physical values.
      const key = 'space-lab.gravity.v1.'+[base.mass,base.radius,base.gravity,base.k].join('.');
      try {
        const legacy = JSON.parse(localStorage.getItem(key));
        for (const axis of ['M','R']) {
          for (const factor of factors) {
            if (Array.isArray(legacy?.[axis]) && legacy[axis].includes(factor))
              current.points.push({kind:axis,axis,factor});
          }
        }
        if (current.points.length) {
          save();
          if (persistent) localStorage.removeItem(key);
        }
      } catch {
        persistent = false;
      }
    }
    selected = current;
    refreshButtons();
    return current.name;
  }
  function save(point) {
    if (!worlds.includes(current)) worlds.unshift(current);
    if (point && !has(point)) current.points.push(point);
    activeSeries = point && titleFor(point);
    selected = current;
    persist();
  }
  function has(point) {
    return current.points.some(p=>Object.keys(point).every(k=>p[k]===point[k]));
  }
  function remove(point) {
    current.points = current.points.filter(p=>!Object.keys(point).every(k=>p[k]===point[k]));
    persist();
  }
  function storageNote() {
    return persistent ? 'Записи хранятся в этом браузере.' : 'Записи доступны до перезагрузки страницы.';
  }
  function refreshButtons() {
    const button = document.getElementById('save-planet');
    if (!current || !button) return;
    document.querySelectorAll('#world-name, .experiment-name').forEach(el=>{
      if (el.textContent!==current.name) el.textContent=current.name;
    });
    button.textContent = worlds.includes(current) ? 'Открыть в журнале →' : 'Сохранить планету';
    for (const b of document.querySelectorAll('[data-record]')) {
      if (b.readPoint) b.textContent = has(b.readPoint()) ? 'К записи →' : 'Записать замер';
    }
  }
  function record(button, readPoint) {
    button.readPoint = readPoint;
    button.onclick = () => {
      const point = readPoint();
      if (has(point)) open(point);
      else save(point);
    };
  }
  function open(point) {
    if (point) activeSeries = titleFor(point);
    selected = current;
    UI.navigateTo('journal');
    document.getElementById('tab-mod-journal').focus({preventScroll:true});
  }
  function factorLabel({axis, factor}) {
    return (axis === 'MR' ? 'M и R' : axis)+' × '+number(factor);
  }
  function titleFor(p) {
    let title = series[p.kind][0];
    if (p.kind==='coast' || p.kind==='thrust') title += ' · '+p.initial+' м/с в начале';
    if (p.kind==='thrust') title += ' · '+p.mass+' кг · '+p.force+' Н на '+p.burn+' с';
    if (p.kind==='fall' || p.kind==='orbit') title += ' · '+factorLabel(p);
    if (p.kind==='fall') title += ' · '+p.mass+' кг';
    return title;
  }
  function coordinates(world,p) {
    if (p.kind==='coast' || p.kind==='thrust') {
      const flight = C.probeFlight(p);
      return [p.time,p.kind==='coast'?flight.distance:flight.speed];
    }
    if (p.kind==='density') {
      const x = C.compressionExperiment(world,p.percent/100);
      return [x.radius,x.density];
    }
    const x = C.gravitySample(world,p.axis,p.factor);
    if (p.kind==='fall') {
      const f = C.freeFall(x,p.time/120);
      return [f.time,f.distance];
    }
    if (p.kind==='orbit') {
      const o = C.circularOrbit(x,p.radius/100);
      return [o.radius/1000,o.speed/1000];
    }
    if (p.axis==='MR') return [p.factor,x.gravity];
    return [p.axis==='M'?x.mass:x.radius,x.gravity];
  }
  function graph(rows, horizontal, vertical) {
    const xmax = Math.max(...rows.map(r=>r.x));
    const ymax = Math.max(...rows.map(r=>r.y));
    if (!xmax || !ymax || rows[0].x===rows.at(-1).x) return '';
    return `<svg class="journal-plot" viewBox="0 0 320 184" role="img" aria-label="${vertical} в зависимости от ${horizontal}. Числа в таблице.">
      <path d="M20 30V154H299" fill="none" stroke="#8595ba"/>
      <path d="M20 92H299M159 30V154" stroke="#394362" stroke-dasharray="3 4"/>
      <text x="10" y="18">${vertical} · ${number(ymax)}</text>
      <text x="10" y="176">0</text><text x="304" y="176" text-anchor="end">${horizontal} · ${number(xmax)}</text>
      ${rows.map(r=>`<circle cx="${20+279*r.x/xmax}" cy="${154-124*r.y/ymax}" r="5" fill="#8edcff"/>`).join('')}
    </svg>`;
  }
  function mount(root) {
    root.innerHTML = `<div class="row gravity-heading"><h1>Журнал исследований</h1>
      <button class="btn" id="new-world">К конструктору</button></div>
      <div id="journal-body"></div><p class="dim" id="journal-status"></p>`;
    const body = root.querySelector('#journal-body');
    root.querySelector('#new-world').onclick = () => UI.navigateTo('planet','pw-workbench');
    function render() {
      root.querySelector('#journal-status').textContent = storageNote();
      if (!worlds.length) {
        body.textContent = 'Сохрани планету в конструкторе или запиши замер в опыте. Отсюда можно будет вернуться к своим числам.';
        return;
      }
      if (!worlds.includes(selected)) selected = worlds[0];
      const w = selected;
      body.innerHTML = `<section class="card">
        <label for="world-list">Мои планеты</label>
        <select id="world-list"></select>
        <p id="world-params"></p>
        <div class="controls-row"><button class="btn btn-primary" id="load-world">Открыть планету</button>
          <button class="btn" id="name-world">Переименовать</button>
          <button class="btn" id="remove-world">Удалить</button></div>
        <form hidden id="world-form"><input aria-label="Имя планеты" maxlength="40" required><button class="btn">Сохранить имя</button></form>
        <div id="delete-check" hidden>Удалить эту планету и её замеры?
          <button class="btn" id="delete-yes">Удалить</button> <button class="btn" id="delete-no">Отмена</button></div>
      </section>`;
      const get = id=>body.querySelector('#'+id);
      const list = get('world-list');
      worlds.forEach((item,i)=>list.add(new Option(item.name+' · '+number(item.mass)+' M⊕ · '+number(item.radius)+' R⊕',i)));
      list.selectedIndex = worlds.indexOf(w);
      list.onchange = () => {
        selected=worlds[list.selectedIndex];
        render();
        get('world-list').focus();
      };
      get('world-params').textContent = 'Масса '+number(w.mass)+' M⊕ · Радиус '+number(w.radius)+' R⊕ · Ускорение '+number(w.gravity)+' g⊕ · G × '+number(w.k);
      get('load-world').onclick = () => restore(w);
      const form = get('world-form'), input = form.querySelector('input');
      get('name-world').onclick = () => {form.hidden=false;input.value=w.name;input.select();};
      form.onsubmit = e => {
        e.preventDefault();
        if (!input.value.trim()) {input.focus();return;}
        w.name=input.value.trim();
        persist();
        render();
      };
      get('remove-world').onclick = () => {get('delete-check').hidden=false;};
      get('delete-no').onclick = () => {get('delete-check').hidden=true;};
      get('delete-yes').onclick = () => {
        worlds.splice(worlds.indexOf(w),1);
        if (w===current) current.points=[];
        persist();
        render();
      };
      if (!w.points.length) body.insertAdjacentHTML('beforeend','<p>Открой опыт и нажми «Записать замер», чтобы начать сравнение.</p>');
      const groups = new Map();
      for (const p of w.points) {
        const label = titleFor(p);
        if (!groups.has(label)) groups.set(label,[]);
        const [x,y] = coordinates(w,p);
        groups.get(label).push({x,y,p});
      }
      if (!groups.has(activeSeries)) activeSeries = groups.keys().next().value;
      for (const [title,rows] of groups) {
        rows.sort((a,b)=>a.x-b.x);
        const [,horizontal,vertical] = series[rows[0].p.kind];
        const section = document.createElement('details');
        section.open = title===activeSeries;
        section.ontoggle = () => {if (section.open && section.isConnected) activeSeries = title;};
        section.className='card journal-series';
        section.innerHTML = `<summary>${title}<small>${rows.length}</small></summary><div class="grid-2"><table>
          <thead><tr><th>${horizontal}</th><th>${vertical}</th><th></th><th></th></tr></thead>
          <tbody>${rows.map(({x,y,p})=>`<tr><td>${number(x)}</td><td>${number(y)}</td>
            <td><button class="btn">${p.kind==='orbit'?p.phase+'% круга':'К опыту'} →</button></td>
            <td><button aria-label="Удалить этот замер">×</button></td></tr>`).join('')}</tbody></table>
          ${graph(rows,horizontal,vertical)||'<p class="dim">Измени условия и запиши ещё один замер для графика.</p>'}</div>`;
        section.querySelectorAll('tbody tr').forEach((tr,i)=>{
          const [load,drop] = tr.querySelectorAll('button');
          load.onclick = () => restore(w,rows[i].p);
          drop.onclick = () => {w.points.splice(w.points.indexOf(rows[i].p),1);persist();render();};
        });
        body.append(section);
      }
    }
    root.addEventListener('activate',render);
  }
  window.SpaceLabJournal = {usePlanet,save,has,remove,record,refreshButtons,storageNote,open,factors,factorLabel,
    setup(callback) {
      restore = callback;
      document.getElementById('save-planet').onclick = () => {save();open();};
    }
  };
  window.SpaceLabModules = window.SpaceLabModules || {};
  window.SpaceLabModules.journal = {mount};
})();
