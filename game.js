(() => {
'use strict';
const $ = id => document.getElementById(id);
const B=IslandBoard;
const modeNames=['人机对弈','同屏双人'], names=['','黑棋','白棋'];
const icons = {
  cpu:'M12 5V2m-2 0h4M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm3 5v2m8-2v2M1 12v3m22-3v3',
  users:'M15 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-3-10a4 4 0 0 1 0 7M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
  flag:'M5 22V4q4-3 8-1t7 0v11q-3 2-7 0t-8 1',
  speaker:'M11 4 5 9H2v6h3l6 5ZM15 9q3 3 0 6m3-9q6 6 0 12',
  muted:'M11 4 5 9H2v6h3l6 5ZM16 10l5 5m0-5-5 5',
  image:'M4 4h16q1.5 0 1.5 2v12q0 2-2 2h-15q-2 0-2-2V6Q2.5 4 4 4ZM3 17l6-6 5 5 3-3 4 4M16 8a1 1 0 1 0 .001 0Z',
  settings:'M9.7 2h4.6l.7 2.6 2 .95 2.4-.85 2.3 4-1.85 1.9v2.8l1.85 1.9-2.3 4-2.4-.85-2 .95-.7 2.6H9.7L9 19.4l-2-.95-2.4.85-2.3-4 1.85-1.9v-2.8L2.3 8.7l2.3-4 2.4.85 2-.95ZM15.4 12a3.4 3.4 0 1 0-6.8 0 3.4 3.4 0 1 0 6.8 0',
  undo:'m9 4-6 6 6 6M4 10h10a6 6 0 0 1 6 6v3',
  reset:'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',
  book:'M12 5Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 1v15',
  share:'M18 9a3 3 0 1 0 0-6 3 3 0 1 0 0 6M6 15a3 3 0 1 0 0-6 3 3 0 1 0 0 6m12 6a3 3 0 1 0 0-6 3 3 0 1 0 0 6M9 11l6-4m-6 6 6 4',
  close:'M6 6l12 12M6 18 18 6',
  next:'m9 6 6 6-6 6',back:'m15 6-6 6 6 6',
  help:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20M9.5 9a2.5 2.5 0 1 1 4.5 1.5L12 13v1m0 3h.01',
  shuffle:'M3 6h3c4 0 8 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3'
};
const icon=k=>k?'<svg aria-hidden="true" viewBox="0 0 24 24" class="icon"><path d="'+icons[k]+'"/></svg>':'';
const stone=c=>'<i class="stone '+(c===2?'white':'')+'"></i>';
const button=(action,text,path='',cls='',attrs='')=>'<button class="'+cls+'" data-action="'+action+'" '+attrs+'>'+icon(path)+text+'</button>';
const btn=(a,t,k='',cls='',attrs='')=>button(a,t,k,'btn '+cls,attrs);
const pressed=v=>'aria-pressed="'+!!v+'"';
const disabled=v=>v?'disabled':'';
const prefsKey='star_isle_prefs_v2';
const data={theme:20,orientation:0,rotate:0,lastStatic:3,numbers:0,music:1,effects:1,confirm:0};
// These boards only exist while this page is open.
const games=[];
let game, ticket=0, resultTimer, toastTimer, resultPending=false, replay=-1, choosing=-1;
let thinking=false, screen='', dialogId=0, prevFocus=null;
let latest=null;
const played=()=>game.x.length, side=()=>played()%2+1;
const base=(g=game)=>g.m===0?1:0;
const valid=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;
const fresh=(m=0)=>({m,c:m?1:2,undos:0,x:m?[]:[112]});
function boardFor(x){
  const a=new Int8Array(225);
  x.forEach((n,j)=>a[n]=1+j%2);
  return a;
}
function lineFor(b,n){
  const col=b[n];
  if(!col)return [];
  for(const [dx,dy] of [[0,1],[1,0],[1,1],[1,-1]]){
    const line=[n];
    for(const sign of [-1,1]){
      let x=n%15,y=Math.floor(n/15);
      for(;;){
        x+=sign*dx;y+=sign*dy;
        if(x<0||x>=15||y<0||y>=15||b[x+y*15]!==col)break;
        if(sign===1)line.push(x+y*15);else line.unshift(x+y*15);
      }
    }
    if(line.length>=5)return line;
  }
  return [];
}
function check(g=game){
  const {x}=g,n=x.length;
  if(n>=9){
    const line=lineFor(boardFor(x),x[n-1]);
    if(line.length)return {win:n%2?1:2,line};
  }
  return n===225?{win:3}:{};
}
try{
  const raw=JSON.parse(localStorage.getItem(prefsKey)||'null');
  if(raw){
    for(const k of Object.keys(data)){
      if(valid(raw[k],({theme:21,orientation:3,lastStatic:20})[k]||2))data[k]=raw[k];
    }
  }
}catch{}
function storePreferences(){
  try{localStorage.setItem(prefsKey,JSON.stringify(data))}catch{}
}
function toast(msg,ms=2200){
  $('toast').textContent=msg;$('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,ms);
}
// The three original audio assets share the same host/visibility gates.
const bgm=$('bgm'), undoClip=$('undoSfx'), endClip=$('sfx');
const normalVolume=.34, quietVolume=.09;
let endDelay,duckTimer,closed=false,ducked=false,priorMix=[1,1];
const audioAllowed=()=>!document.hidden&&!closed&&!Host.videoAudible;
function setVolume(el,v){try{el.volume=v}catch{}}
setVolume(bgm,normalVolume);
setVolume(undoClip,.9);
setVolume(endClip,1);
function restoreMusic(){
  clearTimeout(duckTimer);ducked=false;setVolume(bgm,normalVolume);
}
function stopClip(clip){
  clip.pause();
  if(clip.currentTime)try{clip.currentTime=0}catch{}
}
function stopEffects(){
  clearTimeout(endDelay);stopClip(endClip);stopClip(undoClip);restoreMusic();
}
function startClip(clip,fail=()=>{}){
  try{clip.play()?.catch(fail)}catch{fail()}
}
function syncAudio(){
  if(!audioAllowed()||!data.effects)stopEffects();
  if(!audioAllowed()||!data.music)bgm.pause();
  else if(bgm.paused){
    setVolume(bgm,ducked?quietVolume:normalVolume);
    startClip(bgm);
  }
}
function queueEnd(){
  if(!audioAllowed()||!data.effects)return;
  clearTimeout(endDelay);
  endDelay=setTimeout(()=>{
    if(!audioAllowed()||!data.effects)return;
    stopClip(endClip);
    ducked=true;setVolume(bgm,quietVolume);
    clearTimeout(duckTimer);duckTimer=setTimeout(restoreMusic,12000);
    startClip(endClip,()=>{if(endClip.paused)restoreMusic()});
  },240);
}
endClip.addEventListener('ended',restoreMusic);
endClip.addEventListener('error',restoreMusic);
function soundUI(){
  const on=data.music||data.effects;
  $('sound').innerHTML=icon(on&&!Host.videoAudible?'speaker':'muted');
  $('sound').title=(on?'关闭':'开启')+'游戏声音'+(Host.videoAudible?'（视频播放中，暂时静音）':'');
  $('sound').setAttribute('aria-label',$('sound').title);
  if($('audioNotice'))$('audioNotice').textContent=Host.videoAudible?' · 视频播放中，暂时静音':'';
}
function toggleAll(){
  if(data.music||data.effects){priorMix=[data.music,data.effects];data.music=data.effects=0}
  else [data.music,data.effects]=priorMix;
  syncAudio();storePreferences();soundUI();
  toast(!(data.music||data.effects)?'游戏已静音':Host.videoAudible?'视频播放中，暂时静音':'游戏声音已开启',1350);
}
// Retry on real taps and key presses when the browser blocks autoplay.
function unlock(e){
  if(e.target?.closest?.('[data-action="sound"],[data-action^="music:"],[data-action^="effects:"]'))return;
  if(bgm.paused&&data.music&&audioAllowed())syncAudio();
}
for(const type of ['pointerdown','pointerup','keydown','click'])document.addEventListener(type,unlock,true);
window.addEventListener('toyaudio',()=>{syncAudio();soundUI()});
function halt(){
  stopEffects();
  ticket++;Brain.cancel();thinking=false;
  clearTimeout(resultTimer);resultPending=false;
  choosing=-1;
}
function switchTo(g){
  halt();replay=-1;latest=null;game=g;
  games[g.m]=g;
  close();render();respond();
}
function resume(m){
  if(!valid(m,2))return;
  switchTo(games[m]||fresh(m));
}
function coordInfo(r){
  return r ? (r.depth?'深度 '+r.depth+' · '+Math.round((r.nodes||0)/100)/10+'k 节点 · ':'')+B.coord(r.move) : '';
}
async function respond(){
  if(document.hidden||replay!==-1||thinking||game.m!==0||side()===game.c||check().win)return;
  const turn=++ticket;
  thinking=true;
  render();
  const t=Date.now();
  let move;
  try{
    const r=await Brain.think({board:boardFor(game.x),color:1,level:2,onProgress:p=>{
      if(turn===ticket){latest=p;engineReadout()}
    }});
    if(!r||turn!==ticket)return;
    move=r.move;latest=r;
  }catch{move=-1}
  await new Promise(resolve=>setTimeout(resolve,Math.max(0,315-(Date.now()-t))));
  if(turn!==ticket)return;
  if(!valid(move,225)||game.x.includes(move)){
    move=boardFor(game.x).indexOf(0);
    if(move===-1){thinking=false;render();return}
  }
  thinking=false;place(move);
}
function place(n){
  $('toast').hidden=true;
  choosing=-1;
  game.x.push(n);
  const state=check();
  render(true);
  if(state.win){
    queueEnd();
    resultPending=true;
    resultTimer=setTimeout(()=>{
      if(resultPending&&!screen)endDialog();
    },520);
  }else respond();
}
function play(n){
  if(thinking||screen||replay!==-1||check().win||document.hidden)return;
  if(game.x.includes(n))return toast('这里已有棋子',950);
  if(game.m!==1&&side()!==game.c)return;
  if(data.confirm&&choosing!==n){choosing=n;render();return}
  place(n);
}
function canUndo(){
  return played()>base()&&replay===-1;
}
function undo(){
  if(!canUndo())return;
  halt();latest=null;
  do{game.x.pop()}while(game.m!==1&&played()>base()&&side()!==game.c);
  game.undos++;
  close();
  if(data.effects&&audioAllowed())startClip(undoClip);
  render();respond();
  toast('本局已悔棋 '+game.undos+' 次',1100);
}
function startOver(){
  const next=()=>switchTo(fresh(game.m));
  if(played()<=base()||check().win)return next();
  ask('重新开局？','本局已有 '+played()+' 手。重新开局会替换当前棋谱。',next,'确认开局');
}
function resultText(s){
  if(s.win===3)return '和棋';
  if(game.m===1)return names[s.win]+'获胜';
  return s.win===game.c?'你赢了！':'苦行山获胜';
}
function endDialog(){
  const s=check(); if(!s.win)return;
  resultPending=false;
  const summary=modeNames[game.m]+' · 共 '+played()+' 手'+(s.win===3?'': ' · '+names[s.win]+'在 '+B.coord(game.x[played()-1])+' 连成五子');
  const stats=(game.m===0?'你执白走了 '+Math.floor(played()/2)+' 步 · ':'')+'悔棋 '+game.undos+' 次';
  show(resultText(s),'result','<p>'+summary+'</p><p class="summary">'+stats+'</p>'+
    '<div class="two">'+btn('log','回看棋谱','book')+btn('undo','悔棋','undo')+'</div>'+
    btn('new','再来一局','reset','primary'));
}
function options(){
  if(game.m===1)return '<div class="duoTitle">同屏双人</div><div class="row"><span class="label">黑棋先行 · 轮流落子</span>'+btn('help','规则','help')+'</div>';
  return '<div class="row roles"><span>'+stone(1)+' 电脑先手</span><span>'+stone(2)+' 你执白</span></div>'+
    '<div class="engineLine">'+icon('cpu')+'<span id="analysisText"></span></div>';
}
function engineReadout(){
  const out=$('analysisText'); if(!out)return;
  const pos=B.coord(game.x[played()-1]);
  out.textContent=replay>=0?'棋谱回看 · '+replay+' 手':thinking?
    (latest?.depth?'搜索 '+latest.depth+' 层 · '+Math.round(latest.nodes/100)/10+'k 节点':'正在推演下一手…'):
    played()===1?'H8 · 天元开局':check().win?'对局结束 · 最后一手 '+pos:
    latest?.vcf?'连续冲四 · '+pos:latest?.depth?'搜索 '+latest.depth+' 层 · 落子 '+pos:'上一手 · '+pos;
}
function multi(label,action,items,selected){
  return '<div class="optionRow"><span class="label">'+label+'</span><div class="multi">'+
    items.map((t,j)=>button(action+':'+j,t,'','',pressed(selected===j))).join('')+'</div></div>';
}
function person(c,title,playing){
  const ai=game.m===0&&c===1;
  const path=ai?'assets/avatar-ai.png':'cat'+c+'.webp';
  return '<div class="person '+(playing?'current':'')+(ai&&thinking?' thinking':'')+'"><div class="avatar"><img src="'+Wallpaper.media(path)+'" alt="'+(ai?'苦行山 · ':'')+names[c]+'">'+stone(c)+'</div><span class="name">'+title+'</span></div>';
}
function render(anim=false){
  const s=check(), n=played(), reviewing=replay>=0, two=game.m===1;
  const active=reviewing||s.win?0:side();
  $('modes').innerHTML=modeNames.map((m,j)=>button('mode:'+j,m,['cpu','users'][j],'',pressed(j===game.m))).join('');
  soundUI();
  $('players').innerHTML=person(game.c,two?'黑方':'你',active===game.c)+'<div class="vs">VS</div>'+person(3-game.c,two?'白方':'苦行山',active===3-game.c);
  const prompt=choosing>=0?'再点 '+B.coord(choosing)+' 确认':(two?'轮到'+names[active]:'轮到你落子');
  $('turn').textContent=reviewing?'棋谱回看':s.win?resultText(s):thinking?'思考中…':prompt;
  $('count').textContent=reviewing?replay+' / '+n+' 手':two?'共 '+n+' 手':'你已走 '+Math.floor(n/2)+' 步';
  $('count').title=coordInfo(latest);
  $('options').innerHTML=options();
  engineReadout();
  $('links').innerHTML=button('log','棋谱','book')+button('share','邀请好友','share');
  $('actions').classList.toggle('playing',!reviewing&&!s.win);
  if(reviewing){
    $('actions').innerHTML=button('prev','上手','back','',''+disabled(!replay))+button('next','下手','next','',disabled(replay===n))+
      button('log','棋谱','book','mobileOnly')+button('exit','返回对局','','primary');
  }else{
    const undoLabel='悔棋'+(game.undos?'<small class="undoBadge">'+(game.undos>99?'99+':game.undos)+'</small>':'');
    $('actions').innerHTML=button('undo',undoLabel,'undo',game.undos?'hasUndos':'',disabled(!canUndo())+' title="本局已悔棋 '+game.undos+' 次" aria-label="悔棋，本局已悔棋 '+game.undos+' 次"')+
      (s.win?button('result','结算','flag'):'')+
      button('menu','菜单','settings','mobileOnly')+
      button('new',s.win?'再来一局':'新一局','reset','primary');
  }
  B.show({moves:reviewing?game.x.slice(0,replay):game.x,side:active,locked:!active||thinking,
    selection:choosing,numbers:data.numbers||reviewing,win:!reviewing||replay===n?s.line:[]},anim);
}
let confirmFn=null;
function show(title,key,content){
  document.body.classList.remove('wallPreview');
  const id=++dialogId;
  if(!screen)prevFocus=document.activeElement;
  screen=key;
  $('sheet').dataset.screen=key;
  $('sheet').innerHTML='<div class="modal-head"><h2 id="sheetTitle">'+title+'</h2>'+
    button('close','','close','close','aria-label="关闭"')+'</div><div class="stack">'+content+'</div>';
  $('shade').hidden=false;$('game').inert=true;$('sheet').scrollTop=0;
  $('sheet').querySelector('.close').focus({preventScroll:true});
  return id;
}
function close(){
  document.body.classList.remove('wallPreview');
  if(screen){
    dialogId++;screen='';$('shade').hidden=true;$('game').inert=false;
    if(prevFocus?.isConnected)prevFocus.focus({preventScroll:true});
    if(resultPending&&check().win){clearTimeout(resultTimer);resultTimer=setTimeout(()=>{if(resultPending&&!screen)endDialog()},200)}
  }
}
function ask(title,text,fn,label){
  confirmFn=fn;
  show(title,'confirm','<p>'+text+'</p><div class="two">'+btn('close','取消')+btn('yes',label,'','primary')+'</div>');
}
function menu(){
  const shortcut=game.m===0?'电脑执黑先手 · 你执白':'同屏双人';
  show('对局菜单','menu','<div class="modeRow">'+modeNames.map((t,i)=>btn('mode:'+i,t,'','',pressed(i===game.m))).join('')+'</div>'+
    (game.m===1?'<p>黑棋先行，两人共用这块棋盘，轮流落子。</p>':'')+
    '<div class="two divider">'+btn('log','棋谱回看','book')+btn('share','邀请好友','share')+
    btn('theme','更换壁纸','image')+btn('help','玩法说明','help')+'</div>'+
    multi('落子方式','confirmMode',['单击','二次确认'],data.confirm)+
    multi('背景音乐','music',['关','开'],data.music)+multi('游戏音效','effects',['关','开'],data.effects)+
    '<p>'+shortcut+' · 悔棋 '+game.undos+' 次<span id="audioNotice">'+(Host.videoAudible?' · 视频播放中，暂时静音':'')+'</span></p>');
}
function theme(){
  show('壁纸与棋盘','theme',
    button('themePick:20','<span>动态壁纸</span><small id="wallStatus"></small>','image','film',pressed(data.theme===20))+
    multi('视频方向','orientation',['自动','横屏','竖屏'],data.orientation)+
    '<div class="row wallLabel"><b>静态壁纸</b><small>17 张原版 · 3 张星岛</small></div>'+
    Wallpaper.gallery(button,pressed)+
    multi('静态轮换','rotate',['关闭','每分钟'],data.rotate)+
    multi('棋子标记','number',['仅标末手','显示序号'],data.numbers)+
    '<div class="two">'+btn('previewWall','预览壁纸','image')+btn('close','完成','','primary')+'</div>');
  Wallpaper.syncPanel();
}
function previewWall(){
  show('壁纸预览','preview',btn('theme','返回壁纸设置','back'));
  document.body.classList.add('wallPreview');
  $('sheet').querySelector('[data-action="theme"]').focus({preventScroll:true});
}
function help(){
  show('玩法说明','help','<p><strong>黑先白后</strong>　在 15 × 15 棋盘的交叉点落子，横、竖或斜向连成五子即胜，长连也算。无禁手，满盘无胜方为和棋。</p>'+
   '<p><strong>人机对弈</strong>　苦行山固定以最高棋力执黑，第一手落在天元。你执白，悔棋可撤回你上一步及电脑的回应。</p>'+
   '<p><strong>动态壁纸</strong>　默认随屏幕方向切换横竖版，也可在壁纸设置手动固定。选择静态图会停止视频播放。</p>'+
   '<p><strong>同屏双人</strong>　两人轮流落子，每次悔棋撤回一手。切换模式时可回到原来的棋局，刷新或关闭页面后重新开始。</p>'+
   '<p><strong>无限悔棋</strong>　终局后也能悔棋。每次成功撤回记一次。打开棋谱可逐手回看本局，切回对局后继续落子。</p>'+
   '<p><strong>精确落子</strong>　按住拖动查看坐标，松手落子。可在菜单开启二次确认。键盘方向键选点，回车落子，U 悔棋，N 新一局。</p>'+btn('menu','返回菜单'));
}
function history(){
  const n=played();
  const info=!game.m && latest?'<p class="summary">苦行山 · '+coordInfo(latest)+(latest.ms?' · '+latest.ms+' ms':'')+'</p>':'';
  show('本局棋谱','log',info+(n?'<div class="row"><span>'+modeNames[game.m]+' · '+n+' 手</span>'+btn('review:0','从头回看','book')+'</div>'+
    '<div class="history">'+game.x.map((q,j)=>button('review:'+(j+1),'<small>'+(j+1)+'</small>'+stone(1+j%2)+B.coord(q),'','',pressed(replay===j+1))).join('')+'</div><p>悔棋 '+game.undos+' 次 · 选择任意一手回看棋局。</p>':'<p>尚未落子。落子后可以逐手回看。</p>')+
    (replay!==-1?btn('exit','返回对局','','primary'):''));
}
function review(n){
  halt();replay=Math.max(0,Math.min(played(),n));
  close();render();
}
const invitePath=()=>'index.html';
async function shareMenu(){
  const id=show('邀请好友','share','<p>正在检查分享方式…</p>');
  const [share,qr]=await Promise.all([Host.has('share'),Host.has('getQrCode')]);
  if(id!==dialogId)return;
  show('邀请好友','share','<p>将《星岛五子棋》的游戏首页分享给好友。</p>'+
   (share?btn('shareNow','分享给好友','share','primary'):'')+
   (qr?btn('qr','生成游戏二维码'):'')+(!share&&!qr?'<p>请在哔哩哔哩 Toy 内打开分享功能。</p>':''));
}
async function invite(qr,el){
  const id=dialogId;
  el.disabled=true;
  try{
    const result=await Host.call(qr?'getQrCode':'share',qr?{path:invitePath(),size:400}:{path:invitePath()});
    if(qr&&id===dialogId){
      if(!result?.base64?.startsWith('data:image/png;base64,'))throw new Error();
      show('扫码打开','qr','<img class="qr" id="qrImg" alt="游戏二维码">'+btn('close','完成','','primary'));
      $('qrImg').src=result.base64;
    }
  }catch(e){if(id===dialogId)toast(Host.describe(e))}
  finally{el.disabled=false}
}
const actions={
  mode:resume,log:history,review,help,menu,theme,previewWall,
  undo,result:endDialog,close,
  new:()=>startOver(),
  prev:()=>review(replay-1),next:()=>review(replay+1),
  exit:()=>switchTo(game),
  yes:()=>{const fn=confirmFn;confirmFn=null;fn?.()},
  themePick:v=>Wallpaper.pick('theme',v),orientation:v=>Wallpaper.pick('orientation',v),
  rotate:v=>Wallpaper.pick('rotate',v),number:v=>{setting('numbers',v);Wallpaper.syncPanel()},
  confirmMode:v=>setting('confirm',v,menu),
  music:v=>mix('music',v),effects:v=>mix('effects',v),sound:toggleAll,
  share:shareMenu,shareNow:(_,el)=>invite(false,el),qr:(_,el)=>invite(true,el)
};
function mix(k,v){
  data[k]=v;
  syncAudio();soundUI();storePreferences();
  for(const b of $('sheet').querySelectorAll('[data-action^="'+k+':"]'))b.setAttribute('aria-pressed',String(b.dataset.action===k+':'+v));
}
function setting(k,v,fn){
  data[k]=v;choosing=-1;storePreferences();render();if(fn)fn();
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
document.addEventListener('click',e=>{
  if(e.target===$('shade')){if(screen==='preview')theme();else close();return}
  const el=e.target.closest('button[data-action]');
  if(!el||el.disabled||(screen&&!$('sheet').contains(el)))return;
  const [a,v]=el.dataset.action.split(':');
  if(Object.hasOwnProperty.call(actions,a))actions[a](Number(v),el);
});
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Escape'){
    if(screen)close();else if(replay>=0)switchTo(game);else{choosing=-1;render()}
    return;
  }
  if(screen){
    if(e.key==='Tab'){
      const items=$('sheet').querySelectorAll('button:not(:disabled)');
      const from=items[e.shiftKey?0:items.length-1], to=items[e.shiftKey?items.length-1:0];
      if(document.activeElement===from){e.preventDefault();to.focus()}
    }
    return;
  }
  if(replay>=0){
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();review(replay+(e.key==='ArrowRight'?1:-1));
    }
    return;
  }
  if(e.repeat)return;
  if(e.key.toLowerCase()==='u')undo();
  if(e.key.toLowerCase()==='n')startOver();
});
function pause(){
  const pending=resultPending;
  closed=true;bgm.pause();halt();
  // A host overlay can temporarily hide the Toy at settlement.
  resultPending=pending;
}
function wake(){
  if(!document.hidden){
    closed=false;render();respond();syncAudio();
    if(resultPending&&!screen&&check().win)endDialog();
  }
}
window.addEventListener('toyclose',pause);
document.addEventListener('visibilitychange',()=>document.hidden?pause():wake());
window.addEventListener('pageshow',wake);
for(let i=0;i<24;i++){
  const spark=document.createElement('i');
  spark.style.cssText='left:'+(Math.random()*100)+'%;top:'+(Math.random()*95)+'%;animation-delay:-'+(Math.random()*5)+'s;animation-duration:'+(4+Math.random()*4)+'s';
  $('stars').appendChild(spark);
}
B.init(play);
switchTo(fresh());
Wallpaper.init(data,storePreferences);
syncAudio();
})();
