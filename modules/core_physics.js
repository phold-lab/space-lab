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
    clamp,
    toSci,
    toEvenSci,
    classifyMaterial,
    gravityExperiment, gravitySample,
    probeFlight,
    freeFall,
    circularOrbit,
    computeFromMassAndGravity,
    computeFromMassAndDensity,
    computeRadiusSI,
    computeSchwarzschild,
    compressedRadiusEarth,
    compressionExperiment,
    uniformSphere,
    computeCompression,
    computeRootFork
  };
});

