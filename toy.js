// Toy bridge. All gameplay remains available if the host SDK is missing.
(() => {
  'use strict';
  const abilities = new Map(), listeners = [];
  let closed = false, listening = false;
  const unsupported = () => Object.assign(new Error('unsupported'), {type:'unsupported'});
  function timed(p, ms = 9000) {
    let timer;
    const expired = new Promise((_,reject) => {
      timer = setTimeout(() => reject({type:'timeout'}),ms);
    });
    return Promise.race([p,expired]).finally(() => clearTimeout(timer));
  }
  async function has(name) {
    const sdk = window.toy;
    if (!sdk || !sdk.isSupport || typeof sdk[name] !== 'function') return false;
    if (!abilities.has(name)) {
      abilities.set(name, timed(Promise.resolve().then(()=>sdk.isSupport(name)), 3400)
        .then(Boolean).catch(()=>{ abilities.delete(name); return false; }));
    }
    return abilities.get(name);
  }
  async function call(name, ...args) {
    if (!await has(name)) throw unsupported();
    return timed(window.toy[name](...args),11000);
  }
  function describe(e) {
    if (+e?.code===307044) return '操作频繁，请稍后再试';
    return ({
      'unsupported':'当前环境暂不支持，请在哔哩哔哩内打开',
      'not_logged_in':'请先登录哔哩哔哩',
      'user_denied':'已取消授权',
      'timeout':'请求超时，请稍后再试'
    })[e?.type] || '暂时连接不上，请稍后再试';
  }
  function apply(state) {
    if (!state) return;
    window.Host.container=state;
    window.dispatchEvent(new Event('toyviewport'));
    if (!state.safeArea) return;
    for (const side of ['top','right','bottom','left']) {
      const px = Number(state.safeArea[side]);
      document.documentElement.style.setProperty('--safe-'+side, (Number.isFinite(px) ? Math.max(px,0) : 0)+'px');
    }
  }
  function watch(name,fn) {
    has(name).then(ok=>{
      if (ok && !closed) {
        const off=window.toy[name](fn);
        if(typeof off==='function') listeners.push(off);
      }
    }).catch(()=>{});
  }
  function stop() {
    closed = true;
    listening = false;
    listeners.splice(0).forEach(fn=>{try {fn()} catch {}});
    window.dispatchEvent(new Event('toyclose'));
  }
  function init() {
    if (listening || !window.toy) return;
    listening = true;
    closed = false;
    let received=false;
    watch('onContainerChange',s=>{received = true;apply(s)});
    call('getContainerState').then(s=>{if(!received&&!closed)apply(s)}).catch(()=>{});
    watch('onPageClose',stop);
    let hasPlayerEvent=false;
    const setPlayer=s=>{
      if (!s||closed) return;
      const value=!!s.playing&&!s.muted;
      if (value===window.Host.videoAudible) return;
      window.Host.videoAudible=value;
      window.dispatchEvent(new Event('toyaudio'));
    };
    watch('onPlayerChange',s=>{hasPlayerEvent=true;setPlayer(s)});
    call('getPlayerState').then(s=>{if(!hasPlayerEvent)setPlayer(s)}).catch(()=>{});
    window.dispatchEvent(new Event('toyready'));
  }
  window.Host = {has,call,describe,videoAudible:false};
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',init);
  document.getElementById('toy-sdk')?.addEventListener('load',init);
  init();
})();
