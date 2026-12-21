(function () {
  'use strict';
  const C = window.SpaceLabCore;
  const {fmt, eqSign, frac} = window.SpaceLabUI;
  const factors = window.SpaceLabJournal.factors;
  const symbols = {
    g: ['Ускорение свободного падения', 'Показывает, на сколько м/с растёт скорость падающего тела за 1 секунду — поэтому единица (м/с) / с = м/с². При 1 g⊕ за секунду падения без воздуха скорость вырастает примерно на 9,81 м/с.'],
    G: ['Гравитационная постоянная', 'Одна и та же для всех тел в нашей Вселенной. Её единица Н·м²/кг² — «переводчик» килограммов и метров в ньютоны: два шара по 1 кг на расстоянии 1 м притягиваются с силой 6,674×10⁻¹¹ Н. В конструкторе можно вообразить Вселенную с другой G.'],
    M: ['Масса планеты', 'При том же радиусе удвоение массы удваивает притяжение. Массу измеряют в килограммах. Здесь удобно считать в массах Земли.'],
    R: ['Радиус планеты', 'Расстояние от центра до поверхности. В СИ его измеряют в метрах. Для спутника выше поверхности нужно прибавить высоту к радиусу.'],
    '²': ['Квадрат радиуса', 'Два одинаковых множителя R × R. Удвоив радиус, получаем в знаменателе 2 × 2 = 4 прежних квадрата радиуса.'],
    '·': ['Умножение', 'Для одной и той же G произведение G · M растёт во столько же раз, во сколько растёт масса.'],
    '/': ['Деление', 'Дробная черта делит всё произведение сверху на квадрат расстояния снизу. Если делитель вырос вчетверо, частное уменьшится вчетверо при том же числителе.'],
    '=': ['Равенство', 'Слева и справа одна и та же величина. Умножь обе части на R², и справа сокращается знаменатель.']
  };
  const paths = {
    g: [
      [`<span class="math"><i>F</i> = ${frac('<i>GMm</i>', '<i>R</i><sup>2</sup>')}</span>`,'По закону Ньютона планета массы M притягивает камешек массы m с силой F. На поверхности расстояние до центра равно R.'],
      [`<span class="math"><i>mg</i> = ${frac('<i>GMm</i>', '<i>R</i><sup>2</sup>')}</span>`,'Когда действует только притяжение, по второму закону Ньютона F = mg. Подставим это вместо F.'],
      [`<span class="math"><i>g</i> = ${frac('<i>GM</i>', '<i>R</i><sup>2</sup>')}</span>`,'Делим обе части на массу камешка m — она сокращается. Без воздуха тяжёлый и лёгкий камешки падают с одинаковым ускорением.']
    ],
    M: [
      [`<span class="math"><i>g</i> = ${frac('<i>GM</i>', '<i>R</i><sup>2</sup>')}</span>`,'Известны ускорение у поверхности и радиус. Как узнать массу?'],
      ['<span class="math"><i>gR</i><sup>2</sup> = <i>GM</i></span>','Умножаем обе части на R², чтобы убрать деление справа.'],
      [`<span class="math"><i>M</i> = ${frac('<i>gR</i><sup>2</sup>', '<i>G</i>')}</span>`,'Делим обе части на G. Справа остаётся M. Поменяем части равенства местами.']
    ],
    R: [
      [`<span class="math"><i>g</i> = ${frac('<i>GM</i>', '<i>R</i><sup>2</sup>')}</span>`,'Известны масса и ускорение. Нужно найти радиус.'],
      ['<span class="math"><i>gR</i><sup>2</sup> = <i>GM</i></span>','Умножаем обе части на R². Теперь радиус вне знаменателя.'],
      [`<span class="math"><i>R</i><sup>2</sup> = ${frac('<i>GM</i>', '<i>g</i>')}</span>`,'Делим обе части на g. Получили квадрат радиуса.'],
      [`<span class="math"><i>R</i> = √(${frac('<i>GM</i>', '<i>g</i>')})</span>`,'Какое число при умножении на себя даёт R²? Берём положительный корень, ведь радиус — длина.']
    ]
  };

  function diagram() {
    // An equal set of directions on both spheres. Dots are guides, not particles.
    let grid = '';
    for (let j=-3; j<=3; j++) {
      const lat=j*Math.PI/8, radius=100*Math.cos(lat), y=100*Math.sin(lat);
      grid+='<path d="M'+(-radius)+' '+y+'h'+(2*radius)+'"/>';
      for (let i=-4;i<=4;i++) {
        grid+='<circle cx="'+radius*Math.sin(i*Math.PI/9)+'" cy="'+y+'" r="1.35" fill="#b1f4ff"/>';
      }
    }
    for(let i=1;i<=4;i++) grid+='<ellipse rx="'+100*Math.sin(i*Math.PI/9)+'" ry="100"/>';
    return `<svg class="field" viewBox="0 0 420 262" role="img" aria-label="Размер сферы и расположение меток при изменении радиуса">
      <defs>
        <radialGradient id="sea" cx=".27" cy=".22" r=".81">
          <stop stop-color="#499dca"/><stop offset=".48" stop-color="#255691"/><stop offset="1" stop-color="#101534"/>
        </radialGradient>
        <g id="sphere-grid">
          <circle r="100" fill="url(#sea)" stroke="#95dfff"/>
          <g fill="none" stroke="#a1e6ff" stroke-opacity=".35" stroke-width=".75">${grid}</g>
          <path d="M0 0H100" stroke="white" stroke-width="1.4"/>
          <circle r="3" fill="white"/><circle cx="100" r="3" fill="white"/>
        </g>
      </defs>
      <g transform="translate(103 113)">
        <g id="field-before"><use href="#sphere-grid"/><circle r="100" fill="none" stroke="#ffda99" stroke-width="2" stroke-dasharray="5 4"/></g>
      </g>
      <g transform="translate(317 113)">
        <g id="field-ball"><use href="#sphere-grid"/></g>
      </g>
      <g text-anchor="middle" font-size="16" font-weight="500">
        <text x="103" y="244" fill="#ffda99" id="original-g"></text>
        <text x="317" y="244" fill="#9ae4ff" id="changed-g"></text>
      </g>
    </svg>`;
  }

  function show(root, base) {
    if (!base) return;
    if (root.planet === base) return root.refreshNotes();
    const get=id=>root.querySelector('#'+id);
    const formulas = window.SpaceLabFormulas;
    const law = formulas.buttons([],symbols,letter=>
      `${letter('g')}${letter('=')}<span class="fraction"><span class="num">${letter('G')}${letter('·')}${letter('M')}</span>
       ${letter('/')}<span class="den">${letter('R')}${letter('²')}</span></span>`);
    root.innerHTML=`
      <div class="row gravity-heading">
        <h1>От чего зависит притяжение?</h1>
        <button class="btn" id="back-radius" hidden>← К моему радиусу</button>
        <button class="btn" id="back-world">← В конструктор</button>
      </div>
      <div class="grid-2 gravity-grid">
        <section class="gravity-view">
          <div class="row"><strong class="experiment-name"></strong><span>G × ${fmt(base.k)}</span></div>
          ${diagram()}
          <div class="field-key">Обе сферы в одном масштабе</div>
          <div class="grav-values" aria-live="polite"></div>
        </section>
        <section class="card experiment">
          <h2>Что изменим?</h2>
          <div class="segmented" id="vary">
            <button data-axis="R">Радиус</button><button data-axis="M">Масса</button><button data-axis="MR">Масса и радиус</button>
          </div>
          <div class="row"><span id="held"></span><button id="restore">Сначала</button></div>
          <details id="guess"><summary>Что будет при удвоении?</summary>
            <p id="question"></p>
            <div id="answers"></div>
            <p id="verdict" role="status"></p>
            <details class="gravity-more" id="patch-hint" hidden>
              <summary>Подсказка на рисунке</summary>
              <p>Участок сетки на сфере стал вдвое шире и вдвое выше. Сколько прежних участков поместится на нём?</p>
              <svg viewBox="0 0 260 106" role="img" aria-label="Одна клетка до растяжения. После растяжения два ряда по две такие клетки.">
                <path d="M30 33h40v40H30Z" fill="#ffda9933" stroke="#ffda99" stroke-width="2"/>
                <path d="M90 53h36m-8-8 8 8-8 8" fill="none" stroke="currentColor" stroke-width="2"/>
                <path d="M150 13h80v80h-80Z" fill="#9ae4ff22" stroke="#9ae4ff" stroke-width="2"/>
                <path d="M190 13v80M150 53h80" stroke="#9ae4ff" stroke-dasharray="4 3"/>
              </svg>
              <p>Масса та же. Во сколько раз больше стала площадь, во столько же раз слабее стало притяжение. Оставишь свой прогноз или выберешь другой?</p>
            </details>
            <button class="btn btn-primary" id="test-guess" hidden>Проверить в опыте</button>
            <button class="btn" id="repeat-guess" hidden>Сделать новый прогноз</button>
          </details>
          <div id="factors">${factors.map(v=>`<button data-factor="${v}">×${fmt(v)}</button>`).join('')}</div>
          <div id="relation" aria-live="polite"></div>
          <button class="btn btn-primary" id="keep-sample"></button>
        </section>
      </div>
      <details class="gravity-more" id="gravity-notes"></details>
      <details class="gravity-more" id="geometry">
        <summary>Почему в законе появляется квадрат?</summary>
        <p>Площадь сферы S = 4πR². Если увеличить радиус вдвое, каждый участок сетки растянется в двух направлениях. Его площадь вырастет в 2 × 2 = 4 раза.</p>
        <p>На рисунке число меток сохраняется. На единицу площади их станет вчетверо меньше. По закону Ньютона во столько же раз уменьшится g при той же массе. Метки обозначают одни и те же направления от центра. Сетка помогает представить зависимость, а закон проверяют наблюдениями и опытами.</p>
        <p>Закон обратных квадратов связывает ускорение с расстоянием до центра. Можно увеличить саму планету при той же массе или поднять спутник над ней. Сравни эти два опыта.</p>
        <div class="controls-row">
          <button class="btn" id="double-radius">Удвоить исходный радиус</button>
          <button class="btn" id="orbit-double">Поднять спутник до 2R от центра</button>
        </div>
      </details>
      <div class="grid-2 gravity-grid">
        <section class="card">
          <h2>Что означает каждый знак?</h2>
          <div class="live-law">${law}</div>
          <div id="definition" aria-live="polite"></div>
          <button class="jump-chip" id="symbol-link"></button>
          <details id="gravity-units"></details>
        </section>
        <section class="card">
          <h2>Как получить формулу?</h2>
          <div id="solve" class="segmented"><button data-target="g">Найти g</button><button data-target="M">Найти M</button><button data-target="R">Найти R</button></div>
          <div id="derivation" aria-live="polite"></div>
          <div class="row"><button class="btn" id="previous">Назад</button><span id="position"></span><button class="btn btn-primary" id="next">Дальше</button></div>
          <button class="jump-chip" id="gravity-math">Разобрать √ на этих числах →</button>
        </section>
      </div>
      <details class="gravity-more" id="same-gravity">
        <summary>Можно ли сохранить тяжесть на более массивной планете?</summary>
        <p>Возьми исходную планету из конструктора. Массу увеличим в 9 раз. Каким сделать радиус, чтобы ускорение у поверхности осталось прежним?</p>
        <div class="controls-row">${[1, 2, 3, 9].map(n=>`<button class="btn" data-trial="${n}">R × ${n}</button>`).join('')}</div>
        <div id="trial-result" role="status"></div>
        <details class="gravity-more"><summary>Разобрать решение</summary>
          <p>Чтобы множитель 9 в числителе сократился, в знаменателе тоже нужна девятка. Значит, радиус должен вырасти в √9 = 3 раза.</p>
        </details>
      </details>
      <div class="controls-row">
        <button class="btn" id="open-fall">Падение камня →</button>
        <button class="btn" id="open-orbit">Круговая орбита →</button>
      </div>
      <p class="dim law-scope">Считаем у поверхности сферически симметричной планеты без вращения. Модель показывает, как связаны масса, радиус и ускорение. Возможность существования такого мира здесь не проверяется. Числа округлены. Изменения остаются в опыте.</p>`;
    let axis='R', factor=1, target='g', step=0, values;
    const updateNotes = window.SpaceLabGravityNotes.bind(get('gravity-notes'), base, factors, selectFactor);
    root.refreshNotes = () => updateNotes(axis,factor);
    const motion = window.SpaceLabMotion;
    get('open-fall').onclick = () => motion.open('fall');
    get('open-orbit').onclick = () => motion.open('orbit');
    root.recall = point => {
      setAxis(point.axis);
      selectFactor(point.factor);
      if (point.kind==='fall' || point.kind==='orbit') {
        motion.recall(point);
      } else {
        get('gravity-notes').open = true;
        get('gravity-notes').querySelector('summary').focus();
        get('gravity-notes').scrollIntoView({block:'nearest'});
      }
    };
    function press(group,key,value) {
      root.querySelectorAll(group+' button').forEach(b=>b.setAttribute('aria-pressed',b.dataset[key]===String(value)));
    }
    formulas.bindUnits(get('gravity-units'),'gravity');
    const explain = formulas.bindLaw(root.querySelector('.live-law'),symbols,(symbol,definition)=>{
      const r = fmt(values.radius,4);
      const m = fmt(values.mass,4);
      const multiplier = fmt(base.k);
      const r2Val = values.radius ** 2;
      const kmVal = base.k * values.mass;
      const readings={
        g:fmt(values.gravity,3)+' g⊕ ≈ '+fmt(values.gravity*C.EARTH_G_SI,3)+' м/с²',
        G:(base.k===1?'':fmt(base.k)+' × ')+'6,674 × 10⁻¹¹ Н·м²/кг²',
        M:fmt(values.mass,4)+' M⊕', R:fmt(values.radius,3)+' R⊕ ≈ '+fmtIntKm(values.radius),
        '²':r+' × '+r+' '+eqSign(r2Val,4)+' '+fmt(r2Val,4)+' R⊕²',
        '·':base.k===1
          ? 'В земных единицах при обычной G множитель равен 1, поэтому числитель равен массе '+m+' M⊕'
          : 'В земных единицах при G × '+multiplier+' получаем '+multiplier+' × '+m+' '+eqSign(kmVal,4)+' '+fmt(kmVal,4),
        '/':'В земных единицах '+fmt(kmVal,4)+' / '+fmt(r2Val,4)+' '+eqSign(values.gravity,4)+' '+fmt(values.gravity,4)+' g⊕',
        '=':'g · R² = G · M'
      };
      const links = {
        g:['gravity-motion','Проследить падение камня'],
        M:['gravity-motion','Сравнить массу и вес камня'],
        G:['cavendish','Как измерили G?'],
        R:['gravity-motion','Сравнить радиус и высоту орбиты'],
        '²':['geometry','Увидеть квадрат на сфере'],
        '·':['gravity-notes','Открыть замеры'],
        '/':['gravity-notes','Открыть замеры'],
        '=':['solve','Преобразовать формулу']
      };
      const [id,caption] = links[symbol];
      get('symbol-link').textContent = caption+' →';
      get('symbol-link').onclick = () => {
        if (id==='gravity-motion') return motion.open(symbol==='R'?'orbit':'fall',symbol==='M');
        const destination = document.getElementById(id);
        if (destination.tagName === 'DETAILS') destination.open = true;
        if (symbol === '=') {target='R';step=1;derive();}
        destination.scrollIntoView({block:'center'});
        destination.querySelector('summary,button,input')?.focus({preventScroll:true});
      };
      get('definition').innerHTML=`<strong>${definition[0]}</strong><div>${readings[symbol]}</div><p>${definition[1]}</p>`;
    });
    function fmtIntKm(r) {return window.SpaceLabUI.fmtInt(r*C.EARTH_RADIUS_KM)+' км';}
    function derive() {
      const path=paths[target], last=step===path.length-1;
      press('#solve','target',target);
      const m=fmt(values.mass,4), r=fmt(values.radius,4), g=fmt(values.gravity,4), k=fmt(base.k);
      const scaled = base.k !== 1;
      const top = scaled ? `${k} × ${m}` : m;
      const result={
        g:`<span class="math"><i>g</i> = ${frac(top, r + '<sup>2</sup>')} ${eqSign(values.gravity,4)} ${g} g⊕</span>`,
        M:`<span class="math"><i>M</i> = ${scaled ? frac(`${g} × ${r}<sup>2</sup>`, k) : `${g} × ${r}<sup>2</sup>`} ${eqSign(values.mass,4)} ${m} M⊕</span>`,
        R:`<span class="math"><i>R</i> = √(${frac(top, g)}) ${eqSign(values.radius,4)} ${r} R⊕</span>`
      };
      const caption = scaled ? `В земных единицах при G × ${k}` : 'В земных единицах (G сокращается)';
      get('derivation').innerHTML=`<strong>${path[step][0]}</strong><p>${path[step][1]}</p>`+
        (last?`<div class="numeric">${caption}<br>${result[target]}</div>`:'');
      get('position').textContent=(step+1)+' из '+path.length;
      get('previous').disabled=step===0;
      get('next').textContent=last?'С начала':'Дальше';
    }
    function render() {
      const radial=axis==='R';
      const both = axis === 'MR';
      values=C.gravitySample(base,axis,factor);
      root.closest('.panel').mathPlanet={...base,...values,cube:false};
      press('#vary','axis',axis);
      press('#factors','factor',factor);
      get('held').textContent = both ? 'Один множитель для M и R'
        : radial ? 'Масса неизменна' : 'Радиус неизменен';
      const size=axis==='M'?1:factor;
      const scale=.94/Math.max(1,size);
      get('field-before').style.transform='scale('+scale+')';
      get('field-ball').style.transform='scale('+scale*size+')';
      get('original-g').textContent='Было · '+fmt(base.gravity,3)+' g⊕';
      get('changed-g').textContent='Стало · '+fmt(values.gravity,3)+' g⊕';
      root.querySelector('.grav-values').innerHTML=[
        ['Масса',fmt(values.mass,4)+' M⊕'],['Радиус',fmt(values.radius,3)+' R⊕'],['Ускорение',fmt(values.gravity,3)+' g⊕']
      ].map(([key,val])=>`<div>${key}<strong>${val}</strong></div>`).join('');
      const change=values.gravityFactor;
      const area=values.areaFactor;
      const times=n=>fmt(n)+(n>=5 && Number.isInteger(n)?' раз':' раза');
      if (both) {
        get('relation').innerHTML = factor === 1
          ? 'При удвоении радиуса тяжесть всегда уменьшается вчетверо? Проверь, что будет, если удвоить ещё и массу.'
          : `<strong>Тяжесть ×${fmt(change,4)}</strong>Масса ×${fmt(factor)}, квадрат радиуса ×${fmt(area)}. Множитель для g равен ${fmt(factor)} / ${fmt(area)} ${eqSign(change,4)} ${fmt(change,4)}.`;
      } else get('relation').innerHTML=factor===1?
        `Множитель ×2 удвоит ${radial?'радиус':'массу'}. Как изменится ускорение g у поверхности?`:
        `<strong>Ускорение ${change>1?'выросло':'уменьшилось'} в ${times(change>1?change:1/change)}</strong>
        ${radial?'Площадь поверхности '+(area>1?'выросла':'уменьшилась')+' в '+times(area>1?area:1/area)+'. Делим исходное g на '+fmt(factor)+'².':'При том же радиусе умножаем исходное g на '+fmt(factor)+'.'}`;
      updateNotes(axis, factor);
      motion.setPlanet(values,axis,factor);
      explain();
      derive();
    }
    let firstGuess, prediction;
    function resetPrediction() {
      firstGuess=prediction=null;
      get('patch-hint').open=false;
      get('verdict').textContent='';
      get('patch-hint').hidden=get('test-guess').hidden=get('repeat-guess').hidden=true;
      get('answers').hidden=false;
      get('question').textContent = axis==='MR'
        ? 'Удвоим и массу, и радиус. Как изменится тяжесть относительно исходной?'
        : axis==='R' ? 'Удвоим радиус, сохраним массу. Какой будет тяжесть по сравнению с исходной?'
        : 'Удвоим массу, сохраним радиус. Какой будет тяжесть по сравнению с исходной?';
      get('answers').innerHTML=[.25,.5,1,2,4].map(v=>`<button data-guess="${v}">×${fmt(v)}</button>`).join('');
    }
    function setAxis(key) {
      axis=key;
      factor=1;
      resetPrediction();
      render();
    }
    root.predictRadius = () => {
      setAxis('R');
      get('guess').open=true;
      get('guess').after(get('back-radius'));
      get('guess').querySelector('summary').focus();
      get('guess').scrollIntoView({block:'center'});
    };
    get('guess').querySelector('summary').onclick=()=>{
      if(!get('guess').open && factor!==1 && prediction===null) setAxis(axis);
    };
    function predictionText() {
      return firstGuess===prediction ? 'Твой прогноз ×'+fmt(prediction)+'.'
        : 'Сначала ×'+fmt(firstGuess)+', теперь ×'+fmt(prediction)+'.';
    }
    get('answers').onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      prediction=Number(b.dataset.guess);
      firstGuess ??= prediction;
      press('#answers','guess',prediction);
      get('verdict').textContent=predictionText();
      get('patch-hint').hidden=axis!=='R';
      get('test-guess').hidden=false;
    };
    get('test-guess').onclick=()=>{
      factor=2;
      render();
      get('patch-hint').hidden=get('test-guess').hidden=get('answers').hidden=true;
      const change=values.gravityFactor;
      get('verdict').textContent=predictionText()+' В опыте ×'+fmt(change)+'. '+
        fmt(base.gravity,3)+' g⊕ × '+fmt(change)+' '+eqSign(values.gravity,3)+' '+fmt(values.gravity,3)+' g⊕. '+
        (axis==='MR'?'Масса даёт множитель 2, квадрат радиуса даёт делитель 4. Получаем 2 / 4.':
        axis==='R'?'Радиус удвоился, площадь выросла вчетверо (2 × 2). Осталась четверть прежней тяжести.':'При том же радиусе тяжесть удвоилась.');
      get('repeat-guess').hidden=false;
      get('repeat-guess').focus({preventScroll:true});
      get('verdict').scrollIntoView({block:'nearest'});
    };
    get('repeat-guess').onclick=()=>{
      setAxis(axis);
      get('answers').querySelector('button').focus();
    };
    get('vary').querySelectorAll('button').forEach(b=>b.onclick=()=>setAxis(b.dataset.axis));
    get('restore').onclick=()=>setAxis(axis);
    function selectFactor(next) {
      get('guess').open=false;
      resetPrediction();
      factor=next;
      render();
    }
    get('factors').querySelectorAll('button').forEach(b=>b.onclick=()=>selectFactor(Number(b.dataset.factor)));
    root.querySelectorAll('[data-trial]').forEach(button=>button.onclick=()=>{
      const radius = Number(button.dataset.trial);
      const trial = C.gravityExperiment(base,9,radius);
      press('#same-gravity','trial',radius);
      get('trial-result').innerHTML = `<strong>Было ${fmt(base.gravity,4)} g⊕ · стало ${fmt(trial.gravity,4)} g⊕</strong>
        <p>Масса ×9, квадрат радиуса ×${radius**2}. Ускорение изменилось в отношении 9 / ${radius**2}.
        ${trial.gravityFactor===1?'Множители сократились. Цель достигнута!':trial.gravityFactor>1?'Тяжесть выросла. Как изменить радиус, чтобы ослабить притяжение?':'Тяжесть уменьшилась. Как изменить радиус, чтобы усилить притяжение?'}</p>`;
    });
    get('orbit-double').onclick=()=>{
      selectFactor(1);
      motion.recall({kind:'orbit',radius:200,phase:0});
    };
    get('double-radius').onclick=()=>{
      get('guess').open=false;setAxis('R');factor=2;render();
      if (!get('back-radius').hidden) get('back-world').before(get('back-radius'));
      root.scrollIntoView();
    };
    root.querySelectorAll('[data-target]').forEach(b=>b.onclick=()=>{target=b.dataset.target;step=0;derive();});
    get('next').onclick=()=>{step=(step+1)%paths[target].length;derive();};
    get('previous').onclick=()=>{step--;derive();};
    get('back-world').onclick=()=>window.SpaceLabUI.navigateTo('planet','pw-workbench');
    setAxis('R');
    get('gravity-math').onclick=()=>window.SpaceLabUI.navigateTo('math','mt-roots');
    root.planet=base;
  }
  window.SpaceLabGravity={show};
})();
