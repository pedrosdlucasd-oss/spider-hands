// Servidor do Spider Hands 3D online. Rode: npm install ws && node spider-hands-completo.js
const http=require('http');const {WebSocketServer}=require('ws');
const PORT=process.env.PORT||3000;
const server=http.createServer((req,res)=>{if(req.url==='/'||req.url.startsWith('/?')){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(HTML)}else{res.writeHead(404);res.end()}});
const wss=new WebSocketServer({server});const rooms=new Map();let nextId=1;
const newCode=()=>{let c;do{c=Math.random().toString(36).slice(2,6).toUpperCase()}while(rooms.has(c));return c};
const info=r=>({code:r.code,name:r.name,max:r.max,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,skin:p.skin}))});
const roomsList=()=>[...rooms.values()].map(r=>({code:r.code,name:r.name,n:r.players.size,max:r.max}));
const send=(ws,o)=>{if(ws.readyState===1)ws.send(JSON.stringify(o))};
function roomUpdate(r){const o={t:'room',info:info(r)};for(const p of r.players.values())send(p.ws,o)}
function allRooms(){for(const ws of wss.clients)send(ws,{t:'rooms',list:roomsList()})}
function leave(me){const r=me.room;if(!r)return;r.players.delete(me.id);me.room=null;
 if(!r.players.size)rooms.delete(r.code);else{for(const p of r.players.values())send(p.ws,{t:'gone',id:me.id});roomUpdate(r)}allRooms()}
wss.on('connection',ws=>{const me={ws,id:String(nextId++),room:null};send(ws,{t:'hello',id:me.id});send(ws,{t:'rooms',list:roomsList()});
 ws.on('message',raw=>{let d;try{d=JSON.parse(raw)}catch(e){return}
  if(d.t==='list')return send(ws,{t:'rooms',list:roomsList()});
  if(d.t==='create'||d.t==='join'){leave(me);let r;
   if(d.t==='create'){const max=Math.max(1,Math.min(parseInt(d.max)||20,500));r={code:newCode(),name:String(d.room||'Sala').slice(0,30),max,players:new Map()};rooms.set(r.code,r)}
   else{r=rooms.get(String(d.code||'').toUpperCase());if(!r)return send(ws,{t:'err',msg:'Sala não encontrada'})}
   if(r.players.size>=r.max)return send(ws,{t:'err',msg:'Sala cheia'});
   r.players.set(me.id,{id:me.id,ws,name:String(d.name||'Jogador').slice(0,16),skin:0});me.room=r;roomUpdate(r);allRooms();return}
  if(d.t==='skin'&&me.room){me.room.players.get(me.id).skin=d.skin|0;roomUpdate(me.room);return}
  if((d.t==='st'||d.t==='ev')&&me.room){const o={...d,id:me.id};for(const p of me.room.players.values())if(p.ws!==ws)send(p.ws,o)}});
 ws.on('close',()=>leave(me))});
server.listen(PORT,()=>console.log('Spider Hands online na porta '+PORT));

// ===== JOGO (HTML, CSS e JavaScript) =====
var HTML=`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no,viewport-fit=cover"><title>Spider Hands 3D</title>
<style>
html,body{margin:0;height:100%;overflow:hidden;background:#071426;color:#fff;font:15px system-ui,sans-serif;touch-action:none}
canvas{display:block}video{position:fixed;width:2px;height:2px;opacity:0;pointer-events:none}
button,select{font:700 15px system-ui;min-height:46px;padding:0 14px;border:0;border-radius:6px;background:#d5142a;color:#fff}
#bar{position:fixed;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;gap:6px;max-width:none;z-index:5}
#flip{position:fixed;right:8px;top:8px;z-index:5}
.hud{position:fixed;top:8px;left:8px;pointer-events:none;text-shadow:0 1px 3px #000;white-space:pre-line;font-size:13px}
#msg{position:fixed;top:40%;width:100%;text-align:center;pointer-events:none;text-shadow:0 2px 4px #000;font-weight:700}
#cfg,#start{position:fixed;inset:0;margin:auto;background:#071426ee;padding:18px;overflow:auto;text-align:center}
#cfg{width:min(330px,85%);height:min(420px,85%);display:none}label{display:block;margin:10px 0}input[type=range]{width:100%}
h1{font-size:40px;color:#ff2d42;margin:8px}#exit,#hud2,#div{display:none}
#exit{position:fixed;top:4px;left:calc(50% - 40px);width:80px;opacity:.7}
.vr #bar,.vr #flip{display:none}.vr #exit,.vr #hud2,.vr #div{display:block}
.vr .hud{top:22%;left:12%;font-size:11px}.vr #hud2{left:62%}
#div{position:fixed;left:50%;top:0;bottom:0;width:2px;background:#000}
#online{position:fixed;inset:0;margin:auto;width:min(360px,90%);height:min(520px,90%);background:#071426f2;padding:18px;overflow:auto;text-align:center;display:none}#online input,#online select{display:block;width:100%;box-sizing:border-box;margin:6px 0 12px;min-height:40px;font-size:16px}
</style></head><body>
<video id="v" playsinline muted autoplay></video><div id="div"></div>
<div class="hud" id="hud"></div><div class="hud" id="hud2"></div><div id="msg"></div>
<div id="bar"><button id="cam">LIGAR CÂMERA</button><button id="vr">MODO VR</button><button id="pause">PAUSAR</button><button id="reset">REINICIAR</button><button id="gear">AJUSTES</button></div>
<button id="flip">VIRAR CÂMERA</button><button id="exit">SAIR DO VR</button>
<div id="cfg">
<label>Distância entre imagens<input type="range" id="gap" min="-80" max="80" value="0"></label>
<label>Campo de visão<input type="range" id="fov" min="55" max="100" value="75"></label>
<label>Sensibilidade<input type="range" id="sens" min="0.4" max="2" step="0.1" value="1"></label>
<label>Qualidade <select id="q"><option value="0">Baixa</option><option value="1" selected>Média</option><option value="2">Alta</option></select></label>
<label>Limite de FPS <select id="lim"><option>30</option><option selected>60</option></select></label>
<label><input type="checkbox" id="inv"> Inverter tela</label>
<button id="cal">CENTRALIZAR</button> <button id="close">FECHAR</button></div>
<div id="start"><h1>SPIDER HANDS 3D</h1><p>Indicador e mindinho erguidos lançam a teia. Mexa a mão para frente e volte para andar para frente; puxe para trás e volte para andar para trás. Leve as duas mãos para o lado para virar. Levante a mão e abaixe rápido para saltar.</p><p>Sem câmera: segure o dedo na tela para a teia e toque com dois dedos para pular.</p><button id="go">INICIAR JOGO</button> <button id="onl">ONLINE</button></div>
<div id="online"><h1 style="font-size:28px">ONLINE</h1>
<div id="ov1"><label>Seu nome<input id="pname" maxlength="16" value="Jogador"></label><button id="oc">CRIAR SALA</button> <button id="oj">ENTRAR EM SALA</button> <button id="ob">VOLTAR</button></div>
<div id="ov2" style="display:none"><label>Nome da sala<input id="rname" maxlength="30" value="Sala"></label><label>Máximo de jogadores<input id="rmax" type="number" min="1" value="20"></label><button id="ocreate">CRIAR</button> <button id="oback2">VOLTAR</button></div>
<div id="ov3" style="display:none"><label>Código da sala<input id="rcode" maxlength="4"></label><button id="ojoin">ENTRAR</button><div id="rlist" style="margin-top:10px"></div><button id="oback3">VOLTAR</button></div>
<div id="ov4" style="display:none"><h3 id="lname"></h3><p id="lcode"></p><div id="lplayers"></div><label>Skin<select id="skin"><option value="0">Vermelho e azul</option><option value="1">Preto e vermelho</option><option value="2">Branco e azul</option></select></label><button id="ostart" disabled>ENTRAR NO JOGO</button> <button id="oleave">SAIR DA SALA</button><p style="font-size:13px">O botão libera quando houver 2 ou mais jogadores.</p></div>
</div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/hands.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/pose.js"></script>
<script>
const $=id=>document.getElementById(id),V=THREE.Vector3,R=Math.random,cl=THREE.MathUtils.clamp;
if(!window.THREE)$('msg').textContent='Sem internet: Three.js não carregou.';
const ren=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});document.body.prepend(ren.domElement);
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(75,1,.08,500),stereo=new THREE.StereoCamera();scene.add(cam);
scene.fog=new THREE.Fog(0x9cc4e8,60,220);scene.background=new THREE.Color();
const hemi=new THREE.HemisphereLight(0xcfe6ff,0x554a44,.8),sun=new THREE.DirectionalLight(0xfff1d6,.8);scene.add(hemi,sun);
function tex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
// fachadas: 8x8 janelas por textura
const face=lit=>tex(256,256,g=>{g.fillStyle=lit?'#000':'#cfc8bd';g.fillRect(0,0,256,256);for(let x=0;x<8;x++)for(let y=0;y<8;y++){if(lit){if(R()<.4){g.fillStyle='#ffd27a';g.fillRect(x*32+7,y*32+6,18,22)}}else{const gr=g.createLinearGradient(x*32,y*32,x*32+24,y*32+28);gr.addColorStop(0,'#9fd0ee');gr.addColorStop(.5,'#35566f');gr.addColorStop(1,'#1c2e40');g.fillStyle=gr;g.fillRect(x*32+7,y*32+6,18,22);g.fillStyle='#8d867c';g.fillRect(x*32+4,y*32+28,24,3)}}});
const fmat=new THREE.MeshPhongMaterial({map:face(0),emissiveMap:face(1),emissive:0xffffff,emissiveIntensity:0,vertexColors:true,shininess:50,specular:0x335566});
const C=54,N=5,blds=[],chunks=[],box=new THREE.BoxGeometry(1,1,1),base=box.toNonIndexed();
const gt=tex(512,512,g=>{const k=512/C,r=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x*k,y*k,w*k,h*k)};r('#34373c',0,0,C,C);for(let i=0;i<5000;i++)r(R()<.5?'#2b2e32':'#43464b',R()*C,R()*C,.15,.15);r('#aaa59b',7,7,40,40);for(let i=7;i<47;i+=2){r('#8e8a82',i,7,.12,40);r('#8e8a82',7,i,40,.12)}r('#6d6a64',11,11,32,32);for(let i=8;i<46;i+=6){r('#e8c440',i,0,3,.3);r('#e8c440',0,i,.3,3)}for(let i=-5.5;i<6;i+=1.8){r('#eee',(i+C)%C,8,1,4);r('#eee',8,(i+C)%C,4,1)}});
gt.repeat.set(N*2+2,N*2+2);gt.anisotropy=4;
const ground=new THREE.Mesh(new THREE.PlaneGeometry(C*(N*2+2),C*(N*2+2)),new THREE.MeshPhongMaterial({map:gt}));ground.rotation.x=-Math.PI/2;scene.add(ground);
function chunk(list){const P=[],Nn=[],U=[],Col=[],p=base.attributes.position,n=base.attributes.normal,u=base.attributes.uv;
for(const b of list){const c=new THREE.Color(b.c);for(let i=0;i<36;i++){P.push(b.x+p.getX(i)*b.w,b.y+p.getY(i)*b.h,b.z+p.getZ(i)*b.d);Nn.push(n.getX(i),n.getY(i),n.getZ(i));const side=Math.abs(n.getY(i))<.5&&!b.plain,len=Math.abs(n.getX(i))>.5?b.d:b.w;U.push(side?u.getX(i)*Math.round(len/2.5)/8:0,side?u.getY(i)*Math.round(b.h/3)/8:0);Col.push(c.r,c.g,c.b)}}
const g=new THREE.BufferGeometry();[[P,'position',3],[Nn,'normal',3],[U,'uv',2],[Col,'color',3]].forEach(a=>g.setAttribute(a[1],new THREE.Float32BufferAttribute(a[0],a[2])));return new THREE.Mesh(g,fmat)}
const inst=(geo,color,n)=>{const m=new THREE.InstancedMesh(geo,new THREE.MeshPhongMaterial({color}),n);m.frustumCulled=false;scene.add(m);return m},D=new THREE.Object3D();
function put(m,i,x,y,z,sx,sy,sz,ry=0){D.position.set(x,y,z);D.scale.set(sx,sy,sz);D.rotation.set(0,ry,0);D.updateMatrix();m.setMatrixAt(i,D.matrix)}
const trunk=inst(box,0x5b3d28,600),leaf=inst(new THREE.IcosahedronGeometry(1,0),0x3f8f45,600),pole=inst(box,0x30343a,600),bulb=inst(box,0xfff0b0,600),bench=inst(box,0x8a5a32,300),bin=inst(box,0x1f6b4a,300);
let nt=0,np=0,nb=0;const pal=[0xd9c3a5,0xb8c7d6,0xc98f7a,0xe6e0d4,0x8fa9bd,0xa9b89a];
for(let i=-N;i<N;i++)for(let j=-N;j<N;j++){const cx=i*C+C/2+0,cz=j*C+C/2,list=[],down=Math.hypot(i,j)<3,park=(i*7+j*3)%11==0;
if(!park)for(const a of[-1,1])for(const b of[-1,1]){const w=11+R()*3,d=11+R()*3,h=down?25+R()*65:R()<.3?6:10+R()*22,x=cx+a*8.5,z=cz+b*8.5,c=pal[R()*6|0];blds.push({x,z,w,d,h});list.push({x,z,y:h/2,w,d,h,c},{x,z,y:h+.3,w:w+.5,d:d+.5,h:.6,c:0x777777,plain:1},{x:x+2,z,y:h+2,w:3,d:3,h:2.6,c:0x9a6b45,plain:1},{x:x-3,z:z+2,y:h+4,w:.25,d:.25,h:7,c:0x444444,plain:1},{x,z:z+b*d/2,y:3,w:w*.8,d:1.4,h:.3,c:[0xd5142a,0x1667b7,0xe0a100][R()*3|0],plain:1})}
if(list.length){const m=chunk(list);m.userData={x:cx,z:cz};chunks.push(m);scene.add(m)}
for(let k=0;k<(park?20:6);k++){const x=cx+(park?R()*30-15:-18.5),z=cz+(park?R()*30-15:k*6-15);put(trunk,nt,x,1.5,z,.4,3,.4);put(leaf,nt++,x,3.8,z,1.7,1.9,1.7)}
for(const s of[-1,1]){put(pole,np,cx+s*19,3,cz+19,.22,6,.22);put(bulb,np++,cx+s*19,6,cz+19,.7,.35,.7)}
put(bench,nb,cx,.5,cz-18.5,2.4,.5,.7);put(bin,nb++,cx+3,.6,cz-18.5,.7,1.2,.7)}
trunk.count=leaf.count=nt;pole.count=bulb.count=np;bench.count=bin.count=nb;
// passarelas
const br=[];for(let i=-3;i<4;i+=2){br.push({x:i*C+C/2,z:i*C,y:9,w:4,d:16,h:.8,c:0x8899aa,plain:1})}scene.add(chunk(br));
const NC=70,NP=90,cars=inst(box,0xffffff,NC),tops=inst(box,0x223344,NC),body=inst(box,0xffffff,NP),head=inst(new THREE.IcosahedronGeometry(.22,0),0xd9a47c,NP);
const carD=[],pplD=[];for(let i=0;i<NC;i++){const parked=i<25,s=i%2?1:-1;carD.push({ax:i%4<2,line:(Math.floor(R()*9)-4)*C+s*(parked?5.6:2.5),p:R()*500-250,v:parked?0:s*(7+R()*5),s});cars.setColorAt(i,new THREE.Color().setHSL(R(),.7,.5))}
for(let i=0;i<NP;i++){const s=i%2?1:-1;pplD.push({ax:i%3<2,line:(Math.floor(R()*5)-2)*C+s*8.7,p:R()*250-125,v:s*(1+R())});body.setColorAt(i,new THREE.Color().setHSL(R(),.5,.45))}
const sigX=new THREE.MeshBasicMaterial(),sigZ=new THREE.MeshBasicMaterial();
for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const a=new THREE.Mesh(box,sigX),b=new THREE.Mesh(box,sigZ);a.scale.set(.3,.8,.8);b.scale.set(.8,.8,.3);a.position.set(i*C+7.6,5,j*C+7.6);b.position.set(i*C-7.6,5,j*C-7.6);const p=new THREE.Mesh(box,pole.material),p2=p.clone();p.scale.set(.2,5,.2);p2.scale.copy(p.scale);p.position.set(a.position.x,2.5,a.position.z);p2.position.set(b.position.x,2.5,b.position.z);scene.add(a,b,p,p2)}
const clouds=inst(new THREE.IcosahedronGeometry(1,1),0xffffff,40);clouds.material.fog=false;for(let i=0;i<40;i++)put(clouds,i,R()*600-300,120+R()*30,R()*600-300,14+R()*16,3,9+R()*9);
// mãos
const webTex=tex(128,128,g=>{g.fillStyle='#c4101f';g.fillRect(0,0,128,128);g.strokeStyle='#220006';g.lineWidth=3;for(let a=0;a<8;a++){g.beginPath();g.moveTo(64,64);g.lineTo(64+100*Math.cos(a*Math.PI/4),64+100*Math.sin(a*Math.PI/4));g.stroke()}for(let r=16;r<95;r+=18){g.beginPath();for(let a=0;a<=8;a++)g.lineTo(64+r*Math.cos(a*Math.PI/4),64+r*Math.sin(a*Math.PI/4));g.stroke()}});
const red=new THREE.MeshPhongMaterial({map:webTex,shininess:25}),joint=new THREE.MeshPhongMaterial({color:0x6d0713}),white=new THREE.MeshBasicMaterial({color:0xffffff});
const bones=[[1,2],[2,3],[3,4],[5,6],[6,7],[7,8],[9,10],[10,11],[11,12],[13,14],[14,15],[15,16],[17,18],[18,19],[19,20],[0,1],[0,5],[0,9],[0,13],[0,17],[5,9],[9,13],[13,17]];
const M=new THREE.Matrix4(),nrm=new V(),ta=new V(),tb=new V();
function seg(m,a,b,w,h){m.position.addVectors(a,b).multiplyScalar(.5);M.lookAt(a,b,nrm);m.quaternion.setFromRotationMatrix(M);m.scale.set(w,h,a.distanceTo(b))}
const hands=Array.from({length:2},(_,index)=>{const side=index%2===0?-1:1;const g=new THREE.Group();g.visible=false;cam.add(g);const mk=m=>{const o=new THREE.Mesh(box,m);g.add(o);return o};
const h={side,g,seg:bones.map(()=>mk(red)),jt:[...Array(21)].map(()=>mk(joint)),arm:mk(red),cuff:mk(joint),pts:[...Array(21)].map(()=>new V()),tg:[...Array(21)].map(()=>new V()),seen:0,trackX:null,trackY:null,on:0,off:0,web:false,push:0,dx:0,neu:null,ly:null,lt:0,x:.5,top:0,base:null,d:0,ext:0,st:0,first:0,walk:0,until:0};
h.line=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,5).rotateX(Math.PI/2),white);h.line.visible=false;scene.add(h.line);
// pose de repouso
[[0,0],[.05,.03],[.09,.07],[.11,.11],[.12,.15],[.05,.13],[.055,.18],[.058,.22],[.06,.25],[.01,.135],[.01,.19],[.01,.235],[.01,.27],[-.03,.125],[-.035,.175],[-.038,.215],[-.04,.245],[-.065,.11],[-.075,.145],[-.082,.175],[-.088,.2]].forEach((p,i)=>h.tg[i].set(side*.32-side*p[0],-.42+p[1],-.75));h.pts.forEach((p,i)=>p.copy(h.tg[i]));return h});
function drawHand(h){h.pts.forEach((p,i)=>p.lerp(h.tg[i],.5));const P=h.pts;nrm.subVectors(P[5],P[0]).cross(ta.subVectors(P[17],P[0])).normalize();
bones.forEach((b,i)=>{const palm=i>14,tip=b[1]%4;seg(h.seg[i],P[b[0]],P[b[1]],palm?.05:tip==0?.03:.036,palm?.04:.034);if(!palm)h.seg[i].scale.z*=.86});
h.jt.forEach((j,i)=>{j.position.copy(P[i]);j.quaternion.copy(h.seg[0].quaternion);j.scale.setScalar(i%4==0&&i?0:.027)});
tb.set(P[0].x+h.side*.25,P[0].y-.6,P[0].z+.3);seg(h.arm,P[0],tb,.13,.1);ta.lerpVectors(P[0],tb,.1);seg(h.cuff,P[0],ta,.14,.11)}
// áudio
let ac,wind;function audio(){if(ac)return ac.resume();ac=new AudioContext();const b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=l*.9+(R()*2-1)*.1;d[i]=l*3}
const noise=(f,v)=>{const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;s.loop=true;fl.frequency.value=f;g.gain.value=v;s.connect(fl);fl.connect(g);g.connect(ac.destination);s.start();return g};noise(180,.12);wind=noise(1400,0)}
function beep(f,to,t=.15,type='triangle',v=.15){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime;o.type=type;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(to,n+t);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(g);g.connect(ac.destination);o.start(n);o.stop(n+t)}
// jogador e teias
const pos=new V(0,1.7,20),vel=new V(),fwd=new V(),ray=new THREE.Ray(),bb=new THREE.Box3(),hit=new V();let yaw=0,ground_=true,jumpT=0,paused=true,bump=0;
let msgT;function say(t,ms=2500){$('msg').textContent=t;clearTimeout(msgT);msgT=setTimeout(()=>$('msg').textContent='',ms)}
function shoot(h){cam.getWorldDirection(fwd);const flat=Math.atan2(fwd.x,fwd.z),pitch=Math.asin(fwd.y);let best=null;
for(const up of[.55,.35,.8,1.05,.15])for(const off of[-h.side*.4,-h.side*.4+.15,-h.side*.4-.15,0,-.3,.3,-.7,.7]){const a=flat+off,p=cl(pitch+up,-.2,1.35);ray.origin.copy(pos);ray.direction.set(Math.sin(a)*Math.cos(p),Math.sin(p),Math.cos(a)*Math.cos(p));let near=130;
for(const b of blds){if(Math.abs(b.x-pos.x)>140||Math.abs(b.z-pos.z)>140)continue;bb.min.set(b.x-b.w/2,0,b.z-b.d/2);bb.max.set(b.x+b.w/2,b.h,b.z+b.d/2);if(ray.intersectBox(bb,hit)){const d=hit.distanceTo(pos);if(d<near&&d>6&&hit.y>pos.y+3&&((hit.x-pos.x)*-Math.cos(flat)+(hit.z-pos.z)*Math.sin(flat))*h.side>0){near=d;best=hit.clone()}}}
if(best){h.anchor=best;h.len=near*.93;h.t=0;h.web=true;h.attachAt=performance.now();if(ground_){vel.y=11;ground_=false}beep(1800,300,.18,'sawtooth');setTimeout(()=>beep(500,200,.08,'square'),140);return}}
say('Nenhum prédio ao alcance. Olhe para os prédios.')}
function release(h){if(!h.web)return;const pull=new V().subVectors(h.anchor,pos);pull.y=Math.max(-2,pull.y);if(pull.lengthSq()>.001){pull.normalize();vel.addScaledVector(pull,18);vel.y+=3}h.web=false;h.line.visible=false;beep(300,900,.1)}
function jump(){const t=performance.now();if(ground_&&t-jumpT>900){jumpT=t;vel.y=27;cam.getWorldDirection(fwd);vel.x+=fwd.x*8;vel.z+=fwd.z*8;ground_=false;beep(200,700,.3)}}
// câmera e mãos
const vid=$('v');let stream,facing='user',mp,poseTracker,inferenceBusy=false,lastInference=0,inferPoseNext=false,seenN=0,camStarting=false,restartCamera=false;let armYaw=0,armPitch=0,armYawTarget=0,armPitchTarget=0;
async function startCam(){if(camStarting){restartCamera=true;return}camStarting=true;try{if(!navigator.mediaDevices)throw new Error('abra o jogo por HTTPS');if(!window.Hands)throw new Error('Rastreamento das mãos não carregou; verifique a internet');
const requestedFacing=facing;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}vid.pause();vid.srcObject=null;const constraints={width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}};try{stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{...constraints,facingMode:{exact:requestedFacing}}})}catch(switchError){stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{...constraints,facingMode:{ideal:requestedFacing}}})}if(requestedFacing!==facing){stream.getTracks().forEach(t=>t.stop());stream=null;return}vid.srcObject=stream;await vid.play();
if(!mp){mp=new Hands({locateFile:f=>'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/'+f});mp.setOptions({maxNumHands:2,modelComplexity:0,minDetectionConfidence:.55,minTrackingConfidence:.5});mp.onResults(results)}
if(!poseTracker&&window.Pose){try{poseTracker=new Pose({locateFile:f=>'https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/'+f});poseTracker.setOptions({modelComplexity:0,smoothLandmarks:true,enableSegmentation:false,minDetectionConfidence:.55,minTrackingConfidence:.55});poseTracker.onResults(poseResults)}catch(pe){poseTracker=null;console.warn('Pose indisponível:',pe)}}
hands.forEach(h=>{h.neu=null;h.seen=0;h.trackX=h.trackY=null;h.g.visible=false;if(h.web)release(h)});armYawTarget=0;armPitchTarget=0;inferenceBusy=false;inferPoseNext=false;$('cam').textContent='CÂMERA LIGADA';say('Câmera ligada: rastreamento de até 10 mãos.',3500)}catch(e){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}say('Câmera indisponível: '+(e.name=='NotAllowedError'?'permita o acesso nas configurações do site':e.message)+'. Use os controles de toque.',6000)}finally{camStarting=false;if(restartCamera){restartCamera=false;startCam()}}}
function results(r){const front=facing=='user',ax=vid.videoWidth/vid.videoHeight||1.33,now=performance.now();const X=v=>front?1-v:v;const detections=(r.multiHandLandmarks||[]).slice(0,hands.length).map((lm,k)=>({lm,k,x:X(lm[0].x),y:lm[0].y}));seenN=detections.length;
// Mantém cada mão no mesmo slot: associa cada detecção ao pulso anterior mais próximo.
const assigned=new Map(),used=new Set();const candidates=[];for(let di=0;di<detections.length;di++){const d=detections[di];for(let hi=0;hi<hands.length;hi++){const h=hands[hi];if(h.trackX===null||now-h.seen>900)continue;const dist=Math.hypot((d.x-h.trackX)*ax,d.y-h.trackY);candidates.push({di,hi,dist})}}candidates.sort((a,b)=>a.dist-b.dist);for(const c of candidates){if(c.dist>.28||assigned.has(c.di)||used.has(c.hi))continue;assigned.set(c.di,c.hi);used.add(c.hi)}for(let di=0;di<detections.length;di++){if(assigned.has(di))continue;let slot=hands.findIndex((h,i)=>!used.has(i)&&(h.trackX===null||now-h.seen>900));if(slot<0)slot=hands.findIndex((h,i)=>!used.has(i));if(slot>=0){assigned.set(di,slot);used.add(slot)}}hands.forEach((h,i)=>{if(!used.has(i)){if(h.seen&&h.web)release(h);if(now-h.seen>900){h.seen=0;h.trackX=h.trackY=null;h.g.visible=false}}});
for(let di=0;di<detections.length;di++){const {lm,k,x,y}=detections[di],s=assigned.get(di);if(s===undefined)continue;const h=hands[s],w=lm[0];h.trackX=x;h.trackY=y;h.g.visible=true;
const size=Math.hypot((lm[9].x-w.x)*ax,lm[9].y-w.y,(lm[9].z-w.z)*ax)||.1;if(!h.neu)h.neu={x:X(w.x),s:size};
h.push=(size/h.neu.s-1)*(front?1:-1);h.x=X(w.x);h.seen=now;{let dx=(lm[17].x-lm[5].x)*ax,dy=lm[17].y-lm[5].y;if(dx<0){dx=-dx;dy=-dy}h.roll=Math.atan2(dy,dx)*(front?-1:1)}
// vai e vem: o primeiro movimento escolhe o sentido, a volta confirma
const q=h.push,th=.15/+$('sens').value;if(h.base===null)h.base=q;
if(h.d&&now-h.st>1000){h.d=0;h.base=q}
if(!h.d){if(Math.abs(q-h.base)>th){h.d=h.first=Math.sign(q-h.base);h.ext=q;h.st=now}else h.base+=(q-h.base)*.1}
else{if((q-h.ext)*h.d>0)h.ext=q;else if((h.ext-q)*h.d>th){h.walk=h.first;h.until=now+1100;h.d=-h.d;h.ext=q;h.st=now}}
if(w.y<.38)h.top=now;
const hh=Math.tan(cam.fov*Math.PI/360)*.75,k2=.14/size,bx=(X(w.x)-.5)*2*hh*Math.min(cam.aspect,1.4)*(vr?.7:1),by=(.5-w.y)*2*hh,bz=-.75-cl(h.push,-.4,.6)*.3;
lm.forEach((p,i)=>h.tg[i].set(bx+(p.x-w.x)*ax*k2*(front?-1:1),by-(p.y-w.y)*k2,bz+(p.z-w.z)*ax*k2*(front?1:-1)));
const dist=(a,b)=>Math.hypot((lm[a].x-lm[b].x)*ax,lm[a].y-lm[b].y,(lm[a].z-lm[b].z)*ax),ext=t=>dist(t,0)>dist(t-2,0)*1.18;
const g=ext(8)&&ext(20)&&!ext(12)&&!ext(16);h.on=g?h.on+1:0;h.off=g?0:h.off+1;if(h.on==2&&!h.web&&!paused)shoot(h);if(h.off==4)release(h);
if(h.ly!==null&&now-h.lt<400&&now-h.top<900&&(w.y-h.ly)/((now-h.lt)/1000)>1.1/+$('sens').value&&!g&&!paused){h.top=0;jump()}h.ly=w.y;h.lt=now}}
// VR e interface
let vr=false,oq=null,yaw0=null;const eu=new THREE.Euler(),q1=new THREE.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2),qz=new THREE.Quaternion(),Z=new V(0,0,1),rad=Math.PI/180;
addEventListener('deviceorientation',e=>{if(e.alpha===null)return;eu.set(e.beta*rad,e.alpha*rad,-e.gamma*rad,'YXZ');oq=oq||new THREE.Quaternion();oq.setFromEuler(eu).multiply(q1).multiply(qz.setFromAxisAngle(Z,-((screen.orientation||{}).angle||0)*rad))});
// O MediaPipe Pose observa ombros, cotovelos e pulsos. A direção dos braços vira a câmera.
function poseResults(r){const lm=r.poseLandmarks;if(!lm){armYawTarget=0;armPitchTarget=0;return}const pairs=[[11,13,15],[12,14,16]],front=facing==='user';let best=null;
for(const [sh,el,wr] of pairs){const a=lm[sh],b=lm[el],c=lm[wr];if(!a||!b||!c||a.visibility<.45||b.visibility<.4||c.visibility<.4)continue;
const dx=(c.x-a.x)*(front?-1:1),dy=c.y-a.y,reach=Math.hypot(dx,dy);if(reach<.12)continue;
// Braços próximos do repouso mantêm a visão centralizada; abrir/erguer os braços vira a câmera.
const y=cl(-dx*3.0,-1.15,1.15),p=cl((.28-dy)*2.0,-.65,.65),score=reach*Math.min(a.visibility,b.visibility,c.visibility);
if(!best||score>best.score)best={y,p,score};}
if(best){armYawTarget=best.y;armPitchTarget=best.p}else{armYawTarget*=.92;armPitchTarget*=.92}}

function size(){ren.setPixelRatio([.65,1,1.5][$('q').value]*Math.min(devicePixelRatio,1.3));ren.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/(vr?2:1)/innerHeight;cam.fov=+$('fov').value;cam.updateProjectionMatrix();scene.fog.far=[130,220,320][$('q').value]}
addEventListener('resize',size);['q','fov'].forEach(i=>$(i).oninput=size);size();
$('go').onclick=()=>{audio();paused=false;$('start').style.display='none';startCam()};
$('cam').onclick=startCam;$('flip').onclick=()=>{facing=facing==='user'?'environment':'user';restartCamera=true;if(!camStarting){restartCamera=false;startCam()}say(facing==='user'?'Mudando para câmera frontal...':'Mudando para câmera traseira...')};
$('vr').onclick=async()=>{vr=true;yaw0=null;document.body.classList.add('vr');$('cfg').style.display='none';try{await document.documentElement.requestFullscreen();await screen.orientation.lock('landscape')}catch(e){say('Gire o celular para a horizontal.')}size()};
$('exit').onclick=()=>{vr=false;document.body.classList.remove('vr');if(document.fullscreenElement)document.exitFullscreen();ren.setScissorTest(false);size()};
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'CONTINUAR':'PAUSAR'};
$('reset').onclick=()=>{hands.forEach(release);pos.set(0,1.7,20);vel.set(0,0,0);yaw=0};
$('gear').onclick=()=>$('cfg').style.display='block';$('close').onclick=()=>$('cfg').style.display='none';
$('cal').onclick=()=>{hands.forEach(h=>h.neu=null);yaw0=null;armYaw=armPitch=armYawTarget=armPitchTarget=0;say('Controles centralizados')};
$('inv').onchange=e=>ren.domElement.style.transform=e.target.checked?'rotate(180deg)':'';
let tt;ren.domElement.onpointerdown=e=>{if(!e.isPrimary)return jump();tt=setTimeout(()=>shoot(hands[1]),180)};ren.domElement.onpointerup=ren.domElement.onpointercancel=()=>{clearTimeout(tt);release(hands[1])};
// ===== ONLINE =====
const SKINS=[[0xd5142a,0x1667b7],[0x18181c,0x9e0f1c],[0xf2f2f2,0x1667b7]],yAxis=new V(0,1,0);
let net=null,myId=null,roomInfo=null,lastNetSend=0;const remotes=new Map();
const views=['ov1','ov2','ov3','ov4'];const showView=v=>views.forEach(x=>$(x).style.display=x===v?'block':'none');
const wsURL=()=>(location.protocol==='https:'?'wss':'ws')+'://'+location.host;
function netSend(o){if(net&&net.readyState===1)net.send(JSON.stringify(o))}
function connectNet(){return new Promise((res,rej)=>{if(location.protocol==='file:'){rej(new Error('abra o jogo pelo servidor online, não pelo arquivo'));return}
const ws=new WebSocket(wsURL());ws.onopen=()=>{net=ws;res()};ws.onerror=()=>rej(new Error('servidor offline'));ws.onmessage=m=>onNet(JSON.parse(m.data));
ws.onclose=()=>{if(net===ws){net=null;roomInfo=null;clearRemotes();say('Conexão online caiu.',4000)}}})}
function onNet(d){
 if(d.t==='hello')myId=d.id;
 else if(d.t==='rooms'){if($('ov3').style.display!=='none')renderRooms(d.list)}
 else if(d.t==='room'){roomInfo=d.info;clearRemotes();showView('ov4');renderLobby()}
 else if(d.t==='err')say(d.msg,4000);
 else if(d.t==='st')remoteState(d);
 else if(d.t==='ev'){if(d.e==='sling')beep(120,900,.5,'sawtooth',.2)}
 else if(d.t==='gone')removeRemote(d.id)}
function renderRooms(list){const el=$('rlist');el.innerHTML='';if(!list.length)el.textContent='Nenhuma sala aberta.';
list.forEach(r=>{const b=document.createElement('button');b.textContent=r.name+' ('+r.n+'/'+r.max+')';b.style.cssText='display:block;width:100%;margin:6px 0;background:#1667b7';b.onclick=()=>netSend({t:'join',code:r.code,name:$('pname').value});el.appendChild(b)})}
function renderLobby(){const i=roomInfo;$('lname').textContent=i.name;$('lcode').textContent='Código: '+i.code+'  ('+i.players.length+'/'+i.max+')';
const el=$('lplayers');el.innerHTML='';i.players.forEach(p=>{const d=document.createElement('div');d.textContent=(p.id===myId?'➜ ':'')+p.name;el.appendChild(d)});
$('skin').value=String((i.players.find(p=>p.id===myId)||{skin:0}).skin);$('ostart').disabled=i.players.length<2}
$('onl').onclick=async()=>{$('start').style.display='none';$('online').style.display='block';showView('ov1');try{if(!net)await connectNet()}catch(e){say(e.message,5000)}};
$('ob').onclick=()=>{$('online').style.display='none';$('start').style.display='block'};
$('oc').onclick=()=>showView('ov2');
$('oj').onclick=()=>{showView('ov3');netSend({t:'list'})};
$('oback2').onclick=$('oback3').onclick=()=>showView('ov1');
$('ocreate').onclick=()=>netSend({t:'create',name:$('pname').value,room:$('rname').value,max:parseInt($('rmax').value)||20});
$('ojoin').onclick=()=>netSend({t:'join',code:$('rcode').value.trim().toUpperCase(),name:$('pname').value});
$('skin').onchange=()=>netSend({t:'skin',skin:+$('skin').value});
$('ostart').onclick=()=>{if(!roomInfo||roomInfo.players.length<2)return;$('online').style.display='none';$('start').style.display='none';audio();paused=false;
const idx=Math.max(0,roomInfo.players.findIndex(p=>p.id===myId));pos.set((idx-(roomInfo.players.length-1)/2)*6,1.7,20);vel.set(0,0,0);yaw=0;startCam();say('Online: '+roomInfo.name,2500)};
$('oleave').onclick=()=>{const n=net;net=null;roomInfo=null;clearRemotes();if(n)n.close();showView('ov1');setTimeout(()=>connectNet().catch(()=>{}),300)};
// avatares dos outros jogadores (Homem-Aranha, sem as mãos: a mão só aparece para quem joga)
function skinOf(id){const p=roomInfo&&roomInfo.players.find(x=>x.id===id);return SKINS[(p&&p.skin)||0]}
function makeRemote(id){const[bc,lc]=skinOf(id);const g=new THREE.Group();scene.add(g);const M=c=>new THREE.MeshPhongMaterial({color:c});
const bodyM=M(bc),legM=M(lc),eyeM=M(0x000000);const part=(m,x,y,z,sx,sy,sz)=>{const o=new THREE.Mesh(box,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);g.add(o)};
part(bodyM,0,1.1,0,.6,.8,.35);part(legM,-.16,.35,0,.22,.7,.25);part(legM,.16,.35,0,.22,.7,.25);part(bodyM,-.42,1.1,0,.18,.7,.2);part(bodyM,.42,1.1,0,.18,.7,.2);part(bodyM,0,1.7,0,.4,.4,.4);part(eyeM,-.1,1.75,.21,.12,.08,.02);part(eyeM,.1,1.75,.21,.12,.08,.02);
const web=[0,1].map(()=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,5).rotateX(Math.PI/2),white);m.visible=false;scene.add(m);return m});
const r={id,g,web,tgt:new V(),yaw:0,w:[null,null],seen:performance.now()};remotes.set(id,r);return r}
function remoteState(d){let r=remotes.get(d.id)||makeRemote(d.id);if(!r.init){r.g.position.set(d.p[0],d.p[1]-1.7,d.p[2]);r.init=true}r.tgt.set(d.p[0],d.p[1]-1.7,d.p[2]);r.yaw=d.y;r.w=d.w||[null,null];r.seen=performance.now()}
function setLine(m,a,b){m.position.addVectors(a,b).multiplyScalar(.5);m.lookAt(b);m.scale.set(.022,.022,Math.max(.01,a.distanceTo(b)));m.visible=true}
function updateRemotes(now){for(const [id,r] of remotes){if(now-r.seen>5000){removeRemote(id);continue}
 r.g.position.lerp(r.tgt,.35);r.g.rotation.y=r.yaw;
 for(let k=0;k<2;k++){const a=r.w[k];if(a&&now-r.seen<1500){const o=new V(k?.5:-.5,1.4,0).applyAxisAngle(yAxis,r.yaw).add(r.g.position);setLine(r.web[k],o,new V(a[0],a[1],a[2]))}else r.web[k].visible=false}}}
function removeRemote(id){const r=remotes.get(id);if(!r)return;scene.remove(r.g);r.web.forEach(m=>scene.remove(m));remotes.delete(id)}
function clearRemotes(){[...remotes.keys()].forEach(removeRemote)}

// laço
let last=0,fps=60,time=30,slow=0,hudT=0;const col=new THREE.Color(),night=new THREE.Color(0x081025),day=new THREE.Color(0x8fc3ee),mid=new V(),wp=new V();
let slingAt=0;function step(dt,now){time+=dt;const light=cl(Math.sin(time/240*Math.PI*2)+.55,0,1);col.copy(night).lerp(day,light);scene.background.copy(col);scene.fog.color.copy(col);hemi.intensity=.25+.6*light;sun.intensity=.8*light;sun.position.set(Math.cos(time/40),1,.4);fmat.emissiveIntensity=(1-light)*.9;bulb.material.emissive.setScalar(1-light);
let walk=0,n=0,recent=0;for(const h of hands)if(now-h.seen<600){n++;if(now<h.until&&h.until>recent){recent=h.until;walk=h.walk}}else{if(h.seen){release(h);h.seen=0}h.g.visible=false;h.ly=h.base=null;h.d=0;h.roll=0}
const sens=+$('sens').value;
// giro: as duas mãos inclinadas para o mesmo lado; sem gesto de teia e sem teia presa
const act=hands.filter(h=>now-h.seen<200&&!h.web&&!(h.on>0)),tilt=act.filter(h=>Math.abs(h.roll||0)>.25);
if(act.length>=2&&tilt.length>=2&&tilt.every(h=>Math.sign(h.roll)===Math.sign(tilt[0].roll))){const r=tilt.reduce((a,h)=>a+h.roll,0)/tilt.length;yaw-=(r-Math.sign(r)*.25)*1.8*sens*dt}
// estilingue: duas teias presas em lados opostos e as duas mãos puxam para trás
for(const h of hands)h.pk=Math.max(h.push||0,(h.pk??h.push??0)-dt*.5);
const wb=hands.filter(h=>h.web&&h.anchor);
if(wb.length===2&&now-slingAt>700&&Math.abs(wb[0].attachAt-wb[1].attachAt)<800&&wb[0].side!==wb[1].side&&wb.every(h=>h.pk-h.push>.12)){slingAt=now;const f=new V();cam.getWorldDirection(f);f.y=0;f.normalize();vel.copy(f).multiplyScalar(34);vel.y=14;ground_=false;wb.forEach(h=>{h.web=false;h.line.visible=false;h.pk=h.push});beep(120,900,.5,'sawtooth',.3);say('Estilingue!',1200);netSend({t:'ev',e:'sling'})}
armYaw+=(armYawTarget-armYaw)*(1-Math.exp(-5*dt));armPitch+=(armPitchTarget-armPitch)*(1-Math.exp(-5*dt));hands.forEach(h=>h.g.rotation.set(armPitch*.6,armYaw,0));if(vr&&oq){if(yaw0===null){eu.setFromQuaternion(oq,'YXZ');yaw0=eu.y}cam.quaternion.setFromAxisAngle(D.up,yaw-(yaw0||0)).multiply(oq)}else cam.rotation.set(cl(vel.y*.006,-.75,.75),yaw,cl(-vel.x*Math.cos(yaw)*.002,-.08,.08),'YXZ');
cam.getWorldDirection(fwd);fwd.y=0;fwd.normalize();const sp=walk*16,swing=hands.some(h=>h.web);
if(ground_){const k=1-Math.exp(-4*dt);vel.x+=(fwd.x*sp-vel.x)*k;vel.z+=(fwd.z*sp-vel.z)*k}else{vel.addScaledVector(fwd,(swing?14:cl(sp,-8,12))*dt);vel.multiplyScalar(1-.08*dt)}
vel.y=Math.max(vel.y-(vel.y<0?17:24)*dt,-32);pos.addScaledVector(vel,dt);
for(const h of hands)if(h.web){h.len=Math.max(5,h.len-5*dt);mid.subVectors(h.anchor,pos);const d=mid.length();mid.divideScalar(d);if(d>h.len){pos.addScaledVector(mid,d-h.len);const out=vel.dot(mid);if(out<0)vel.addScaledVector(mid,-out);vel.addScaledVector(mid,18*dt)}}
let floor=0;for(const b of blds){const ex=b.w/2+.7,ez=b.d/2+.7,ox=pos.x-b.x,oz=pos.z-b.z;if(Math.abs(ox)>ex||Math.abs(oz)>ez)continue;if(pos.y-1.7>=b.h-1.5){floor=Math.max(floor,b.h+.6)}else if(ex-Math.abs(ox)<ez-Math.abs(oz)){pos.x=b.x+Math.sign(ox)*ex;vel.x=0}else{pos.z=b.z+Math.sign(oz)*ez;vel.z=0}}
pos.x=cl(pos.x,-N*C,N*C);pos.z=cl(pos.z,-N*C,N*C);
if(pos.y<=floor+1.7){if(!ground_&&vel.y<-9){bump=cl(-vel.y/60,0,.5);beep(120,40,.25,'sine',.4)}pos.y=floor+1.7;vel.y=Math.max(vel.y,0);ground_=true}else ground_=false;
bump*=Math.exp(-8*dt);cam.position.copy(pos);cam.position.y-=bump;
const green=time%12<6;sigX.color.set(green?0x22ff55:0xff2222);sigZ.color.set(green?0xff2222:0x22ff55);
carD.forEach((c,i)=>{let m=((c.p*Math.sign(c.v||1))%C+C)%C;const red_=c.ax!==green&&m>C-13&&m<C-9;if(!red_)c.p+=c.v*dt;if(Math.abs(c.p)>260)c.p=-Math.sign(c.p)*260;const x=c.ax?c.p:c.line,z=c.ax?c.line:c.p,r=c.ax?Math.PI/2:0;put(cars,i,x,.8,z,2,1,4.2,r);put(tops,i,x,1.6,z,1.8,.7,2,r)});
pplD.forEach((p,i)=>{p.p+=p.v*dt;if(Math.abs(p.p)>130)p.p*=-.99;const x=p.ax?p.p:p.line,z=p.ax?p.line:p.p,b=Math.abs(Math.sin(time*6+i))*.08;put(body,i,x,.75+b,z,.5,1.3,.35,p.ax?Math.PI/2:0);put(head,i,x,1.65+b,z,1,1,1)});
[cars,tops,body,head].forEach(m=>m.instanceMatrix.needsUpdate=true);
if(wind)wind.gain.value=cl((vel.length()-10)/60,0,.6);if(R()<dt*.15)beep(330+R()*120,300,.3,'square',.03);if(R()<dt*.3)beep(90,45,1.2,'sawtooth',.025)}
function loop(now){requestAnimationFrame(loop);if(now-last<1000/+$('lim').value-2)return;const dt=Math.min((now-last)/1000,.05);last=now;fps+=(1/Math.max(dt,.001)-fps)*.05;
if(stream&&vid.readyState>1&&!inferenceBusy&&now-lastInference>90&&mp){const usePose=!!poseTracker&&inferPoseNext;const tracker=usePose?poseTracker:mp;inferenceBusy=true;lastInference=now;inferPoseNext=usePose?false:!!poseTracker;tracker.send({image:vid}).catch(e=>{console.warn('Falha no rastreamento:',e);if(usePose){armYawTarget=0;armPitchTarget=0}else say('Falha no rastreamento das mãos. Confira a câmera e tente novamente.',4000)}).finally(()=>{inferenceBusy=false})}
if(!paused)step(dt,now);
updateRemotes(now);
if(net&&net.readyState===1&&!paused&&now-lastNetSend>66){lastNetSend=now;netSend({t:'st',p:[pos.x,pos.y,pos.z],y:yaw,w:hands.map(h=>h.web&&h.anchor?[h.anchor.x,h.anchor.y,h.anchor.z]:null)})}
for(const m of chunks)m.visible=Math.hypot(m.userData.x-pos.x,m.userData.z-pos.z)<scene.fog.far+40;
cam.updateMatrixWorld();for(const h of hands){drawHand(h);if(h.web){h.t+=dt;wp.copy(h.pts[0]);cam.localToWorld(wp);mid.copy(wp).lerp(h.anchor,Math.min(h.t/.15,1));h.line.position.addVectors(wp,mid).multiplyScalar(.5);h.line.lookAt(mid);h.line.scale.set(.022,.022,wp.distanceTo(mid));h.line.visible=true}}
const w=innerWidth,hg=innerHeight;if(vr){stereo.update(cam);ren.setScissorTest(true);ren.setViewport(0,0,w,hg);ren.setScissor(0,0,w,hg);ren.clear();[stereo.cameraL,stereo.cameraR].forEach((c,i)=>{const off=(i?1:-1)*+$('gap').value/2;ren.setViewport(i*w/2+off,0,w/2,hg);ren.setScissor(i*w/2,0,w/2,hg);ren.render(scene,c)})}else{ren.setViewport(0,0,w,hg);ren.render(scene,cam)}
if(now-hudT>250){hudT=now;const dir=['N','NO','O','SO','S','SE','L','NE'][((Math.round(yaw/(Math.PI/4))%8)+8)%8];
$('hud').textContent=$('hud2').textContent=\`Câmera: \${stream?'ativa':'desligada'}  Mãos: \${performance.now()-Math.max(...hands.map(h=>h.seen))<300?seenN:0}\\n\${Math.round(fps)} FPS  \${Math.round(vel.length()*3.6)} km/h  Bússola: \${dir}\\nTeias: \${hands.filter(h=>h.web).length?hands.filter(h=>h.web).length+' conectada(s)':'soltas'}\`;
slow=fps<22&&!paused?slow+1:0;if(slow>16&&+$('q').value>0){$('q').value-=1;size();slow=0;say('Qualidade reduzida para manter a fluidez.')}}}
requestAnimationFrame(loop);
</script></body></html>
`;
