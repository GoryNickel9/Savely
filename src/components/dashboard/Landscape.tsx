import { useEffect, useState } from 'react';

const scenes = {
  alba: {
    sky:['#393f74','#db8581','#ffe9b0'], lake:['#f2b48a','#376078'],
    ridges:['#9e7286','#544e70','#243e58'], sun:'#ffefd2', glow:'#ffbc78', reflection:'#fff0c4', x:576, y:94,
  },
  giorno: {
    sky:['#106597','#42b5ce','#cbf4e3'], lake:['#53d4cc','#0b606e'],
    ridges:['#4b92aa','#296781','#164557'], sun:'#fff9d6', glow:'#fff5b4', reflection:'#edfff5', x:614, y:46,
  },
  tramonto: {
    sky:['#432e70','#ee635d','#ffbf5d'], lake:['#f08054','#52375b'],
    ridges:['#9f4b65','#643755','#372c4e'], sun:'#ffdf8a', glow:'#ff9740', reflection:'#ffe6ad', x:623, y:89,
  },
  notte: {
    sky:['#102346','#236187','#62c6ca'], lake:['#3595ad','#103f58'],
    ridges:['#266489','#154366','#11344e'], sun:'#dafafa', glow:'#80ceff', reflection:'#b9f4f4', x:602, y:70,
  },
};

function localScene(): keyof typeof scenes {
  const hour = new Date().getHours();
  if (hour < 6 || hour >= 20) return 'notte';
  if (hour < 9) return 'alba';
  return hour < 17 ? 'giorno' : 'tramonto';
}

export function Landscape() {
  const [period,setPeriod] = useState(localScene);
  useEffect(() => {
    // Align with local minute boundaries and refresh after sleep or a background tab.
    let timer:number;
    function sync() {
      window.clearTimeout(timer);
      setPeriod(localScene());
      timer = window.setTimeout(sync,60_000-Date.now()%60_000);
    }
    sync();
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('focus',sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',sync);
      window.removeEventListener('focus',sync);
    };
  },[]);
  const scene = scenes[period];
  const night = period === 'notte';
  return <svg className="sv-land" data-period={period} viewBox="0 0 760 280" preserveAspectRatio="xMaxYMid slice" aria-hidden>
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stopColor={scene.sky[0]}/><stop offset=".32" stopColor={scene.sky[1]}/><stop offset=".56" stopColor={scene.sky[2]}/>
      </linearGradient>
      <linearGradient id="lake" x2="0" y2="1">
        <stop stopColor={scene.lake[0]}/><stop offset=".5" stopColor={scene.lake[1]}/><stop offset="1" stopColor="#091c29"/>
      </linearGradient>
      <linearGradient id="veil">
        <stop stopColor="#0b2836"/><stop offset=".36" stopColor="#0b2836" stopOpacity=".97"/>
        <stop offset=".73" stopColor="#0b2836" stopOpacity="0"/>
      </linearGradient>
      <linearGradient id="shade" x2="0" y2="1">
        <stop offset=".48" stopColor="#0b2836" stopOpacity="0"/><stop offset=".75" stopColor="#0b2836" stopOpacity=".84"/>
        <stop offset="1" stopColor="#0b2836"/>
      </linearGradient>
      <radialGradient id="moonlight">
        <stop stopColor={night ? '#acf5ff' : scene.sun} stopOpacity=".62"/><stop offset="1" stopColor={scene.glow} stopOpacity="0"/>
      </radialGradient>
      <path id="pine" d="M0 0l-3 10h1l-4 9h2l-4 10H8L4 19h2l-4-9h1Z"/>
    </defs>
    <path fill="url(#sky)" d="M0 0h760v280H0z"/>
    {night && <g fill="#deffff">
      {Array.from({length:74}, (_,i) => <circle key={i} cx={350+(i*137)%408}
        cy={4+(i*97)%85} r={i%9 === 0 ? 1.3 : .65} opacity={.4+(i%6)/10}/>)}
      <path d="M473 30l1 5 5 1-5 1-1 5-1-5-5-1 5-1Zm194-10 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>
    </g>}
    <circle cx={scene.x} cy={scene.y} r="91" fill="url(#moonlight)"/>
    <circle cx={scene.x} cy={scene.y} r={period === 'giorno' ? 23 : 32} fill={scene.sun}/>
    <g fill={night ? '#8bcbe6' : scene.sun} opacity={night ? .26 : .48}>
      <path d="M446 56h141l-56-4-12-5-21 1-13 5zM632 38h112l-26-4-10-4-23 2-13 3z"/>
      <path d="M515 74h128l-62-4-18-3-15 3z"/>
    </g>
    <path fill={scene.ridges[0]} d="M240 120l150-70 77 32 40-12 77 42 46-22 60-27 70 17v90H240Z"/>
    <path fill={scene.ridges[1]} d="M275 105l127-50 47 26 61 19 75 29 81-43 50-16 44-27v130H280Z"/>
    <path fill={scene.ridges[2]} d="M290 93l84-33 86 41 36 4 57 29 98-18 83-35 26 9v74H290Z"/>
    <path fill="url(#lake)" d="M310 128h450v152H310z"/>
    <path fill="#0b2739" d="M250 31l70 15 62 37 74 35 33 4 38 11-126 11-127 15Z"/>
    <path fill="#0b263e" d="M760 77l-57 26-38 17-49 14 67 2 77 8Z"/>
    <g fill={scene.reflection} transform={'translate('+(scene.x-602)+' 0)'} opacity=".85">
      {Array.from({length:16}, (_,i) => <rect key={i} x={592 + Math.cos(i * 5)*14 - i} y={129 + i*3} width={18 + i*2} height="1.3" rx="1"/>)}
    </g>
    <g fill="#081d2a">
      <path d="M760 111l-53 34-48 12-29 17 130 23Z"/>
      {Array.from({length:34}, (_,i) => <use key={i} href="#pine" transform={'translate('+(652+i*3.4)+' '+(159-i*1.35)+') scale('+(0.22+i*.021+Math.sin(i*42)*.19)+') translate(0 -29)'}/>)}
    </g>
    <path fill="#d2f3ff" d="M552 113v37h-21zm3 8v29h11z"/>
    <path fill="#093d3d" d="M529 152h41l-6 5h-29Z"/>
    <path fill="url(#veil)" d="M0 0h760v280H0z"/>
    <path fill="url(#shade)" d="M0 0h760v280H0z"/>
  </svg>;
}
