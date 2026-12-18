(function () {
  'use strict';
  const fmt = n => n.toLocaleString('ru-RU',{maximumSignificantDigits:5});

  function lesson({mass, radius, k}, cube) {
    const power = cube ? 'R³' : 'R²';
    const field = cube ? 'ρ' : 'g';
    const top = cube || k === 1 ? 'M' : 'k · M';
    const numerator = cube ? mass : k * mass;
    const value = numerator / radius ** (cube ? 3 : 2);
    const given = top === 'M' ? fmt(mass) : fmt(k)+' · '+fmt(mass);
    const ratio = numerator / value;
    const root = cube ? '∛' : '√';
    const result = cube ? Math.cbrt(ratio) : Math.sqrt(ratio);
    const formulas = [
      [field+' = '+top+' / '+power, fmt(value)+' ≈ '+given+' / '+power],
      [field+' · '+power+' = '+top, fmt(value)+' · '+power+' ≈ '+fmt(numerator)],
      [power+' = '+top+' / '+field, power+' ≈ '+fmt(numerator)+' / '+fmt(value)+' ≈ '+fmt(ratio)],
      ['R = '+root+'('+top+' / '+field+')', 'R ≈ '+root+'('+fmt(ratio)+') ≈ '+fmt(result)+' R⊕']
    ];
    const steps = [
      ['Как убрать знаменатель?', 'Умножить на '+power, 'Разделить на '+power,
       'Деление добавит ещё один делитель. Какое действие отменяет деление?',
       'Умножаем обе части на '+power+'. Справа этот множитель сокращается со знаменателем.'],
      ['Как оставить '+power+' без множителя '+field+'?', 'Разделить на '+field, 'Вычесть '+field,
       field+' умножает '+power+'. Вычитание отменяет сложение.',
       'Делим обе части на '+field+'. Слева остаётся только '+power+'.'],
      ['Как получить положительный радиус?', 'Извлечь '+root, 'Извлечь '+(cube?'√':'∛'),
       cube?'Квадратный корень отменяет вторую степень. Здесь три множителя R.':'Кубический корень отменяет третью степень. Здесь два множителя R.',
       cube?'Кубический корень возвращает длину ребра по объёму куба.':'Берём положительный корень, потому что радиус больше нуля.']
    ];
    return {formulas,steps,field,value,check:fmt(numerator)+' / ('+fmt(result)+')'+power.slice(1)+' ≈ '+fmt(value)};
  }

  function bind(container) {
    const get = id => container.querySelector('#'+id);
    const host = get('planet-algebra');
    let planet, cube, step;
    host.innerHTML = `
      <strong id="math-source"></strong>
      <div class="segmented" role="group" aria-label="По каким данным найти радиус">
        <button id="use-g">По тяжести g</button><button id="use-rho">По плотности ρ</button>
      </div>
      <div id="givens"></div>
      <div id="math-equation" tabindex="-1"></div>
      <div id="operations"><button class="btn"></button><button class="btn"></button></div>
      <p id="math-feedback" role="status"></p>
      <div class="row"><button class="btn" id="math-prev">Назад</button><button class="btn" id="math-show"></button></div>
      <p class="dim" id="math-units"></p>`;
    const choices = [...get('operations').children];
    function render(focus) {
      const {formulas,steps,field,value,check} = lesson(planet,cube);
      const scaled = !cube && planet.k !== 1;
      get('model-sq').hidden = cube;
      get('model-cube').hidden = !cube;
      get('use-g').setAttribute('aria-pressed',!cube);
      get('use-rho').setAttribute('aria-pressed',cube);
      get('givens').textContent = 'M = '+fmt(planet.mass)+' M⊕  ·  '+field+' ≈ '+fmt(value)+' '+field+'⊕'+(scaled?'  ·  k = '+fmt(planet.k):'');
      get('math-units').textContent = 'Знак ⊕ обозначает Землю. Каждую величину делим на соответствующую земную. На экране числа округлены.'+
        (scaled?' Здесь k показывает, во сколько раз изменили постоянную G.':'')+
        (planet.si&&!cube?' При пересчёте из СИ g может немного отличаться из-за округления земных констант.':'');
      const done = step === 3;
      get('math-equation').innerHTML = `<div class="dim">${done?'Радиус найден':'Шаг '+(step+1)+' из 3'}</div>
        <strong>${formulas[step][0]}</strong><div>${formulas[step][1]}</div>
        <p>${step ? steps[step-1][4] : 'Чтобы равенство сохранилось, выполняй одно и то же действие с обеих сторон.'}</p>
        <b>${done?'Проверка подстановкой':steps[step][0]}</b>`;
      get('operations').hidden = done;
      get('math-feedback').textContent = done ? field+' ≈ '+check+' '+field+'⊕' : '';
      if (!done) choices.forEach((button,i)=>{
        const correct = i === step%2;
        button.textContent = steps[step][correct?1:2];
        button.onclick = () => {
          if (correct) advance();
          else get('math-feedback').textContent = steps[step][3];
        };
      });
      get('math-prev').disabled = !step;
      get('math-show').textContent = done?'Начать заново':'Показать шаг';
      if (focus) get('math-equation').focus({preventScroll:true});
    }
    function advance() {
      step = (step+1)%4;
      render(true);
    }
    function start(useCube) {
      cube = useCube;
      step = 0;
      render(false);
    }
    get('math-show').onclick = advance;
    get('math-prev').onclick = () => {step--;render(true);};
    get('use-g').onclick = () => {if (cube) start(false);};
    get('use-rho').onclick = () => {if (!cube) start(true);};
    get('mt-roots').addEventListener('activate',()=>{
      const active = document.querySelector('#mod-planet .panel.active');
      const source = active.mathPlanet ? active : document.getElementById('pw-workbench');
      if (planet === source.mathPlanet) return;
      planet = source.mathPlanet;
      get('math-source').textContent = ['pw-challenges','pw-workbench'].includes(source.id) ? planet.name : 'Опыт · '+document.getElementById('tab-'+source.id).textContent;
      get('math-back').textContent = '← '+document.getElementById('tab-'+source.id).textContent;
      get('math-back').onclick = () => {
        window.SpaceLabUI.navigateTo('planet',source.id);
        source.querySelector('.challenge-card:not([hidden]) input')?.focus();
      };
      start(planet.cube);
    });
  }
  window.SpaceLabPlanetMath = {bind};
})();
