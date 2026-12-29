
const KEY='timeblocks-v1', $=id=>document.getElementById(id), uid=()=>Math.random().toString(36).slice(2);
const block=(name='')=>({id:uid(),name,mins:60,left:null});

let s={today:[],blocks:[block(),block()],done:[],cur:null,end:null,auto:true};
try{s=Object.assign(s,JSON.parse(localStorage.getItem(KEY))||{})}catch(e){}

const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}};
const cur=()=>s.blocks.find(b=>b.id===s.cur)||s.blocks[0];
const left=b=>b.id===s.cur&&s.end?Math.max(0,(s.end-Date.now())/1000):(b.left??b.mins*60);
const title=b=>b?(b.name||'Unnamed block'):'Add a block to begin';
let audio,lock;

async function awake(){try{if(s.end&&!lock){lock=await navigator.wakeLock.request('screen');lock.onrelease=()=>lock=null}else if(!s.end&&lock)await lock.release()}catch(e){}}
function beep(){
  try{[0,.4,.8,1.6,2,2.4].forEach(t=>{const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime+t;o.frequency.value=880;g.gain.value=.4;o.connect(g).connect(audio.destination);o.start(at);o.stop(at+.25)})}catch(e){}
  try{navigator.vibrate([400,200,400])}catch(e){}
}
function start(){const b=cur();if(!b)return;s.cur=b.id;s.end=Date.now()+left(b)*1000}
function pause(){const b=cur();if(s.end&&b)b.left=left(b);s.end=null}
function advance(run){
  const b=cur();if(!b)return;
  const n=s.blocks[(s.blocks.indexOf(b)+1)%s.blocks.length];
  b.left=null;s.end=null;s.cur=n.id;
  if(run)start();
}
function el(tag,props,...kids){const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e}
const btn=(text,label,fn,cls='')=>{const b=el('button',{type:'button',textContent:text,className:cls,onclick:()=>{fn();render()}});b.setAttribute('aria-label',label);return b};
const empty=text=>el('p',{className:'soft',textContent:text});

function finish(name){
  const c=cur();
  if(c&&c.name===name){s.end=null;s.cur=null}
  s.done.unshift({id:uid(),name,when:new Date().toLocaleDateString()});
  s.today=s.today.filter(t=>t.name!==name);
  s.blocks=s.blocks.filter(b=>b.name!==name);
}
function render(){
  $('today').replaceChildren(...s.today.map(t=>el('div',{className:'row'},
    btn('✓','Mark done',()=>finish(t.name)),
    btn(t.name,'Put '+t.name+' in a timed block',()=>{const f=s.blocks.find(b=>!b.name);f?f.name=t.name:s.blocks.push(block(t.name))},'grow'),
    btn('✎','Edit',()=>{const i=el('input',{className:'grow',value:t.name});setTimeout(()=>{const row=$('today').children[s.today.indexOf(t)];row.children[1].replaceWith(i);i.focus();i.onblur=()=>{const v=i.value.trim();if(v){s.blocks.forEach(b=>{if(b.name===t.name)b.name=v});t.name=v}render()};i.onkeydown=e=>{if(e.key==='Enter')i.blur()}})}),
    btn('✕','Delete',()=>s.today=s.today.filter(x=>x!==t)))));
  if(!s.today.length)$('today').append(empty('Add a task, then tap its name to give it a timed block.'));

  $('blocks').replaceChildren(...s.blocks.map((b,i)=>{
    const name=el('input',{className:'grow',value:b.name,placeholder:'What will you work on?',onchange:()=>{b.name=name.value.trim();save();clock()}});
    const mins=el('input',{className:'mins',type:'number',min:1,step:'any',inputMode:'decimal',value:b.mins,onchange:()=>{
      const v=Number(mins.value);if(!(v>0)){mins.value=b.mins;return}
      const d=(v-b.mins)*60;b.mins=v;
      if(s.end&&b.id===cur().id)s.end+=d*1000;else if(b.left!=null)b.left=Math.max(1,b.left+d);
      save();clock()}});
    mins.setAttribute('aria-label','Minutes');
    return el('div',{className:'row block'+(b===cur()?' cur':'')},el('div',{className:'grow'},
      el('div',{className:'row'},name,btn('✓','Mark project done',()=>{if(b.name)finish(b.name)})),
      el('div',{className:'row'},mins,el('span',{className:'grow soft',textContent:'minutes'}),
        btn('▶','Start this block',()=>{pause();s.cur=b.id;start();sound()}),
        btn('↑','Move up',()=>{if(i){s.cur=cur().id;s.blocks.splice(i-1,0,...s.blocks.splice(i,1))}}),
        btn('✕','Remove block',()=>{if(b===cur()){s.end=null;s.cur=null}else s.cur=cur().id;s.blocks.splice(i,1)}))));
  }));

  $('done').replaceChildren(...s.done.map(d=>el('div',{className:'row'},
    el('span',{className:'grow'},el('s',{textContent:d.name}),el('small',{className:'soft',textContent:'  '+d.when})),
    btn('Undo','Move back to today',()=>{s.done=s.done.filter(x=>x!==d);s.today.push({id:uid(),name:d.name})}))));
  if(!s.done.length)$('done').append(empty('Projects you tick off land here.'));
  $('auto').checked=s.auto;
  save();clock();awake();
}
function clock(){
  const b=cur(),sec=b?Math.ceil(left(b)):0,h=Math.floor(sec/3600),p=n=>String(n).padStart(2,'0');
  $('clock').textContent=(h?h+':':'')+p(Math.floor(sec/60)%60)+':'+p(sec%60);
  $('now').textContent=title(b);
  $('fill').style.width=b?Math.min(100,sec/(b.mins*60)*100)+'%':'0';
  $('go').textContent=s.end?'Pause':(b&&b.left!=null?'Resume':'Start');
  $('timer').className=s.end?'running':'';
  $('next').textContent=s.blocks.length>1?'Next: '+title(s.blocks[(s.blocks.indexOf(b)+1)%s.blocks.length]):'';
}
function sound(){try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}}
$('go').onclick=()=>{sound();s.end?pause():start();render()};
$('skip').onclick=()=>{advance(!!s.end);render()};
$('reset').onclick=()=>{const b=cur();if(b){b.left=null;s.end=null}render()};
$('auto').onchange=e=>{s.auto=e.target.checked;save()};
$('addBlock').onclick=()=>{s.blocks.push(block());render()};
$('add').onsubmit=e=>{e.preventDefault();const v=$('new').value.trim();if(v){s.today.push({id:uid(),name:v});$('new').value='';render()}};
function tick(){
  if(s.end&&Date.now()>=s.end){const late=Date.now()-s.end;beep();advance(s.auto&&late<60000);render()}
  else if(s.end)clock();
}
setInterval(tick,250);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();awake()}});
try{const c=el('canvas',{width:180,height:180}),x=c.getContext('2d');x.fillStyle='#4b3fd1';x.fillRect(0,0,180,180);x.strokeStyle='#ffd24a';x.lineWidth=16;x.lineCap='round';x.beginPath();x.arc(90,90,55,0,7);x.moveTo(90,55);x.lineTo(90,90);x.lineTo(115,105);x.stroke();$('icon').href=c.toDataURL()}catch(e){}
render();


(function () {

  s.programs = s.programs || [];
  s.repeat = s.repeat !== false;

  function showPrograms(){
  $('repeat').checked = s.repeat;
  $('programTitle').textContent = s.program || '';
  $('programTitle').hidden = !s.program;

  $('programs').replaceChildren(...s.programs.map(p => el('div', {className:'row'},
    btn(p.name + ' (' + p.blocks.length + ' blocks)', 'Load ' + p.name, () => {
    s.blocks = p.blocks.map(b => ({...block(b.name), mins:b.mins}));
    s.repeat = p.repeat;
    s.program = p.name;

    s.cur = null; s.end = null;
    showPrograms();
    }, 'grow'),
    btn('✕', 'Delete ' + p.name, () => { s.programs = s.programs.filter(x => x !== p); showPrograms(); })
  )));
  if (!s.programs.length) $('programs').append(empty('No saved programs yet.'));
  }

  $('saveProgram').onsubmit = e => {
    e.preventDefault();
    const name = $('programName').value.trim();
    if (!name || !s.blocks.length) return;
    s.programs = s.programs.filter(p => p.name !== name);
    s.programs.push({name, repeat:s.repeat, blocks:s.blocks.map(b => ({name:b.name, mins:b.mins}))});
    $('programName').value = '';
    save(); showPrograms();
  };

  $('repeat').onchange = e => { s.repeat = e.target.checked; save(); };

  // stop after the last block when repeat is off
  const loopingAdvance = advance;
  advance = run => {
    const last = s.blocks.indexOf(cur()) === s.blocks.length - 1;
    loopingAdvance(run && (s.repeat || !last));
  };

  $('resetBlocks').onclick = () => {
    s.blocks = [block(), block()];
    s.program = '';
    s.repeat = true;
    s.cur = null; s.end = null;
    showPrograms();
    render();
  };

  showPrograms();
})()