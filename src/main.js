import * as THREE from 'three';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInAnonymously, updateProfile, signOut } from 'firebase/auth';
import { getDatabase, ref, set, onValue, push, query, limitToLast, onDisconnect, serverTimestamp } from 'firebase/database';
import { getFirestore, doc, setDoc, getDoc } from 'firebase/firestore';
import './style.css';

const firebaseConfig = {
  apiKey: "AIzaSyB01jD_pT0xBOmpbNfsGZizITArooBw_Cs",
  authDomain: "rolox-8e385.firebaseapp.com",
  projectId: "rolox-8e385",
  storageBucket: "rolox-8e385.firebasestorage.app",
  messagingSenderId: "559394980742",
  appId: "1:559394980742:web:fbb8535441285743262207",
  measurementId: "G-R4YTEM3QKZ"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const firestore = getFirestore(app);
const $ = (id) => document.getElementById(id);
let user = null, avatarColor = '#4f8cff', selectedBlock = 'grass', authMode = 'login', unsubscribeChat = null, unsubscribePlayers = null;
const blockColors = {grass:0x65a84e,dirt:0x98643e,stone:0x929aa5,wood:0x9a683d,brick:0xb65e4c};
const worldBlocks = new Map(), remotePlayers = new Map();
const keyOf = (x,y,z)=>`${x},${y},${z}`;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fc3df); scene.fog = new THREE.Fog(0x8fc3df,24,62);
const camera = new THREE.PerspectiveCamera(72,1,.1,100); camera.position.set(0,3.2,7);
const renderer = new THREE.WebGLRenderer({antialias:true}); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
$('game-container').prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xe5f5ff,0x536344,2));
const sun = new THREE.DirectionalLight(0xfff3d6,2.3); sun.position.set(-8,16,9); sun.castShadow=true; scene.add(sun);
const groundMat = new THREE.MeshLambertMaterial({map:makePixelTexture('#609b4d','#a4c879',22)});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(100,100),groundMat); ground.rotation.x=-Math.PI/2; ground.position.y=-.53; ground.receiveShadow=true; scene.add(ground);
const grid = new THREE.GridHelper(100,100,0x477b46,0x5b914d); grid.position.y=-.51; scene.add(grid);
const cubeGeo = new THREE.BoxGeometry(1,1,1);
function makePixelTexture(base,accent,seed){const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,64,64);let n=seed;for(let i=0;i<190;i++){n=(n*1664525+1013904223)>>>0;const x=n%64;n=(n*1664525+1013904223)>>>0;const y=n%64;ctx.globalAlpha=.2+(n%40)/100;ctx.fillStyle=accent;ctx.fillRect(x,y,2+(n%5),2+(n%5))}ctx.globalAlpha=1;const t=new THREE.CanvasTexture(canvas);t.magFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;return t}\nconst colors={grass:['#689d45','#b6d47b'],dirt:['#805332','#c08a56'],stone:['#858d98','#d5d9df'],wood:['#81502e','#d09a5b'],brick:['#a94e42','#e18b70']};\nconst materials=Object.fromEntries(Object.entries(colors).map(([k,v],i)=>[k,new THREE.MeshLambertMaterial({map:makePixelTexture(v[0],v[1],i+9)})]));
function addBlock(x,y,z,type='grass',sync=false){const k=keyOf(x,y,z);if(worldBlocks.has(k))return;const mesh=new THREE.Mesh(cubeGeo,materials[type]||materials.grass);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData={x,y,z,type};scene.add(mesh);worldBlocks.set(k,mesh);if(sync&&user)set(ref(db,`worlds/baseplace/blocks/${k.replaceAll(',','_')}`),{x,y,z,type,by:user.uid}).catch(showFirebaseError)}
function removeBlock(mesh,sync=false){if(!mesh?.userData)return;const {x,y,z}=mesh.userData;scene.remove(mesh);worldBlocks.delete(keyOf(x,y,z));if(sync&&user)set(ref(db,`worlds/baseplace/blocks/${keyOf(x,y,z).replaceAll(',','_')}`),{x,y,z,type:'air',by:user.uid}).catch(showFirebaseError)}
// A single shared starter place: the Baseplace.
for(let x=-10;x<=10;x++)for(let z=-10;z<=10;z++){const edge=Math.abs(x)>8||Math.abs(z)>8;addBlock(x,-1,z,edge?'dirt':'grass');}
for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++)if(Math.abs(x)===3||Math.abs(z)===3)addBlock(x,0,z,'wood');
addBlock(0,0,0,'stone');addBlock(1,0,0,'stone');addBlock(-1,0,0,'stone');
const player = new THREE.Group();const bodyMat=new THREE.MeshLambertMaterial({color:avatarColor});const skinMat=new THREE.MeshLambertMaterial({color:0xf1c49c});
const body=new THREE.Mesh(new THREE.BoxGeometry(.7,.85,.38),bodyMat);body.position.y=1.1;body.castShadow=true;player.add(body);
const head=new THREE.Mesh(new THREE.BoxGeometry(.62,.62,.62),skinMat);head.position.y=1.85;head.castShadow=true;player.add(head);
const legs=[];for(const x of [-.19,.19]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.25,.65,.3),new THREE.MeshLambertMaterial({color:0x263c68}));leg.position.set(x,.35,0);player.add(leg);legs.push(leg)}
const eyeMat=new THREE.MeshBasicMaterial({color:0x26364c});for(const x of [-.14,.14]){const eye=new THREE.Mesh(new THREE.BoxGeometry(.06,.07,.025),eyeMat);eye.position.set(x,1.9,-.315);player.add(eye)}
scene.add(player);let yaw=0,velocityY=0,onGround=true;const keys={};let pointerLocked=false,worldReady=false,joyX=0,joyY=0,joystickPointer=null;
function resize(){const el=$('game-container');const w=el.clientWidth,h=el.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)}window.addEventListener('resize',resize);resize();
const raycaster=new THREE.Raycaster();const center=new THREE.Vector2(0,0);
function selectBlock(type){selectedBlock=type;document.querySelectorAll('.slot').forEach(b=>b.classList.toggle('selected',b.dataset.block===type))}
document.querySelectorAll('.slot').forEach(b=>b.addEventListener('click',()=>selectBlock(b.dataset.block)));
$('game-message').textContent='Explore a Baseplace com WASD. O visual em blocos é apenas a textura do mundo.';
// Third-person Roblox-style camera: mouse dragging rotates the view; no block-editing controls.
let dragging=false,lastPointerX=0;
renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;lastPointerX=e.clientX;renderer.domElement.setPointerCapture?.(e.pointerId)});
renderer.domElement.addEventListener('pointerup',()=>{dragging=false});
renderer.domElement.addEventListener('pointercancel',()=>{dragging=false});
renderer.domElement.addEventListener('pointermove',e=>{if(dragging){yaw-=(e.clientX-lastPointerX)*.008;lastPointerX=e.clientX}});
document.addEventListener('keydown',e=>{keys[e.code]=true;if(/^Digit[1-5]$/.test(e.code))selectBlock(['grass','dirt','stone','wood','brick'][Number(e.code.at(-1))-1]);if(e.code==='Space'&&onGround&&user){velocityY=7;onGround=false}if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()});
document.addEventListener('keyup',e=>keys[e.code]=false);
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
// World blocks are scenery only; there is no Minecraft-style mining or placement.
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);if(user){const forward=(keys.KeyW?1:0)-(keys.KeyS?1:0)-joyY,side=(keys.KeyD?1:0)-(keys.KeyA?1:0)+joyX;const move=new THREE.Vector3(side,0,-forward);if(move.lengthSq()){move.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),yaw);player.position.addScaledVector(move,5*dt);player.rotation.y=yaw}velocityY-=18*dt;player.position.y+=velocityY*dt;if(player.position.y<=0){player.position.y=0;velocityY=0;onGround=true}player.position.x=THREE.MathUtils.clamp(player.position.x,-18,18);player.position.z=THREE.MathUtils.clamp(player.position.z,-18,18);camera.position.set(player.position.x+Math.sin(yaw)*7,player.position.y+5,player.position.z+Math.cos(yaw)*7);camera.lookAt(player.position.x,player.position.y+1,player.position.z);$('coords').textContent=`X ${Math.round(player.position.x)} · Z ${Math.round(player.position.z)}`;if(Math.random()<.06)publishPosition()}else{const t=performance.now()*.00012;camera.position.set(Math.sin(t)*12,8+Math.sin(t*2)*.5,Math.cos(t)*12);camera.lookAt(0,0,0)}renderer.render(scene,camera)}const clock=new THREE.Clock();animate();
function publishPosition(){if(!user)return;set(ref(db,`worlds/baseplace/players/${user.uid}/position`),{x:player.position.x,y:player.position.y,z:player.position.z,yaw}).catch(()=>{})}\nconst joystick=$('joystick'),stick=$('stick');function moveStick(e){const r=joystick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,max=34,len=Math.hypot(dx,dy)||1,k=Math.min(1,max/len),x=dx*k,y=dy*k;joyX=x/max;joyY=y/max;stick.style.transform='translate('+x+'px,'+y+'px)'}joystick.addEventListener('pointerdown',e=>{joystickPointer=e.pointerId;joystick.setPointerCapture(e.pointerId);moveStick(e)});joystick.addEventListener('pointermove',e=>{if(e.pointerId===joystickPointer)moveStick(e)});function resetStick(){joystickPointer=null;joyX=joyY=0;stick.style.transform=''}joystick.addEventListener('pointerup',resetStick);joystick.addEventListener('pointercancel',resetStick);$('jump').addEventListener('pointerdown',e=>{e.preventDefault();if(user&&onGround){velocityY=7;onGround=false}});
function showFirebaseError(error){console.error('Firebase:',error);$('game-message').textContent='Falha ao conectar ao Firebase. Confira as regras e a configuração.'}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderMessage(item){const d=document.createElement('div');d.className='message';const time=item.createdAt?new Date(item.createdAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'agora';d.innerHTML=`<div class="message-head"><span class="message-name">${escapeHtml(item.name||'Jogador')}</span><span class="message-time">${time}</span></div><div class="message-text">${escapeHtml(item.text||'')}</div>`;return d}
function listenChat(){unsubscribeChat?.();const chatQuery=query(ref(db,'worlds/baseplace/chat'),limitToLast(60));unsubscribeChat=onValue(chatQuery,snap=>{const box=$('chat-messages');box.innerHTML='';const data=snap.val()||{};const entries=Object.values(data).sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));if(!entries.length){box.innerHTML='<div class="empty-chat">O chat da Baseplace aparece aqui. Diga oi! 👋</div>';return}entries.forEach(m=>box.append(renderMessage(m)));box.scrollTop=box.scrollHeight},showFirebaseError)}
$('chat-form').addEventListener('submit',async e=>{e.preventDefault();const input=$('chat-input'),text=input.value.trim();if(!user){$('game-message').textContent='Conectando ao servidor…';return}if(!text)return;input.value='';try{await push(ref(db,'worlds/baseplace/chat'),{uid:user.uid,name:user.displayName||'Jogador',text,createdAt:Date.now()})}catch(err){showFirebaseError(err);input.value=text}});
function listenBlocks(){onValue(ref(db,'worlds/baseplace/blocks'),snap=>{const data=snap.val()||{};for(const block of Object.values(data)){const k=keyOf(block.x,block.y,block.z);if(block.type==='air'){const existing=worldBlocks.get(k);if(existing){scene.remove(existing);worldBlocks.delete(k)}}else if(!worldBlocks.has(k)){addBlock(block.x,block.y,block.z,block.type,false)}}},showFirebaseError)}
function listenPlayers(){unsubscribePlayers?.();unsubscribePlayers=onValue(ref(db,'worlds/baseplace/players'),snap=>{const data=snap.val()||{};let count=Object.keys(data).length;$('players-count').textContent=`${count} ${count===1?'jogador':'jogadores'}`;for(const [uid,p] of Object.entries(data)){if(uid===user?.uid||!p.position)continue;let mesh=remotePlayers.get(uid);if(!mesh){mesh=new THREE.Group();const b=new THREE.Mesh(new THREE.BoxGeometry(.7,.85,.38),new THREE.MeshLambertMaterial({color:p.color||0xe58b55}));b.position.y=1.1;const h=new THREE.Mesh(new THREE.BoxGeometry(.62,.62,.62),skinMat);h.position.y=1.85;mesh.add(b,h);scene.add(mesh);remotePlayers.set(uid,mesh)}mesh.position.set(p.position.x,p.position.y,p.position.z);mesh.rotation.y=p.position.yaw||0}for(const [uid,mesh] of remotePlayers){if(!data[uid]){scene.remove(mesh);remotePlayers.delete(uid)}}},showFirebaseError)}
async function saveProfile(){if(!user)return;await setDoc(doc(firestore,'profiles',user.uid),{uid:user.uid,name:user.displayName||'Jogador',email:user.email||'',avatarColor,updatedAt:Date.now()},{merge:true})}
function setAvatarColor(color){avatarColor=color;bodyMat.color.set(color);$('profile-content').querySelector('.avatar-preview').style.background=color;document.querySelectorAll('.avatar-colors button').forEach(b=>b.classList.toggle('active',b.dataset.color===color));if(user)saveProfile().catch(showFirebaseError)}
document.querySelectorAll('.avatar-colors button').forEach(b=>b.addEventListener('click',()=>setAvatarColor(b.dataset.color)));
function updateAccount(){const area=$('account-area'),profile=$('profile-content');if(user){area.innerHTML='';profile.innerHTML=`<div class="avatar-preview" style="background:${avatarColor}">${escapeHtml((user.displayName||'J').slice(0,1).toUpperCase())}</div><div><strong>${escapeHtml(user.displayName||'Jogador')}</strong><p>Explorador da Baseplace</p></div>`;$('game-message').textContent='WASD para andar · arraste para girar a câmera.'}else{area.innerHTML='';profile.innerHTML='<div class="avatar-preview">?</div><div><strong>Visitante</strong><p>Entre para personalizar</p></div>'}}
function openAuth(){ $('auth-modal').classList.remove('hidden');$('auth-error').textContent=''}
$('close-modal').onclick=()=>$('auth-modal').classList.add('hidden');
$('auth-modal').addEventListener('click',e=>{if(e.target===$('auth-modal'))$('auth-modal').classList.add('hidden')});
$('auth-toggle').onclick=()=>{authMode=authMode==='login'?'register':'login';const reg=authMode==='register';$('auth-title').textContent=reg?'Crie sua conta':'Entre na Baseplace';$('name-label').classList.toggle('hidden',!reg);$('auth-name').classList.toggle('hidden',!reg);$('auth-name').required=reg;$('auth-password').autocomplete=reg?'new-password':'current-password';$('auth-submit').textContent=reg?'Criar conta':'Entrar';$('auth-toggle').textContent=reg?'Já tem conta? Entrar':'Ainda não tem conta? Criar conta';$('auth-error').textContent=''};
$('auth-form').addEventListener('submit',async e=>{e.preventDefault();$('auth-error').textContent='';const email=$('auth-email').value.trim(),password=$('auth-password').value;try{if(authMode==='register'){const name=$('auth-name').value.trim();if(name.length<3)throw new Error('Escolha um nome com pelo menos 3 caracteres.');const cred=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(cred.user,{displayName:name});user=auth.currentUser;await saveProfile()}else{await signInWithEmailAndPassword(auth,email,password)}$('auth-modal').classList.add('hidden');}catch(err){$('auth-error').textContent=err.code==='auth/email-already-in-use'?'Este e-mail já está cadastrado.':err.code==='auth/invalid-credential'?'E-mail ou senha incorretos.':err.code==='auth/weak-password'?'A senha precisa ter pelo menos 6 caracteres.':err.message||'Não foi possível entrar.'}});
onAuthStateChanged(auth,async current=>{user=current;if(user){try{if(user.isAnonymous&&!user.displayName){await updateProfile(user,{displayName:'Visitante'+user.uid.slice(0,4).toUpperCase()})}const snap=await getDoc(doc(firestore,'profiles',user.uid));if(snap.exists())avatarColor=snap.data().avatarColor||avatarColor;const playerRef=ref(db,`worlds/baseplace/players/${user.uid}`);await set(playerRef,{name:user.displayName||'Jogador',color:avatarColor,joinedAt:Date.now(),position:{x:player.position.x,y:0,z:player.position.z,yaw}});onDisconnect(playerRef).remove();await saveProfile()}catch(e){showFirebaseError(e)}}updateAccount();listenChat();listenPlayers();listenBlocks()}else{signInAnonymously(auth).catch(showFirebaseError)}});
$('fullscreen-btn').onclick=()=>{const el=$('game-container');if(!document.fullscreenElement)el.requestFullscreen?.();else document.exitFullscreen?.()};
$('game-loading').classList.add('hidden');
