// Иллюстрации поверхности условные. Размеры в режиме сравнения — в одном масштабе.
(function () {
  'use strict';

  function random(seed) {
    return () => {
      seed = Math.imul(1664525, seed) + 1013904223 | 0;
      return (seed >>> 0) / 4294967296;
    };
  }
  const rand = random(71);
  const field = Float32Array.from({length: 65536}, () => rand() * 2 - 1);
  const clamp = v => Math.max(0, Math.min(1, v));
  const smooth = t => t * t * (3 - 2 * t);
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    const u = smooth(x - i), v = smooth(y - j);
    const a = (j & 255) << 8, b = ((j + 1) & 255) << 8;
    const l = i & 255, r = (i + 1) & 255;
    return (field[a + l] * (1-u) + field[a + r] * u) * (1-v)
         + (field[b + l] * (1-u) + field[b + r] * u) * v;
  }
  function terrain(x, y, layers) {
    let n = 0, a = .56;
    for (let i = 0; i < layers; i++) {
      n += a * noise(x, y);
      [x, y] = [1.63*x - 1.34*y + 14, 1.34*x + 1.63*y];
      a *= .56;
    }
    return n;
  }

  function sky(canvas) {
    const w = canvas.width = 1900, h = canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    const dust = document.createElement('canvas');
    dust.width = w/2;
    dust.height = h/2;
    const d = dust.getContext('2d');
    const img = d.createImageData(w/2,h/2);
    const rng = random(13);
    for (let y=0, p=0; y<h/2; y++) {
      for (let x=0; x<w/2; x++, p+=4) {
        const warp = terrain(x/160,y/160,5);
        const t = terrain(x/100+warp,y/105+warp,8);
        const dist = (y + x*.41 - 384 + 58*warp) / 88;
        const n = Math.pow(clamp(.52 + t*.73), 2) * Math.exp(-dist*dist) * (.65+rng()*.48);
        const violet = smooth(clamp(x/350));
        img.data[p] = 7 + n*(23+violet*40);
        img.data[p+1] = 10 + n*46;
        img.data[p+2] = 23 + n*111;
        img.data[p+3] = 255;
      }
    }
    d.putImageData(img,0,0);
    ctx.drawImage(dust,0,0,w,h);
    for (let i=0; i<4500; i++) {
      const x=rng()*w, y=rng()*h, k=rng()**7;
      const color = rng()>.5 ? '179,204,255' : '255,239,225';
      if (k>.9) {
        const size=k>.988 ? 18 : 7;
        const glow=ctx.createRadialGradient(x,y,0,x,y,size);
        glow.addColorStop(0,'rgba(165,189,255,.44)');
        glow.addColorStop(1,'rgba(94,140,255,0)');
        ctx.fillStyle=glow;
        ctx.fillRect(x-size,y-size,2*size,2*size);
        if (size>7) {
          ctx.fillStyle='rgba(220,235,255,.55)';
          ctx.fillRect(x-.45,y-5,.9,10);
          ctx.fillRect(x-4,y-.45,8,.9);
        }
      }
      ctx.fillStyle='rgba('+color+','+(.18+rng()*.63)+')';
      ctx.beginPath();
      ctx.arc(x,y,.36+k*.95,0,2*Math.PI);
      ctx.fill();
    }
  }

  const palettes = {
    rock: [[12,46,115],[37,177,203],[48,113,96],[220,194,148]],
    earth: [[9,41,113],[35,140,204],[59,104,68],[219,181,121]],
    ice: [[15,70,155],[64,190,230],[120,200,226],[235,248,253]],
    iron: [[76,28,25],[159,56,25],[161,72,34],[254,171,86]],
    mars: [[100,38,25],[156,57,27],[181,76,37],[247,167,107]],
    moon: [[52,51,58],[81,83,89],[134,131,130],[222,220,212]],
    gas: [[87,45,52],[175,97,61],[207,141,97],[255,239,200]],
    saturn: [[96,70,52],[194,142,80],[226,190,129],[255,236,192]],
    exotic: [[40,15,32],[117,24,38],[185,54,32],[255,183,72]]
  };
  const maps = new Map();
  // Cylindrical texture sampled by longitude. Blend at the seam for a full turn.
  function* makeTexture(kind, size) {
    const key=kind+size;

    const colors=palettes[kind], gas=kind==='gas'||kind==='saturn';
    const wet=['rock','earth','ice'].includes(kind);
    const map=new Uint8ClampedArray(size*size/2*3);
    const rng=random(19);
    const craters=[];
    if (kind==='moon') {
      const positions=random(29);
      for(let i=0;i<220;i++) {
        craters.push([positions()*16,positions()*8,.04+.32*positions()**4]);
      }
    }
    for (let j=0, p=0; j<size/2; j++) {
      if (size>512 && j%16===0) yield;
      const y=j/size*16, pole=Math.abs(y-4)*.25;
      const row=craters.filter(([,cy,r])=>Math.abs(y-cy)<1.25*r);
      for (let i=0; i<size; i++,p+=3) {
        const x=i/size*16 + (kind==='earth'?18:0);
        const warp=terrain(x*2,y*2,5);
        const u=x+.46*warp, v=y+.48*terrain(x+24,y,4);
        const fine=terrain(8*u,8*v,5);
        const h=terrain(u,v,8)+.08*fine;
        let level=0, cloud=0, light=1;
        if (gas) {
          const band=y+.12*warp+.03*fine+.12*Math.sin(x*1.75+y);
          level=clamp(.6+.4*terrain(x*.5,band*5,5)+.15*Math.sin(band*9)+.06*fine);
        } else if (wet) {
          level=h<.035 ? clamp(.23+h)*1.44 : .65+clamp(.15+h+fine*.75)*.35;
          if (h>.035) light+=fine*.38+noise(x*185,y*185)*.095;
          const curl=terrain(x*1.5+12,y*1.5,5);
          const a=x+curl*.47, b=y+warp*.33+.26*curl;
          const vapor=terrain(a*2,b*4,7)+.42*terrain(x*9,y*18,5);
          cloud=clamp((vapor-.15)*1.65)+clamp((pole-.72+h*.18)*6);
        } else {
          level=clamp(.55+h*.58+fine*.34);
          light+=fine*.31+noise(x*170,y*170)*.13;
          for(const [cx,cy,r] of row) {
            const dx=(x-cx)/r, dy=(y-cy)/r, d=Math.sqrt(dx*dx+dy*dy);
            if(d<1.25) {
              const shade=(dx+dy)*.42;
              light*=1+shade*(Math.exp(-((d-.78)**2)*30)-Math.exp(-((d-1.03)**2)*65));
              level+=.12*Math.exp(-((d-1)**2)*80)-.07*clamp(1-d);
            }
          }
          if (kind==='mars') cloud=clamp((pole-.84+.09*warp)*10);
        }
        level=clamp(level);
        const index=Math.min(2,Math.floor(level*3)), f=level*3-index;
        const grain=1+(rng()-.5)*.1;
        for (let c=0;c<3;c++) {
          const base=(colors[index][c]*(1-f)+colors[index+1][c]*f)*light;
          map[p+c]=(base+(248-base)*clamp(cloud))*grain;
        }
      }
    }
    for (let j=0;j<size/2;j++) {
      for (let i=0;i<size/16;i++) {
        const f=smooth(i*16/size);
        for(let c=0;c<3;c++){
          const p=(j*size+i)*3+c;
          map[p]=map[p]*f+map[p+(size-1-i)*3]*(1-f);
        }
      }
    }
    if (size>512) {
      const large=[...maps.keys()].filter(k=>k.endsWith('2048'));
      if (large.length>=3) maps.delete(large[0]);
    }
    maps.set(key,map);
    return map;
  }

  // Precompute projection and illumination, so dragging only changes the lookup.
  const spheres = new Map();
  function sphere(n) {
    if(spheres.has(n)) return spheres.get(n);
    const data=new Float32Array(n*n*5);
    for(let j=0,p=0;j<n;j++) {
      for(let i=0;i<n;i++,p+=5) {
        const x=(2*i+1)/n-1, y=(2*j+1)/n-1;
        if(x*x+y*y>=1) continue;
        const z=Math.sqrt(1-x*x-y*y);
        const sun=-.685*x-.49*y+.54*z;
        data[p]=Math.atan2(.96*x-.28*y,z)/(2*Math.PI)+.5;
        data[p+1]=Math.asin(.28*x+.96*y)/Math.PI+.5;
        data[p+2]=.035+Math.pow(clamp(sun+.14),.72)*1.17;
        data[p+3]=Math.pow(1-z,3)*(.17+clamp(sun+.25)*1.35);
        data[p+4]=clamp(1-z)**1.6*clamp(sun+.25);
      }
    }
    spheres.set(n,data);
    return data;
  }

  function paint(canvas, kind, turns=0, n=96, size=256) {
    // High-resolution maps are always prepared in batches before painting.
    const map=maps.get(kind+size) || makeTexture(kind,size).next().value;
    const projection=sphere(n);
    if(canvas.width!==n) canvas.width=canvas.height=n;
    const ctx=canvas.getContext('2d');
    const img=ctx.createImageData(n,n);
    const pixels=img.data, offset=Math.round(turns*size);
    const blue=['rock','ice','earth'].includes(kind);
    const rim=blue ? [94,192,255] : [245,183,143];
    for(let p=0,k=0;p<pixels.length;p+=4,k+=5) {
      const illumination=projection[k+2];
      if(!illumination) continue;
      const x=(Math.floor(projection[k]*size)+offset)&(size-1);
      const y=Math.floor(projection[k+1]*size/2);
      const idx=3*(y*size+x);
      const edge=projection[k+3], haze=projection[k+4];
      pixels[p]=map[idx]*illumination+edge*rim[0]+haze*14+3;
      pixels[p+1]=map[idx+1]*illumination+edge*rim[1]+haze*48+6;
      pixels[p+2]=map[idx+2]*illumination+edge*rim[2]+haze*(blue?123:30)+15;
      pixels[p+3]=255;
    }
    ctx.putImageData(img,0,0);
  }

  function mount(root) {
    sky(document.getElementById('sky'));
    const globe=root.querySelector('#globe');
    const earth=root.querySelector('#earth');
    let angle=.04, kind, drag, frame, timer;
    for(const b of root.querySelectorAll('#pw-presets button')) {
      paint(b.querySelector('canvas'),b.dataset.map,.04);
    }
    const mini=root.querySelector('#mini canvas');
    function draw(preview=false) {
      const ready=maps.has(kind+2048);
      paint(globe,kind,angle,preview||!ready?420:840,ready?2048:512);
      mini.getContext('2d').drawImage(globe,0,0,96,96);
    }
    // Small batches keep the controls responsive while surface detail fills in.
    let task;
    function refine() {
      clearTimeout(task);
      if (maps.has(kind+2048)) return;
      const tiles=makeTexture(kind,2048);
      function next() {
        if (tiles.next().done) draw();
        else task=setTimeout(next,0);
      }
      task=setTimeout(next,60);
    }
    function turn(delta) {
      angle=(angle+delta)%1;
      if (!frame) frame=requestAnimationFrame(()=>{frame=0; draw(true);});
      clearTimeout(timer);
      timer=setTimeout(draw,140);
    }
    globe.onpointerdown=e=>{
      if (!e.isPrimary || e.button!==0) return;
      drag={x:e.clientX,width:globe.getBoundingClientRect().width};
      globe.setPointerCapture(e.pointerId);
    };
    globe.onpointermove=e=>{
      if (!drag || !globe.hasPointerCapture(e.pointerId)) return;
      turn((drag.x-e.clientX)/(drag.width*2.45));
      drag.x=e.clientX;
    };
    globe.onlostpointercapture=()=>{drag=null;};
    globe.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      turn(e.key==='ArrowLeft'?.04:-.04);
    };
    return {
      compare() { paint(earth,'earth',.04,512,512); },
      update(type,reset) {
        if(reset) angle=.04;
        if(type!==kind || reset) {
          const changed=type!==kind;
          kind=type;
          draw();
          if(changed) refine();
        }
      }
    };
  }
  window.SpaceLabGlobe={mount};
})();
