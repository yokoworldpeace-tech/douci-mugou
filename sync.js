// Plain script, no external client libraries. Only the current host can publish.
(() => {
  'use strict';
  const key='dou-course.seat.v1';
  const solo=()=>({room:'',role:'solo',count:0,connected:false,pending:false,online:false});
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let seat=null, opening=false;
  const Pair=window.Pair={
    onStatus:null, onState:null, onNotice:null, status:solo(),
    create:()=>open('create'),
    join:room=>open('join',{room:String(room).trim()}),
    resume, leave, send,
    request:()=>control('request'),
    respond:accept=>control('respond',accept===true),
    info:()=>call('info')
  };
  function emit(name,value) {
    try { Pair[name]?.(value); } catch (e) { console.error('Pair.'+name,e); }
  }
  function status(value) {
    if (JSON.stringify(value)===JSON.stringify(Pair.status)) return;
    Pair.status=value;
    emit('onStatus',value);
  }
  function persist(credentials) {
    try {
      if (credentials) sessionStorage.setItem(key,JSON.stringify(credentials));
      else sessionStorage.removeItem(key);
    } catch {}
  }
  function reset(s,message) {
    if (seat!==s) return;
    seat=null;
    if (s) { clearTimeout(s.timer); s.watch?.abort(); }
    persist(null);
    status(solo());
    if (message) emit('onNotice',message);
  }
  async function call(op,body,controller=new AbortController()) {
    const timeout=setTimeout(()=>controller.abort(),9000);
    try {
      const response=await fetch('https://douci-mugou.yokoworldpeace.chatgpt.site/api/'+op,{
        credentials:'omit',
        method:body?'POST':'GET',cache:'no-store',signal:controller.signal,
        headers:body?{'Content-Type':'application/json'}:{},
        body:body?JSON.stringify(body):undefined
      });
      const data=await response.json();
      if (!response.ok) throw Object.assign(new Error(data.error || '请求失败。'),{code:response.status});
      return data;
    } catch(e) {
      if (e.code && typeof e.code==='number' && e.code>=400) throw e;
      throw new Error('连接不稳定，请检查网络后重试。');
    } finally { clearTimeout(timeout); }
  }
  // A new tab can inherit sessionStorage from its opener. Never evict the active
  // tab in that case. The room number alone is never used to reclaim a seat.
  let channel;
  try {
    channel=new BroadcastChannel('dou-course.tabs.v1');
    channel.onmessage=({data})=>{
      if (seat && data?.probe && data.ref===seat.auth.lease.slice(0,12))
        channel.postMessage({present:data.probe});
    };
  } catch {}
  async function inUse(auth) {
    if (!channel) return false;
    const probe=Math.random().toString(36).slice(2);
    let busy=false;
    const check=({data})=>{if(data?.present===probe) busy=true;};
    channel.addEventListener('message',check);
    channel.postMessage({probe,ref:auth.lease.slice(0,12)});
    await delay(140);
    channel.removeEventListener('message',check);
    return busy;
  }
  async function resume() {
    if (seat || opening) return Pair.status;
    let saved;
    try { saved=JSON.parse(sessionStorage.getItem(key)); } catch {}
    if (!saved?.room || !saved.token || typeof saved.lease!=='string') return Pair.status;
    if (await inUse(saved)) { if (!seat) persist(null); return Pair.status; }
    if (seat || opening) return Pair.status;
    try { return await open('resume',saved); }
    catch (e) {
      if (e.code===410) persist(null);
      emit('onNotice',e.message);
      return Pair.status;
    }
  }
  async function open(op,params={}) {
    if (seat) throw new Error('请先退出当前房间。');
    if (opening) throw new Error('正在连接，请稍等。');
    if (op==='join' && !/^\d{6}$/.test(params.room)) throw new Error('请输入六位数字房间号。');
    opening=true;
    try {
      const packet=await call(op,params);
      const auth={room:packet.status.room,token:packet.token,lease:packet.lease};
      const s=seat={auth,seq:0,epoch:0,revision:-1,version:-1,noteId:packet.noteId,
        requestId:'',latest:null,sent:null,timer:null,busy:false,nextSend:0,control:false};
      persist(auth);
      apply(s,packet);
      watch(s);
      return Pair.status;
    } finally { opening=false; }
  }
  function apply(s,p) {
    if (seat!==s || p.revision<s.revision || (p.revision===s.revision && p.version<s.version)) return;
    const changed=p.epoch!==s.epoch;
    if (changed) {
      clearTimeout(s.timer); s.timer=null;
      s.latest=null; s.sent=null;
    }
    s.revision=p.revision;
    s.epoch=p.epoch;
    s.requestId=p.requestId;
    const haveState=p.data!=null && (changed || p.version>s.version);
    s.version=p.version;
    status(p.status);
    if (haveState && (p.status.role==='viewer' || changed)) emit('onState',p.data);
    if (p.note && p.noteId>s.noteId) {
      s.noteId=p.noteId; emit('onNotice',p.note);
    }
    schedule(s);
  }
  function meta(s) {
    return {...s.auth,epoch:s.epoch,revision:s.revision,version:s.version,requestId:s.requestId};
  }
  async function watch(s) {
    let backoff=300;
    while (s===seat) {
      try {
        s.watch=new AbortController();
        const p=await call('watch',meta(s),s.watch);
        const moving=p.version!==s.version;
        apply(s,p);
        backoff=300;
        if(moving)s.changedAt=Date.now();
        const active=Date.now()-(s.changedAt||0)<2200;
        const pace=!p.status.online?950:p.status.role==='host'?420:active?85:320;
        await delay(pace);
      } catch(e) {
        if (s!==seat) return;
        if (e.code===410) return reset(s,e.message);
        status({...Pair.status,connected:false,online:false});
        await delay(backoff);
        backoff=Math.min(3000,backoff*2);
      }
    }
  }
  function send(data) {
    if (!seat || Pair.status.role!=='host' || !data || typeof data!=='object' || Array.isArray(data)) return false;
    let raw;
    try { raw=JSON.stringify(data); } catch { return false; }
    if (seat.latest!==raw) {
      seat.latest=raw;
      schedule(seat);
    }
    return true;
  }
  function schedule(s) {
    if (s!==seat || s.busy || s.timer || !s.latest || s.latest===s.sent ||
        !Pair.status.connected || Pair.status.role!=='host') return;
    s.timer=setTimeout(()=>publish(s),Math.max(0,s.nextSend-performance.now()));
  }
  async function publish(s) {
    s.timer=null;
    if (s!==seat || !s.latest || s.latest===s.sent || Pair.status.role!=='host' || !Pair.status.connected) return;
    const raw=s.latest, epoch=s.epoch;
    s.busy=true;
    s.nextSend=performance.now()+95;
    try {
      await call('state',{...meta(s),seq:++s.seq,data:JSON.parse(raw)});
      if (s.epoch===epoch) s.sent=raw;
    } catch (e) {
      if (s!==seat || s.epoch!==epoch) return;
      if (e.code===410) return reset(s,e.message);
      if (e.code===413) { s.sent=raw; emit('onNotice',e.message); }
      s.nextSend=performance.now()+600;
    } finally { s.busy=false; schedule(s); }
  }
  function finalState(s) {
    return Pair.status.role==='host' && s.latest ? {seq:++s.seq,data:JSON.parse(s.latest)} : {};
  }
  async function control(op,accept) {
    const s=seat;
    if (!s || !Pair.status.connected) throw new Error('请先连接房间。');
    if (s.control) return Pair.status;
    s.control=true;
    try {
      const packet=await call(op,{...meta(s),accept,...(accept?finalState(s):{})});
      apply(s,packet);
      return Pair.status;
    } catch(e) {
      if (e.code===410) reset(s);
      throw e;
    } finally { s.control=false; }
  }
  async function leave() {
    const s=seat;
    if (!s) { persist(null); return Pair.status; }
    const body={...meta(s),...finalState(s)};
    reset(s);
    try { await call('leave',body); }
    catch(e) { if (e.code!==410 && !seat) emit('onNotice','已退出，服务器将在断线后自动释放席位。'); }
    return Pair.status;
  }
})();
