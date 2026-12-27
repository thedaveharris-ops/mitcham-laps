const $ = id => document.getElementById(id);
const ends = [4,9,17,19,21,22,23,24];
const colors = ['#39d9cb','#75adff','#b7a0fa','#f09ec7','#ffc36c','#67dac0','#8dadff','#ff927c'];
const picks = [$('pickA'), $('pickB')], videos = [$('left'), $('right')], cue = $('cue');
const time = ms => (ms/1000).toFixed(3);
const delta = (ms,d=2) => (ms>0?'+':'')+(ms/1000).toFixed(d);
const total = lap => lap.marks.at(-1);
let pair, steps, first, pos=0, full=false, sector=0, running=false, generation=0;
function timeline(a,b) {
  const frames=[], starts=[];
  a.forEach((t,i)=>{
    starts.push(frames.length);
    frames.push([i,0,t,b[i]]);
    if(i===a.length-1)return;
    const x=a[i+1]-t,y=b[i+1]-b[i],limit=Math.min(x,y);
    for(let d=100;d<limit;d+=100)frames.push([i,d,t+d,b[i]+d]);
    if(x!==y)frames.push([i,limit,t+limit,b[i]+limit]);
  });
  return [frames,starts];
}
function pin(i,x,y,title){
  const el=document.createElement('button');
  el.style.left=x/11.2+'%'; el.style.top=(y-116)/9.72+'%';
  el.title=title;el.setAttribute('aria-label',title);el.dataset.i=i;
  el.onclick=()=>jump(i);$('map').append(el);
}
markers.forEach(([x,y,n,label],i)=>{
  const name=n+' · '+label;cue.add(new Option(name,i));
  if(i<markers.length-1)pin(i,x,y,name);
});
[[417,745],[910,1051],[405,482],[520,878],[1069,255],[694,150],[568,346],[447,349]].forEach(([x,y],s)=>pin(ends[s],x,y,'Sector '+(s+1)+' end'));
function jump(i,scroll=true){
  render(first[i]);if(scroll&&innerWidth<=800)$('compare').scrollIntoView({block:'start'});
}
function choose(a,b){
  const marker=steps?.[pos]?.[0]??0;
  stop();pair=[a,b];
  [steps,first]=timeline(a.marks,b.marks);
  pair.forEach((lap,k)=>{
    const letter=k?'B':'A';
    picks[k].value=lap.id;
    $('tag'+letter).textContent=lap.tag;
    $('total'+letter).textContent=time(total(lap));
    $('label'+letter).textContent=letter+' · '+lap.name;
    if(videos[k].getAttribute('src')!==lap.id+'.mp4'){videos[k].src=lap.id+'.mp4';videos[k].load();}
  });
  $('gap').textContent=delta(total(b)-total(a),3);
  const url=new URL(location.href);url.searchParams.set('a',a.id);url.searchParams.set('b',b.id);
  if(location.protocol!=='file:')history.replaceState(null,'',url);
  const diffs=ends.map((end,s)=>{
    const start=ends[s-1]??0;
    return (b.marks[end]-b.marks[start])-(a.marks[end]-a.marks[start]);
  });
  const largest=diffs.slice(0,-1).reduce((n,v,i)=>Math.abs(v)>Math.abs(diffs[n])?i:n,0);
  $('summary').textContent='Before the final approach, the largest sector difference is in S'+(largest+1)+' ending at '+markers[ends[largest]][3]+'. '+(diffs[largest]>0?a.name:b.name)+' is faster there by '+(Math.abs(diffs[largest])/1000).toFixed(2)+' s. The gap at the ramp light (B − A) is '+delta(b.marks[23]-a.marks[23])+' s. '+(pair.some(l=>l.tag.includes('dive'))?'Check the turn after the line. A possible dive can improve the recorded time at the expense of the next lap.':'Both laps have normal finishes.');
  pos=first[marker];table(full);
}
function table(mode){
  full=mode;$('sectors').setAttribute('aria-pressed',!full);$('all').setAttribute('aria-pressed',full);
  $('caption').textContent=(full?'Elapsed seconds. Δ since the previous marker.':'Sector seconds. Δ for this sector.')+' Positive means B was slower. Gap is cumulative.';
  $('table').innerHTML='<div class=row><span>End point</span><span class=mint>A</span><span class=gold>B</span><span>Δ</span><span>Gap</span></div>';
  let last=0;
  (full?markers.map((r,i)=>i):ends).forEach((i,j)=>{
    const [a,b]=pair.map(l=>l.marks[i]),[x,y]=pair.map(l=>l.marks[i]-l.marks[last]),d=y-x;
    const el=document.createElement('button');el.className='row';el.dataset.i=i;el.onclick=()=>jump(i);
    el.innerHTML='<span><b style="color:'+(full?'white':colors[j])+'">'+(full?markers[i][2]:'S'+(j+1))+'</b>'+markers[i][3]+'</span>'+
      [full?a:x,full?b:y].map((t,k)=>'<span class="'+(k?'gold':'mint')+'">'+(t/1000).toFixed(full&&i===24?3:2)+'</span>').join('')+
      '<span class="'+(d>0?'red':d<0?'mint':'')+'">'+delta(d)+'</span><span>'+delta(b-a,i===24?3:2)+'</span>';
    $('table').append(el);last=i;
  });render(pos);
}
function stop(){
  generation++;running=false;videos.forEach(v=>v.pause());
  $('play').textContent='Play both';$('watch').disabled=false;
}
function seek(k,ms){
  const v=videos[k],target=pair[k].lead+ms/1000;
  v.onloadedmetadata=null;
  if(v.readyState>=1)v.currentTime=target;
  else v.onloadedmetadata=()=>{v.currentTime=target};
}
function render(j){
  stop();pos=Math.min(steps.length-1,Math.max(0,j));
  const [i,t,a,b]=steps[pos],n=markers[i+1],last=t&&steps[pos+1]?.[0]!==i;
  cue.selectedIndex=i;$('prev').disabled=!pos;$('next').disabled=pos===steps.length-1;
  sector=ends.findIndex(e=>e>=i+(t?1:0));
  document.querySelectorAll('[data-i]').forEach(el=>el.classList.toggle('active',+el.dataset.i===(el.classList.contains('row')&&!full?ends[sector]:i)||i===24&&+el.dataset.i===0&&!el.classList.contains('row')));
  let status=t?markers[i][2]+' → '+n[2]+' · +'+(t/1000).toFixed(t%100?3:1)+' s':'Aligned · '+markers[i][3]+' · B − A '+delta(b-a,i===24?3:2)+' s';
  if(last)status+=' · '+(a===pair[0].marks[i+1]?'A':'B')+' first. Press → to align.';
  $('note').textContent=status;
  [a,b].forEach((ms,k)=>{seek(k,ms);$(k?'b':'a').textContent=time(ms)+' s'});
  $('watch').textContent='Play S'+(sector+1)+' from start';
}
async function replay(fromSector){
  if(running){render(pos);return}
  const start=fromSector?(ends[sector-1]??0):0;
  const times=pair.map(l=>fromSector?l.marks[start]:-Math.min(...pair.map(x=>x.lead))*1000);
  const token=++generation;running=true;$('play').textContent='Return to marker';$('watch').disabled=true;
  try{
    await Promise.all(videos.map((v,k)=>{seek(k,times[k]);return v.play()}));
  }catch(e){if(token===generation){stop();$('note').textContent='Replay unavailable. Try loading the page again.'}return}
  function tick(){
    if(token!==generation)return;
    const elapsed=videos.map((v,k)=>Math.round((v.currentTime-pair[k].lead)*1000));
    elapsed.forEach((ms,k)=>{$(k?'b':'a').textContent=time(Math.min(total(pair[k]),Math.max(0,ms)))+' s'});
    const drift=(elapsed[1]-times[1])-(elapsed[0]-times[0]);
    if(Math.abs(drift)>100&&!videos.some(v=>v.ended||v.seeking||v.readyState<3)){
      const ahead=drift>0?1:0;seek(ahead,elapsed[ahead]-Math.abs(drift));
    }
    $('note').textContent=fromSector?'Real speed · Aligned at '+markers[start][3]:'Real speed · Aligned at the start line';
    if(videos.every(v=>v.ended)){
      stop();$('play').textContent='Play both';$('note').textContent='Replay ended. Select a marker or step to resume comparison.';
    }else requestAnimationFrame(tick);
  }
  tick();
}
picks.forEach((el,k)=>{
  laps.forEach(l=>el.add(new Option(l.name+' · '+time(total(l)),l.id)));
  el.onchange=()=>{
    const lap=laps.find(l=>l.id===el.value);
    if(lap===pair[1-k])choose(pair[1],pair[0]);
    else choose(k?pair[0]:lap,k?lap:pair[1]);
    el.blur();
  };
});
$('swap').onclick=()=>choose(pair[1],pair[0]);
$('prev').onclick=()=>render(pos-1);$('next').onclick=()=>render(pos+1);
cue.onchange=()=>{jump(cue.selectedIndex,false);cue.blur()};
$('sectors').onclick=()=>table(false);$('all').onclick=()=>table(true);
$('size').onclick=()=>{$('size').textContent=$('views').classList.toggle('zoom')?'Side by side':'Enlarge views'};
$('play').onclick=()=>replay(false);$('watch').onclick=()=>replay(true);
document.onkeydown=e=>{if(e.target.tagName==='SELECT'||e.altKey||e.ctrlKey||e.metaKey)return;if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();render(pos+(e.key==='ArrowLeft'?-1:1))}};
const params=new URLSearchParams(location.search);
const aLap=laps.find(l=>l.id===params.get('a'))??laps[0];
const bLap=laps.find(l=>l.id===params.get('b')&&l!==aLap)??[...laps].reverse().find(l=>l!==aLap);
choose(aLap,bLap);
