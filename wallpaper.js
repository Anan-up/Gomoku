(() => {
  'use strict';
  const byId = id=>document.getElementById(id);
  const surface=byId('scenery'), still=byId('still'), video=byId('wallVideo'), veil=byId('veil');
  const media = path=>window.embeddedFiles?.[path] || './'+path;
  const pictures = ['island.webp','bloom.webp','aurora.webp',...Array.from({length:17},(_,i)=>
    'walls/bg'+String(i+1).padStart(2,'0')+(i===3?'.webp':'.jpg'))];
  const luma=[61,100,75,95,160,187,197,182,184,142,181,166,146,142,105,135,186,190,162,160];
  const labels=['星岛','樱海','极光','夜读','晨曦','午后','甜梦','晴窗','小憩','雪落','早餐','莲池','向阳','流光','星夜','雨后','花信','海风','晴空','夏日'];
  const DYNAMIC=pictures.length;
  let data,save,rotation,resize,current='',paused=false,seq=0;
  const positions={};
  function format(){
    if(data.orientation)return data.orientation===1?'landscape':'portrait';
    const w=surface.clientWidth,h=surface.clientHeight,s=window.Host?.container;
    if(s?.deviceType==='phone'&&['portrait','landscape'].includes(s.orientation)&&w/h>=.72&&w/h<1.5)return s.orientation;
    return w>h?'landscape':'portrait';
  }
  function play(){
    if(!data||paused||document.hidden||data.theme!==DYNAMIC||!video.paused||!video.hasAttribute('src'))return;
    video.muted=true;
    try{video.play()?.catch(()=>{})}catch{}
  }
  function stop(){
    if(video.dataset.orientation && video.currentTime>0)positions[video.dataset.orientation]=video.currentTime;
    video.pause();video.classList.remove('visible');
  }
  function draw(){
    if(!data)return;
    const live=data.theme===DYNAMIC;
    const dir=format();
    const key=live?dir:'still-'+data.theme;
    if(key===current){play();syncPanel();return}
    const id=++seq;
    current=key;stop();
    surface.dataset.live=String(live);
    byId('stars').hidden=data.theme>=3;
    if(live){
      const poster=media('assets/video/'+dir+'.jpg');
      still.style.backgroundImage='url("'+poster+'")';
      still.style.backgroundPosition='center';
      video.dataset.orientation=dir;
      video.poster=poster;
      video.muted=true;video.defaultMuted=true;video.loop=true;
      video.onloadedmetadata=()=>{
        if(id!==seq)return;
        const t=positions[dir];
        if(t>0&&t<video.duration-.2)try{video.currentTime=t}catch{}
      };
      video.onplaying=()=>{if(id===seq&&!document.hidden&&!paused)video.classList.add('visible')};
      video.onerror=()=>{if(id===seq){video.classList.remove('visible');syncPanel()}};
      video.src=media('assets/video/'+dir+'.mp4');
      veil.style.background='linear-gradient(180deg,rgba(5,8,12,.34),rgba(5,8,12,.15) 30%,rgba(5,8,12,.15) 62%,rgba(4,6,10,.40))';
      IslandBoard.setGlassAlpha(.13);
      play();
    }else{
      if(video.hasAttribute('src')){
        video.onloadedmetadata=video.onplaying=video.onerror=null;
        video.removeAttribute('src');video.removeAttribute('poster');video.load();
        delete video.dataset.orientation;
      }
      const n=data.theme,lum=luma[n]/255,v=Math.max(.10,Math.min(.58,.12+(lum-.12)*.62));
      still.style.backgroundImage='url("'+media(pictures[n])+'")';
      still.style.backgroundPosition=n<3?'10% center':n===4?'70% center':n===18?'43% center':'center';
      veil.style.background='linear-gradient(180deg,rgba(5,8,12,'+(v+.22)+'),rgba(5,8,12,'+v+') 30%,rgba(5,8,12,'+v+') 62%,rgba(4,6,10,'+(v+.3)+'))';
      IslandBoard.setGlassAlpha(Math.max(.06,Math.min(.15,.18-lum*.10)));
    }
    syncPanel();
  }
  function rotate(){
    clearTimeout(rotation);
    if(!paused&&!document.hidden&&data.rotate&&data.theme!==DYNAMIC){
      rotation=setTimeout(()=>{data.theme=(data.theme+1)%DYNAMIC;save();draw();rotate()},60000);
    }
  }
  function syncPanel(){
    if(byId('sheet').dataset.screen!=='theme'||byId('shade').hidden)return;
    const active=data.theme===DYNAMIC;
    const state=byId('wallStatus');
    if(!state)return;
    state.textContent=active?(format()==='portrait'?'竖屏':'横屏')+(video.error?' · 静态预览':data.orientation?' · 已固定':' · 自动'):(labels[data.theme]+(data.rotate?' · 每分钟轮换':' · 静态'));
    for(const b of byId('sheet').querySelectorAll('[data-action]')){
      const [k,v]=b.dataset.action.split(':');
      const now=({themePick:data.theme,orientation:data.orientation,rotate:data.rotate,number:data.numbers})[k];
      if(now!==undefined)b.setAttribute('aria-pressed',String(+v===now&&(k!=='orientation'||active)));
    }
  }
  function pick(k,value){
    if(k==='orientation'){data.theme=DYNAMIC;data.rotate=0}
    if(k==='rotate'&&value===1&&data.theme===DYNAMIC)data.theme=data.lastStatic??3;
    if(k==='theme'&&value===DYNAMIC)data.rotate=0;
    if(k==='theme'&&value!==DYNAMIC)data.lastStatic=value;
    data[k]=value;save();draw();rotate();
  }
  function gallery(button,pressed){
    const group=[...pictures.keys()].slice(3).concat([0,1,2]);
    return '<div class="wall">'+group.map(n=>button('themePick:'+n,
      '<i style="background-position:'+(n%5)*25+'% '+Math.floor(n/5)*100/3+'%"></i><span>'+labels[n]+'</span>',
      '','',pressed(data.theme===n)+' aria-label="静态壁纸 '+labels[n]+'"')).join('')+'</div>';
  }
  function resizeVideo(){clearTimeout(resize);resize=setTimeout(()=>{if(data.theme===DYNAMIC)draw()},100)}
  function sleep(){paused=true;stop();clearTimeout(rotation)}
  function wake(){paused=false;draw();rotate()}
  window.Wallpaper={
    media,pick,gallery,syncPanel,
    init(state,persist){
      data=state;save=persist;
      const canvas=document.createElement('canvas');canvas.width=canvas.height=100;
      const g=canvas.getContext('2d'),grain=g.createImageData(100,100);
      for(let j=0;j<grain.data.length;j+=4){
        const value=Math.random()<.5?255:0;
        grain.data[j]=grain.data[j+1]=grain.data[j+2]=value;grain.data[j+3]=Math.random()*8;
      }
      g.putImageData(grain,0,0);
      try{document.documentElement.style.setProperty('--grain','url("'+canvas.toDataURL()+'")')}catch{}
      document.documentElement.style.setProperty('--wall-thumbs','url("'+media('walls/thumbs.webp')+'")');
      document.documentElement.style.setProperty('--wall-preview','url("'+media('assets/video/landscape.jpg')+'")');
      window.addEventListener('resize',resizeVideo);
      window.addEventListener('orientationchange',resizeVideo);
      window.addEventListener('toyviewport',resizeVideo);
      if(window.ResizeObserver)new ResizeObserver(resizeVideo).observe(surface);
      window.addEventListener('toyclose',sleep);
      window.addEventListener('pageshow',wake);
      document.addEventListener('visibilitychange',()=>document.hidden?sleep():wake());
      document.addEventListener('pointerup',play,true);
      document.addEventListener('keydown',play,true);
      draw();rotate();
    }
  };
})();
