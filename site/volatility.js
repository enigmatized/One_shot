// A dependency-free, orthographic 3D scatterplot. Every point is a saved observation.
const COLORS = ['#2b796d', '#8f9870', '#b46a32'];
const REGIMES = ['Calm', 'Middle', 'Wild'];
let savedData;
const number = value => value.toLocaleString('en-US');
const vol = value => value.toFixed(6);

export function mountVolatility({main, from, slideIndex, breadcrumb, branchHref}) {
  let disposed = false, destroy = () => {};
  main.innerHTML = breadcrumb + '<section class="vol-page"><h1>From now<br>to <em>what follows.</em></h1><p role="status">Loading observed windows…</p></section>';
  savedData ??= fetch('assets/volatility.json').then(response => {
    if (!response.ok) throw new Error('Could not load volatility observations');
    return response.json();
  }).catch(error => { savedData = null; throw error; });
  savedData.then(data => {
    if (disposed) return;
    main.innerHTML = breadcrumb + `
      <article class="vol-page">
        <header class="vol-heading"><div><p class="eyebrow">Explore / volatility in three dimensions</p>
          <h1>From now<br>to <em>what follows.</em></h1>
          <p class="lede">One dot, one observed ten-minute window. Explore how current volatility, next-window volatility, and liquidity fit together.</p>
        </div><div class="vol-heading-aside"><span class="vol-count">${number(data.count)}</span><p>observed windows · ${data.stockCount} stocks</p><a class="text-link" href="#slide/${from}">← Return to slide ${slideIndex}</a></div></header>
        <div class="vol-examples" aria-label="Guided examples"><span>Find a starting point ↘</span><button class="btn secondary small" id="vol-cooling">Wild, but cooling</button><button class="btn secondary small" id="vol-heating">A jump in volatility</button><button class="btn secondary small" id="vol-reset">Reset view ↻</button></div>
        <div class="vol-workbench">
          <section class="vol-stage" aria-label="Volatility chart">
            <div class="field-head"><span id="vol-view-title">3D / current → next</span><span class="micro" id="vol-visible"></span></div>
            <div class="vol-canvas-wrap"><canvas id="vol-canvas" role="img" aria-label="Observed windows. X: current realized volatility. Y: next-window realized volatility. Depth: liquidity. Drag to rotate or use the rotation sliders. Select observations with the window slider or the data table." aria-describedby="vol-chart-hint"></canvas><div class="vol-tooltip" id="vol-tooltip" hidden></div></div>
            <p class="canvas-caption" id="vol-chart-hint"></p>
            <div class="vol-chart-key"><div class="legend">${REGIMES.map((name,i) => `<span style="--c:${COLORS[i]}">${name}</span>`).join('')}</div><span class="vol-plane-key">Next = current</span></div>
            <p class="vol-axis-note" id="vol-axis-note"></p>
          </section>
          <aside class="vol-controls" aria-label="Chart controls"><p class="eyebrow">Your viewpoint</p>
            <div><label for="vol-mode">Dimensions</label><select id="vol-mode"><option value="3d">3D · include liquidity</option><option value="2d">2D · current versus next</option></select></div>
            <div><label for="vol-feature">Liquidity axis</label><select id="vol-feature"><option value="spread">Mean spread</option><option value="depth">Mean book size</option></select></div>
            <div><label for="vol-regime">Current regime</label><select id="vol-regime"><option value="all">All regimes</option>${REGIMES.map((name,i) => `<option value="${i}">${name}</option>`).join('')}</select></div>
            <div><label for="vol-movement">What happened next?</label><select id="vol-movement"><option value="all">All windows</option><option value="cooling">Volatility decreased</option><option value="heating">Volatility increased</option></select></div>
            <div><label for="vol-scale">Volatility axes</label><select id="vol-scale"><option value="log">Logarithmic</option><option value="linear">Linear</option></select></div>
            <div><label for="vol-yaw">Rotation <output id="vol-yaw-value"></output></label><input id="vol-yaw" type="range" min="-170" max="170" value="-33"></div>
            <div><label for="vol-tilt">Tilt <output id="vol-tilt-value"></output></label><input id="vol-tilt" type="range" min="-60" max="60" value="19"></div>
            <div><label for="vol-selected">Selected window <output id="vol-index"></output></label><input id="vol-selected" type="range" min="0" max="${data.count-1}" value="0"></div>
          </aside>
        </div>
        <section class="vol-inspection" aria-labelledby="vol-observation-title">
          <div class="vol-observation" id="vol-observation" aria-live="polite"></div>
          <div class="vol-path"><div class="field-head"><span>Selected window / observed WAP</span><span class="micro">CURRENT WINDOW ONLY</span></div><div class="vol-path-wrap"><canvas id="vol-path-canvas" role="img" aria-label="Selected current-window WAP path, in log basis points. Values are available in the observation table."></canvas></div><p class="canvas-caption">Five-second display grid · linear height · log price change in basis points. Price direction and volatility measure different things.</p></div>
        </section>
        <div class="vol-notes"><section><p class="eyebrow">Read the geometry</p><h2>Below the plane,<br>the window cooled.</h2><p>The translucent plane marks <b>next volatility = current volatility</b>. Points below it became less volatile; points above it became more volatile. Dashed boundaries mark the calm / middle / wild cutoffs on both volatility axes.</p><p>Color always describes the <b>current</b> regime. A cooling wild window can stay wild: a decrease does not automatically cross a category boundary.</p><p id="vol-cutoff-note"></p><a class="text-link" href="${branchHref('blend',from)}">How the regimes select a specialist ↗</a></section>
          <section><p class="eyebrow">What these observations can tell us</p><h2>A sample to explore.<br>A full dataset to measure.</h2><p>${data.sampling}</p><p>The persistence figures on the slide use all ${number(data.trainingCount)} training windows. The counts in this chart describe only the displayed sample. Next volatility is the observed training target; the chart shows outcomes rather than model forecasts. Liquidity relationships here are descriptive.</p><details class="vol-data-details"><summary>Data sources, definitions & downloads</summary><p>${data.provenance}</p><p><b>Spread:</b> ${data.features.spread}<br><b>Book size:</b> ${data.features.depth}</p><p>${data.pathSampling}</p><p>Window IDs identify anonymous samples; their numerical order does not establish consecutive market time.</p><a class="text-link" href="assets/volatility.json" download>Download the observations ↗</a></details></section></div>
        <details class="vol-data-details vol-table-details"><summary>Browse the filtered observations as a table</summary><p>Each row selects the same observation in the chart. Arrow keys on the selected-window slider also step through the filtered observations.</p><div class="vol-table-scroll"><table><caption>Displayed sample; volatility in decimal units</caption><thead><tr><th>Observation</th><th>Current RV</th><th>Next RV</th><th>Regime change</th><th>Mean spread / bps</th><th>Mean book size</th></tr></thead><tbody id="vol-table"></tbody></table></div></details>
        <div class="actions vol-return"><a class="btn" href="#slide/${from}">← Return to slide ${slideIndex}</a><a class="text-link" href="#map?at=${from}">Locate this on the map</a></div>
      </article>`;
    destroy = connectChart(main, data);
  }).catch(error => {
    if (disposed) return;
    main.innerHTML = breadcrumb + `<section class="vol-page"><h1>The explorer couldn’t load.</h1><p>Reload to try again.</p><a class="btn" href="#slide/${from}">← Return to slide ${slideIndex}</a></section>`;
    console.error(error);
  });
  return () => { disposed = true; destroy(); };
}

function connectChart(main, data) {
  const get = id => main.querySelector(`#vol-${id}`);
  const canvas = get('canvas'), pathCanvas = get('path-canvas');
  const ctx = canvas.getContext('2d'), pathContext = pathCanvas.getContext('2d');
  const controls = Object.fromEntries(['mode','feature','regime','movement','scale','yaw','tilt','selected'].map(id => [id,get(id)]));
  const rows = data.observations;
  const minRV = Math.min(...rows.flatMap(p => [p.current,p.next]));
  const maxRV = Math.max(...rows.flatMap(p => [p.current,p.next]));
  const logPadding = (Math.log10(maxRV)-Math.log10(minRV))*.06;
  const logMin = Math.log10(minRV)-logPadding, logMax = Math.log10(maxRV)+logPadding;
  const liquidityBounds = Object.fromEntries(['spread','depth'].map(key => [key,[Math.floor(Math.log10(Math.min(...rows.map(p => p[key])))),Math.ceil(Math.log10(Math.max(...rows.map(p => p[key]))))]]));
  let visible = rows, selected = 0, projected = [], drag = null, width = 0, height = 0;
  const fmt = value => value >= 100 ? number(Math.round(value)) : Number(value.toPrecision(3)).toString();
  const axisValue = value => controls.scale.value === 'log' ? (Math.log10(value)-logMin)/(logMax-logMin) : value/maxRV;
  const featureValue = value => { const [a,b] = liquidityBounds[controls.feature.value]; return (Math.log10(value)-a)/(b-a); };
  const is2D = () => controls.mode.value === '2d';

  function resizeOne(element, context) {
    const rect = element.getBoundingClientRect(), ratio = Math.min(devicePixelRatio || 1,2);
    element.width = Math.round(rect.width*ratio); element.height = Math.round(rect.height*ratio);
    context.setTransform(ratio,0,0,ratio,0,0);
    return rect;
  }
  function stroke(points, color, lineWidth=1, dash=[]) {
    ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.setLineDash(dash);
    points.forEach((p,i) => i ? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]));
    ctx.stroke(); ctx.setLineDash([]);
  }
  function label(text, p, align='center', color='#53675a') {
    ctx.font = '10px Arial'; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(text,p[0],p[1]);
  }
  function makeProjection() {
    if (is2D()) return (x,y) => [57+x*(width-84),height-58-y*(height-100),0];
    const yaw = Number(controls.yaw.value)*Math.PI/180, tilt = Number(controls.tilt.value)*Math.PI/180;
    const rotate = (x,y,z) => {
      const rx = (x-.5)*Math.cos(yaw)+(z-.5)*Math.sin(yaw);
      const rz = -(x-.5)*Math.sin(yaw)+(z-.5)*Math.cos(yaw);
      return [rx,(y-.5)*Math.cos(tilt)-rz*Math.sin(tilt),(y-.5)*Math.sin(tilt)+rz*Math.cos(tilt)];
    };
    const corners = [0,1].flatMap(x => [0,1].flatMap(y => [0,1].map(z => rotate(x,y,z))));
    const xs = corners.map(p => p[0]), ys = corners.map(p => p[1]);
    const xMin = Math.min(...xs), xMax = Math.max(...xs), yMin = Math.min(...ys), yMax = Math.max(...ys);
    const scale = Math.min((width-125)/(xMax-xMin),(height-135)/(yMax-yMin));
    return (x,y,z) => { const p = rotate(x,y,z);return [width/2+(p[0]-(xMax+xMin)/2)*scale,height/2-(p[1]-(yMax+yMin)/2)*scale,p[2]]; };
  }
  function draw() {
    ctx.clearRect(0,0,width,height);
    const flat = is2D(), project = makeProjection(), at = (x,y,z=0) => project(axisValue(x),axisValue(y),z);
    controls.yaw.disabled = flat; controls.tilt.disabled = flat; controls.feature.disabled = flat;
    get('yaw-value').textContent = `${controls.yaw.value}°`;get('tilt-value').textContent = `${controls.tilt.value}°`;
    get('view-title').textContent = flat ? '2D / current → next' : '3D / current → next × liquidity';
    get('chart-hint').textContent = flat ? 'Click a point to inspect it · use the window slider or table for keyboard selection' : 'Drag to rotate · hover or click a point · rotation and selection sliders support keyboard control';
    get('axis-note').textContent = `X: current realized volatility · Y: next-window realized volatility · ${controls.scale.value === 'log' ? 'logarithmic' : 'linear'} volatility axes${flat ? '' : ` · Depth: ${controls.feature.value === 'spread' ? 'mean spread (bps)' : 'mean book size'}, logarithmic`}. All points stay within the axes; switching views preserves your selection.`;
    const ticks = controls.scale.value === 'log' ? Array.from({length:Math.ceil(logMax)-Math.floor(logMin)+1},(_,i) => [1,3].map(m=>m*10**(Math.floor(logMin)+i))).flat().filter(value=>Math.log10(value)>=logMin&&Math.log10(value)<=logMax) : [0,maxRV/4,maxRV/2,maxRV*3/4,maxRV];
    if (!flat) {
      const plane = [project(0,0,0),project(1,1,0),project(1,1,1),project(0,0,1)];
      ctx.beginPath();plane.forEach((p,i) => i ? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle = '#467e7420';ctx.fill();
      stroke([...plane,plane[0]],'#638a7b',1,[4,4]);
      for (const z of [0,1]) {
        stroke([project(0,0,z),project(1,0,z),project(1,1,z),project(0,1,z),project(0,0,z)],'#c8d2c1');
      }
      for (const x of [0,1]) for (const y of [0,1]) stroke([project(x,y,0),project(x,y,1)],'#c8d2c1');
      const [low,high] = liquidityBounds[controls.feature.value];
      for (let k=low;k<=high;k++) {
        const z=(k-low)/(high-low),p=project(1,0,z);
        stroke([project(0,0,z),p],'#d5dccd',.7);
        if(k>low&&k<high)label(fmt(10**k*(controls.feature.value==='spread'?1e4:1)),[p[0]+7,p[1]+12],'left');
      }
    }
    for (const value of ticks) {
      const t=axisValue(value);
      stroke([project(t,0,0),project(t,1,0)],'#d4dbcc',.7);
      stroke([project(0,t,0),project(1,t,0)],'#d4dbcc',.7);
      const x=project(t,0,0),y=project(0,t,0);
      label(fmt(value),[x[0],x[1]+17]);label(fmt(value),[y[0]-8,y[1]+3],'right');
    }
    for (const cutoff of data.regimeCuts) {
      const t=axisValue(cutoff);
      stroke([project(t,0,0),project(t,1,0)],'#b0804d',1,[3,4]);
      stroke([project(0,t,0),project(1,t,0)],'#b0804d',1,[3,4]);
      if (!flat) stroke([project(t,0,0),project(t,0,1),project(t,1,1)],'#b0804d77',1,[3,4]);
    }
    if (flat) stroke([project(0,0,0),project(1,1,0)],'#638a7b',1.4,[5,4]);
    const xLabel=project(.5,0,0),yLabel=project(0,1,0);
    label('CURRENT RV',[xLabel[0],Math.min(height-8,xLabel[1]+37)]);
    label('NEXT RV',[yLabel[0],Math.max(13,yLabel[1]-20)]);
    if (!flat) label(controls.feature.value==='spread'?'SPREAD / bps':'BOOK SIZE',[width-12,22],'right');
    projected=visible.map((p,i) => ({i,p,screen:at(p.current,p.next,featureValue(p[controls.feature.value]))})).sort((a,b) => a.screen[2]-b.screen[2]);
    for (const item of projected) {
      ctx.beginPath();ctx.arc(item.screen[0],item.screen[1],flat?2.8:2.6,0,Math.PI*2);ctx.fillStyle=COLORS[item.p.regime]+'a6';ctx.fill();
    }
    const active=projected.find(item => item.i===selected);
    if (active) {
      const {p,screen} = active;
      if (!flat) stroke([screen,at(p.current,p.next,0)],'#194f4380',1,[3,3]);
      ctx.beginPath();ctx.arc(screen[0],screen[1],7,0,Math.PI*2);ctx.fillStyle='#fcfbf6';ctx.fill();ctx.strokeStyle='#194f43';ctx.lineWidth=2;ctx.stroke();
      ctx.beginPath();ctx.arc(screen[0],screen[1],3,0,Math.PI*2);ctx.fillStyle=COLORS[p.regime];ctx.fill();
    }
  }
  function drawPath(p) {
    const rect=resizeOne(pathCanvas,pathContext),w=rect.width,h=rect.height,c=pathContext;
    c.clearRect(0,0,w,h);
    const extent=Math.max(1,...p.values.map(Math.abs))*1.1;
    const x=i=>44+i/(p.values.length-1)*(w-60),y=v=>25+(1-v/extent)/2*(h-60);
    c.font='10px Arial';c.lineWidth=.8;
    for (const value of [-extent,0,extent]) {
      c.beginPath();c.strokeStyle='#d4dbcc';c.moveTo(44,y(value));c.lineTo(w-16,y(value));c.stroke();c.fillStyle='#626c64';c.textAlign='right';c.fillText(value.toFixed(1),38,y(value)+3);
    }
    c.textAlign='center';for (const sec of [0,300,600]) c.fillText(`${sec}s`,x(sec/5),h-10);
    c.textAlign='left';c.fillText('log bps',6,13);
    c.beginPath();c.strokeStyle=COLORS[p.regime];c.lineWidth=1.7;
    p.values.forEach((v,i) => { if (!i)c.moveTo(x(i),y(v));else {c.lineTo(x(i),y(p.values[i-1]));c.lineTo(x(i),y(v));} });c.stroke();
    pathCanvas.setAttribute('aria-label',`Stock ${p.stock}, window ${p.window}: current-window observed WAP path, log basis points. Linear height, range ±${extent.toFixed(1)} bps.`);
  }
  function inspect() {
    const p=visible[selected];
    controls.selected.value=selected;get('index').textContent=`${selected+1} / ${visible.length}`;
    const change=(p.next/p.current-1)*100;
    get('observation').innerHTML=`<p class="eyebrow">Selected observation / ${REGIMES[p.regime]} → ${REGIMES[p.nextRegime]}</p><h2 id="vol-observation-title">Stock ${p.stock} <span>· Window ${p.window}</span></h2><div class="vol-observation-values"><div><span>Current RV</span><b>${vol(p.current)}</b></div><div><span>Observed next RV</span><b>${vol(p.next)}</b></div><div><span>Change in volatility</span><b>${change>0?'+':''}${change.toFixed(1)}%</b></div><div><span>Mean spread</span><b>${(p.spread*1e4).toFixed(2)} bps</b></div></div><p class="vol-reading">${change<0?'Volatility decreased':'Volatility increased'}${p.regime===p.nextRegime?`, while the window stayed ${REGIMES[p.regime].toLowerCase()}.`:` and the regime changed from ${REGIMES[p.regime].toLowerCase()} to ${REGIMES[p.nextRegime].toLowerCase()}.`}</p><details class="vol-data-details"><summary>Read this window’s path values</summary><div class="vol-path-values">${p.values.map((v,i)=>`<span>${i*5}s: ${v.toFixed(3)} bps</span>`).join('')}</div></details>`;
    drawPath(p);
  }
  function table() {
    get('table').innerHTML=visible.map((p,i)=>`<tr><td><button type="button" data-observation="${i}" aria-label="Select stock ${p.stock}, window ${p.window}">Stock ${p.stock} · Window ${p.window}</button></td><td>${vol(p.current)}</td><td>${vol(p.next)}</td><td>${REGIMES[p.regime]} → ${REGIMES[p.nextRegime]}</td><td>${(p.spread*1e4).toFixed(2)}</td><td>${fmt(p.depth)}</td></tr>`).join('');
  }
  function select(index) { selected=index;inspect();draw();get('tooltip').hidden=true; }
  function filter(preferred) {
    const previous=preferred || visible[selected];
    visible=rows.filter(p => (controls.regime.value==='all'||p.regime===Number(controls.regime.value))&&(controls.movement.value==='all'||(controls.movement.value==='cooling'?p.next<p.current:p.next>p.current)));
    selected=Math.max(0,visible.indexOf(previous));
    controls.selected.max=visible.length-1;
    get('visible').textContent=`${number(visible.length)} OF ${number(rows.length)} WINDOWS`;
    table();inspect();draw();get('tooltip').hidden=true;
  }
  function example(kind) {
    controls.regime.value=kind==='cooling'?'2':'all';controls.movement.value=kind;
    const candidates=rows.filter(p => kind==='cooling'?p.regime===2&&p.nextRegime===2&&p.next<p.current:p.nextRegime>p.regime);
    const p=kind==='cooling'?candidates.sort((a,b)=>Math.abs(a.next/a.current-.86)-Math.abs(b.next/b.current-.86))[0]:candidates.sort((a,b)=>b.next/b.current-a.next/a.current)[0];
    filter(p);
  }
  controls.selected.oninput=()=>select(Number(controls.selected.value));
  controls.regime.onchange=()=>filter();controls.movement.onchange=()=>filter();
  for (const key of ['mode','feature','scale']) controls[key].onchange=()=>{get('tooltip').hidden=true;draw();};
  for (const key of ['yaw','tilt']) controls[key].oninput=draw;
  get('cooling').onclick=()=>example('cooling');get('heating').onclick=()=>example('heating');
  get('reset').onclick=()=>{controls.mode.value='3d';controls.feature.value='spread';controls.regime.value='all';controls.movement.value='all';controls.scale.value='log';controls.yaw.value=-33;controls.tilt.value=19;filter(rows[0]);};
  get('table').onclick=event=>{const button=event.target.closest('[data-observation]');if(button)select(Number(button.dataset.observation));};
  function hit(x,y) {
    let result=null,best=12;
    for (const point of projected) {const distance=Math.hypot(x-point.screen[0],y-point.screen[1]);if(distance<best){best=distance;result=point;}}
    return result;
  }
  canvas.onpointerdown=event=>{drag={x:event.clientX,y:event.clientY,yaw:Number(controls.yaw.value),tilt:Number(controls.tilt.value),moved:false};canvas.setPointerCapture(event.pointerId);};
  canvas.onpointermove=event=>{
    const tooltip=get('tooltip');
    if (drag) {
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
      if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true;
      tooltip.hidden=true;
      if(!is2D()&&drag.moved){controls.yaw.value=Math.max(-170,Math.min(170,drag.yaw+dx*.4));controls.tilt.value=Math.max(-60,Math.min(60,drag.tilt+dy*.3));draw();}
      return;
    }
    const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top,point=hit(x,y);
    canvas.style.cursor=point?'pointer':is2D()?'crosshair':'grab';tooltip.hidden=!point;
    if(point){tooltip.textContent=`Stock ${point.p.stock} · Window ${point.p.window} | ${vol(point.p.current)} → ${vol(point.p.next)}`;tooltip.style.left=`${Math.max(6,Math.min(width-230,x+12))}px`;tooltip.style.top=`${Math.max(6,Math.min(height-60,y+12))}px`;}
  };
  canvas.onpointerup=event=>{if(drag&&!drag.moved){const rect=canvas.getBoundingClientRect(),point=hit(event.clientX-rect.left,event.clientY-rect.top);if(point)select(point.i);}drag=null;};
  canvas.onpointercancel=()=>{drag=null;};canvas.onpointerleave=()=>{get('tooltip').hidden=true;};
  get('cutoff-note').textContent=`Training-wide thirds set the boundaries at ${vol(data.regimeCuts[0])} and ${vol(data.regimeCuts[1])}, displayed rounded here. The same full-precision cutoffs categorize the observed next-window target. These are descriptive full-training bands; model validation learns its cutoffs within each training fold.`;
  const resize=()=>{const rect=resizeOne(canvas,ctx);width=rect.width;height=rect.height;draw();drawPath(visible[selected]);};
  const observer=new ResizeObserver(resize);observer.observe(canvas);observer.observe(pathCanvas);
  const rect=resizeOne(canvas,ctx);width=rect.width;height=rect.height;
  filter();
  return ()=>observer.disconnect();
}
