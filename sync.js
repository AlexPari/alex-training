'use strict';
/* Only the publishable key is public. Authorization is enforced by Supabase RLS. */
const AlexSync=(()=>{
 const BASE='https://byvovrshckqzznhmigom.supabase.co', PUB='sb_publishable_Lg41c-0PVIYX7Mu8WmNLyA_q6lWNLwB';
 const AUTH='alex-training-auth-v1', OWNER='alex-training-owner-v1', BASELINE='alex-training-baseline-v1', BACKUP='alex-training-conflict-backup-v1';
 const get=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
 const put=(k,x)=>localStorage.setItem(k,JSON.stringify(x));
 let auth=get(AUTH),busy=false,pending=false,task=null,message=auth?'Connexion en attente…':'Mode local',conflicts=[],formDirty=false;
 const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
 const canonical=x=>x===undefined?'undefined':x===null?'null':Array.isArray(x)?'['+x.map(canonical).join(',')+']':typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
 const eq=(a,b)=>canonical(a)===canonical(b);
 function setMessage(s){message=s;let t=document.querySelector('#syncBadge');if(t)t.textContent=s;let x=document.querySelector('#syncStatus');if(x)x.textContent=s}
 const valid=x=>x&&x.version===1&&x.checks&&typeof x.checks==='object'&&!Array.isArray(x.checks)&&Array.isArray(x.plans)&&Array.isArray(x.sessions)&&Array.isArray(x.pain)&&x.settings&&typeof x.settings==='object'&&x.sessions.every(s=>s.id&&typeof s.date==='string'&&Array.isArray(s.sets))&&x.plans.every(p=>p.id&&typeof p.date==='string')&&x.pain.every(p=>p.id&&typeof p.date==='string');
 function merge(base,local,remote,choice){
  let issues=[];
  function pick(b,l,r,path){
   if(eq(l,r))return clone(l);if(eq(b,l))return clone(r);if(eq(b,r))return clone(l);
   if(choice)return clone(choice==='local'?l:r);
   issues.push(path);return clone(l);
  }
  function obj(b,l,r,path){let out={};for(const k of new Set([...Object.keys(b||{}),...Object.keys(l||{}),...Object.keys(r||{})])){let v=pick(b?.[k],l?.[k],r?.[k],path+' / '+k);if(v!==undefined)out[k]=v}return out}
  function arr(b,l,r,key,path){
   let map=a=>new Map((a||[]).map(x=>[key(x),x])),bm=map(b),lm=map(l),rm=map(r),out=[];
   for(const k of new Set([...lm.keys(),...rm.keys(),...bm.keys()])){let v=pick(bm.get(k),lm.get(k),rm.get(k),path+' / '+k);if(v!==undefined)out.push(v)}
   return out.sort((a,b)=>(a.date||'').localeCompare(b.date||'')||key(a).localeCompare(key(b)));
  }
  let ss={};const sk={references:x=>x.date+'|'+x.name+'|'+x.value,benchSeed:x=>x.date+'|'+x.kg+'|'+x.reps,wallBallSeed:x=>x.date+'|'+x.y,history:x=>x.date+'|'+x.title};
  for(let k of new Set([...Object.keys(base.settings||{}),...Object.keys(local.settings||{}),...Object.keys(remote.settings||{})])){
   let v=sk[k]?arr(base.settings[k],local.settings[k],remote.settings[k],sk[k],'Références '+k):pick(base.settings[k],local.settings[k],remote.settings[k],'Profil / '+k);
   if(v!==undefined)ss[k]=v;
  }
  return {data:{version:1,checks:obj(base.checks,local.checks,remote.checks,'Check-in'),plans:arr(base.plans,local.plans,remote.plans,x=>x.id,'Planning'),sessions:arr(base.sessions,local.sessions,remote.sessions,x=>x.id,'Journal'),pain:arr(base.pain,local.pain,remote.pain,x=>x.id,'Douleurs'),settings:ss},issues};
 }
 async function request(path,{method='GET',body,token,prefer}={}){
  const headers={apikey:PUB,'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;if(prefer)headers.Prefer=prefer;
  const r=await fetch(BASE+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(20000)});
  let x=null;try{x=await r.json()}catch{};
  if(!r.ok){const e=new Error('Connexion au serveur impossible ('+r.status+').');e.status=r.status;throw e;}return x;
 }
 function keepAuth(x){if(!x?.access_token||!x?.refresh_token||!x?.user?.id)throw Error('Session non valide.');auth={access_token:x.access_token,refresh_token:x.refresh_token,expires_at:x.expires_at||Math.floor(Date.now()/1000)+(x.expires_in||3600),user:{id:x.user.id,email:x.user.email||''}};put(AUTH,auth)}
 async function access(){
  let stored=get(AUTH);if(stored?.user?.id===auth?.user?.id)auth=stored;
  if(!auth)throw Error('Reconnecte-toi.');
  if(auth.expires_at>Date.now()/1000+90)return auth.access_token;
  try{const x=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:auth.refresh_token}});keepAuth(x);return auth.access_token}
  catch(e){if(e.status===400||e.status===401){localStorage.removeItem(AUTH);auth=null;setMessage('Session expirée : reconnecte-toi.')}throw e}
 }
 function card(){return '<div class="card" id="syncCard"><h2>Synchronisation téléphone / ordinateur</h2><p class="meta" id="syncStatus">'+E(message)+'</p>'+(auth?'<p>Connecté : '+E(auth.user.email)+'</p><div class="actions"><button type="button" class="action" id="syncNow">Synchroniser maintenant</button><button type="button" class="secondary" id="syncLogout">Déconnexion</button></div>'+(conflicts.length?'<div class="alert">Conflit sur '+E(conflicts.length)+' élément(s). Les deux versions sont conservées. Choisis la version à retenir uniquement pour ces conflits.</div><div class="actions"><button type="button" class="secondary" id="syncLocal">Version de cet appareil</button><button type="button" class="secondary" id="syncRemote">Version cloud</button></div>':''):'<form id="syncLogin">'+field('Email','syncEmail','','email','required autocomplete="username"')+field('Mot de passe','syncPassword','','password','required autocomplete="current-password"')+'<label class="small"><input type="checkbox" id="syncConsent" required> J’accepte de synchroniser mon journal, mes données sportives et de santé dans ma base Supabase privée (Europe).</label><div class="spacer"></div><button class="action">Me connecter</button></form>')+'<p class="small">Les données restent aussi disponibles sur cet appareil. La déconnexion ne supprime pas la copie locale. Exporte régulièrement un JSON de sauvegarde.</p></div>'}
 function ui(){
  const badge=document.querySelector('#syncBadge');if(badge)badge.textContent=message;
  const box=document.querySelector('#syncMount');if(box)box.innerHTML=card();
 }
 async function login(email,password){
  if(busy)return;busy=true;setMessage('Connexion en cours…');
  try{let x=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
   const owner=get(OWNER);if(owner&&owner!==x?.user?.id)throw Error('Ce navigateur contient les données d’un autre compte. Exporte-les et utilise un profil de navigateur distinct.');
   keepAuth(x);put(OWNER,auth.user.id);conflicts=[];formDirty=false;setMessage('Connecté · synchronisation…');ui();
  }catch(e){setMessage(e.status===400||e.status===401?'Identifiants incorrects ou compte non activé.':e.message||'Connexion impossible.');ui()}
  finally{busy=false}if(auth)synchronize();
 }
 async function logout(){if(busy)return;busy=true;try{if(auth)await request('/auth/v1/logout?scope=local',{method:'POST',token:await access()})}catch{}finally{localStorage.removeItem(AUTH);auth=null;conflicts=[];busy=false;setMessage('Déconnecté · copie locale conservée');ui()}}
 async function synchronize(choice){
  if(!auth)return;if(busy){pending=true;return}if(conflicts.length&&!choice)return;
  if(get(OWNER)!==auth.user.id){setMessage('Compte différent : synchronisation bloquée.');return}
  busy=true;pending=false;setMessage('Synchronisation…');
  try{
   let token=await access();
   for(let tries=0;tries<3;tries++){
    const snapshot=clone(db), uid=auth.user.id;
    if(!valid(snapshot))throw Error('Données locales invalides ; aucune transmission.');
    const path='/rest/v1/alex_training_sync?user_id=eq.'+encodeURIComponent(uid);
    const received=await request(path+'&select=revision,payload,updated_at',{token});
    if(!Array.isArray(received))throw Error('Réponse serveur inattendue.');
    const row=received[0];
    const saved=get(BASELINE);let base=saved?.uid===uid&&valid(saved.data)?saved.data:initial();
    if(row&&!valid(row.payload))throw Error('Sauvegarde cloud invalide ; aucune modification.');
    let m=row?merge(base,snapshot,row.payload,choice):{data:snapshot,issues:[]};
    if(m.issues.length){conflicts=m.issues;put(BACKUP,{local:snapshot,cloud:row.payload,date:new Date().toISOString()});setMessage('Conflit à résoudre');ui();return}
    if(choice&&row)put(BACKUP,{local:snapshot,cloud:row.payload,date:new Date().toISOString()});
    const result=m.data;let response;
    if(!row){try{response=await request('/rest/v1/alex_training_sync',{method:'POST',body:{user_id:uid,revision:1,payload:result,updated_at:new Date().toISOString()},token,prefer:'return=representation'})}catch(e){if(e.status===409)continue;throw e}}
    else if(!eq(row.payload,result)){response=await request(path+'&revision=eq.'+row.revision,{method:'PATCH',token,prefer:'return=representation',body:{revision:Number(row.revision)+1,payload:result,updated_at:new Date().toISOString()}});if(!Array.isArray(response)||!response.length)continue}
    else response=[row];
    if(!Array.isArray(response)||!response.length)throw Error('Confirmation de sauvegarde manquante.');
    if(!eq(db,snapshot)){pending=true;continue}
    const changed=!eq(db,result);db=clone(result);localStorage.setItem(KEY,JSON.stringify(db));put(BASELINE,{uid,data:result,revision:response[0].revision});conflicts=[];setMessage('Synchronisé · '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}));if(changed&&!formDirty&&page!=='timer'&&page!=='generate')render();ui();return;
   }
   throw Error('Modifications simultanées : réessaie.');
  }catch(e){setMessage(e.message||'Hors ligne · données conservées sur cet appareil.');ui()}
  finally{busy=false;if(pending&&!conflicts.length){pending=false;schedule()}}
 }
 function schedule(){formDirty=false;if(!auth)return;clearTimeout(task);task=setTimeout(()=>synchronize(),450)}
 function init(){
  if(auth&&get(OWNER)!==auth.user.id){auth=null;localStorage.removeItem(AUTH);setMessage('Reconnexion nécessaire.')}
  document.addEventListener('submit',e=>{if(e.target.id!=='syncLogin')return;e.preventDefault();if(!document.querySelector('#syncConsent').checked)return;let e1=document.querySelector('#syncEmail').value,p=document.querySelector('#syncPassword');let pwd=p.value;p.value='';login(e1,pwd)});
  document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;switch(b.id){case 'syncNow':synchronize();break;case 'syncLogout':logout();break;case 'syncLocal':if(confirm('Garder les valeurs locales pour les conflits ? Les autres données seront fusionnées.'))synchronize('local');break;case 'syncRemote':if(confirm('Garder les valeurs cloud pour les conflits ? Les autres données seront fusionnées.'))synchronize('remote');break}});
  document.addEventListener('input',e=>{if(e.target.closest?.('form')&&e.target.closest('form').id!=='syncLogin')formDirty=true});
  setInterval(()=>{if(auth&&!busy&&!formDirty&&document.visibilityState==='visible'&&['home','progress','settings'].includes(page))synchronize()},30000);
  window.addEventListener('online',()=>{if(!formDirty)synchronize()});window.addEventListener('focus',()=>{if(!formDirty)synchronize()});
  ui();if(auth)synchronize();
 }
 return {init,card,ui,schedule,merge};
})();
window.AlexSync=AlexSync;AlexSync.init();
