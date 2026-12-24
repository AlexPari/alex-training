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


/* Garmin Personal API — sleep saved automatically; activities reviewed (no credential in browser). */
(()=>{
 const endpoint='https://byvovrshckqzznhmigom.supabase.co/functions/v1/garmin-personal';
 const publicKey='sb_publishable_Lg41c-0PVIYX7Mu8WmNLyA_q6lWNLwB';
 const num=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
 let date=today(), activities=[], sleep=null, status='Connexion non testée', busy=false;
 const auth=()=>{try{return JSON.parse(localStorage.getItem('alex-training-auth-v1')||'null')}catch{return null}};
 async function call(action){const token=auth()?.access_token;if(!token)throw Error('Connecte-toi à la synchronisation Alex Training dans Paramètres.');const response=await fetch(endpoint,{method:'POST',headers:{apikey:publicKey,Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({action,date}),signal:AbortSignal.timeout(25000)});const result=await response.json();if(!response.ok||!result.ok)throw Error(result.error||result.message||'Garmin indisponible (HTTP '+response.status+')');return result;}
 function type(a){const k=String(a.activityType?.typeKey||'').toLowerCase();return /strength|training/.test(k)?'Renforcement':/hyrox|fitness|crossfit/.test(k)?'Hyrox':'Cardio'}
 function summary(a){return [num(a.duration)!=null?Math.round(a.duration/60)+' min':null,num(a.distance)!=null&&a.distance>0?(a.distance/1000).toFixed(2)+' km':null,num(a.averageHR)!=null?'FC moy. '+Math.round(a.averageHR):null,num(a.maxHR)!=null?'FC max. '+Math.round(a.maxHR):null].filter(Boolean).join(' · ')}
 function sleepSummary(data){const d=data?.dailySleepDTO||data?.dailySleep||data;const sec=num(d?.sleepTimeSeconds);const score=num(d?.sleepScores?.overall?.value??d?.sleepScore??data?.sleepScores?.overall?.value);return {hours:sec!=null&&sec>0&&sec<=86400?Math.round(sec/360)/10:null,score:score!=null&&score>=0&&score<=100?score:null};}
 function saveSleep(){if(!sleep||(sleep.hours==null&&sleep.score==null))return 'Sommeil non disponible.';const c={...(db.checks[date]||{})};let modified=false;if((c.sleep==null||c.sleep==='')&&sleep.hours!=null){c.sleep=sleep.hours;modified=true}if((c.garmin==null||c.garmin==='')&&sleep.score!=null){c.garmin=sleep.score;modified=true}if(modified){db.checks[date]=c;save();}return modified?'Sommeil enregistré au check-in.':'Sommeil déjà renseigné.';}
 function draw(){const card=document.getElementById('garminCard');if(!card)return;card.innerHTML='<h2>Garmin Connect</h2><p class="small">API personnelle · lecture seule · import manuel sans doublon. Les restrictions médicales ne changent pas.</p><p id="garminStatus" role="status">'+E(status)+'</p><label>Date<input id="garminDate" type="date" max="'+today()+'" value="'+E(date)+'" '+(busy?'disabled':'')+'></label><div class="actions"><button type="button" class="secondary" id="garminTest" '+(busy?'disabled':'')+'>Tester la connexion</button><button type="button" class="action" id="garminFetch" '+(busy?'disabled':'')+'>Récupérer mes données</button></div>'+(sleep&&(sleep.hours!=null||sleep.score!=null)?'<div class="listrow"><div><b>Sommeil</b><div class="meta">'+E(sleep.hours!=null?sleep.hours+' h':'Durée non disponible')+' · '+E(sleep.score!=null?sleep.score+'/100':'Score non disponible')+'</div></div><span class="pill green">Check-in à jour</span></div>':'')+activities.map((a,i)=>'<div class="listrow"><div><b>'+E(a.activityName||'Activité Garmin')+'</b><div class="meta">'+E(summary(a))+'</div></div><button class="secondary" type="button" data-garmin-import="'+i+'" '+(db.sessions.some(s=>s.id==='garmin-'+String(a.activityId))?'disabled':'')+'>'+(db.sessions.some(s=>s.id==='garmin-'+String(a.activityId))?'Importée':'Importer')+'</button></div>').join('');}
 function mount(){const target=document.getElementById('syncMount');if(!target||document.getElementById('garminCard'))return;const card=document.createElement('section');card.className='card section';card.id='garminCard';target.after(card);draw();}
 document.addEventListener('change',e=>{if(e.target.id!=='garminDate')return;date=e.target.value;activities=[];sleep=null;status='Date sélectionnée : '+date;draw()});
 document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!b.closest('#garminCard'))return;
 if(b.id==='garminTest'||b.id==='garminFetch'){if(busy)return;if(!date||date>today()){status='Sélectionne une date valide.';draw();return}busy=true;status='Connexion à Garmin…';activities=[];sleep=null;draw();try{if(b.id==='garminTest'){await call('test');status='Connecté à Garmin.';}else{let sleepMessage='',activityMessage='';try{const result=await call('sleep');sleep=sleepSummary(result.data);sleepMessage=saveSleep();}catch(err){sleepMessage='Sommeil : '+err.message;}status=sleepMessage;draw();try{const result=await call('activities');const raw=result.data;activities=(Array.isArray(raw)?raw:raw?.activities||[]).filter(x=>x&&x.activityId!=null);activityMessage=activities.length+' activité(s) Garmin récupérée(s).';}catch(err){activityMessage='Activités : '+err.message;}status=sleepMessage+' '+activityMessage;}}catch(err){status=err.message;}finally{busy=false;draw()}return;}
 if(b.id==='garminSleep'&&sleep){const c=db.checks[date]||{};if(c.sleep==null||c.sleep===''){if(sleep.hours!=null)c.sleep=sleep.hours;}if(c.garmin==null||c.garmin===''){if(sleep.score!=null)c.garmin=sleep.score;}db.checks[date]=c;save();toast('Check-in enregistré. Les valeurs existantes sont conservées.');draw();return;}
 if(b.dataset.garminImport!=null){const a=activities[Number(b.dataset.garminImport)];if(!a||a.activityId==null)return;const id='garmin-'+String(a.activityId);if(db.sessions.some(s=>s.id===id))return;if(db.sessions.some(s=>s.date===date)&&!confirm('Une séance existe déjà à cette date. Ajouter une activité distincte plutôt que modifier la séance existante ?'))return;db.sessions.push({id,date,type:type(a),title:String(a.activityName||'Activité Garmin'),source:'garmin',planId:null,duration:num(a.duration)!=null&&a.duration>0?Math.max(1,Math.round(a.duration/60)):null,hr:num(a.averageHR)!=null?Math.round(a.averageHR):null,rpe:null,tibia:null,after:null,notes:'Import Garmin · '+summary(a),sets:[]});save();toast('Activité importée au journal.');draw();}
 });
 new MutationObserver(mount).observe(document.getElementById('view'),{childList:true});mount();
})();


/* Display server-side Garmin scheduling without changing imported data. */
(()=>{
 const desc='Automatique · sommeil à 10 h, rattrapage si nécessaire à 10 h 30, 11 h 30 et 12 h 30. Activités à 20 h (Paris). Le sommeil récupéré manuellement est enregistré directement.';
 function format(label,s){if(!s)return label+' : première exécution en attente';let display=new Date(s.at).toLocaleString('fr-FR',{timeZone:'Europe/Paris',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});return label+' · '+display+' · '+(s.ok?(s.added===0?'à jour / aucune nouvelle donnée':s.added+' donnée(s) ajoutée(s)'):('échec'+(s.error?' : '+s.error:'')+', rattrapage prévu si données manquantes'))+(s.skipped?' · '+s.skipped+' activité(s) à vérifier (séance déjà saisie le '+s.date+')':'');}
 function renderAuto(){const card=document.getElementById('garminCard');if(!card)return;const p=card.querySelector('p.small');if(p&&p.textContent!==desc)p.textContent=desc;const data=db.settings?.garminAuto||{};let status=card.querySelector('#garminAutoStatus');if(!status){status=document.createElement('p');status.id='garminAutoStatus';status.className='small';status.style.whiteSpace='pre-line';card.querySelector('#garminStatus').before(status);}const text=format('Sommeil (10 h)',data.sleep)+'\n'+format('Activités (20 h)',data.activities);if(status.textContent!==text)status.textContent=text;for(const h of document.querySelectorAll('#view .card h2'))if(h.textContent.trim()==='Garmin')h.closest('.card')?.remove();}
 new MutationObserver(renderAuto).observe(document.getElementById('view'),{childList:true,subtree:true});renderAuto();
})();
