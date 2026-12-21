(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.SpaceLabCore = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const EARTH_RADIUS_KM = 6371;
  const EARTH_RADIUS_M = 6371000;
  const EARTH_MASS_KG = 5.97e24;
  const EARTH_G_SI = 9.81;
  const EARTH_DENSITY_GCM3 = 5.51;
  const G_SI = 6.674e-11;
  const C_SI = 299792458;

  const BODIES = [
    { id: 'moon', name: 'Луна', massEarth: 0.0123, m0: 7.35, k: 22, g: 1.62, realKm: 1737, comp: 'rock', cmp: 'песчинка (~0,11 мм)' },
    { id: 'mars', name: 'Марс', massEarth: 0.107, m0: 6.42, k: 23, g: 3.72, realKm: 3390, comp: 'rock', cmp: 'маковое зёрнышко (~0,95 мм)' },
    { id: 'earth', name: 'Земля', massEarth: 1.0, m0: 5.97, k: 24, g: 9.81, realKm: 6371, comp: 'rock', cmp: 'вишня (~8,9 мм)' },
    { id: 'neptune', name: 'Нептун', massEarth: 17.1, m0: 1.02, k: 26, g: 11.15, realKm: 24622, comp: 'ice', cmp: 'теннисный мяч (~15 см)' },
    { id: 'saturn', name: 'Сатурн', massEarth: 95.2, m0: 5.68, k: 26, g: 10.44, realKm: 58232, comp: 'gas', cmp: 'большой чемодан (~84 см)' },
    { id: 'jupiter', name: 'Юпитер', massEarth: 318.0, m0: 1.90, k: 27, g: 24.79, realKm: 69911, comp: 'gas', cmp: 'легковой автомобиль (~2,8 м)' },
    { id: 'sun', name: 'Солнце', massEarth: 333000, m0: 1.99, k: 30, g: 274.0, realKm: 696340, comp: 'gas', cmp: 'небольшой городок (~2,95 км)' }
  ];

  const COMP_META = {
    iron: { name: 'Железо', rho0: 1.45, color: '#fbbf24', badge: 'badge-amber' },
    rock: { name: 'Камень / Земля', rho0: 1.00, color: '#34d399', badge: 'badge-green' },
    ice:  { name: 'Лёд / вода', rho0: 0.35, color: '#38bdf8', badge: 'badge-cyan' },
    gas:  { name: 'Газ H/He', rho0: 0.24, color: '#a78bfa', badge: 'badge-violet' }
  };

  const GAS_TABLE = [
    [10, 3.6], [17, 4.1], [30, 5.4], [95, 9.2], [200, 10.8],
    [318, 11.0], [636, 11.3], [1000, 11.2], [2000, 10.7], [5000, 9.9], [10000, 9.2]
  ];

  function clamp(val, min, max) {
    if (!Number.isFinite(val)) return min;
    return Math.min(max, Math.max(min, val));
  }

  function toSci(val) {
    if (!Number.isFinite(val) || val <= 0) return { m: 0, exp: 0 };
    let exp = Math.floor(Math.log10(val));
    let m = val / Math.pow(10, exp);
    if (m >= 10 - 1e-12) { m /= 10; exp += 1; }
    if (m < 1) { m *= 10; exp -= 1; }
    return { m, exp };
  }

  function toEvenSci(val) {
    if (!Number.isFinite(val) || val <= 0) return { m: 0, exp: 0 };
    let exp = Math.floor(Math.log10(val));
    if (Math.abs(exp % 2) === 1) exp -= 1;
    let m = val / Math.pow(10, exp);
    while (m >= 100 - 1e-12) { m /= 100; exp += 2; }
    while (m < 1) { m *= 100; exp -= 2; }
    return { m, exp };
  }

  function classifyMaterial(rhoEarth) {
    if (rhoEarth < 0.35) {
      return { cls: 'gas', badge: 'badge-violet', title: 'Газ / газовый гигант', note: 'Очень рыхлый мир (у Юпитера ≈ 0,24 ρ⊕): твёрдой поверхности нет, сплошная атмосфера и сжатый газ.' };
    }
    if (rhoEarth < 0.65) {
      return { cls: 'ice', badge: 'badge-cyan', title: 'Лёд / океанический мир', note: 'Плотность заметно ниже земного камня — много воды, льда или глубокая атмосфера.' };
    }
    if (rhoEarth <= 1.25) {
      return { cls: 'rock', badge: 'badge-green', title: 'Каменная планета (типа Земли/Марса)', note: 'Реалистичная силикатная планета с металлическим ядром.' };
    }
    if (rhoEarth <= 1.75) {
      return { cls: 'iron', badge: 'badge-amber', title: 'Железная планета (типа Меркурия)', note: 'Массивное железное ядро и тонкая каменная оболочка (или сильно сжатый камень суперземли).' };
    }
    return { cls: 'exotic', badge: 'badge-rose', title: 'Сверхплотная экзотика / экстремальное сжатие', note: 'При обычном давлении железо такой плотности не даёт — такое возможно только при огромном гравитационном сжатии недр.' };
  }

  // Newtonian surface gravity relative to the starting sphere (same G).
  function gravityExperiment(base, massFactor, radiusFactor) {
    const areaFactor = radiusFactor ** 2;
    const gravityFactor = massFactor / areaFactor;
    return {
      mass: base.mass * massFactor,
      radius: base.radius * radiusFactor,
      gravity: base.gravity * gravityFactor,
      areaFactor, gravityFactor
    };
  }

  function gravitySample(base, axis, factor) {
    const massFactor = axis === 'R' ? 1 : factor;
    const radiusFactor = axis === 'M' ? 1 : factor;
    return gravityExperiment(base, massFactor, radiusFactor);
  }

  // Straight motion with a constant net force along the initial velocity (SI).
  function straightMotion(initial, force, mass, time) {
    const acceleration = force / mass;
    const speed = initial + acceleration * time;
    const distance = (initial + speed) * time / 2;
    return {initial, force, mass, time, acceleration, speed, distance};
  }

  function probeFlight({initial, force=0, mass=1, time, burn=0}) {
    const thrustTime = Math.min(burn,time);
    const first = straightMotion(initial,force,mass,thrustTime);
    const coasting = burn===0 || (burn<6 && time>=burn);
    return {
      ...first, time,
      force:coasting ? 0 : force,
      acceleration:coasting ? 0 : first.acceleration,
      distance:first.distance + first.speed*(time-thrustTime)
    };
  }

  // A short drop from rest, with the change in height limited to 0.1% of R.
  function freeFall(planet, fraction) {
    const g = planet.gravity * EARTH_G_SI;
    const duration = Math.min(3, Math.sqrt(0.002 * planet.radius * EARTH_RADIUS_M / g));
    const time = duration * fraction;
    return {g, duration, time, speed:g*time, distance:g*time*time/2};
  }

  function circularOrbit(planet, radiusFactor) {
    const radius = planet.radius * EARTH_RADIUS_M * radiusFactor;
    const acceleration = planet.gravity * EARTH_G_SI / radiusFactor ** 2;
    const speed = Math.sqrt(acceleration * radius);
    return {radius, acceleration, speed, period:2*Math.PI*radius/speed};
  }

  // Exact Keplerian horizontal launch from r0 = radiusFactor * R with speed = speedRatio * v1.
  function launchOrbit(planet, radiusFactor, speedRatio) {
    const R = planet.radius * EARTH_RADIUS_M;
    const f = clamp(radiusFactor, 1, 10);
    const circ = circularOrbit(planet, f);
    const v1 = circ.speed;
    const v2 = v1 * Math.SQRT2;
    const v1Surface = Math.sqrt(planet.gravity * EARTH_G_SI * R);
    const v2Surface = v1Surface * Math.SQRT2;
    const rawU = clamp(speedRatio, 0, 2.5);
    const u = Math.abs(rawU - 1) <= 0.005 ? 1
      : Math.abs(rawU - Math.SQRT2) <= 0.006 ? Math.SQRT2 : rawU;
    const speed = u * v1;
    const e = u * u - 1; // signed: <0 inner ellipse, 0 circle, (0,1) outer ellipse, >=1 escape
    const crashU = Math.sqrt(2 / (1 + f));

    let regime, rMin, rMax, thetaMax, period = null, vInf = null;
    if (u < 0.02) {
      regime = 'impact';
      rMin = R;
      rMax = circ.radius;
      thetaMax = 0;
    } else if (u < crashU - 1e-6) {
      regime = 'impact';
      rMin = R;
      rMax = circ.radius;
      thetaMax = Math.acos(clamp((u * u * f - 1) / e, -1, 1));
    } else if (u === 1) {
      regime = 'circle';
      rMin = circ.radius;
      rMax = circ.radius;
      thetaMax = 2 * Math.PI;
      period = circ.period;
    } else if (u < Math.SQRT2) {
      regime = 'ellipse';
      const opposite = circ.radius * (u * u) / (2 - u * u);
      rMin = Math.min(circ.radius, opposite);
      rMax = Math.max(circ.radius, opposite);
      thetaMax = 2 * Math.PI;
      period = circ.period * Math.pow(2 - u * u, -1.5);
    } else {
      regime = 'escape';
      rMin = circ.radius;
      rMax = Infinity;
      const clipRatio = 4.6;
      const cosLim = clamp((u * u / clipRatio - 1) / e, -1, 1);
      thetaMax = Math.acos(cosLim);
      vInf = Math.sqrt(Math.max(0, speed * speed - v2 * v2));
    }

    function pointAt(fraction) {
      const t = clamp(fraction, 0, 1);
      if (u < 0.02) {
        const r = circ.radius - t * (circ.radius - R);
        return {r, x: r, y: 0, vx: -1, vy: 0, theta: 0};
      }
      const theta = t * thetaMax;
      const denom = 1 + e * Math.cos(theta);
      const r = (u * u * circ.radius) / denom;
      const cos = Math.cos(theta), sin = Math.sin(theta);
      const x = r * cos, y = r * sin;
      const dr = (r * r / (u * u * circ.radius)) * e * sin;
      const tx = dr * cos - r * sin, ty = dr * sin + r * cos;
      const norm = Math.hypot(tx, ty) || 1;
      return {r, x, y, vx: tx / norm, vy: ty / norm, theta};
    }

    return {
      ...circ,
      planetRadius: R,
      radiusFactor: f,
      speedRatio: u,
      launchSpeed: speed,
      v1, v2, v1Surface, v2Surface,
      eccentricity: Math.abs(e),
      regime, rMin, rMax, thetaMax, period, vInf,
      pointAt
    };
  }

  function computeFromMassAndGravity(massEarth, gravityEarth, kG = 1) {
    const m = clamp(massEarth, 0.01, 10000);
    const g = clamp(gravityEarth, 0.05, 50);
    const multG = clamp(kG, 0.25, 4.0);
    const ratio = (multG * m) / g;
    const radiusEarth = Math.sqrt(ratio);
    const radiusKm = radiusEarth * EARTH_RADIUS_KM;
    const volumeEarth = Math.pow(radiusEarth, 3);
    const densityEarth = m / volumeEarth;
    const densityGcm3 = densityEarth * EARTH_DENSITY_GCM3;
    return {
      massEarth: m,
      gravityEarth: g,
      kG: multG,
      ratio,
      radiusEarth,
      radiusKm,
      volumeEarth,
      densityEarth,
      densityGcm3,
      centerPressureEarth: (multG * m * m) / Math.pow(radiusEarth, 4),
      material: classifyMaterial(densityEarth)
    };
  }

  function computeFromMassAndDensity(massEarth, densityEarth) {
    const m = clamp(massEarth, 0.01, 10000);
    const rho = clamp(densityEarth, 0.15, 2.0);
    const volumeEarth = m / rho;
    const radiusEarth = Math.cbrt(volumeEarth);
    const radiusKm = radiusEarth * EARTH_RADIUS_KM;
    const gravityEarth = m / (radiusEarth * radiusEarth);
    const densityGcm3 = rho * EARTH_DENSITY_GCM3;
    return {
      massEarth: m,
      densityEarth: rho,
      densityGcm3,
      volumeEarth,
      radiusEarth,
      radiusKm,
      gravityEarth,
      material: classifyMaterial(rho)
    };
  }

  function computeRadiusSI(m0, k, gSi, kG = 1) {
    const mant = clamp(m0, 1, 10);
    const exp = Math.round(clamp(k, 18, 31));
    const g = clamp(gSi, 0.05 * EARTH_G_SI, 50 * EARTH_G_SI);
    const multG = clamp(kG, 0.25, 4.0);
    const massKg = mant * Math.pow(10, exp);
    const effectiveG = G_SI * multG;
    const gm = effectiveG * massKg;
    const r2 = gm / g;
    const radiusM = Math.sqrt(r2);
    return {
      m0: mant,
      k: exp,
      massKg,
      g,
      kG: multG,
      effectiveG,
      gm,
      gmSci: toSci(gm),
      r2,
      r2Sci: toSci(r2),
      r2Even: toEvenSci(r2),
      radiusM,
      radiusSci: toSci(radiusM),
      radiusKm: radiusM / 1000,
      radiusEarth: radiusM / EARTH_RADIUS_M,
      gAtFixedRadius: g * multG
    };
  }

  function computeSchwarzschild(massKg) {
    const m = clamp(massKg, 1e15, 1e35);
    const rgMeters = (2 * G_SI * m) / (C_SI * C_SI);
    return { massKg: m, rgMeters, rgMm: rgMeters * 1000, rgKm: rgMeters / 1000 };
  }

  function compressedRadiusEarth(massEarth, comp) {
    const m = clamp(massEarth, 0.01, 10000);
    if (comp === 'iron') {
      if (m <= 1) return 0.785 * Math.pow(m, 0.295);
      if (m <= 30) return 0.785 * Math.pow(m, 0.255);
      return 0.785 * Math.pow(30, 0.255) * Math.pow(m / 30, 0.21);
    }
    if (comp === 'rock') {
      if (m <= 1) return Math.pow(m, 0.30);
      if (m <= 30) return Math.pow(m, 0.27);
      return Math.pow(30, 0.27) * Math.pow(m / 30, 0.22);
    }
    if (comp === 'ice') {
      if (m <= 1) return 1.26 * Math.pow(m, 0.30);
      if (m <= 30) return 1.26 * Math.pow(m, 0.265);
      return 1.26 * Math.pow(30, 0.265) * Math.pow(m / 30, 0.22);
    }
    const mg = clamp(m, 10, 10000);
    for (let i = 0; i < GAS_TABLE.length - 1; i++) {
      const [m1, r1] = GAS_TABLE[i];
      const [m2, r2] = GAS_TABLE[i + 1];
      if (mg >= m1 && mg <= m2) {
        const t = (Math.log10(mg) - Math.log10(m1)) / (Math.log10(m2) - Math.log10(m1));
        return Math.pow(10, Math.log10(r1) + t * (Math.log10(r2) - Math.log10(r1)));
      }
    }
    return GAS_TABLE[GAS_TABLE.length - 1][1];
  }

  function compressionModelFormula(massEarth, compRaw) {
    const comp = COMP_META[compRaw] ? compRaw : 'rock';
    const m = clamp(massEarth, 0.01, 10000);
    if (comp === 'iron') {
      if (m <= 1) return 'R ≈ 0,785 · M⁰·²⁹⁵';
      if (m <= 30) return 'R ≈ 0,785 · M⁰·²⁵⁵';
      return 'R ≈ 0,785 · 30⁰·²⁵⁵ · (M / 30)⁰·²¹';
    }
    if (comp === 'rock') {
      if (m <= 1) return 'R ≈ M⁰·³⁰';
      if (m <= 30) return 'R ≈ M⁰·²⁷';
      return 'R ≈ 30⁰·²⁷ · (M / 30)⁰·²²';
    }
    if (comp === 'ice') {
      if (m <= 1) return 'R ≈ 1,26 · M⁰·³⁰';
      if (m <= 30) return 'R ≈ 1,26 · M⁰·²⁶⁵';
      return 'R ≈ 1,26 · 30⁰·²⁶⁵ · (M / 30)⁰·²²';
    }
    return 'таблица H/He (10–10 000 M⊕)';
  }

  function compressionExperiment(base, factor) {
    const result = gravityExperiment(base, 1, factor);
    const volume = result.radius ** 3;
    return {...result, factor, volume, volumeRatio: factor ** 3, density: base.mass / volume};
  }

  // Hydrostatic sphere of uniform density, depth measured from the surface.
  function uniformSphere(depth) {
    const r = 1 - clamp(depth, 0, 1);
    return {gravity: r, pressure: 1 - r * r};
  }

  function computeCompression(massEarth, compRaw) {
    const comp = COMP_META[compRaw] ? compRaw : 'rock';
    const meta = COMP_META[comp];
    const m = clamp(massEarth, 0.01, 10000);
    const belowGasThreshold = comp === 'gas' && m < 10;
    const effM = comp === 'gas' ? Math.max(10, m) : m;

    const rNaive = Math.cbrt(effM / meta.rho0);
    const gNaive = effM / (rNaive * rNaive);
    const rComp = compressedRadiusEarth(effM, comp);
    const rhoComp = effM / Math.pow(rComp, 3);
    const gComp = effM / (rComp * rComp);
    const centerPressureEarth = (effM * effM) / Math.pow(rComp, 4);

    return {
      comp,
      meta,
      massEarth: m,
      effectiveMass: effM,
      belowGasThreshold,
      modelFormula: compressionModelFormula(effM, comp),
      rNaive,
      rhoNaive: meta.rho0,
      gNaive,
      rComp,
      rhoComp,
      rhoCompGcm3: rhoComp * EARTH_DENSITY_GCM3,
      gComp,
      centerPressureEarth
    };
  }

  const ROCKET_FUELS = {
    kerosene: { name: 'Керосин / кислород', ve1: 3.05, ve2: 3.40, engTwr: 85 },
    hydrogen: { name: 'Водород / кислород', ve1: 4.25, ve2: 4.55, engTwr: 60 }
  };

  function rocketPlanetProfile(planet, bodyId) {
    if (bodyId === 'moon') {
      return { id: 'moon', name: 'Луна', R_km: 1737, g0: 1.62, rho0: 0, H_km: 1, hSafe: 25, atmLabel: 'Вакуум (без атмосферы)' };
    }
    if (bodyId === 'mars') {
      return { id: 'mars', name: 'Марс', R_km: 3390, g0: 3.72, rho0: 0.02, H_km: 11.1, hSafe: 90, atmLabel: 'Разреженная (≈1,6% земной)' };
    }
    if (bodyId === 'earth') {
      return { id: 'earth', name: 'Земля', R_km: 6371, g0: 9.81, rho0: 1.225, H_km: 8.5, hSafe: 140, atmLabel: 'Плотная (1,23 кг/м³ у поверхности)' };
    }
    if (bodyId === 'jupiter') {
      return { id: 'jupiter', name: 'Юпитер', R_km: 69911, g0: 24.79, rho0: 1.6, H_km: 27, hSafe: 400, atmLabel: 'Глубокая газовая оболочка' };
    }
    const R_km = planet.radius * EARTH_RADIUS_KM;
    const g0 = planet.gravity * EARTH_G_SI;
    const airless = g0 < 2.5;
    const rho0 = airless ? 0 : clamp(planet.gravity, 0.2, 2.5) * 1.225;
    const H_km = airless ? 1 : 8.5 / clamp(planet.gravity, 0.4, 2.2);
    const hSafe = airless ? Math.max(25, Math.round(0.015 * R_km)) : Math.round(140 * clamp(Math.sqrt(planet.radius), 0.7, 1.8));
    return {
      id: 'custom',
      name: planet.name || 'Моя планета',
      R_km, g0, rho0, H_km, hSafe,
      atmLabel: airless ? 'Почти вакуум' : `Оценочная (${rho0.toFixed(2).replace('.', ',')} кг/м³)`
    };
  }

  const ROCKET_PRESETS = [
    {
      id: 'earth_leo',
      name: 'Эталон · Земля (орбита)',
      badge: 'Эталон',
      bodyId: 'earth',
      note: 'Рабочая 2-ступенчатая керосиновая ракета: отрыв TWR ≈ 1,45, сброс 1-й ступени на ~90 км, устойчивая орбита выше 140 км.',
      cfg: { payloadTons: 3, stages: 2, fuel1: 125, thrust1: 2550, fuel2: 36, thrust2: 340, propellant: 'kerosene', turnAltKm: 4, horizAltKm: 195 }
    },
    {
      id: 'moon_orbit',
      name: 'Эталон · Луна (вакуум)',
      badge: 'Эталон',
      bodyId: 'moon',
      note: 'Лёгкая 1-ступенчатая ракета: на Луне нет воздуха и слабое притяжение, поэтому хватает всего 2,3 т топлива.',
      cfg: { payloadTons: 2, stages: 1, fuel1: 2.3, thrust1: 20, fuel2: 0, thrust2: 0, propellant: 'kerosene', turnAltKm: 1, horizAltKm: 45 }
    },
    {
      id: 'earth_escape',
      name: 'Эталон · Отрыв от Земли',
      badge: 'Эталон',
      bodyId: 'earth',
      note: 'Водородные двигатели (v_ист выше на 40%): та же масса ракеты разгоняется выше 2-й космической скорости и улетает навсегда.',
      cfg: { payloadTons: 2, stages: 2, fuel1: 120, thrust1: 2500, fuel2: 38, thrust2: 280, propellant: 'hydrogen', turnAltKm: 5, horizAltKm: 195 }
    }
  ];

  const ROCKET_MISSIONS = [
    {
      id: 'm1_liftoff',
      title: 'Миссия 1 · Оторваться и не раздавить спутник',
      bodyId: 'earth',
      goal: 'Подбери тягу 1-й ступени на Земле так, чтобы ракета оторвалась (TWR > 1,2), но пиковая перегрузка не превысила 5,5 g.',
      check: res => res.outcome !== 'no_liftoff' && res.budget.twr1 > 1.2 && res.maxG <= 5.5,
      start: { payloadTons: 3, stages: 2, fuel1: 125, thrust1: 1500, fuel2: 36, thrust2: 280, propellant: 'kerosene', turnAltKm: 4, horizAltKm: 195 }
    },
    {
      id: 'm2_staging',
      title: 'Миссия 2 · Победить мёртвый вес бака (до 190 т)',
      bodyId: 'earth',
      goal: 'Выведи груз не легче 3 т на орбиту Земли (перицентр ≥ 140 км), уложившись в стартовую массу ≤ 190 т. Сравни старт с одной и двумя ступенями.',
      check: res => res.outcome === 'orbit' && res.budget.m0 <= 190 && res.budget.payload >= 3,
      start: { payloadTons: 3, stages: 1, fuel1: 160, thrust1: 2600, fuel2: 36, thrust2: 340, propellant: 'kerosene', turnAltKm: 4, horizAltKm: 195 }
    },
    {
      id: 'm3_turn',
      title: 'Миссия 3 · Настрой разворот (тяжесть и воздух)',
      bodyId: 'earth',
      goal: 'Ракета уже собрана, но разворот выставлен неудачно и потери срывают выход на орбиту. Не меняя массу и топливо, подбери высоты в разделе «Разворот».',
      check: res => res.outcome === 'orbit' && res.budget.stages === 2 && res.budget.propellant === 'kerosene' && Math.abs(res.budget.m0 - 178.1) < 0.4,
      start: { payloadTons: 3, stages: 2, fuel1: 125, thrust1: 2550, fuel2: 36, thrust2: 340, propellant: 'kerosene', turnAltKm: 28, horizAltKm: 255 }
    },
    {
      id: 'm4_relay',
      title: 'Миссия 4 · Лунная связь',
      bodyId: 'moon',
      goal: 'Оставь спутник связи массой 3 т на орбите Луны. Измени только запас топлива первой ступени. Что будет, если залить полный бак?',
      start: { ...ROCKET_PRESETS[1].cfg, payloadTons: 3, thrust1: 30, fuel1: 3 },
      check: res => res.outcome === 'orbit'
    }
  ];

  function rocketMassBudget(profile, cfg) {
    const fuelKey = ROCKET_FUELS[cfg.propellant] ? cfg.propellant : 'kerosene';
    const meta = ROCKET_FUELS[fuelKey];
    const stages = cfg.stages === 2 ? 2 : 1;
    const payload = clamp(cfg.payloadTons, 0.5, 20);
    const fuel1 = clamp(cfg.fuel1, 1, 300);
    const thrust1 = clamp(cfg.thrust1, 10, 12000);
    const fuel2 = stages === 2 ? clamp(cfg.fuel2, 1, 120) : 0;
    const thrust2 = stages === 2 ? clamp(cfg.thrust2, 10, 4000) : 0;

    const engKnPerTon = meta.engTwr * EARTH_G_SI;
    const tank1 = fuel1 * 0.065;
    const eng1 = thrust1 / engKnPerTon;
    const dry1 = tank1 + eng1;

    const tank2 = stages === 2 ? fuel2 * 0.07 : 0;
    const eng2 = stages === 2 ? thrust2 / engKnPerTon : 0;
    const dry2 = tank2 + eng2;

    const upperMass = stages === 2 ? payload + dry2 + fuel2 : payload;
    const m0 = upperMass + dry1 + fuel1;
    const m1_1 = upperMass + dry1;
    const r1 = m0 / m1_1;
    const dv1 = meta.ve1 * Math.log(r1);
    const mdot1 = thrust1 / meta.ve1; // kg/s (kN / (km/s) === kg/s!)
    const burn1 = (fuel1 * 1000) / mdot1;
    const gStart1 = thrust1 / (m0 * EARTH_G_SI);
    const gEnd1 = thrust1 / (m1_1 * EARTH_G_SI);

    const stageList = [{
      index: 1, fuel: fuel1, tank: tank1, eng: eng1, dry: dry1, thrust: thrust1,
      ve: meta.ve1, m0, m1: m1_1, ratio: r1, dv: dv1, mdot: mdot1, burnSec: burn1,
      gStart: gStart1, gEnd: gEnd1
    }];
    let dv2 = 0, burn2 = 0, twr2 = 0, mdot2 = 0, r2 = 1, gStart2 = 0, gEnd2 = 0, m0_2 = 0, m1_2 = 0;
    if (stages === 2) {
      m0_2 = payload + dry2 + fuel2;
      m1_2 = payload + dry2;
      r2 = m0_2 / m1_2;
      dv2 = meta.ve2 * Math.log(r2);
      mdot2 = thrust2 / meta.ve2;
      burn2 = (fuel2 * 1000) / mdot2;
      twr2 = thrust2 / (m0_2 * profile.g0);
      gStart2 = thrust2 / (m0_2 * EARTH_G_SI);
      gEnd2 = thrust2 / (m1_2 * EARTH_G_SI);
      stageList.push({
        index: 2, fuel: fuel2, tank: tank2, eng: eng2, dry: dry2, thrust: thrust2,
        ve: meta.ve2, m0: m0_2, m1: m1_2, ratio: r2, dv: dv2, mdot: mdot2, burnSec: burn2,
        gStart: gStart2, gEnd: gEnd2
      });
    }

    const weightKn = m0 * profile.g0;
    const twr1 = thrust1 / weightKn;
    const liftoffAccel = twr1 > 1 ? (thrust1 - weightKn) / m0 : 0;
    const R = profile.R_km * 1000;
    const v1SurfKm = Math.sqrt(profile.g0 * R) / 1000;
    const v2SurfKm = v1SurfKm * Math.SQRT2;
    const v1SafeKm = Math.sqrt((profile.g0 * R * R) / (R + profile.hSafe * 1000)) / 1000;
    const impossibleChemical = profile.id === 'jupiter' || v1SurfKm > 18;

    return {
      payload, stages, propellant: fuelKey, propellantName: meta.name,
      ve1: meta.ve1, ve2: meta.ve2, engTwr: meta.engTwr, engKnPerTon,
      fuel1, thrust1, tank1, eng1, dry1, m1_1, ratio1: r1, mdot1, gStart1, gEnd1,
      fuel2, thrust2, tank2, eng2, dry2, m0_2, m1_2, ratio2: r2, mdot2, gStart2, gEnd2,
      totalFuel: fuel1 + fuel2, totalTank: tank1 + tank2, totalEng: eng1 + eng2,
      upperMass, m0, weightKn, twr1, twr2, liftoffAccel,
      dv1, dv2, dvIdeal: dv1 + dv2, burn1, burn2, totalBurn: burn1 + burn2,
      v1SurfKm, v2SurfKm, v1SafeKm, impossibleChemical, stageList
    };
  }

  // Exact 2D numerical ascent integration + exact analytic Keplerian coasting orbit and 4-term Δv accounting.
  function simulateRocketLaunch(planet, bodyId, cfg) {
    const profile = rocketPlanetProfile(planet, bodyId);
    const budget = rocketMassBudget(profile, cfg);
    const R = profile.R_km * 1000;
    const mu = profile.g0 * R * R;

    if (budget.twr1 <= 1) {
      return {
        profile, budget, outcome: 'no_liftoff',
        frames: [{ t: 0, x: 0, y: R, vx: 0, vy: 0, thx: 0, thy: 1, h: 0, v: 0, vr: 0, vt: 0, pitch: 0, stage: 1, burning: true, fuelFrac: 1, gLoad: profile.g0 / EARTH_G_SI, qKpa: 0, dvT: 0, dvG: 0, dvD: 0, dvS: 0 }],
        stage1Drop: [], coastPoints: [], orbitPoints: [],
        periPt: null, apoPt: null, impactPt: null,
        tBurn: 0, tTotal: 0, coastVisualSec: 0, orbitPeriodSec: null,
        sepT: null, sepAltKm: null, cutoffAltKm: 0, cutoffVKm: 0, vInfKm: 0,
        dvThrust: 0, dvGrav: 0, dvDrag: 0, dvSteer: 0,
        hpKm: -profile.R_km, haKm: 0, eccentricity: 1,
        maxG: profile.g0 / EARTH_G_SI, maxQ_kPa: 0, overG: false
      };
    }

    const area = 0.52 * Math.pow(budget.m0, 2 / 3);
    const cx = 0.65;
    const dt = 0.25;
    const hTurn = clamp(cfg.turnAltKm ?? 4, 0.2, 80) * 1000;
    const hHoriz = Math.max(hTurn + 4000, clamp(cfg.horizAltKm ?? 190, 10, 400) * 1000);

    let x = 0, y = R, vx = 0, vy = 0, t = 0;
    let stage = 1, fuelRem = budget.fuel1, m = budget.m0 * 1000;
    let dvThrust = 0, dvGrav = 0, dvDrag = 0, dvSteer = 0;
    let peakG, peakQ;
    let maxG = 0, maxQ = 0, sepT = null, sepAltKm = null, sepState = null, burnedOut = false, crashed = false;
    const frames = [];

    for (let step = 0; step < 4800; step++) {
      const r = Math.hypot(x, y);
      const h = r - R;
      if (h < -1 && t > 2) { crashed = true; break; }

      const urx = x / r, ury = y / r;
      const utx = ury, uty = -urx; // clockwise tangential
      const v = Math.hypot(vx, vy);
      const vr = vx * urx + vy * ury;
      const vt = vx * utx + vy * uty;
      const rho = profile.rho0 > 0 ? profile.rho0 * Math.exp(-Math.max(0, h) / (profile.H_km * 1000)) : 0;
      const q = 0.5 * rho * v * v;
      if (q > maxQ) maxQ = q;

      const veCur = (stage === 1 ? budget.ve1 : budget.ve2) * 1000;
      const fuelCap = stage === 1 ? budget.fuel1 : budget.fuel2;
      let F = 0;
      if (!burnedOut) {
        const Fcur = (stage === 1 ? budget.thrust1 : budget.thrust2) * 1000;
        const mdot = Fcur / veCur;
        const df = (mdot * dt) / 1000;
        if (fuelRem > 1e-6) {
          const used = Math.min(fuelRem, df);
          F = Fcur * (used / df);
          fuelRem -= used;
          m -= used * 1000;
        }
        if (fuelRem <= 1e-6 && stage === budget.stages) burnedOut = true;
      }

      let pitch = 0;
      if (h > hTurn) {
        const frac = Math.min(1, (h - hTurn) / (hHoriz - hTurn));
        pitch = (Math.PI / 2) * Math.pow(frac, 0.58);
        if (h < hHoriz && vr < 0) pitch = Math.min(pitch, 72 * Math.PI / 180);
        else if (h >= hHoriz && vr > 50) pitch = Math.PI / 2 + Math.min(0.28, vr / 3000);
      }
      const thx = Math.cos(pitch) * urx + Math.sin(pitch) * utx;
      const thy = Math.cos(pitch) * ury + Math.sin(pitch) * uty;

      const g = mu / (r * r);
      const agx = -g * urx, agy = -g * ury;
      const atx = (F / m) * thx, aty = (F / m) * thy;
      const Fdrag = q * cx * area;
      const adx = v > 0.1 ? -(Fdrag / m) * (vx / v) : 0;
      const ady = v > 0.1 ? -(Fdrag / m) * (vy / v) : 0;
      const gLoad = Math.hypot(atx + adx, aty + ady) / EARTH_G_SI;
      if (gLoad > maxG) maxG = gLoad;

      // Keep exact extrema alongside the sampled playback frames.
      const sample = step % 6 === 0 || fuelRem <= 1e-6 || t === sepT;
      if (sample || gLoad === maxG || q === maxQ) {
        const frame = {
          t, x, y, vx, vy, thx, thy, h, v, vr, vt, pitch, stage,
          burning: F > 0, thrustKn:F/1000, weightKn:m*g/1000, dragKn:Fdrag/1000,
          fuelFrac: fuelCap > 0 ? clamp(fuelRem / fuelCap, 0, 1) : 0,
          gLoad, qKpa: q / 1000,
          dvT: dvThrust / 1000, dvG: dvGrav / 1000, dvD: dvDrag / 1000, dvS: dvSteer / 1000
        };
        if (sample) frames.push(frame);
        if (gLoad === maxG) peakG = frame;
        if (q === maxQ) peakQ = frame;
      }

      const nvx = vx + (agx + atx + adx) * dt;
      const nvy = vy + (agy + aty + ady) * dt;
      const nv = Math.hypot(nvx, nvy);
      const vSum = v + nv;
      // Exact algebraic identity: |v1| - |v0| === (a_t + a_g + a_d) · ((v0 + v1) / (|v0| + |v1|)) * dt
      if (vSum > 1e-9) {
        const ux = (vx + nvx) / vSum;
        const uy = (vy + nvy) / vSum;
        const atMag = (F / m) * dt;
        const atProj = (atx * ux + aty * uy) * dt;
        dvThrust += atMag;
        dvSteer += atMag - atProj;
        dvGrav += -(agx * ux + agy * uy) * dt;
        dvDrag += -(adx * ux + ady * uy) * dt;
      }

      vx = nvx;
      vy = nvy;
      x += vx * dt;
      y += vy * dt;
      t += dt;

      if (burnedOut) break;
      // The spent booster still carries the last fraction of its burn.
      if (fuelRem <= 1e-6 && stage === 1 && budget.stages === 2) {
        sepT = t;
        sepAltKm = (Math.hypot(x,y)-R)/1000;
        sepState = {t,x,y,vx,vy};
        stage = 2;
        m -= budget.dry1*1000;
        fuelRem = budget.fuel2;
      }
    }
    for (const peak of [peakG,peakQ]) {
      if (peak && !frames.includes(peak)) frames.push(peak);
    }
    frames.sort((a,b)=>a.t-b.t);

    // Final cutoff frame
    const rEnd = Math.hypot(x, y);
    const vEnd = Math.hypot(vx, vy);
    const urxE = x / rEnd, uryE = y / rEnd;
    const utxE = uryE, utyE = -urxE;
    const vrEnd = vx * urxE + vy * uryE;
    const vtEnd = vx * utxE + vy * utyE;
    const lastPitch = Math.atan2(vtEnd, vrEnd);
    frames.push({
      t, x, y, vx, vy, thx: vEnd > 1 ? vx / vEnd : urxE, thy: vEnd > 1 ? vy / vEnd : uryE,
      h: Math.max(0, rEnd - R), v: vEnd, vr: vrEnd, vt: vtEnd,
      pitch: lastPitch, stage, burning: false, fuelFrac: 0, gLoad: 0, qKpa: 0,
      dvT: dvThrust / 1000, dvG: dvGrav / 1000, dvD: dvDrag / 1000, dvS: dvSteer / 1000
    });

    // Ballistic drop of jettisoned Stage 1 (for visual separation)
    const stage1Drop = [];
    if (sepState) {
      let sx = sepState.x, sy = sepState.y, svx = sepState.vx, svy = sepState.vy, st = sepState.t;
      for (let i = 0; i < 65; i++) {
        stage1Drop.push({ t: st, x: sx, y: sy });
        const sr = Math.hypot(sx, sy);
        if (sr < R) break;
        const sg = mu / (sr * sr);
        svx += (-sg * sx / sr) * 2;
        svy += (-sg * sy / sr) * 2;
        sx += svx * 2;
        sy += svy * 2;
        st += 2;
      }
    }

    // Exact analytic Keplerian orbit elements & coasting trajectory from cutoff forward
    const eps = (vEnd * vEnd) / 2 - mu / rEnd;
    const hAng = x * vy - y * vx;
    const eVecX = ((vEnd * vEnd - mu / rEnd) * x - (x * vx + y * vy) * vx) / mu;
    const eVecY = ((vEnd * vEnd - mu / rEnd) * y - (x * vx + y * vy) * vy) / mu;
    const e = Math.hypot(eVecX, eVecY);
    const p = (hAng * hAng) / mu;
    const vInfKm = eps > 0 ? Math.sqrt(2 * eps) / 1000 : 0;

    let hpKm, haKm, orbitPeriodSec = null;
    if (eps < 0) {
      const a = -mu / (2 * eps);
      hpKm = (a * (1 - e) - R) / 1000;
      haKm = (a * (1 + e) - R) / 1000;
      orbitPeriodSec = 2 * Math.PI * Math.sqrt(Math.pow(a, 3) / mu);
    } else {
      hpKm = (p / (1 + e) - R) / 1000;
      haKm = Infinity;
    }

    const coastPoints = [];
    let periPt = null, apoPt = null, impactPt = null;
    let outcome = crashed ? 'suborbital' : eps >= 0 ? 'escape' : (hpKm >= profile.hSafe ? 'orbit' : 'suborbital');

    if (!crashed && p >= 0.01 * R) {
      const s = hAng >= 0 ? 1 : -1;
      const Px = e > 1e-6 ? eVecX / e : urxE;
      const Py = e > 1e-6 ? eVecY / e : uryE;
      const Qx = -s * Py;
      const Qy = s * Px;
      const sqrtMuP = Math.sqrt(mu / p);

      const sampleAtNu = nu => {
        const cn = Math.cos(nu), sn = Math.sin(nu);
        const cr = p / (1 + e * cn);
        const cxp = cr * (cn * Px + sn * Qx);
        const cyp = cr * (cn * Py + sn * Qy);
        const cvx = sqrtMuP * (-sn * Px + (e + cn) * Qx);
        const cvy = sqrtMuP * (-sn * Py + (e + cn) * Qy);
        const cv = Math.hypot(cvx, cvy);
        const curx = cxp / cr, cury = cyp / cr;
        return {
          x: cxp, y: cyp, vx: cvx, vy: cvy,
          h: Math.max(0, cr - R), v: cv,
          vr: cvx * curx + cvy * cury,
          vt: cvx * cury - cvy * curx
        };
      };

      const rawNu0 = Math.atan2(x * Qx + y * Qy, x * Px + y * Py);
      if (eps < 0) {
        const nu0 = (rawNu0 + Math.PI * 2) % (Math.PI * 2);
        const rp = p / (1 + e);
        const ra = p / (1 - e);
        let nuEnd;
        if (rp >= R) {
          nuEnd = nu0 + Math.PI * 2;
          periPt = { x: rp * Px, y: rp * Py, altKm: (rp - R) / 1000 };
          apoPt = { x: -ra * Px, y: -ra * Py, altKm: (ra - R) / 1000 };
        } else {
          const cosImp = clamp((p / R - 1) / Math.max(e, 1e-6), -1, 1);
          const nuImp = Math.PI * 2 - Math.acos(cosImp); // descending impact in (pi, 2pi)
          nuEnd = nu0 < nuImp ? nuImp : nu0;
          if (nu0 < Math.PI && nuEnd > Math.PI) {
            apoPt = { x: -ra * Px, y: -ra * Py, altKm: (ra - R) / 1000 };
          }
        }
        const N = 160;
        for (let i = 0; i <= N; i++) {
          const u = i / N;
          const pt = sampleAtNu(nu0 + (nuEnd - nu0) * u);
          coastPoints.push({ u, ...pt });
        }
        if (rp < R && coastPoints.length) {
          const last = coastPoints[coastPoints.length - 1];
          impactPt = { x: last.x, y: last.y };
        }
      } else {
        // Parabola or hyperbola (escape)
        const nu0 = rawNu0; // in (-nuAsym, nuAsym)
        const rp = p / (1 + e);
        const rLim = Math.max(rEnd * 1.55, R * 2.9);
        const nuAsym = e > 1 ? Math.acos(-1 / e) : Math.PI;
        let nuEnd;
        if (nu0 < 0 && rp < R) {
          // Headed straight into the planet despite escape energy!
          const cosImp = clamp((p / R - 1) / Math.max(e, 1e-6), -1, 1);
          nuEnd = -Math.acos(cosImp);
          outcome = 'suborbital';
        } else {
          const cosLim = clamp((p / rLim - 1) / Math.max(e, 1e-6), -1 / Math.max(e, 1) + 0.02, 1);
          nuEnd = Math.min(nuAsym - 0.06, Math.max(nu0 + 0.25, Math.acos(cosLim)));
        }
        const N = 120;
        for (let i = 0; i <= N; i++) {
          const u = i / N;
          const pt = sampleAtNu(nu0 + (nuEnd - nu0) * u);
          coastPoints.push({ u, ...pt });
        }
        if (outcome === 'suborbital' && coastPoints.length) {
          const last = coastPoints[coastPoints.length - 1];
          impactPt = { x: last.x, y: last.y };
        }
      }
    } else if (!crashed) {
      // Near-radial fallback (almost vertical flight)
      const rPeak = eps < 0 ? Math.max(rEnd, -mu / (2 * eps)) : rEnd * 2.5;
      const N = 80;
      const ascending = vrEnd > 0;
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const cr = ascending
          ? (u < 0.4 ? rEnd + (rPeak - rEnd) * (u / 0.4) : rPeak - (rPeak - R) * ((u - 0.4) / 0.6))
          : rEnd - (rEnd - R) * u;
        const cv = Math.sqrt(Math.max(0, 2 * (eps + mu / Math.max(cr, R))));
        const sign = (ascending && u < 0.4) ? 1 : -1;
        coastPoints.push({ u, x: cr * urxE, y: cr * uryE, vx: sign * cv * urxE, vy: sign * cv * uryE, h: Math.max(0, cr - R), v: cv, vr: sign * cv, vt: 0 });
      }
      if (ascending) apoPt = { x: rPeak * urxE, y: rPeak * uryE, altKm: (rPeak - R) / 1000 };
      impactPt = { x: R * urxE, y: R * uryE };
    }

    const coastVisualSec = coastPoints.length > 1 ? Math.max(90, t * 0.45) : 0;
    return {
      profile, budget, outcome, crashed, frames, stage1Drop, coastPoints, orbitPoints: coastPoints,
      periPt, apoPt, impactPt,
      tBurn: t, tTotal: t + coastVisualSec, coastVisualSec, orbitPeriodSec,
      sepT, sepAltKm,
      cutoffAltKm: Math.max(0, (rEnd - R) / 1000),
      cutoffVKm: vEnd / 1000,
      vInfKm,
      dvThrust: dvThrust / 1000,
      dvGrav: dvGrav / 1000,
      dvDrag: dvDrag / 1000,
      dvSteer: dvSteer / 1000,
      hpKm, haKm, eccentricity: e,
      maxG, maxQ_kPa: maxQ / 1000,
      overG: maxG > 6.5
    };
  }

  // Expedition mission sizing (Planet <-> Moon) for paper calculations & interactive verifier.
  const MISSION_TRANSFER_TABLE = [
    { k: 5,  label: 'Близкая (5 R)',  c1: 0.29, c2: 0.19 },
    { k: 10, label: 'Средняя (10 R)', c1: 0.35, c2: 0.18 },
    { k: 20, label: 'Далёкая (20 R)', c1: 0.38, c2: 0.15 },
    { k: 60, label: 'Как Луна (60 R)', c1: 0.40, c2: 0.11 }
  ];

  const MISSION_MOON_PRESETS = [
    { id: 'luna',       name: 'Луна Земли',          g0: 1.62, rKm: 1737, atm: false, distR: 60 },
    { id: 'titan',      name: 'Титан (с воздухом)',  g0: 1.35, rKm: 2575, atm: true,  distR: 20 },
    { id: 'small_near', name: 'Близкая малая луна',  g0: 0.65, rKm: 700,  atm: false, distR: 8  },
    { id: 'heavy_moon', name: 'Крупная луна',        g0: 2.80, rKm: 2400, atm: false, distR: 15 }
  ];

  function stageMultiplier(dv, propellant = 'kerosene') {
    const isH2 = propellant === 'hydrogen';
    const ve = isH2 ? 4.4 : 3.2;
    const alpha = isH2 ? 0.11 : 0.10;
    const r = Math.exp(Math.max(0, dv) / ve);
    if (1 - alpha * r <= 0.02) return Infinity;
    return (r * (1 - alpha)) / (1 - alpha * r);
  }

  const MISSION_STAGE_TABLE = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 6.0].map(dv => ({
    dv,
    kerosene: stageMultiplier(dv, 'kerosene'),
    hydrogen: stageMultiplier(dv, 'hydrogen')
  }));

  function computeExpeditionPlan(opts) {
    const p = {
      name: opts.planet?.name || 'Земля',
      g0: clamp(opts.planet?.g0 ?? 9.81, 0.2, 40),
      rKm: clamp(opts.planet?.rKm ?? 6371, 200, 80000),
      atm: Boolean(opts.planet?.atm)
    };
    const m = {
      name: opts.moon?.name || 'Луна',
      g0: clamp(opts.moon?.g0 ?? 1.62, 0.1, 15),
      rKm: clamp(opts.moon?.rKm ?? 1737, 100, 10000),
      atm: Boolean(opts.moon?.atm)
    };
    const distR = clamp(opts.distR ?? 60, 3, 120);
    const level = ['orbit', 'flyby', 'landing'].includes(opts.level) ? opts.level : 'landing';
    const capsule = clamp(opts.capsuleTons ?? 3, 0.5, 15);
    const propellant = opts.propellant === 'hydrogen' ? 'hydrogen' : 'kerosene';

    const v1Planet = Math.sqrt((p.g0 * p.rKm) / 1000);
    const v1Moon = Math.sqrt((m.g0 * m.rKm) / 1000);
    const c1 = Math.sqrt((2 * distR) / (distR + 1)) - 1;
    const c2 = (1 / Math.sqrt(distR)) * (1 - Math.sqrt(2 / (distR + 1)));
    const vInfMoon = c2 * v1Planet;
    const dvLaunch = v1Planet * (p.atm ? 1.30 : 1.18);
    const dvTLI = c1 * v1Planet;
    const dvLOI = Math.sqrt(vInfMoon * vInfMoon + 2 * v1Moon * v1Moon) - v1Moon;
    const dvLandMoonRaw = 1.15 * v1Moon;
    const dvLandMoon = m.atm ? 0 : dvLandMoonRaw;
    const dvTakeoffMoon = v1Moon * (m.atm ? 1.30 : 1.18);
    const dvTEI = dvLOI;
    const dvReturnRaw = dvTLI + 1.15 * v1Planet;
    const dvLandHome = p.atm ? 0 : dvReturnRaw;

    const legs = [
      { id: 'launch', title: `${p.name} → орбита`, dv: dvLaunch, freeAero: false, formula: `${p.atm ? '1,30' : '1,18'} × ${v1Planet.toFixed(2).replace('.', ',')}` }
    ];
    if (level !== 'orbit') {
      legs.push({ id: 'tli', title: `Разгон → ${m.name}`, dv: dvTLI, freeAero: false, formula: `${c1.toFixed(2).replace('.', ',')} × ${v1Planet.toFixed(2).replace('.', ',')}` });
    }
    if (level === 'landing') {
      legs.push({ id: 'loi', title: `${m.name} · выход на орбиту`, dv: dvLOI, freeAero: false, formula: `√(${vInfMoon.toFixed(2).replace('.', ',')}² + 2·${v1Moon.toFixed(2).replace('.', ',')}²) − ${v1Moon.toFixed(2).replace('.', ',')}` });
      legs.push({ id: 'land_moon', title: `${m.name} · посадка`, dv: dvLandMoon, saved: m.atm ? dvLandMoonRaw : 0, freeAero: m.atm, formula: m.atm ? 'Атмосфера + парашют (0!)' : `1,15 × ${v1Moon.toFixed(2).replace('.', ',')}` });
      legs.push({ id: 'takeoff_moon', title: `${m.name} · взлёт`, dv: dvTakeoffMoon, freeAero: false, formula: `${m.atm ? '1,30' : '1,18'} × ${v1Moon.toFixed(2).replace('.', ',')}` });
      legs.push({ id: 'tei', title: `Возвращение → ${p.name}`, dv: dvTEI, freeAero: false, formula: `= торможению у луны` });
    }
    if (level !== 'orbit') {
      legs.push({ id: 'land_home', title: `${p.name} · посадка дома`, dv: dvLandHome, saved: p.atm ? dvReturnRaw : 0, freeAero: p.atm, formula: p.atm ? 'Тепловой щит и парашют (0!)' : `торможение + посадка без воздуха` });
    }

    const dvTotal = legs.reduce((s, l) => s + l.dv, 0);
    const dvSavedAero = legs.reduce((s, l) => s + (l.saved || 0), 0);

    // Build Matryoshka stack strictly TOP-DOWN (from return capsule to launch pad!)
    const maxStageDv = propellant === 'hydrogen' ? 6.5 : 5.8;
    const rawBlocks = [];
    if (level === 'landing') {
      rawBlocks.push({ key: 'moon_up', title: `${m.name} · взлёт и дорога домой`, dv: dvTakeoffMoon + dvTEI + dvLandHome, gLocal: m.g0, twrTarget: 1.5 });
      rawBlocks.push({ key: 'moon_down', title: `${m.name} · орбита и посадка`, dv: dvLOI + dvLandMoon, gLocal: m.g0, twrTarget: 1.4 });
      rawBlocks.push({ key: 'transfer', title: `${p.name} → ${m.name}`, dv: dvTLI, gLocal: p.g0, twrTarget: 0.6 });
    } else if (level === 'flyby') {
      rawBlocks.push({ key: 'transfer', title: `${m.name} · облёт и возврат`, dv: dvTLI + dvLandHome, gLocal: p.g0, twrTarget: 0.7 });
    }
    // Planet launch block (split into 2 stages if > 4.2 km/s or planet has atmosphere & v1 > 3)
    const splitLaunch = dvLaunch > 4.2 || (p.atm && v1Planet > 3.2);
    if (splitLaunch) {
      rawBlocks.push({ key: 'launch_s2', title: `2-я ступень · ${p.name}`, dv: dvLaunch * 0.54, gLocal: p.g0, twrTarget: 0.80 });
      rawBlocks.push({ key: 'launch_s1', title: `1-я ступень · ${p.name}`, dv: dvLaunch * 0.46, gLocal: p.g0, twrTarget: 1.45 });
    } else {
      rawBlocks.push({ key: 'launch_s1', title: `${p.name} · старт в одну ступень`, dv: dvLaunch, gLocal: p.g0, twrTarget: 1.5 });
    }

    // Subdivide any single block that exceeds maxStageDv
    const stack = [];
    let curMass = capsule;
    let impossible = v1Planet > 18;
    for (const blk of rawBlocks) {
      const parts = blk.dv > maxStageDv ? Math.ceil(blk.dv / maxStageDv) : 1;
      for (let i = 0; i < parts; i++) {
        const partDv = blk.dv / parts;
        const mult = stageMultiplier(partDv, propellant);
        if (!Number.isFinite(mult) || curMass * mult > 5e6) {
          impossible = true;
          stack.push({
            key: blk.key,
            title: parts > 1 ? `${blk.title} (ч. ${i + 1}/${parts})` : blk.title,
            dv: partDv, mult: Infinity, massIn: curMass, massOut: Infinity,
            stageMass: Infinity, fuelMass: Infinity, dryMass: Infinity, thrustKn: Infinity
          });
          curMass = Infinity;
          continue;
        }
        const nextMass = curMass * mult;
        const stageMass = nextMass - curMass;
        const fuelMass = stageMass * 0.90;
        const dryMass = stageMass * 0.10;
        const thrustKn = nextMass * blk.gLocal * blk.twrTarget;
        stack.push({
          key: blk.key,
          title: parts > 1 ? `${blk.title} (ч. ${i + 1}/${parts})` : blk.title,
          dv: partDv, mult,
          massIn: curMass, massOut: nextMass,
          stageMass, fuelMass, dryMass,
          gLocal: blk.gLocal, twrTarget: blk.twrTarget, thrustKn
        });
        curMass = nextMass;
      }
    }

    // Build ready-to-test 2D simulator config for the planet launch (scaled if payload > 15t)
    const launchIdx = stack.findIndex(s => s.key === 'launch_s2' || s.key === 'launch_s1');
    const launchPayloadRaw = launchIdx >= 0 ? stack[launchIdx].massIn : capsule;
    const simScale = launchPayloadRaw > 15 ? (10 / launchPayloadRaw) : 1;
    const s2Blk = stack.find(s => s.key === 'launch_s2');
    const s1Blk = stack.find(s => s.key === 'launch_s1');
    const simLaunchCfg = (!impossible && s1Blk) ? {
      payloadTons: clamp(Number((launchPayloadRaw * simScale).toFixed(1)), 0.5, 15),
      stages: s2Blk ? 2 : 1,
      propellant,
      fuel2: s2Blk ? clamp(Math.round(s2Blk.fuelMass * simScale), 2, 80) : 0,
      thrust2: s2Blk ? clamp(Math.round((s2Blk.thrustKn * simScale) / 10) * 10, 40, 1000) : 0,
      fuel1: clamp(Number((s1Blk.fuelMass * simScale).toFixed(1)), 1, 260),
      thrust1: clamp(Math.round((s1Blk.thrustKn * simScale) / 10) * 10, 10, 6000),
      turnAltKm: p.atm ? 4 : 1,
      horizAltKm: p.atm ? 205 : 50,
      simScale
    } : null;

    return {
      planet: p, moon: m, distR, level, capsule, propellant,
      v1Planet, v1Moon, c1, c2, vInfMoon,
      dvLaunch, dvTLI, dvLOI, dvLandMoon, dvTakeoffMoon, dvTEI, dvLandHome,
      dvTotal, dvSavedAero, legs, stack,
      liftoffMass: curMass,
      impossible,
      simLaunchCfg
    };
  }

  function computeRootFork(nRaw, kind) {
    const n = clamp(nRaw, 1, 1000);
    const power = kind === 'cbrt' ? 3 : 2;
    const exact = power === 3 ? Math.cbrt(n) : Math.sqrt(n);
    const low = Math.floor(exact);
    const lowPow = Math.pow(low, power);
    const isExact = Math.abs(lowPow - n) < 1e-9;
    const high = isExact ? low : low + 1;
    const highPow = Math.pow(high, power);
    const closer = isExact ? low : Math.round(exact);
    return { n, power, exact, low, high, lowPow, highPow, isExact, closer };
  }

  return {
    EARTH_RADIUS_KM,
    EARTH_RADIUS_M,
    EARTH_MASS_KG,
    EARTH_G_SI,
    EARTH_DENSITY_GCM3,
    G_SI,
    C_SI,
    BODIES,
    COMP_META,
    GAS_TABLE,
    ROCKET_FUELS,
    ROCKET_PRESETS,
    ROCKET_MISSIONS,
    MISSION_TRANSFER_TABLE,
    MISSION_STAGE_TABLE,
    MISSION_MOON_PRESETS,
    clamp,
    toSci,
    toEvenSci,
    classifyMaterial,
    gravityExperiment, gravitySample,
    probeFlight,
    freeFall,
    circularOrbit,
    launchOrbit,
    rocketPlanetProfile,
    rocketMassBudget,
    simulateRocketLaunch,
    stageMultiplier,
    computeExpeditionPlan,
    computeFromMassAndGravity,
    computeFromMassAndDensity,
    computeRadiusSI,
    computeSchwarzschild,
    compressedRadiusEarth,
    compressionModelFormula,
    compressionExperiment,
    uniformSphere,
    computeCompression,
    computeRootFork
  };
});

