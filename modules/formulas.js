(function () {
  'use strict';
  const C = window.SpaceLabCore;
  const number = n=>n.toLocaleString('ru-RU',{maximumSignificantDigits:5});
  const units = {
    coast: {
      title:'Как из скорости и времени получить метры?',
      substitution:'Скорость измеряем в метрах в секунду. Умножаем на время в секундах.',
      top:['м','с'], bottom:['с'],
      answer:'м', meaning:'Это единица пути.'
    },
    thrust: {
      title:'Что получится, если разделить ньютоны на килограммы?',
      substitution:'1 Н — сила, которая за 1 с меняет скорость массы 1 кг на 1 м/с, то есть 1 Н = 1 кг · (м/с) / с = 1 кг · м/с². Раздели на кг — килограммы сократятся.',
      top:['кг','м'], bottom:['с','с','кг'],
      answer:'м/с²', meaning:'Это ускорение: на сколько м/с меняется скорость за 1 секунду — (м/с) / с = м/с².'
    },
    gravity: {
      title:'Почему ускорение измеряют в м/с²?',
      substitution:'Запишем G в основных единицах. Из 1 Н = 1 кг · м/с² получаем Н · м²/кг² = м³/(кг · с²). Масса M добавляет кг сверху, а R² даёт м · м снизу.',
      top:['м','м','м','кг'], bottom:['кг','с','с','м','м'],
      answer:'м/с²', meaning:'Это значит «м/с за каждую секунду»: (м/с) / с = м/с². Например, при 2 м/с² скорость падающего камня за секунду вырастет на 2 м/с.'
    },
    density: {
      title:'Почему у плотности внизу куб?',
      substitution:'Массу измеряем в килограммах, объём — в кубических метрах. Один кубометр занимает куб с ребром один метр.',
      top:['кг'], bottom:['м','м','м'],
      answer:'кг/м³', meaning:'Столько килограммов приходится в среднем на один кубометр.'
    },
    speed: {
      title:'Как из ускорения получить скорость?',
      substitution:'Умножаем ускорение в м/с² на время в секундах.',
      top:['м','с'], bottom:['с','с'],
      answer:'м/с', meaning:'Это скорость камня в выбранный момент.'
    },
    distance: {
      title:'Почему путь измеряют в метрах?',
      substitution:'У g внизу стоит с². Множитель t² даёт с² сверху. Число 2 в формуле единиц не имеет.',
      top:['м','с','с'], bottom:['с','с'],
      answer:'м', meaning:'Получили единицу длины.'
    },
    orbit: {
      title:'Как корень даёт единицу скорости?',
      substitution:'Под корнем умножаем ускорение на расстояние. Получаем м · м сверху и с · с снизу.',
      top:['м','м'], bottom:['с','с'],
      answer:'√(м²/с²) = м/с', meaning:'Под корнем квадрат скорости. Корень возвращает скорость.'
    }
  };
  const rules = {
    coast: {
      tokens:['s','=','v','·','t'],
      definitions:{
        s:['Путь',p=>number(p.distance)+' м','При постоянной скорости путь растёт пропорционально времени.'],
        v:['Скорость',p=>number(p.speed)+' м/с','Столько метров зонд проходит за секунду. Если известно время больше нуля, раздели путь на время.'],
        t:['Время',p=>number(p.time)+' с','Промежуток от начала наблюдения. Зонд мог уже двигаться в этот момент.']
      }
    },
    thrust: {
      tokens:['a','=','F','/','m'],
      definitions:{
        a:['Ускорение',p=>number(p.acceleration)+' м/с²','Показывает, как быстро меняется скорость. Если сила равна нулю, скорость сохраняется.'],
        F:['Суммарная сила',p=>number(p.force)+' Н','Здесь вдоль пути действует только двигатель. Выключи его и проследи за скоростью.'],
        m:['Масса зонда',p=>number(p.mass)+' кг','При той же тяге зонд с удвоенной массой разгоняется вдвое медленнее.']
      }
    },
    density: {
      tokens:['ρ','=','M','/','V'],
      definitions:{
        'ρ':['Средняя плотность',p=>number(p.density*C.EARTH_DENSITY_GCM3*1000)+' кг/м³','При той же массе вдвое меньший объём даёт вдвое большую среднюю плотность.'],
        M:['Масса планеты',p=>number(p.mass)+' M⊕','В этом опыте всё вещество остаётся внутри шара.'],
        V:['Объём шара',p=>number(p.volume)+' V⊕','Объём V = 4πR³ / 3. Уменьши радиус вдвое, и объём станет в восемь раз меньше.']
      }
    },
    speed: {
      tokens:['v','=','g','·','t'],
      definitions:{v:['Скорость',p=>number(p.speed)+' м/с','Камень отпустили из покоя. При постоянном ускорении вдвое больше времени даёт вдвое большую скорость.']}
    },
    distance: {
      tokens:['s','=','g','·','t','²','/','2'],
      definitions:{
        s:['Пройденный путь',p=>number(p.distance)+' м','При падении из покоя за двойное время камень проходит вчетверо больший путь.'],
        '²':['Квадрат времени',p=>number(p.time**2)+' с²','Перемножаем время само с собой.'],
        '2':['Почему делим на два?',p=>'Средняя скорость ≈ '+number(p.speed/2)+' м/с','Скорость растёт равномерно от нуля. Средняя скорость равна половине конечной.']
      }
    },
    orbit: {
      tokens:['v','=','√','(','g(r)','·','r',')'],
      definitions:{
        v:['Скорость по кругу',p=>number(p.speed)+' м/с','На круговой орбите скорость по величине постоянна, её направление непрерывно меняется.'],
        '√':['Квадратный корень',p=>'v² ≈ '+number(p.speed**2)+' м²/с²','Для движения по кругу v² = g(r) · r. Берём положительный корень.'],
        'g(r)':['Ускорение на орбите',p=>number(p.acceleration)+' м/с²','Здесь действует тот же закон обратных квадратов, что и на поверхности. Расстояние отсчитываем от центра.'],
        r:['Расстояние до центра',p=>number(p.radius/1000)+' км','К радиусу планеты прибавляем высоту спутника над поверхностью.']
      }
    }
  };
  const common = {
    g:['Ускорение у поверхности',p=>number(p.g)+' м/с²','Показывает, на сколько метров в секунду меняется скорость за секунду.'],
    t:['Время падения',p=>number(p.time)+' с','Передвинь ползунок времени и сравни путь и скорость.'],
    '=':['Равенство',null,'Обе части обозначают одну и ту же величину. При приведении к СИ их единицы должны совпасть.'],
    '·':['Умножение',null,'Перемножаем числовые значения и их единицы.'],
    '/':['Деление',null,'Делим числитель на знаменатель. При том же числителе удвоение знаменателя уменьшает результат вдвое.']
  };

  function buttons(keys,definitions,render) {
    const letter = key=>`<button type="button" data-letter="${key}" aria-label="${definitions[key][0]}">${key==='/' && render?'':key}</button>`;
    return render ? render(letter) : keys.map(k=>definitions[k]?letter(k):k).join('');
  }
  function bindLaw(parent,definitions,explain) {
    const controls = parent.querySelectorAll('button[data-letter]');
    let selected = controls[0].dataset.letter;
    function update() {
      controls.forEach(b=>b.setAttribute('aria-pressed',b.dataset.letter===selected));
      explain(selected,definitions[selected]);
    }
    controls.forEach(b=>b.onclick=()=>{selected=b.dataset.letter;update();});
    return update;
  }

  function bindUnits(root,kind) {
    const spec = units[kind];
    root.classList.add('gravity-more','unit-lab');
    root.innerHTML = `<summary>${spec.title}</summary><p>${spec.substitution}</p>
      <div class="unit-fraction"></div>
      <p role="status"></p>
      <div class="controls-row"><button class="btn unit-hint">Показать пару</button>
      <button class="btn unit-reset">Сначала</button></div>`;
    const fraction = root.querySelector('.unit-fraction');
    const hint = root.querySelector('.unit-hint');
    const status = root.querySelector('[role=status]');
    const reset = root.querySelector('.unit-reset');
    const rows = [spec.top,spec.bottom];
    let picked;
    function start() {
      picked = null;
      fraction.innerHTML = rows.map((row,i)=>`<div>${row.map(unit=>
        `<button aria-pressed="false" aria-label="${unit}, ${i?'в знаменателе':'в числителе'}">${unit}</button>`).join('')}</div>`).join('');
      refresh();
    }
    function pairFor(button) {
      return [...fraction.querySelectorAll('button:enabled')].find(other=>
        other.parentElement!==button.parentElement && button.textContent===other.textContent);
    }
    function refresh() {
      const pair = [...fraction.querySelectorAll('button:enabled')].find(pairFor);
      const anyRemoved = !!fraction.querySelector(':disabled');
      hint.hidden = !pair;
      reset.hidden = !anyRemoved && !picked;
      if (!pair) {
        status.innerHTML = (anyRemoved?'После сокращения осталось ':'Одинаковых единиц сверху и снизу нет. ') +
          '<strong>'+spec.answer+'</strong>. '+spec.meaning;
      } else {
        status.textContent = 'Коснись одинаковой единицы сверху и снизу. Их отношение равно единице.';
      }
      for (const b of fraction.querySelectorAll('button')) {
        b.setAttribute('aria-pressed',b===picked);
        b.classList.remove('suggested');
        if (!pair && !b.disabled) b.disabled=true;
      }
      fraction.classList.toggle('done',!pair);
    }
    fraction.onclick = event=>{
      const button = event.target.closest('button');
      if (!button) return;
      if (!picked || picked.parentElement===button.parentElement) {
        picked = picked===button?null:button;
        refresh();
        if (picked && !pairFor(picked)) status.textContent='У этой единицы нет пары с другой стороны. Выбери другую.';
      } else if (picked.textContent===button.textContent) {
        for (const b of [picked,button]) {
          b.classList.add('cancelled');
          b.disabled=true;
        }
        picked=null;
        refresh();
      } else {
        status.textContent='Эти единицы разные. Ищи такую же, как выделенная.';
      }
    };
    hint.onclick = ()=>{
      picked=null;
      refresh();
      const first = [...fraction.querySelectorAll('button:enabled')].find(pairFor);
      first.classList.add('suggested');
      pairFor(first).classList.add('suggested');
    };
    reset.onclick=start;
    start();
  }

  function bind(root,kind) {
    const rule = rules[kind];
    const defs = {...common,...rule.definitions};
    root.innerHTML = `<div class="formula-line">${buttons(rule.tokens,defs)}</div>
      <div class="symbol-reading" aria-live="polite"></div><details></details>`;
    bindUnits(root.querySelector('details'),kind);
    let values;
    const explain = bindLaw(root.querySelector('.formula-line'),defs,(_, [name,read,description])=>{
      root.querySelector('.symbol-reading').textContent = name+(read?' · '+read(values):'')+'. '+description;
    });
    return data=>{values=data;explain();};
  }
  window.SpaceLabFormulas = {bind,bindLaw,bindUnits,buttons};
})();
