const updatedGroups = new Set([4, 21, 24, 42, 53, 60, 73, 77])
function movementTag(g){
 if(!data.fresh)return g.repair?'<i class="gfix">修复</i>':''
 const tag=updatedGroups.has(g.number+1)?'修订':g.repair?'闭环':''
 return tag?'<i class="gfix">'+tag+'</i>':''
}
const $=id=>document.getElementById(id),v=$('demo'),r=$('ref'),q=$('short'),ts=data.tracks,gs=ts.flatMap(t=>t.groups);
// 参考片只使用用户主动选取的本机文件。
const raw=$('control'),refTimes=[35,357,570,922,1361,1656,2087,2269,2649],names=['上肢热身','下肢热身','格斗一','强力训练三','格斗二','强力训练二','格斗三','泰拳'];
let mode='watch',ti=-1,gi=-1,anim=0,repeat=false,usingRaw=false,sourceURL='',frozen=null,segment=null,hud=!data.fresh,channel=0,stampIndex=-1,seekTag=null,hoverGroup=-1;
const num=n=>String(n).padStart(2,'0'),clock=t=>num(Math.floor(t/60))+':'+num(Math.floor(t%60));
const msClock=t=>{const m=Math.round(t*1000);return clock(m/1000)+'.'+String(m%1000).padStart(3,'0')};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const paired=()=>mode==='compare',quick=()=>mode==='quick',movie=()=>quick()?q:v,track=()=>channel;
function notice(message=''){
 const el=$('network')
 el.textContent=message
 el.hidden=!message
}
function play(media){
 media.play().catch(err=>{
  if(err.name==='NotAllowedError') notice('浏览器暂停了自动播放，请点视频的播放按钮。')
 })
}
function pause(){
 held=null
 v.pause();r.pause();q.pause()
 for(const a of layers.slice(1))a.pause()
};
const find=(ar,t,fn=x=>x)=>{let a=0,b=ar.length;while(a<b){const m=(a+b)>>1;if(fn(ar[m])<t)a=m+1;else b=m}return a};
const at=e=>e[0];
function closest(ar,t,fn=x=>x){const k=find(ar,t,fn);return k===ar.length?ar[k-1]:k===0?ar[0]:t-fn(ar[k-1])<=fn(ar[k])-t?ar[k-1]:ar[k]}
function view(ar,a,b,fn=x=>x){return ar.slice(find(ar,a,fn),find(ar,b+.000001,fn))}
function points(beats){return {b:beats,h:beats.slice(1).map((v,i)=>(beats[i]+v)/2)}}
const music=data.music.map(bank=>bank.map(points))
let plan=data.planned.map(points)
const strength=data.energy.map(s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)))
const H=data.impacts,M=data.motion,O=data.dodges,TOTAL=H.concat(O).sort((x,y)=>x[0]-y[0]),A=TOTAL.concat(M.filter(e=>!gs[e[1]].hits)).sort((x,y)=>x[0]-y[0])
const trackSpans=ts.map(z=>{const start=z.groups[0].begin/30;return [start,start+z.seconds]})
const reel=data.reel.map(x=>({from:x.from_frame/30,to:x.to_frame/30,begin:x.preview_frame/30,end:(x.preview_frame+x.to_frame-x.from_frame)/30}))
const clampClip=t=>reel.findLast(a=>a.begin<=t+.00001)||reel[0]
function pos(){
 if(!quick())return {t:v.currentTime,min:0,max:2700}
 const s=clampClip(q.currentTime);return {t:s.from+q.currentTime-s.begin,min:s.from,max:s.to}
}
const delta=(x,p)=>(x-p)*1000
function check(e,i=track()){
 const t=at(e),sid=gs[e[1]].song,grid=music[i][sid]
 const a=closest(grid.b,t),b=closest(grid.h,t),m=delta(t,a),h=delta(t,b),primary=Math.abs(m)<Math.abs(h)||(Math.abs(m)===Math.abs(h)&&a<b),d=primary?m:h
 const k=find(grid.b,t),gap=k>0&&k<grid.b.length?grid.b[k]-grid.b[k-1]:Infinity
 const bad=gap>.78||gap<.235
 const p=plan[sid],p1=closest(p.b,t),p2=closest(p.h,t),pm=Math.abs(t-p1)<Math.abs(t-p2)||(Math.abs(t-p1)===Math.abs(t-p2)&&p1<p2)
 return {m,h,primary,d,miss:Math.abs(d)>60.001,bad,pm,pd:delta(t,pm?p1:p2),a,b}
}
const outliers=music.map((_,i)=>H.filter(e=>check(e,i).miss))
function onset(t,i=track()){
 const k=Math.round(t*100),s=strength[i],a=[]
 for(let j=Math.max(3,k-15);j<=Math.min(k+15,s.length-4);j++){
  if(s[j]<40)continue
  let peak=true;for(let n=j-3;n<=j+3;n++)if(s[n]>s[j]){peak=false;break}
  if(peak&&Math.abs(t-j/100)<=.150001)a.push(j/100)
 }
 return a.length?delta(t,closest(a,t)):null
}
const label=d=>Math.abs(d)<.5?'同拍':(d<0?'早 ':'晚 ')+(Math.abs(d)>60.001&&Math.abs(d)<60.5?'略超 60':Math.round(Math.abs(d)))+' ms'
const signed=d=>(d>0?'+':'')+d.toFixed(1)
function source(){return $('markType').value==='strike'?H:$('markType').value==='motion'?M:A}
function currentSet(bank=source()){
 if(!quick())return bank
 const s=clampClip(q.currentTime);return view(bank,s.from,s.to-.00001,at)
}
const isDip=e=>e[4]==='下潜',isImpact=e=>e[4]!=='速度低点'&&!isDip(e)
const onStage=t=>trackSpans.findIndex(b=>t>=b[0]&&t<b[1])
const songOf=g=>ts[g.song]
function chosen(t){
 if(segment?.e)return segment.e
 if(frozen&&Math.abs(t-frozen[0])<.04)return frozen
 if(onStage(t)<0)return null
 const bank=currentSet(),i=find(bank,t+.0001,at),e=movie().paused?closest(bank,t,at):bank[i-1]
 if(!e||e[1]!==gi||Math.abs(t-e[0])>1.1)return null
 return e
}
const layers=[null,raw,...(data.fresh?[]:[new Audio()])]
const originalPlan=data.before.map(points),freshPlan=data.planned.map(points)
const order=data.fresh?[0,1]:[2,0,1]
const modeLabel=i=>(data.fresh?['A','B']:['B','C','A'])[i]
const activeAudio=()=>layers[channel]
const switchButtons=[]
const skillClips=data.fresh?[[526,14,'闪躲三膝',1],[1453,15,'拳接双踢',1],[2462,13,'膝接对拳',1]]:[[526,14,'闪躲三膝',2],[1395,13,'提膝换组',2],[1406,8,'膝击重音',1]]
// 保持主音轨与画面原生同步。只在选中时请求独立音轨，等待跳转或缓冲时暂停另一边。
// 视频和独立音轨都就绪后再一起起播。
// 仅换轨、用户跳转和音轨首次就绪时精确定位。起播有声卡缓冲，
// 不能用 playing 回调触发下一次强制定位，否则可能反复停播。
let held=null
let stableSince=0
let driftStart=0
function syncRaw(force=false){
 if(!usingRaw || quick() || v.seeking)return
 const a=activeAudio()
 if(!a || a.error)return
 if(a.preload==='none'){
  a.preload='auto'
  if(!a.getAttribute('src'))a.src=data.audio[channel]
  a.load()
 }
 const now=performance.now()
 if(a.readyState>=1 && !a.seeking){
  const drift=Math.abs(a.currentTime-v.currentTime)
  if(force || drift<.055 || a.paused || v.paused)driftStart=0
  else if(!driftStart)driftStart=now
  const persistent=driftStart && now-driftStart>220 && now-stableSince>1200
  if((force && drift>.006) || persistent){
   a.currentTime=v.currentTime
   stableSince=now
   driftStart=0
  }
 }
 if(!v.paused && (a.readyState<2 || a.seeking)){
  held=a
  v.pause()
  a.pause()
  return
 }
 if(a.readyState<2 || a.seeking)return
 a.volume=v.volume
 a.playbackRate=v.playbackRate
 if(held===a){
  if(!a.paused)return
  // 独立音轨先等音频时钟真实走动，再同时恢复画面，避免把声卡起播延迟当成长期漂移。
  const origin=a.currentTime
  a.play().then(()=>{
   const start=performance.now()
   function resume(){
    if(held!==a || a.paused || a!==activeAudio())return
    if(v.seeking){a.pause();return}
    if(a.currentTime<=origin+.022 && performance.now()-start<200){
     requestAnimationFrame(resume)
     return
    }
    held=null
    stableSince=performance.now()
    play(v)
   }
   resume()
  }).catch(err=>{
   if(held===a && err.name==='NotAllowedError'){
    held=null
    notice('浏览器暂停了音轨，请点播放按钮继续。')
   }
  })
  return
 }
 if(!v.paused && v.readyState>=2 && a.paused)play(a)
}
function stats(){
 const s=data.stats[channel],current=modeLabel(channel)+'　'+s.label
 $('resultLine').innerHTML='<span><b>'+current+'</b>　全课 '+s.count.toLocaleString()+' 次击打候选</span><span>主拍 <b>'+s.main.toFixed(2)+'%</b></span><span>主拍或半拍 <b>'+s.grid.toFixed(2)+'%</b></span><span>前后八拍速度差 P99　<b>'+s.bpm99.toFixed(2)+'</b> BPM</span><a href="report.html" target="_blank" rel="noopener">查看各轨实测 ↗</a>'
 $('keyActual').textContent=current+' · 实测'
 $('keyPlan').textContent=data.fresh?'制作拍速':(channel===2?'渐变＋重音 · 实测':'原配乐 · 实测')
}
function setRaw(id){
 const next=Number(id)
 if(!order.includes(next)||quick()&&next!==0)return
 const resume=!!held
 held=null
 for(const a of layers.slice(1))a.pause()
 channel=next;usingRaw=channel>0
 plan=channel===2?originalPlan:freshPlan
 v.muted=usingRaw;r.muted=true
 $('swap').textContent='听参考课'
 for(const i of order){
   switchButtons[i].classList.toggle('on',i===channel)
   switchButtons[i].setAttribute('aria-pressed',String(i===channel))
 }
 if(usingRaw)syncRaw(true)
 if(resume)play(v)
 if(segment?.alternate)$('slice').textContent='结束对听'
 fillMisses();stats();update(true)
}
for(const i of order){
 const b=document.createElement('button');b.id='audio'+i
 b.innerHTML='<b>'+modeLabel(i)+'</b>'+data.labels[i]
 b.title=['平滑速度变化，在动作到位时加入鼓点或乐器重音','基础编曲和拍速相同，去掉随动作增加的重音','上一版的完整原配乐'][i]
 b.onclick=()=>{if(segment?.alternate)cancelSlice();setRaw(i)}
 $('channels').append(b);switchButtons[i]=b
 if(i>0){
    const a=layers[i];a.preload='none'
    a.addEventListener('error',()=>{
       if(channel===i){cancelSlice();setRaw(0)}
       b.disabled=true;b.textContent=data.labels[i]+'未加载'
    })
    a.addEventListener('loadedmetadata',()=>{if(channel===i)syncRaw(true)})
    for(const event of ['canplay','seeked','waiting']){
      a.addEventListener(event,()=>{if(channel===i)syncRaw()})
    }
 }
}
const sampleButtons=skillClips.map(([start,length,name,alt],k)=>{
 const b=document.createElement('button')
 b.innerHTML='<time>'+clock(start)+'</time>'+name
 b.title='每 '+length+' 秒交替听「'+data.labels[alt]+'」和「'+data.labels[0]+'」，再次点击退出'
 b.setAttribute('aria-pressed','false')
 b.onclick=()=>{
   if(segment?.alternate&&segment.k===k){cancelSlice();pause();update(true);return}
   if(quick())setMode('watch')
   resetReview();setRepeat(false)
   const initial=data.fresh?0:alt
   setRaw(initial)
   segment={a:start,b:start+length,e:null,offset:0,until:start+length,alternate:true,k,alt}
   b.classList.add('on');b.setAttribute('aria-pressed','true')
   $('slice').classList.add('on');$('slice').textContent='结束对听';$('slice').setAttribute('aria-pressed','true')
   seekTo(start,true)
 }
 $('samples').append(b);return b
})
function restart(){
 if(segment?.alternate){
  const to=channel===0?segment.alt:0
  if(switchButtons[to].disabled){cancelSlice();pause();return}
  setRaw(to)
 }
 if(segment)seekTo(segment.a,true)
}
v.addEventListener('seeked',()=>syncRaw(true))
for(const e of ['playing','ratechange'])v.addEventListener(e,()=>syncRaw())
for(const e of ['waiting','pause','seeking','ended'])v.addEventListener(e,()=>{
 if(e==='pause' && held)return
 for(const a of layers.slice(1))a.pause()
})
v.addEventListener('timeupdate',()=>{if(usingRaw&&!v.paused&&!v.seeking)syncRaw()})
v.addEventListener('volumechange',()=>{if(usingRaw){activeAudio().volume=v.volume;if(!v.muted){if(segment?.alternate)cancelSlice();setRaw(0)}}})
function setRepeat(value){
 repeat=value;$('loop').classList.toggle('on',repeat);$('loop').textContent=repeat?'退出循环':'循环本组';$('loop').setAttribute('aria-pressed',String(value))
}
function cancelSlice(){
 for(const b of sampleButtons){b.classList.remove("on");b.setAttribute("aria-pressed","false")}
 segment=null;$('slice').classList.remove('on');$('slice').textContent='循环 4 秒';$('slice').setAttribute('aria-pressed','false')
}
function resetReview(){frozen=null;cancelSlice()}
function setMode(m){
 pause();resetReview();if(usingRaw)setRaw(false)
 setRepeat(false);mode=m
 document.body.className=paired()?'compare':quick()?'showreel':''
 for(const id of ['watch','quick','compare']){
  $(id).classList.toggle('on',m===id)
  $(id).setAttribute('aria-pressed',String(m===id))
 }
 if(!quick())v.preload='metadata'
 if(quick()){q.preload='auto';if(q.readyState===0)q.load();$('quickPanel').append($('timePanel'));$('reel').append($('hud'))}
 else{document.querySelector('.desk').append($('timePanel'));v.parentElement.append($('hud'))}
 if(paired())sync()
 else{v.muted=false;r.muted=true;$('swap').textContent='听参考课'}
 $('entryNote').textContent=paired()?'拍点对应单人课。选取本机视频后，两边都按原速播放。':'精华拍点对应全课原时间。剪接处的淡入淡出会改变声音强弱。'
 fillMisses();ti=gi=-1;update(true)
}
function sync(){
 const i=Math.max(0,ti),start=trackSpans[i][0],ratio=clamp((v.currentTime-start)/ts[i].seconds,0,.999)
 const known=r.readyState<1 || r.duration>=refTimes.at(-1)
 if(r.readyState>=1 && Number.isFinite(r.duration)){
  r.currentTime=known ? refTimes[i]+ratio*(refTimes[i+1]-refTimes[i]) : v.currentTime/2700*r.duration
 }
 $('rname').textContent=known ? names[i]+' · 段首 '+clock(refTimes[i]) : '按全片进度定位'
}
function seekTo(t,run=false){
 const el=movie(),s=quick()?clampClip(segment?segment.a+segment.offset:q.currentTime):null
 const dest=s?clamp(t-s.from+s.begin,s.begin,s.end-.0001):clamp(t,0,2699.999)
 if(!run)pause()
 seekTag=dest;el.currentTime=dest;update(true)
 if(paired()){sync();if(run && !r.hidden)play(r)}
 if(run)play(el)
}
function go(t,run=true){resetReview();if(quick())setMode('watch');seekTo(t,run)}
function step(j){go(gs[clamp(j,0,gs.length-1)].begin/30)}
function freezeAt(e){
 if(!e)return
 cancelSlice();pause();frozen=e
 seekTo(e[0],false)
}
function jumpEvent(step,miss=false){
 const bank=currentSet(miss?outliers[track()]:source());if(!bank.length)return
 const t=segment?.e?.[0]??frozen?.[0]??pos().t
 let i=step>0?find(bank,t+.00001,at):find(bank,t-.00001,at)-1
 const e=bank[(i+bank.length)%bank.length]
 if(miss){setRepeat(false)}
 if(miss)$('markType').value='auto'
 freezeAt(e)
}
function oneFrame(n){
 const t=pos().t;resetReview();seekTo((Math.floor(t*30+.00001)+n+.01)/30)
}
$('markBack').onclick=()=>jumpEvent(-1)
$('markNext').onclick=()=>jumpEvent(1)
$('nextMiss').onclick=()=>jumpEvent(1,true)
$('markType').onchange=()=>{resetReview();if(movie().paused){const e=closest(currentSet(),pos().t,at);if(e&&e[1]===gi)freezeAt(e)}update(true)}
$('span').value=innerWidth<690?'4':'8'
$('span').onchange=()=>update(true)
$('hudOn').onclick=()=>{hud=!hud;$('hudOn').classList.toggle('on',hud);$('hudOn').setAttribute('aria-pressed',String(hud));$('hud').hidden=!hud}
$('slice').onclick=()=>{
 if(segment){cancelSlice();update(true);return}
 const x=pos(),e=frozen||chosen(x.t)||closest(currentSet(),x.t,at)
 const t=e&&Math.abs(x.t-e[0])<1.2?e[0]:x.t
 const start=clamp(t-2,x.min,Math.max(x.min,x.max-4));segment={a:start,b:Math.min(start+4,x.max),e:e&&Math.abs(x.t-e[0])<1.2?e:null}
 segment.offset=movie().currentTime-x.t;segment.until=segment.b+segment.offset;frozen=null;setRepeat(false)
 $('slice').classList.add('on');$('slice').textContent='退出循环';$('slice').setAttribute('aria-pressed','true')
 seekTo(start,true)
}
function goReview(t){
 if(quick())setMode('watch')
 setRepeat(false);go(t,true);v.scrollIntoView({block:'start',behavior:'instant'})
}
$('peakJump').textContent=data.fresh?'复听拳腿组合　24:13':'复听连续四拳　21:43'
$('peakJump').onclick=()=>{goReview(data.fresh?1453:1303)}
function fillMisses(){
 const list=outliers[track()],s=$('detailPick')
 s.replaceChildren(new Option('偏离拍格超过 60 ms 的击打　'+list.length+' 处',''))
 const groups=[document.createElement('optgroup'),document.createElement('optgroup')]
 list.forEach((e,i)=>{
    const m=check(e),c=Math.abs(m.pd)>60.001?0:1
    groups[c].append(new Option(msClock(e[0])+'　'+gs[e[1]].name+' · '+e[4]+' '+label(m.d)+(m.bad?'（检测不稳）':''),String(i)))
 })
 groups.forEach((z,i)=>{
   const n=z.children.length
   if(n){z.label=(i?'靠近制作拍点':'优先复听 · 也偏离制作拍点')+'　'+n+' 处';s.append(z)}
 })
}
$('detailPick').onchange=()=>{
 const i=$('detailPick').value;if(!i)return
 if(quick())setMode('watch')
 $('markType').value='auto';setRepeat(false);freezeAt(outliers[track()][Number(i)])
 v.scrollIntoView({block:'start',behavior:'instant'});$('detailPick').value=''
}

function canvas(c){
 const w=c.clientWidth,h=c.clientHeight,d=Math.min(devicePixelRatio||1,2.5)
 if(!w||!h)return
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 const ctx=c.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
 const rect=(x,y,width,height,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,width,height)}
 const label=(val,x,y,col='#45617c',size=12,weight=500,align='left')=>{ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=col;ctx.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei UI",sans-serif';ctx.fillText(val,x,y)}
 const dot=(x,y,rad,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.fill()}
 return {w,h,ctx,rect,label,dot}
}
const blue='#195cd4',orange='#c94817',green='#087e70',faint='#dfe7f1'
let hitTest=null,lastMapGroup=-1
function draw(){
 const c=$('strip'),env=canvas(c);if(!env)return
 const {ctx,w,h,rect,label,dot}=env
 const state=pos(),t=state.t,active=chosen(t),wide=w>=620,left=wide?81:59,right=w-3,mid=(left+right)/2,span=Number($('span').value)
 const x=s=>mid+(s-t)*(right-left)/span,start=Math.max(state.min,t-span/2),end=Math.min(state.max,t+span/2)
 const M1=23,P1=47,E1=68,H1=92,D1=117
 const scale=wide?12:11
 hitTest={left,right,t,span,mid,H1,D1,M1,P1,E1}
 rect(left,6,right-left,h-14,'#f7faff')
 for(let y of [M1+13,P1+10,E1+10,H1+12,D1+10])rect(left,y,right-left,1,'#e1e8f1')
 label('音乐',2,M1-5,blue,scale,700);label('主 / 半拍',2,M1+9,'#647890',10)
 label('制作拍',2,P1,'#68768d',scale,600)
 label('重音',2,E1,'#743cc3',scale,700)
 label('击打',2,H1,orange,scale,700)
 label(wide?'动作低点':'动作',2,D1-2,green,scale,700)
 if(wide)label('到位',left-8,H1,'#946854',10,500,'right')
 ctx.save();ctx.beginPath();ctx.rect(left,0,right-left,h);ctx.clip()
 if(x(start)>left)rect(left,6,x(start)-left,h-14,'#edf1f5')
 if(x(end)<right)rect(x(end),6,right-x(end),h-14,'#edf1f5')
 if(segment)rect(x(segment.a),6,x(segment.b)-x(segment.a),h-14,'#e9f1ff')
 for(let i=0;i<trackSpans.length;i++){
    const [beg,finish]=trackSpans[i];if(finish<start||beg>end)continue
    const lo=Math.max(beg,start),hi=Math.min(finish,end),p=music[track()][i]
    if(finish<end&&i<7)rect(x(finish),6,x(finish+3)-x(finish),h-14,'#e9edf3')
    if(active&&active[1]>=0&&gs[active[1]].song===i){
      const test=check(active),focus=test.primary?test.a:test.b
      if(!test.bad)rect(x(focus-.06),6,x(focus+.06)-x(focus-.06),h-14,'#1b5bf214')
    }
    let series=strength[track()],step=Math.max(1,(right-left)/span/100+.2)
    for(let j=Math.max(0,Math.floor(lo*100));j<Math.min(series.length,Math.ceil(hi*100));j++){
       let amount=series[j]/255*27
       if(amount>.1)rect(x(j/100)-step/2,34-amount,step,amount,'#b4cef4')
    }
    for(const b of view(p.b,lo,hi))rect(x(b)-1.3,8,2.6,26,blue)
    for(const b of view(p.h,lo,hi)){
       const z=find(p.b,b)
       if(z>0&&z<p.b.length&&p.b[z]-p.b[z-1]<=.78)rect(x(b)-.9,22,1.8,12,'#6c97df')
    }
    {
     for(const b of view(plan[i].b,lo,hi))rect(x(b)-1,40,2,14,'#68768d')
     for(const b of view(plan[i].h,lo,hi)){
       let j=find(plan[i].b,b)
       if(j>0&&j<plan[i].b.length&&plan[i].b[j]-plan[i].b[j-1]<=.78)rect(x(b)-.7,47,1.4,7,'#acb8c7')
     }
    }
 }
 for(const g of gs){
  const at=g.start/30;if(at<start||at>end)continue
  rect(x(at)-.5,6,1,h-15,'#8f9fb6')
 }
 if(!usingRaw){
   const markers=view(data.accents,start,end-.00001,at)
   let prior=left
   for(let i=0;i<markers.length;i++){
     const a=markers[i],f=x(a[0]),next=i+1<markers.length?x(markers[i+1][0]):right
     const high=clamp(5+a[3]*26,6,16)
     rect(f-1.6,E1+7-high,3.2,high,high>9?'#702ac7':'#a885d6')
     const instrument=a[2].split('、')[0]
     if(wide&&f>prior+3&&next>f+instrument.length*11+10){label(instrument,f+6,E1+.5,'#715791',10);prior=f+instrument.length*11+9}
   }
 }else label(channel===1?'已关闭动作重音':'原配乐未单列动作重音',left+8,E1,'#7789a1',11,500)
 const curH=view(H,start,end-.000001,at),curM=view(M,start,end-.000001,at)
 for(const e of curM){
   const f=x(e[0]);dot(f,D1,e===active?5:3.6,green)
   if(active===e){dot(f,D1,2.3,'#fff')}
 }
 for(const e of view(O,start,end-.00001,at)){
    const f=x(e[0]);rect(f-5,D1-5,10,10,'#007566');rect(f-2.7,D1-2.7,5.4,5.4,'#ecfff9')
    if(f<right-30)label('下潜',f+6,D1-5,green,10,600)
 }
 if(!curH.length&&gi>=0&&!gs[gi].hits)label('本组看重心与步法',left+10,H1,'#8796aa',11,500)
 for(let k=0;k<curH.length;k++){
  const e=curH[k],f=x(e[0]),m=check(e),sel=active===e
  if(m.miss){ctx.beginPath();ctx.arc(f,H1,8,0,2*Math.PI);ctx.strokeStyle=m.bad?'#9d715f':'#c94817';ctx.lineWidth=Math.abs(m.pd)>60.001?2.5:1.3;ctx.stroke()}
  ctx.save();ctx.translate(f,H1);ctx.rotate(Math.PI/4);const a=sel?5:3.9;rect(-a,-a,a*2,a*2,orange);ctx.restore()
  if(sel)dot(f,H1,1.95,'white')
  let gapLeft=f-(k?x(curH[k-1][0]):left),gapRight=(k+1<curH.length?x(curH[k+1][0]):right)-f
  if(gapRight>35&&gapLeft>8)label(e[4],f+10,H1+.5,sel?'#902f08':'#9c5739',11,sel?700:500)
 }
 if(active&&Math.abs(at(active)-t)<span/2){
   const f=x(at(active)),y=isImpact(active)?H1:D1,col=isImpact(active)?orange:green
   const d=check(active),p=x(d.primary?d.a:d.b)
   if(!d.bad){rect(Math.min(p,f),y-13,Math.max(1,Math.abs(f-p)),1.6,col);rect(p-.75,M1+12,1.5,y-M1-24,'#315fa776')}
   rect(f-.75,y-13,1.5,7,col)
 }
 rect(mid-.85,3,1.7,h-9,'#11213f')
 ctx.beginPath();ctx.moveTo(mid-4,2);ctx.lineTo(mid+4,2);ctx.lineTo(mid,8);ctx.closePath();ctx.fillStyle='#11213f';ctx.fill()
 ctx.restore()
}
function locationAt(e){
 const b=$('strip').getBoundingClientRect(),{left,right,H1,D1,M1,P1,E1,mid,t,span}=hitTest
 const fx=e.clientX-b.left,fy=e.clientY-b.top,ps=pos(),sec=clamp(t+(fx-mid)*span/(right-left),ps.min,ps.max-.0001)
 if(fy>(D1+H1)/2){
   const z=closest(currentSet(O),sec,at)
   if(z&&Math.abs(z[0]-sec)*(right-left)/span<7&&Math.abs(z[0]-sec)<.085)return {e:z,sec:z[0]}
 }
 const ar=fy>(D1+H1)/2?M:fy>(H1+E1)/2?H:null
 if(ar){
    const f=closest(currentSet(ar),sec,at)
    if(f&&Math.abs(f[0]-sec)*(right-left)/span<=Math.min(15, .15*(right-left)/span+4))return {e:f,sec:f[0]}
 }
 if(fy>=(E1+P1)/2&&fy<(H1+E1)/2){
   if(channel===0){
     const a=closest(currentSet(data.accents),sec,at)
     if(a&&Math.abs(a[0]-sec)*(right-left)/span<=11)return {sec:a[0],accent:a}
   }
   return {sec}
 }
 if(fy<(E1+P1)/2){
    const i=onStage(sec)
    if(i>=0){
     const p=fy<(P1+M1)/2?music[track()][i]:plan[i]
     if(p){
       const z=closest([closest(p.b,sec),closest(p.h,sec)].sort((a,b)=>a-b),sec)
       if(Math.abs(z-sec)*(right-left)/span<6)return {sec:z}
     }
    }
 }
 return {sec}
}
$('strip').onclick=e=>{
 if(!hitTest)return
 let target=locationAt(e)
 if(target.accent){
    const a=target.accent,e=closest(currentSet(a[6]==='motion'?M:H),a[0],at)
    if(e&&Math.abs(e[0]-a[0])<.09){$('markType').value='auto';freezeAt(e)}
    else{resetReview();seekTo(a[0],false)}
    return
 }
 if(target.e){
    if(target.e[4]==='速度低点')$('markType').value='motion'
    if(isDip(target.e))$('markType').value='auto'
    if(isImpact(target.e)&&$('markType').value==='motion')$('markType').value='auto'
    freezeAt(target.e)
 }else{resetReview();seekTo(target.sec,false)}
}
$('strip').onpointermove=e=>{
 if(!hitTest)return
 let target=locationAt(e)
 $('strip').title=target.accent?msClock(target.sec)+'　'+target.accent[2]+' · '+target.accent[4]:target.e?msClock(target.sec)+'　'+target.e[4]+'　'+(check(target.e).primary?'主拍':'半拍')+label(check(target.e).d):msClock(target.sec)+'　点击暂停定位'
}
function rolling(b,t){
 const k=find(b,t);if(k<4||k+4>=b.length)return null
 for(let i=k-4;i<k+4;i++)if(b[i+1]-b[i]>=.66||b[i+1]-b[i]<=.27)return null
 return 480/(b[k+4]-b[k-4])
}
function curve(banks){
 return banks.map(({b})=>{
   const bins=[]
   for(let t=Math.ceil(b[0]);t<=b[b.length-1];t++){
     const m=rolling(b,t);bins.push(m?[t,m]:null)
   }
   return bins
 })
}
const traces=music.map(curve),recipe=curve(freshPlan)
function renderMap(force=false){
 if(!force&&lastMapGroup===gi)return
 lastMapGroup=gi
 const env=canvas($('speedMap'));if(!env)return
 const {w,h,ctx,rect,label,dot}=env
 const fx=n=>31+(w-39)*n/2700,fy=m=>h-16-(h-24)*(clamp(m,75,185)-75)/110
 const idx=hoverGroup>=0?hoverGroup:gi
 for(let v of [80,100,120,140,160,180]){label(v,0,fy(v),'#65819e',11);rect(30,fy(v),w-34,1,'#e4ebf4')}
 for(let i=0;i<ts.length;i++){
   const t=ts[i],start=t.groups[0].begin/30
   if(i)rect(fx(start),3,1,h-16,'#b8c6db')
   label(w>800?clock(start):num(i+1),fx(start)+3,h-6,'#60748d',10)
 }
 for(const z of gs){
  const i=z.number,beg=fx(z.begin/30),last=fx(z.end/30)
  if(i===idx)rect(beg,3,Math.max(2,last-beg),h-18,'#174ed41c')
 }
 const alt=data.fresh?recipe:traces[channel===2?0:2]
 for(const [k,line] of [alt,traces[track()]].entries()){
  ctx.strokeStyle=k?blue:'#bc642c';ctx.lineWidth=k?1.6:1.7;ctx.setLineDash(k?[]:[4,2]);ctx.beginPath()
  for(const series of line){
    let begin=true
    for(const pt of series){
      if(!pt){begin=true;continue}
      const [t,m]=pt
      if(begin)ctx.moveTo(fx(t),fy(m));else ctx.lineTo(fx(t),fy(m))
      begin=false
    }
  }
  ctx.stroke();ctx.setLineDash([])
 }
 const g=gs[Math.max(idx,0)],j=g.number,values=data.tempo[j],det=values[track()*2],bad=values[track()*2+1]
 const x=fx((g.begin+g.end)/60);if(det)dot(x,fy(det),3.9,blue)
 const refMean=data.fresh?g.bpm:values[channel===2?0:4]
 $('mapRead').textContent=clock(g.start/30)+'　'+g.name+'　实测组均 '+(det?det.toFixed(1):'—')+(bad?'*':'')+' BPM　'+(data.fresh?'制作组均':channel===2?'渐变组均':'原版组均')+' '+(refMean?refMean.toFixed(1):'—')+'　·　点曲线从换组前播放'
}
function mapIndex(e){
 const b=$('speedMap').getBoundingClientRect();let t=clamp((e.clientX-b.left-31)/(b.width-39)*2700,0,2699.9)
 return Math.max(gs.findLastIndex(g=>g.begin/30<=t),0)
}
$('speedMap').onpointermove=e=>{hoverGroup=mapIndex(e);renderMap(true)}
$('speedMap').onpointerleave=()=>{hoverGroup=-1;renderMap(true)}
$('speedMap').onclick=e=>{const i=mapIndex(e);hoverGroup=-1;goReview(Math.max(gs[i].start/30-3,trackSpans[gs[i].song][0]))}


function annotate(t){
 const e=chosen(t),k=onStage(t)
 if(hud){
    const lamps=$('hud').children,glow=movie().paused ? .017:.108
    const pulse=(a,get=x=>x)=>{let i=find(a,t+(movie().paused ? .017:.002),get);return i>0&&t-get(a[i-1])<=glow}
    let strong=false,weak=false
    if(k>=0){
       const p=music[track()][k];strong=pulse(p.b)
       if(!strong&&pulse(p.h)){
         const j=find(p.b,t)
         weak=j>0&&j<p.b.length&&p.b[j]-p.b[j-1]<=.78&&p.b[j]-p.b[j-1]>=.235
       }
    }
    lamps[0].classList.toggle('active',strong);lamps[0].classList.toggle('weak',weak)
    lamps[1].classList.toggle('active',k>=0&&pulse(H,at));lamps[2].classList.toggle('active',k>=0&&pulse(M,at))
 }
 const name=$('markName'),msg=$('emphasis')
 const put=(id,caption,value,best=false)=>{
   const span=$(id)
   span.textContent=caption+(value==null?'—':label(value))
   span.className=best?(Math.abs(value)>60.001?'hot':'ok'):''
   span.style.fontWeight=best?'700':'400'
 }
 if(!e){
   name.textContent=k<0?'换曲间隔':t<.5?'点击 › 查看第一个动作':'当前无标记'
   name.className=''
   for(let id of ['mainError','halfError','madeError','riseError','emphasis'])$(id).textContent=''
   return
 }
 const m=check(e),impact=isImpact(e),hit=e[4]
 name.className=impact?'strike':'motion'
 name.innerHTML=(segment?.e?'锁定 · ':'')+hit+'<i>'+msClock(at(e))+'　第 '+e[2]+' 轮 · '+e[3]+'</i>'
 put('mainError','主拍 ',m.m,m.primary&&!m.bad)
 put('halfError','半拍 ',m.h,!m.primary&&!m.bad)
 put('madeError',m.pm?'制作主拍 ':'制作半拍 ',m.pd)
 put('riseError','起音 ',onset(e[0]))
 msg.textContent=m.bad?'拍点检测不稳':m.miss&&impact?(Math.abs(m.pd)>60.001?'实测和制作拍均超差':'超过 60 ms · 复听'):''
 msg.className='hot'
 if(isDip(e)){
   msg.className='ok'
   msg.textContent='原标记为'+e[5]+' · 已核为下潜'+(channel===2?'，原配乐有额外重音':'，不计入膝击')
   return
 }
 if(channel===0&&impact){
   const a=closest(data.accents,e[0],at)
   if(a&&Math.abs(a[0]-e[0])<=.065){
      if(!msg.textContent)msg.className='purple'
      msg.textContent=(msg.textContent?msg.textContent+'　':'')+a[2]+' '+label(delta(e[0],a[0]))
   }
 }
}
ts.forEach((t,i)=>{let b=document.createElement('button');b.className='track';b.innerHTML='<em>'+num(i+1)+'</em><div><b>'+t.title+'</b><small>'+t.eng+'　'+t.groups.length+' 组</small></div><time>'+clock(t.groups[0].begin/30)+'</time>';b.onclick=()=>step(t.groups[0].number);$('tracks').append(b)});

function update(force=false){
 const el=movie(),p=pos(),time=p.t,f=time*30+.001
 if(!force&&!el.seeking&&!el.paused){
    if(segment&&el.currentTime>=segment.until-.001){restart();return}
    if(repeat&&gi>=0&&f>=gs[gi].end&&f<gs[gi].end+15){seekTo(gs[gi].begin/30,true);return}
 }
 const j=Math.max(0,gs.findLastIndex(x=>x.begin<=f)),g=gs[j],i=g.song,t=ts[i]
 if(i!==ti){
   ti=i;Array.from($('tracks').children).forEach((b,k)=>b.classList.toggle('on',k===i))
   $('chapter').textContent=num(i+1)+'　'+t.title;$('intent').textContent=t.intent;$('groups').replaceChildren()
   for(const a of t.groups){let b=document.createElement('button');b.innerHTML='<span>'+clock(a.begin/30)+'</span>'+a.name+movementTag(a)+' <em>× '+a.repeat+'</em>';b.onclick=()=>step(a.number);$('groups').append(b)}
   if(paired())sync()
 }
 if(gi!==j||force){
    gi=j;$('now').innerHTML=g.name+movementTag(g)+'<span>'+g.cue+'</span>'
    Array.from($('groups').children).forEach((b,k)=>b.classList.toggle('on',k===g.index))
 }
 const active=onStage(time)===i,values=data.tempo[j],mean=values[track()*2],bad=values[track()*2+1]
 const pace=active?rolling(music[track()][i].b,time):null
 $('measured').textContent=pace?pace.toFixed(1):'—'
 $('measured').title=active&&!pace?'此处检测不足或间隔异常':'前后各 4 个主拍间隔的平均拍速'
 $('planText').textContent=active?'组均 '+(mean?mean.toFixed(1)+(bad?'*':''):'—'):'换曲间隔'
 $('jumpRate').textContent=active&&channel!==2?'制作组均 '+g.bpm.toFixed(1):''
 $('section').textContent=active?(time<g.start/30?'过渡中':(channel===2?'原配乐':data.passages[j])):''
 $('stamp').innerHTML=(quick()?'全课 ':'')+msClock(time)+'<span class="total"> / 45:00</span>'
 $('dual').textContent=v.paused||r.paused?'一起播放':'一起暂停'
 $('nextMiss').disabled=quick()&&!currentSet(outliers[track()]).length
 annotate(time);draw();renderMap(force)
}
$('prev').onclick=()=>step(gi-1);$('next').onclick=()=>step(gi+1)
$('loop').onclick=()=>{cancelSlice();setRepeat(!repeat);if(repeat&&v.currentTime>=gs[gi].end/30)step(gi);update(true)}
$('align').onclick=()=>go(ts[ti].groups[0].begin/30,false)
$('dual').onclick=()=>{if(v.paused||r.paused){play(v);play(r)}else pause()}
$('swap').onclick=()=>{if(segment?.alternate)cancelSlice();if(usingRaw)setRaw(false);v.muted=!v.muted;r.muted=!v.muted;$('swap').textContent=v.muted?'听本课':'听参考课'}
function reference(ready){
 r.hidden=!ready
 $('missing').hidden=ready
 $('changeRef').hidden=!ready
 $('dual').disabled=$('swap').disabled=!ready
}
reference(false)
$('pickRef').onclick=$('changeRef').onclick=()=>$('choose').click()
r.onerror=()=>{
 reference(false)
 $('localHelp').textContent='无法播放此文件，请重新选择浏览器支持的本机视频。'
 if(!usingRaw)v.muted=false
 r.muted=true
 $('swap').textContent='听参考课'
}
r.onloadedmetadata=()=>{reference(true);sync()}
$('choose').onchange=e=>{
 const file=e.target.files[0]
 if(!file)return
 pause()
 if(sourceURL)URL.revokeObjectURL(sourceURL)
 sourceURL=URL.createObjectURL(file)
 r.src=sourceURL
 e.target.value=''
}
for(const id of ['watch','quick','compare'])$(id).onclick=()=>setMode(id)
// 明细与报告共享 CSV，避免首屏再传一份内嵌副本。
for(const a of document.querySelectorAll('header a,.notes a'))a.addEventListener('click',pause)
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT/.test(document.activeElement.tagName))return
 if(e.code==='Space'){
    if(/VIDEO|BUTTON|SUMMARY|A$/.test(document.activeElement.tagName))return
    e.preventDefault();if(paired()&&!r.hidden)$('dual').click();else if(movie().paused)play(movie());else movie().pause()
 }
 if(e.code==='Escape'){resetReview();setRepeat(false);update(true)}
 if(e.code==='Comma'||e.code==='Period'){e.preventDefault();jumpEvent(e.code==='Comma'?-1:1)}
 if(e.code==='BracketLeft'||e.code==='BracketRight'){e.preventDefault();oneFrame(e.code==='BracketLeft'?-1:1)}
 if(quick())return
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(gi+(e.key==='ArrowRight'?1:-1))}
 if(e.code==='KeyL')$('loop').click()
})
function tick(){update();if(!movie().paused)anim=requestAnimationFrame(tick)}
for(const el of [v,q]){
 el.onplay=()=>{if(movie()!==el)return;frozen=null;cancelAnimationFrame(anim);tick()}
 el.onpause=()=>{if(movie()===el)update(true)}
 el.onseeking=()=>{
    if(movie()!==el)return
    if(seekTag==null||Math.abs(el.currentTime-seekTag)>.04)resetReview()
    update(true)
 }
 el.onseeked=()=>{if(movie()===el){seekTag=null;update(true)}}
 el.onended=()=>{if(movie()===el){if(segment)restart();else if(repeat)seekTo(gs[gi].begin/30,true)}}
 el.ontimeupdate=()=>{if(movie()===el&&!el.paused)update()}
}
r.onpause=r.onplay=()=>update(true);window.onresize=()=>update(true)
function jump(){
 const u=new URLSearchParams(location.hash.slice(1))
 if(u.has('t'))go(Number(u.get('t'))||0,false)
 if(u.has('mark')){
   if(quick())setMode('watch')
   $('markType').value='auto';freezeAt(closest(TOTAL,Number(u.get('mark'))||0,at))
 }
 if(u.get('view')==='compare')setMode('compare')
 if(data.fresh&&u.get('view')==='quick')setMode('quick')
 if(u.has('audio')&&!quick())setRaw(Number(u.get('audio')))
 if(u.has('clip')&&sampleButtons[Number(u.get('clip'))])sampleButtons[Number(u.get('clip'))].click()
}
$('hudOn').classList.toggle('on',hud);$('hudOn').setAttribute('aria-pressed',String(hud));$('hud').hidden=!hud
setRaw(0)
for(const el of [v,q]){
 el.addEventListener('error',()=>{if(movie()===el)notice('当前视频未能载入，请检查网络后刷新页面。')})
 el.addEventListener('playing',()=>{if(movie()===el)notice()})
}
window.addEventListener('hashchange',jump)
window.addEventListener('pagehide',()=>{pause()})
// 直接打开精华时不请求全课大文件。其余深链等元数据可用后再定位。
if(data.fresh && location.hash==='#view=quick')setMode('quick')
else{
 v.preload='metadata'
 if(v.readyState>=1)jump()
 else v.addEventListener('loadedmetadata',jump,{once:true})
}
