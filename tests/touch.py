# Fingers that an iPhone takes away without telling the page (2.8.1): the next tap must work. On a map with names that everyone sees, such as after setup_fresh.py. No sign-in needed.
import os
from playwright.sync_api import sync_playwright
H=os.environ.get('FM_URL','http://localhost:8080');bad=[];n=0
def ok(t,c,x=''):
  global n;n+=1
  if not c:bad.append(t);print('WRONG',t,x)
LIB="""const B=/\\/v\\/(\\w+)\\//.exec([...document.querySelectorAll('script[src]')].map(s=>s.src).join())[1];const map=await import(`/v/${B}/map.js`),M=map.M,cv=document.getElementById('map'),wait=n=>new Promise(r=>setTimeout(r,n));
const ev=(t,id,x,y,pr=true,on=cv)=>on.dispatchEvent(new PointerEvent(t,{pointerId:id,isPrimary:pr,pointerType:'touch',clientX:x,clientY:y,button:t==='pointermove'?-1:0,bubbles:true}));
const u=M.units.find(u=>u.h&&u.en&&!u.b&&!u.place&&u.x1-u.x0>30&&(u.i??1)===1)??M.units.find(u=>u.h&&u.en),go=async()=>{map.stop();Object.assign(map.view,{x:u.cx,y:u.cy,k:3});map.kick();await wait(300)},open=()=>!!document.querySelector('#pop,#sheet>*');
const tap=async id=>{const c=map.toScreen(u.cx,u.cy);ev('pointerdown',id,...c);await wait(40);ev('pointerup',id,...c);await wait(500);const o=open();if(o){const e=document.querySelector('#pop');e?.remove();document.querySelector('#sheet').replaceChildren();document.body.classList.remove('open')}return o};
const drag=async id=>{const k=map.view.k,x=map.view.x;ev('pointerdown',id,200,400);for(let i=1;i<6;i++){ev('pointermove',id,200+i*12,400);await wait(16)}const r=[Math.abs(map.view.k-k)<1e-9,map.view.x!==x];ev('pointerup',id,260,400);return r};await go();"""
with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport=dict(width=390,height=844),has_touch=True,service_workers='block');c.add_init_script("localStorage.setItem('locoff',String(Date.now()+9e9))");g=c.new_page();err=[];g.on('pageerror',lambda e:err.append(str(e)));g.goto(H);g.wait_for_timeout(2600)
  J=lambda js:g.evaluate('async()=>{'+LIB+js+'}')
  ok('a tap opens a house',J('return tap(1)'));ok('a finger moves the map and does not zoom',J('return drag(2)')==[True,True])
  ok('after a lost finger: a tap',J("ev('pointerdown',5,120,500);ev('pointermove',5,122,505);await wait(200);return tap(6)"));ok('after a lost finger: a drag',J("ev('pointerdown',7,120,500);await wait(100);return drag(8)")==[True,True])
  ok('after two lost fingers',J("ev('pointerdown',9,120,500);ev('pointerdown',10,220,500,false);await wait(100);return tap(11)"))
  ok('another app came in front',J("ev('pointerdown',12,120,500);window.dispatchEvent(new Event('blur'));await wait(50);return tap(13)"))
  # Two real fingers still zoom.
  z=J("const k=map.view.k;ev('pointerdown',20,150,400);ev('pointerdown',21,250,400,false);for(let i=1;i<6;i++){ev('pointermove',20,150-i*8,400);ev('pointermove',21,250+i*8,400,false);await wait(16)}ev('pointerup',21,290,400,false);ev('pointerup',20,110,400);return map.view.k/k");ok('two fingers zoom',1.6<z<2,z)
  # What is being moved is put down, not lost.
  ok('what someone moves is let go',J("let m=0,e=[];const was=M.grab;M.grab=()=>({move(){m++},end(t,p){e.push(t)}});ev('pointerdown',30,200,400);ev('pointermove',30,220,410);window.dispatchEvent(new Event('blur'));M.grab=was;return m===1&&e.length===1&&e[0]===false"))
  # A zoom button whose finger is lost does not go on for ever.
  z=J("const b=document.querySelector('.zm');ev('pointerdown',40,1,1,true,b);await wait(600);ev('pointerdown',41,200,400);ev('pointerup',41,200,400);await wait(700);const k=map.view.k;await wait(500);return map.view.k/k");ok('the zoom button stops',abs(z-1)<.01,z)
  ok('no errors',not err,err);b.close()
print('ALL OK' if not bad else 'WRONG: '+', '.join(bad),n,'checks')
