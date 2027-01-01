(() => {
  'use strict';
  const canvas = document.getElementById('board'), c=canvas.getContext('2d');
  const backing = document.createElement('canvas');
  const box = document.getElementById('space'), stage=document.getElementById('game');
  const aim=document.getElementById('aim');
  const coord=i=>'ABCDEFGHIJKLMNO'[i%15] + (Math.floor(i/15)+1);
  const along=i=>56+(888/14)*i;
  const xy=i=>[along(i%15),along(Math.floor(i/15))];
  let width=0, focused=-1, press=null, frame, boardState={}, onPlay;
  const N=15, BLACK=1, WHITE=2;
  let born=0, keySquare=112;
  let L=0, PAD=0, CELL=0, DPR=1, glassAlpha=.11, baked=-1;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function layout(){
    const w=box.clientWidth,h=box.clientHeight;
    let b,p,type;
    if(w>=752 && h>=559 && w>=h*.83) {
      const low= w<885 || h<675;
      type=low?'low':'wide';
      p=Math.min(360,Math.max(low?266:312,Math.floor(w*.284)));
      b=Math.floor(Math.min(738,h-(low?92:136),w-p-(low?40:69)));
    } else if(w>=468 && w>h*1.24) {
      type='strip'+(h<257?' short':'');
      p=Math.min(276,Math.max(171,Math.floor(w*.32)));
      b=Math.max(134,Math.min(h-25,w-p-34));
    } else {
      const mini=h<606, micro=h<480;
      type='phone'+(mini?' mini':'')+(micro?' micro':'')+(w<365?' tiny':'');
      p=Math.max(253,Math.min(566,w-(w>=365?24:16)));
      b=Math.max(149,Math.min(p,h-(micro?106:mini?171:316)));
    }
    stage.className=type;
    stage.style.setProperty('--p',p+'px');
    stage.style.setProperty('--b',b+'px');
    cancelPointer();
    const pixels=Math.round(Math.min(2100,b*Math.min(3,window.devicePixelRatio||1)));
    if (width!==pixels || b!==L) {
      width=pixels;
      L=b; PAD=along(0)*L/1000; CELL=(L-PAD*2)/(N-1); DPR=width/L;
      canvas.width=canvas.height=backing.width=backing.height=pixels;
      baked=-1; draw();
    }
  }
  function circle(g,x,y,r,fill){
    g.fillStyle=fill; g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  }
  // Original glass, grid and stones are painted at CSS size, scaled by the canvas DPR.
  function stoneGradient(c, cx, cy, r, color) {
    var g = c.createRadialGradient(cx - r * 0.36, cy - r * 0.42, r * 0.08, cx, cy, r * 1.06);
    if (color === BLACK) {
      g.addColorStop(0, '#78818e');
      g.addColorStop(0.38, '#262b33');
      g.addColorStop(1, '#05070a');
    } else {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.55, '#f6f8fb');
      g.addColorStop(1, '#c9d3e0');
    }
    return g;
  }

  function paintScene(c) {
    // 磨砂玻璃：半透明冷白，透出下方被模糊的背景
    var ga = (typeof glassAlpha === 'number' ? glassAlpha : 0.11);
    var bg = c.createLinearGradient(0, 0, L, L);
    bg.addColorStop(0, 'rgba(250,250,250,' + (ga + 0.07).toFixed(3) + ')');
    bg.addColorStop(0.46, 'rgba(230,234,241,' + ga.toFixed(3) + ')');
    bg.addColorStop(1, 'rgba(204,212,224,' + (ga + 0.03).toFixed(3) + ')');
    c.fillStyle = bg;
    c.fillRect(0, 0, L, L);

    // 磨砂颗粒（固定的伪随机点，营造磨砂面）
    c.save();
    c.fillStyle = '#ffffff';
    c.globalAlpha = 0.035;
    var seed = 20240517;
    for (var q = 0; q < 900; q++) {
      seed = (seed * 9301 + 49297) % 233280;
      var rx = (seed / 233280) * L;
      seed = (seed * 9301 + 49297) % 233280;
      var ry = (seed / 233280) * L;
      c.fillRect(rx, ry, 1.1, 1.1);
    }
    c.restore();

    // 斜向玻璃反光条
    c.save();
    c.globalAlpha = 0.022;
    var sheen = c.createLinearGradient(0, L * 0.55, L, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.42, 'rgba(255,255,255,1)');
    sheen.addColorStop(0.58, 'rgba(255,255,255,1)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sheen;
    c.fillRect(0, 0, L, L);
    c.restore();

    // 网格：白色垫底 + 深色压线，玻璃变透后线条依然可辨
    var gw = Math.max(1, L / 640);
    c.beginPath();
    for (var i = 0; i < N; i++) {
      var p = PAD + i * CELL;
      c.moveTo(PAD, p); c.lineTo(L - PAD, p);
      c.moveTo(p, PAD); c.lineTo(p, L - PAD);
    }
    c.strokeStyle = 'rgba(255,255,255,0.34)';
    c.lineWidth = gw + 1.1;
    c.stroke();
    c.strokeStyle = 'rgba(16,30,50,0.62)';
    c.lineWidth = gw;
    c.stroke();

    c.strokeStyle = 'rgba(255,255,255,0.34)';
    c.lineWidth = Math.max(1.6, L / 460) + 1.2;
    c.strokeRect(PAD, PAD, L - PAD * 2, L - PAD * 2);
    c.strokeStyle = 'rgba(32,48,70,0.58)';
    c.lineWidth = Math.max(1.6, L / 460);
    c.strokeRect(PAD, PAD, L - PAD * 2, L - PAD * 2);

    var stars = [[3, 3], [11, 3], [3, 11], [11, 11], [7, 7]];
    c.fillStyle = 'rgba(34,50,72,0.68)';
    for (var s2 = 0; s2 < stars.length; s2++) {
      c.beginPath();
      c.arc(PAD + stars[s2][0] * CELL, PAD + stars[s2][1] * CELL, Math.max(1.7, CELL * 0.058), 0, Math.PI * 2);
      c.fill();
    }

    // 边缘雾化：磨砂玻璃越靠边越白
    var hazeK = Math.min(1, L / 700);
    var haze = c.createRadialGradient(L / 2, L / 2, L * 0.2, L / 2, L / 2, L * 0.74);
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(0.72, 'rgba(250,253,255,' + (0.03 * hazeK).toFixed(3) + ')');
    haze.addColorStop(1, 'rgba(250,253,255,' + (0.08 * hazeK).toFixed(3) + ')');
    c.fillStyle = haze;
    c.fillRect(0, 0, L, L);

    // 极轻暗角，玻璃板更像一块实体
    var vig = c.createRadialGradient(L / 2, L / 2, L * 0.34, L / 2, L / 2, L * 0.80);
    vig.addColorStop(0, 'rgba(8,16,28,0)');
    vig.addColorStop(1, 'rgba(8,16,28,0.10)');
    c.fillStyle = vig;
    c.fillRect(0, 0, L, L);

    // 玻璃四边内阴影：让边缘有厚度
    var edge = c.createLinearGradient(0, 0, 0, L);
    edge.addColorStop(0, 'rgba(255,255,255,0.10)');
    edge.addColorStop(0.06, 'rgba(255,255,255,0)');
    edge.addColorStop(0.94, 'rgba(60,88,124,0)');
    edge.addColorStop(1, 'rgba(60,88,124,0.09)');
    c.fillStyle = edge;
    c.fillRect(0, 0, L, L);

    // 顶部柔光
    var sh = c.createLinearGradient(0, 0, 0, L * 0.34);
    sh.addColorStop(0, 'rgba(255,255,255,0.03)');
    sh.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sh;
    c.fillRect(0, 0, L, L * 0.34);
  }

  function paintStone(c, cx, cy, r, color, scale, alpha) {
    c.save();
    c.globalAlpha = alpha === undefined ? 1 : alpha;
    if (scale !== undefined && scale !== 1) {
      c.translate(cx, cy); c.scale(scale, scale); c.translate(-cx, -cy);
    }
    c.shadowColor = color === BLACK ? 'rgba(14,24,38,0.54)' : 'rgba(24,42,66,0.42)';
    c.shadowBlur = r * (color === BLACK ? 0.56 : 0.46);
    c.shadowOffsetY = r * 0.22;
    c.fillStyle = stoneGradient(c, cx, cy, r, color);
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;

    c.lineWidth = Math.max(0.9, r * 0.06);
    c.strokeStyle = color === BLACK ? 'rgba(255,255,255,0.42)' : 'rgba(36,56,82,0.48)';
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();

    c.globalAlpha = (alpha === undefined ? 1 : alpha) * (color === BLACK ? 0.26 : 0.55);
    var hg = c.createRadialGradient(cx - r * 0.38, cy - r * 0.44, 0, cx - r * 0.38, cy - r * 0.44, r * 0.72);
    hg.addColorStop(0, color === BLACK ? '#b9c2cf' : '#ffffff');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hg;
    c.beginPath(); c.arc(cx, cy, r * 0.92, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function mark(c,lx,ly){
    c.save();
    c.beginPath();
    c.arc(lx, ly, CELL * 0.125, 0, Math.PI * 2);
    c.fillStyle = '#ff7b5f';
    c.shadowColor = 'rgba(255,123,95,.95)';
    c.shadowBlur = CELL * 0.32;
    c.fill();
    c.restore();
  }
  function stone(g,i,isBlack,scale,opacity,label,last){
    const x=PAD+(i%N)*CELL, y=PAD+Math.floor(i/N)*CELL;
    paintStone(g,x,y,CELL*.452,isBlack?BLACK:WHITE,scale,opacity);
    if(label){
      g.save();
      g.textAlign='center'; g.textBaseline='middle'; g.fillStyle=last?(isBlack?'#ff967a':'#c4311e'):isBlack?'#fff':'#132442';
      g.font='bold '+CELL*(label>99?.34:.4)+'px Arial';
      g.fillText(label,x,y+CELL*.02);g.restore();
    }else if(last)mark(g,x,y);
  }
  // Composite glass from a clean snapshot; painting over old alpha would make it opaque.
  // Keep expensive per-stone shadows out of animation and pointer-move frames.
  function snapshot(moves,numbers,count){
    const g=backing.getContext('2d');
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,width,width);
    g.setTransform(DPR,0,0,DPR,0,0);
    paintScene(g);
    for(let j=0;j<count;j++){
      stone(g,moves[j],j%2===0,1,1,numbers?j+1:0,j===moves.length-1);
    }
    baked=count;
  }
  function draw(){
    if(!width)return;
    const {moves=[],side=1,locked,selection=-1,win=[],numbers=false}=boardState;
    const t=reduce.matches||!born?1:Math.min(1,(performance.now()-born)/240);
    const count=t<1&&moves.length?moves.length-1:moves.length;
    if(baked!==count)snapshot(moves,numbers,count);
    c.setTransform(1,0,0,1,0,0);
    c.clearRect(0,0,width,width);
    c.drawImage(backing,0,0);
    c.setTransform(DPR,0,0,DPR,0,0);
    if(count<moves.length){
      const e=1-(1-t)**3;
      stone(c,moves[count],count%2===0,.62+.38*e,.35+.65*e,numbers?count+1:0,false);
    }
    if(!locked&&focused>=0&&!moves.includes(focused))stone(c,focused,side===1,1,.48,0,false);
    c.setTransform(width/1000,0,0,width/1000,0,0);
    if(win.length){
      c.beginPath();c.moveTo(...xy(win[0]));c.lineTo(...xy(win[win.length-1]));
      c.strokeStyle='#ff7059';c.lineWidth=7;c.lineCap='round';c.stroke();
    }
    if(selection>=0&&!locked){
      const [x,y]=xy(selection);
      circle(c,x,y,25,'#11e8d077');c.lineWidth=7;c.strokeStyle='#fff9d8';c.stroke();
      c.lineWidth=4;c.strokeStyle='#007b80';c.stroke();
    }
    cancelAnimationFrame(frame);
    if(t<1)frame=requestAnimationFrame(draw);
  }
  function hit(e){
    const r=canvas.getBoundingClientRect();
    const convert=t=>Math.round((t/r.width*1000-56)*14/888);
    const x=convert(e.clientX-r.left),y=convert(e.clientY-r.top);
    return x>=0&&x<=14&&y>=0&&y<=14?x+15*y:-1;
  }
  function cancelPointer(){
    press=null;focused=-1;aim.hidden=true;
    draw();
  }
  function aimAt(e){
    const n=hit(e);
    if(press!==null && e.pointerType!=='mouse' && n>=0){
      const [x,y]=xy(n);
      aim.textContent=coord(n)+(boardState.moves.includes(n)?' · 已占':'');aim.hidden=false;
      const r=canvas.getBoundingClientRect(), safeTop=box.getBoundingClientRect().top;
      const pad=aim.offsetWidth/2,py=y*r.height/1000;
      aim.style.left=Math.max(pad,Math.min(r.width-pad,x*r.width/1000))+'px';
      // In a short landscape viewport there may be no space above the first row.
      const below=r.top+py-safeTop<28+aim.offsetHeight;
      aim.style.top=(py+(below?28+aim.offsetHeight:-28))+'px';
    }else aim.hidden=true;
    if(n!==focused){focused=n;draw()}
  }
  canvas.addEventListener('pointerdown',e=>{
    if(boardState.locked||press!==null||e.button!==0||!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);press=e.pointerId;aimAt(e);
  });
  canvas.addEventListener('pointermove',e=>{if(press===e.pointerId||(e.pointerType==='mouse'&&press===null))aimAt(e)});
  canvas.addEventListener('pointerleave',()=>{if(press===null)cancelPointer()});
  canvas.addEventListener('pointercancel',cancelPointer);
  canvas.addEventListener('pointerup',e=>{
    if(press!==e.pointerId)return;
    const n=hit(e);cancelPointer();
    if(n>=0&&!boardState.locked){keySquare=n;onPlay(n)}
  });
  canvas.addEventListener('blur',cancelPointer);
  canvas.addEventListener('keydown',e=>{
    if(boardState.locked)return;
    let x=keySquare%15,y=Math.floor(keySquare/15);
    switch(e.key){
      case 'ArrowUp':y--;break;case 'ArrowDown':y++;break;case 'ArrowLeft':x--;break;case 'ArrowRight':x++;break;
      case 'Enter':case ' ':e.preventDefault();if(!e.repeat)onPlay(keySquare);return;
      default:return;
    }
    e.preventDefault();
    keySquare=focused=Math.max(0,Math.min(14,x))+15*Math.max(0,Math.min(14,y));draw();
  });
  window.IslandBoard={
    init(fn){
      onPlay=fn; layout();
      if(window.ResizeObserver)new ResizeObserver(layout).observe(box);
      window.addEventListener('resize',layout);
    },
    setGlassAlpha(value){
      if(!Number.isFinite(value))return;
      const alpha=Math.max(.06,Math.min(.15,value));
      if(alpha===glassAlpha)return;
      glassAlpha=alpha;baked=-1;draw();
    },
    show(next,animate=false){
      const changed=next.moves.length!==boardState.moves?.length||next.moves.some((m,j)=>boardState.moves[j]!==m);
      const keepPress=press!==null&&!changed&&!next.locked&&next.side===boardState.side;
      if(changed||next.numbers!==boardState.numbers||animate)baked=-1;
      if(animate)born=performance.now();else if(changed)born=0;
      boardState={...next,moves:next.moves.slice()};
      canvas.classList.toggle('lock',!!next.locked);
      if(keepPress)draw();else cancelPointer();
    },coord
  };
})();
