import {clientPresentationWorkspace} from './client-presentation-workspace.js';
import {supportComposeWorkspace} from './support-compose.js';
import {supportWorkspace} from './support-workspace.js';
import {watchUserList} from './user-list-refresh.js';
import {operatorProfileWorkspace} from './operator-profile-workspace.js';
import {orderFilters,orderFilterError} from './order-filters.js';
import {orderStatus,orderStatuses} from './order-status.js';
import {languagesWorkspace} from './languages-workspace.js';
import {prepareAdministrativeForms,observeAdministrativeForms} from './administrative-forms.js';
import {verificationStatus,verificationStatuses} from './verification-status.js';
import {toggleMobileNavigation,refreshMobileLayout} from './mobile-layout.js';
import {staffAccessWorkspace} from './staff-access-workspace.js';
import {refundWorkspace} from './refund-workspace.js';
import {financialJournal} from './financial-journal.js';
import {dictionaryWorkspace} from './dictionary-workspace.js';
import {placementWorkspace} from './placement-workspace.js';
import {rankingWorkspace} from './ranking-workspace.js';
import {referralWorkspace} from './referral-workspace.js';
import {categoryWorkspace} from './category-workspace.js';
import {priceWorkspace} from './price-workspace.js';
import {documentPolicyWorkspace} from './document-policy-workspace.js';
import {bannerWorkspace} from './banner-workspace.js';
import {promotionWorkspace} from './promotion-workspace.js';
import {pushRoutes,pushWorkspace} from './push-workspace.js';
import {scenarioRoutes,scenarioWorkspace} from './scenario-workspace.js';
import {brandingBuildWorkspace} from './branding-build-workspace.js';
import {boostWorkspace} from './boost-workspace.js';
import {userWorkspace,userRoutes} from './user-workspace.js';
import {brandingWorkspace} from './branding-workspace.js';
import {countryWorkspace} from './country-workspace.js';
import {wireLiveShell,clearStaffDialogs} from './live-shell.js';
import {systemWorkspace} from './system-workspace.js';
import {monetizationWorkspace} from './monetization-workspace.js';
import {operationsWorkspace} from './operations-workspace.js';
import {reviewWorkspace} from './review-workspace.js';
import './design.js';
import {staffApi} from './api.js';
const {routes,render,card,tablecard,field,note,metric,badge}=window.JOBA_ADMIN;
const designMode=new URLSearchParams(location.search).has('design');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let countryScope='ALL';
const countryNames={ALL:'Все страны',KZ:'Казахстан',RU:'Россия',BY:'Беларусь',KG:'Кыргызстан'};
let session,loginDraft,cache={},error='',generation=0,disposeWorkspace;
const privateWorkspaces=new Set([...pushRoutes,...scenarioRoutes,...userRoutes,'support','support-new','staff-access','client-presentation','operator-profile','refunds','financial-journal','dictionary','dictionaries','placements','ranking','referrals','referral-preview','categories','prices','pricing','verificationPolicies','retention','campaigns','banner-detail','branding-build','boosts','boost-grant','analytics','dashboard','security','jobs','scheduled','job-detail','branding','countries','monetization','settings','legal']);
const cursors={},filters={},configRoutes=new Set(['prices','pricing','monetization','push','referrals','dictionaries','dictionary','categories','ranking','placements','verificationPolicies','retention']);
const sections={languages:['languages','Языки общения'],users:['users','Аккаунты'],orders:['orders','Заказы'],support:['support-threads','Поддержка'],'support-recovery':['recovery-threads','Восстановление доступа'],moderation:['cases','Дела'],portfolio:['portfolio','Портфолио'],contractors:['contractors','Профили исполнителей'],privacy:['privacy-requests','Запросы приватности'],blacklist:['blacklist','Черный список'],audit:['audit','Аудит'],prices:['price-versions','Цены'],monetization:['monetization-configs','Монетизация'],push:['push-campaigns','Рассылки'],referrals:['referral-campaigns','Реферальные кампании'],dictionaries:['moderation-dictionaries','Словари'],categories:['categories','Категории'],ranking:['ranking-configs','Рейтинг'],pricing:['price-versions','Каталог цен'],campaigns:['banner-campaigns','Кампании'],dictionary:['moderation-dictionaries','Запрещенные слова'],verification:['verifications','Проверка документов'],top100:['boost-reports','Топ и продвижение'],placements:['placement-policies','Размещения'],verificationPolicies:['verification-policies','Правила проверки'],retention:['retention-policies','Сроки хранения']};
function clearStaffState(){
 session=undefined;cache={};clearStaffDialogs();countryScope='ALL';
 for(const route of Object.keys(routes))if(route.includes('-live/')||privateWorkspaces.has(route))delete routes[route];
}
const api=staffApi({getCountryScope:()=>cache.staffAccess?.is_owner?countryScope:undefined,getSession:()=>session,saveSession:value=>{session=value;}});
const namedField=(label,name,type='text')=>field(label,'',type).replace('<input ','<input name="'+name+'" ').replace('<textarea ','<textarea name="'+name+'" ');
if(!designMode) {
  delete routes.mfa;
  routes.login.body=()=>`<div class="login"><section class="loginbrand"><div class="brand"><img src="/assets/joba-logo-192.png" alt="JOBA"><div><b>JOBA</b><small>CONTROL CENTER</small></div></div><div><div class="eyebrow" style="color:#92B5F5;margin-bottom:18px">СЕРВИС НАЧИНАЕТСЯ С ДОВЕРИЯ</div><h1>Все инструменты.<br>Одна рабочая среда.</h1><p>Операции, поддержка и безопасность маркетплейса услуг JOBA.</p></div><div class="tiny" style="color:#92A9CE">Только для уполномоченных сотрудников</div></section><section class="loginform"><span class="demobadge">СЛУЖЕБНЫЙ ВХОД</span><h1 style="margin-top:18px">Вход в панель</h1><p class="muted" style="margin-top:10px">Используйте служебную учетную запись. Доступ определяется вашей ролью. Владелец видит данные всех стран.</p><form id="staff-login" class="stack"><div class="formfield"><label for="staff-username">Логин</label><input id="staff-username" name="phone" type="text" inputmode="text" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="128"></div>${namedField('Пароль','password','password')}<div class="formfield"><label for="staff-country">Регион служебной учётной записи</label><select id="staff-country" name="country"><option>KZ</option><option>KG</option><option>RU</option><option>BY</option></select></div><button class="primary">Продолжить</button></form>${error?note(esc(error),'danger'):''}<div class="notice-slim" style="margin-top:20px">Войдите с логином и паролем администратора. Доступ к разделам определяется вашей ролью.</div><p class="helptext" style="margin-top:32px">Возникли проблемы со входом? Обратитесь к ответственному за доступ в вашей организации.</p></section></div>`;
  routes.dashboard.body=()=>cache.dashboard?`<div class="grid cols4">${metric('Пользователи',cache.dashboard.users,'','В текущем регионе')}${metric('Заказы',cache.dashboard.orders,'','Все состояния')}${metric('Открытые обращения',cache.dashboard.support,'','Требуют внимания')}${metric('Страна',cache.dashboard.country,'','Служебная область')}</div>${note('Коммерческие launch gates не пройдены. Оплата и рекламные награды отключены.','warn')}`:note('Загрузка данных…');
  for(const [route,[endpoint,label]] of Object.entries(sections)) {
    if(!routes[route])routes[route]={key:route,id:route,title:label,section:label,actions:''};
    routes[route].subtitle='Данные API · область текущего сотрудника';
    routes[route].actions='<button id="refresh-data" type="button">Обновить</button>'+(route==='privacy'?'<a class="btn" href="#legal-holds">Законное удержание</a>':'');
    if(route==='top100')routes[route].actions+='<a class="btn" href="#ranking">Настройки рейтинга</a>';
    if(route==='contractors')routes[route].actions+='<a class="btn" href="#bulk-preview">Массовая операция</a>';
    if(route==='push')routes[route].actions+='<a class="btn" href="#push-compose">Новое сообщение</a>';
    routes[route].body=()=> {
      const data=cache[route];if(!data)return note('Загрузка данных…');
      const configs=configRoutes.has(route);
      const rows=data.items.map(x=>[esc(x.id),esc(countryNames[x.country]||x.country||'—'),esc(route==='users'?(x.display_name||'Новый пользователь'):(x.display_name??x.title??x.subject??x.action??x.reason??x.type??'')),...(route==='users'?[esc(x.phone||'—'),esc(x.city||'—')]:[]),badge(esc(route==='verification'?verificationStatus(x.status):route==='orders'?orderStatus(x.status):x.status??'')),esc(x.created_at),route==='blacklist'?`<a href="#blacklist-detail?id=${esc(x.id)}">Открыть →</a>`:route==='moderation'?`<a href="#case-live/${x.id}">Открыть →</a>`:route==='support-recovery'?`<a href="#recovery-live/${x.id}">Открыть →</a>`:route==='support'?`<a href="#support-live/${x.id}">Открыть →</a>`:['users','orders','portfolio','contractors','verification','privacy'].includes(route)?`<a href="#record-live/${route}/${x.id}">Открыть →</a>`:configs?`<button type="button" data-record="${esc(x.id)}">Открыть</button>`:'']);
      return (route==='orders'?orderFilters(filters[route],esc):`<form id="list-filters" class="filters"><input name="q" aria-label="${route==='users'?'Поиск пользователей':'Поиск по ID или названию'}" placeholder="${route==='users'?'Имя, телефон, город, ID':'ID или название'}" value="${esc(filters[route]?.q)}">${route==='orders'?`<select name="status" aria-label="Статус записи"><option value="">Все статусы</option>${Object.entries(orderStatuses).filter(([k])=>k!=='deleted').map(([k,label])=>`<option value="${k}" ${filters[route]?.status===k?'selected':''}>${label}</option>`).join('')}</select>`:route==='verification'?`<select name="status" aria-label="Статус записи"><option value="">Все статусы</option>${verificationStatuses.map(status=>`<option value="${esc(status)}" ${filters[route]?.status===status?'selected':''}>${esc(verificationStatus(status))}</option>`).join('')}</select>`:`<input name="status" aria-label="Статус записи" placeholder="Статус" value="${esc(filters[route]?.status)}">`}<button type="submit">Найти</button><button id="reset-filters" type="button">Сбросить</button></form>`)+tablecard(label,['ID','Страна',...(route==='users'?['Имя','Телефон','Город']:['Описание']),'Статус','Дата',''],rows,'',`${data.items.length} записей · ${data.meta?.next_cursor?'Есть следующая страница':'Конец списка'}`)+`<div class="actions">${route==='users'?'<button id="all-users">Показать всех пользователей</button>':''}<button id="first-page">Первая страница</button>${data.meta?.next_cursor?'<button id="next-page">Следующая страница</button>':''}</div>`+(configs?card('Новый черновик',`<form id="draft-config" class="stack">${namedField('Название','title')}${namedField('Причина','reason')}${namedField('Параметры JSON','payload','textarea')}<button class="primary">Сохранить черновик</button></form>${note('Публикация требует проверки политики и провайдеров. Сохранение черновика не включает платный доступ.','warn')}`):'');
    };
  }
  // Unimplemented operations remain clearly identified as design references.
  for(const [key,r] of Object.entries(routes))if(!['login','mfa','dashboard',...Object.keys(sections)].includes(key)) {
    r.actions='';r.body=()=>note('Сценарий этого раздела ещё не подключён к API.','warn');
  }
}
function formError(form,failure){let alert=form.querySelector('[role=alert]');if(!alert){alert=document.createElement('div');alert.className='note danger';alert.role='alert';form.append(alert);}alert.textContent=failure.message;}
function formBusy(form,busy){form.querySelectorAll('button,input,textarea,select').forEach(element=>element.disabled=busy);}
function bind(key) {
  const filter=document.getElementById('list-filters');if(filter)filter.onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(new FormData(filter));if(key==='orders'){const failure=orderFilterError(values,countryScope);if(failure){filter.querySelector('details').open=true;formError(filter,failure);const field=filter.querySelector('[name='+failure.field+']');field?.focus();return;}}const next='#'+key+'?'+new URLSearchParams({...filters[key],...values});delete cursors[key];if(location.hash===next)draw();else location.hash=next;};
  const reset=document.getElementById('reset-filters');if(reset)reset.onclick=()=>{delete filters[key];delete cursors[key];if(location.hash==='#'+key)draw();else location.hash=key;};
  const allUsers=document.getElementById('all-users');if(allUsers)allUsers.onclick=()=>{delete filters.users;delete cursors.users;if(cache.staffAccess?.is_owner)countryScope='ALL';if(location.hash==='#users')draw();else location.hash='users';};
  const refresh=document.getElementById('refresh-data');if(refresh)refresh.onclick=()=>draw();
  const next=document.getElementById('next-page');if(next)next.onclick=()=>{cursors[key]=cache[key]?.meta?.next_cursor;draw();};
  const first=document.getElementById('first-page');if(first)first.onclick=()=>{delete cursors[key];draw();};
  document.querySelectorAll('[data-record]').forEach(button=>button.onclick=()=>{
    const record=cache[key].items.find(r=>r.id===button.dataset.record);
    const previewRoute={dictionary:'dictionary-dryrun',dictionaries:'dictionary-dryrun',campaigns:'promo-preview',referrals:'referral-preview',monetization:'monetization-preview'}[key];
    if(!record)return;
    const panel=document.createElement('section');panel.className='card';
    panel.innerHTML=`<div class="cardbody"><h2>${esc(record.title)}</h2>${previewRoute?`<a class="btn" href="#${previewRoute}?id=${esc(record.id)}">${previewRoute==='dictionary-dryrun'?'Проверить текст':'Предпросмотр'}</a>`:''}<pre>${esc(JSON.stringify(record.payload,null,2))}</pre><form class="stack">${namedField('Служебная причина','reason','textarea')}<div class="actions">${['validate','preview',...(record.status==='draft'?['publish']:['stop','rollback'])].map(command=>`<button type="submit" value="${command}">${{validate:'Проверить',preview:'Предпросмотр',publish:'Опубликовать',stop:'Остановить',rollback:'Черновик отката'}[command]}</button>`).join('')}</div></form><pre class="result" role="status"></pre></div>`;
    document.querySelector('.workspace')?.append(panel);panel.scrollIntoView({behavior:'smooth'});
    panel.querySelector('form').onsubmit=async e=>{e.preventDefault();const command=e.submitter?.value;if(!command)return;
      const form=e.currentTarget;const buttons=[...form.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
      try{const result=await api('/admin/'+sections[key][0]+'/'+record.id+'/'+command,'POST',{expected_version:record.version,reason:new FormData(form).get('reason')});
        if(['validate','preview'].includes(command))panel.querySelector('.result').textContent=JSON.stringify(result,null,2);else await draw();
      }catch(error){panel.querySelector('.result').textContent=error.message;}finally{buttons.forEach(b=>b.disabled=false);}
    };
  });

  const login=document.getElementById('staff-login');if(login)login.onsubmit=async e=>{e.preventDefault();const button=login.querySelector('button');if(button.disabled)return;button.disabled=true;loginDraft=Object.fromEntries(new FormData(login));error='';
    try{session=await api('/auth/staff-login','POST',loginDraft);loginDraft=undefined;location.hash='dashboard';}
    catch(failure){loginDraft=undefined;error=failure.message;draw(false);}
    finally{button.disabled=false;}
  };
  const form=document.getElementById('draft-config');if(form)form.onsubmit=async event=>{event.preventDefault();const values=Object.fromEntries(new FormData(form));formBusy(form,true);try{values.payload=JSON.parse(values.payload||'{}');await api('/admin/'+sections[key][0],'POST',values);await draw();}catch(failure){formError(form,failure);}finally{formBusy(form,false);}};
  const evidence=document.getElementById('case-appeal-evidence');if(evidence){const viewGeneration=generation,viewer=session.user.id,country=session.user.country;evidence.onsubmit=async e=>{
    e.preventDefault();const values=Object.fromEntries(new FormData(evidence));formBusy(evidence,true);try{
      const blob=await api.download('/uploads/'+encodeURIComponent(values.upload_id)+'/download?'+new URLSearchParams({reason:values.reason}));
      if(viewGeneration!==generation||session?.user?.id!==viewer||session?.user?.country!==country)return;
      const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='appeal-evidence-'+values.upload_id+(blob.type==='application/pdf'?'.pdf':blob.type==='image/png'?'.png':'.jpg');document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(error){if(viewGeneration===generation)formError(evidence,error);}finally{formBusy(evidence,false);}
  };}
  const caseReply=document.getElementById('case-reply');if(caseReply)caseReply.onsubmit=async e=>{e.preventDefault();const button=caseReply.querySelector('button');button.disabled=true;try{await api('/admin/cases/'+cache.case.id+'/messages','POST',Object.fromEntries(new FormData(caseReply)));await draw();}catch(e){formError(caseReply,e);}finally{button.disabled=false;}};
  const caseDecision=document.getElementById('case-decision');if(caseDecision)caseDecision.onsubmit=async e=>{e.preventDefault();const button=caseDecision.querySelector('button');button.disabled=true;try{await api('/admin/cases/'+cache.case.id+'/'+(cache.case.status==='appealed'?'appeal-decision':'resolve'),'POST',{...Object.fromEntries(new FormData(caseDecision)),expected_version:cache.case.version,expected_target_version:cache.case.target_context?.version});await draw();}catch(e){formError(caseDecision,e);}finally{button.disabled=false;}};
  const assign=document.getElementById('assign-support');if(assign)assign.onclick=async()=>{try{await api('/admin/support-threads/'+cache.thread.id+'/commands','POST',{command:'assign',reason:'Назначение обращения сотруднику поддержки',expected_version:cache.thread.version});await draw();}catch(e){error=e.message;draw(false);}};
  const reply=document.getElementById('reply-support');if(reply){const pendingMessages=new Map(),threadId=cache.thread.id;reply.onsubmit=async e=>{e.preventDefault();const text=String(new FormData(reply).get('text')||'').trim();const messageId=pendingMessages.get(text)||crypto.randomUUID();pendingMessages.set(text,messageId);while(pendingMessages.size>20)pendingMessages.delete(pendingMessages.keys().next().value);formBusy(reply,true);try{await api('/admin/support-threads/'+threadId+'/messages','POST',{text,client_message_id:messageId});await draw();}catch(e){formError(reply,e);}finally{formBusy(reply,false);}};}
}
async function draw(reload=true) {
  if(designMode){render();return;}
  disposeWorkspace?.();disposeWorkspace=undefined;
  clearStaffDialogs();
  const viewHash=location.hash,key=viewHash.slice(1).split('?')[0]||'dashboard',g=++generation;
  if(sections[key]){const next=Object.fromEntries(new URLSearchParams(location.hash.split('?')[1]||''));if(JSON.stringify(filters[key])!==JSON.stringify(next))delete cursors[key];filters[key]=next;}
  if(!session&&key!=='login'){location.hash='login';return;}
  if(key==='login')loginDraft=undefined;
  const request=async(...args)=>{if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');const data=await api(...args);if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');return data;};
  try {
    if(reload&&session){
      const workspace=document.querySelector('.workspace');if(workspace){workspace.innerHTML=note('Загрузка данных…');workspace.setAttribute('aria-busy','true');}

      cache.staffAccess=await request('/admin/access/me');session.user.staff_permissions=cache.staffAccess.permissions;
      if(cache.staffAccess.managed&&(key==='staff-home'||key==='dashboard'&&!cache.staffAccess.grants.includes('GET /admin/dashboard'))){const candidates=[['dashboard','dashboard'],...Object.entries(sections).map(([route,[endpoint]])=>[route,endpoint]),...Object.entries({analytics:'analytics',security:'security-events',jobs:'jobs',countries:'country-controls',settings:'runtime-settings',legal:'legal/documents',branding:'brand-icons','financial-journal':'payment-transactions',refunds:'refund-requests'})];const first=candidates.find(([route,endpoint])=>cache.staffAccess.grants.includes('GET /admin/'+endpoint));if(first){location.hash=first[0];return;}if(key!=='staff-home'){location.hash='staff-home';return;}}
      if(key==='staff-home')routes[key]={key,title:'Служебный доступ',id:'Доступ',section:'Система',body:()=>note('Нет доступных экранов. Обратитесь к владельцу для назначения функций.'),actions:''};
      if(key==='languages')routes[key]=await languagesWorkspace({api:request,esc,card});
      if(key==='client-presentation')routes[key]=await clientPresentationWorkspace({api:request,esc,card,note});
      if(key==='operator-profile')routes[key]=await operatorProfileWorkspace({api:request,esc,card,note,onRefresh:()=>draw()});
      if(key==='staff-access')routes[key]=await staffAccessWorkspace({api:request,esc,card,note});
      if(pushRoutes.has(key))routes[key]=await pushWorkspace({key,country:cache.staffAccess?.is_owner&&countryScope!=='ALL'?countryScope:session.user.country,canManageTests:session.user.staff_permissions?.includes('administrator'),api:request,esc,card,tablecard,note,badge,namedField,onRefresh:()=>draw()});
      if(scenarioRoutes.has(key)&&!['languages','promo','promo-preview','banner-detail','referral-preview'].includes(key))routes[key]=await scenarioWorkspace({key,api:request,esc,card,tablecard,note,namedField,onRefresh:()=>draw()});
      if(['boosts','boost-grant'].includes(key))routes[key]=await boostWorkspace({key,api:request,esc,card,tablecard,note,badge,onRefresh:()=>draw()});
      if(key==='branding-build')routes[key]=await brandingBuildWorkspace({key,api:request,download:api.download,esc,card,tablecard,note,badge,onRefresh:()=>draw()});
      if(key==='branding')routes[key]=await brandingWorkspace({key,api:request,files:{upload:async file=>{if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');const result=await api.upload(file);if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');return result;},download:async path=>{if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');const result=await api.download(path);if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');return result;}},esc,card,note,badge,namedField,onRefresh:()=>draw()});
      if(key==='countries')routes[key]=await countryWorkspace({key,api:request,esc,card,note,badge,namedField,onRefresh:()=>draw()});
      if(['analytics','dashboard','security','jobs','scheduled','job-detail'].includes(key))routes[key]=await systemWorkspace({key,api:request,esc,card,tablecard,note,metric,badge,onRefresh:()=>draw(),staffAccess:cache.staffAccess});
      if(key==='security')routes[key].actions+='<a class="btn" href="#security-full">Защищённый просмотр</a>';
      if(sections[key]&&!pushRoutes.has(key)&&!['support','languages','dictionary','dictionaries','placements','ranking','referrals','campaigns','verificationPolicies','retention','prices','pricing','categories'].includes(key))cache[key]=await request('/admin/'+sections[key][0]+'?'+new URLSearchParams({...filters[key],...(cursors[key]?{cursor:cursors[key]}:{})}));
      if(key==='support-new')routes[key]=await supportComposeWorkspace({key,api:request,files:{upload:(file,country)=>api.upload(file,'chat',country)},esc,card,staffAccess:cache.staffAccess});
      if(key==='support'||key.startsWith('support-live/'))routes[key]=await supportWorkspace({key,api:request,files:{upload:async (file,country)=>{if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');const result=await api.upload(file,'chat',country);if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');return result;}},esc,card,actorId:session.user.id,staffAccess:cache.staffAccess});
      if(key==='categories')routes[key]=await categoryWorkspace({key,api:request,esc,card,note,tablecard,country:cache.staffAccess?.is_owner&&countryScope!=='ALL'?countryScope:session.user.country,actorId:session.user.id,onRefresh:()=>draw()});
      if(['verificationPolicies','retention'].includes(key))routes[key]=await documentPolicyWorkspace({key,api:request,esc,card,note,tablecard,country:cache.staffAccess?.is_owner&&countryScope!=='ALL'?countryScope:session.user.country,actorId:session.user.id,onRefresh:()=>draw()});
      if(['campaigns','banner-detail'].includes(key))routes[key]=await bannerWorkspace({key,api:request,files:{upload:async file=>{if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');const result=await api.upload(file,'banner');if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');return result;},download:async path=>{if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');const result=await api.download(path);if(g!==generation||location.hash!==viewHash)throw Error('Экран изменился');return result;}},esc,card,note,tablecard,country:cache.staffAccess?.is_owner&&countryScope!=='ALL'?countryScope:session.user.country,actorId:session.user.id,onRefresh:()=>draw()});
      if(['promo','promo-preview'].includes(key))routes[key]=await promotionWorkspace({key,api:request,esc,card,note,tablecard,country:cache.staffAccess?.is_owner&&countryScope!=='ALL'?countryScope:session.user.country,actorId:session.user.id,onRefresh:()=>draw()});
      if(['dictionary','dictionaries'].includes(key))routes[key]=await dictionaryWorkspace({key,api:request,esc,card,note,tablecard,country:cache.staffAccess?.is_owner&&countryScope!=='ALL'?countryScope:session.user.country,actorId:session.user.id,onRefresh:()=>draw()});
      if(key==='placements')routes[key]=await placementWorkspace({key,api:request,esc,card,note,tablecard,country:cache.staffAccess?.is_owner&&countryScope!=='ALL'?countryScope:session.user.country,actorId:session.user.id,onRefresh:()=>draw()});
      if(key==='ranking')routes[key]=await rankingWorkspace({key,api:request,esc,card,note,tablecard,country:cache.staffAccess?.is_owner&&countryScope!=='ALL'?countryScope:session.user.country,actorId:session.user.id,onRefresh:()=>draw()});
      if(['referrals','referral-preview'].includes(key))routes[key]=await referralWorkspace({key,api:request,esc,card,note,tablecard,isOwner:cache.staffAccess?.is_owner===true,country:cache.staffAccess?.is_owner&&countryScope!=='ALL'?countryScope:session.user.country,actorId:session.user.id,onRefresh:()=>draw()});
      if(['pricing','prices'].includes(key))routes[key]=await priceWorkspace({key,api:request,esc,card,note,tablecard,country:cache.staffAccess?.is_owner&&countryScope!=='ALL'?countryScope:session.user.country,actorId:session.user.id,onRefresh:()=>draw()});
      if(key==='refunds')routes[key]=await refundWorkspace({key,api:request,esc,card,note,tablecard,country:cache.staffAccess?.is_owner&&countryScope!=='ALL'?countryScope:session.user.country,onRefresh:()=>draw()});
      if(key==='financial-journal')routes[key]=await financialJournal({key,api:request,esc,card,note,tablecard,country:cache.staffAccess?.is_owner?countryScope:session.user.country});
      if(key==='monetization')routes[key]=await monetizationWorkspace({key,api:request,esc,card,note,metric,badge,namedField,actorId:session.user.id,onRefresh:()=>draw()});
      if(['settings','legal'].includes(key)||key.startsWith('recovery-live/'))routes[key]=await operationsWorkspace({key,api:request,esc,card,note,namedField,onRefresh:()=>draw()});
      if(userRoutes.has(key)||key.startsWith('record-live/users/'))routes[key]=await userWorkspace({key,api:request,esc,card,tablecard,note,badge,namedField,sections,onRefresh:()=>draw(),staffAccess:cache.staffAccess});
      if(key.startsWith('record-live/')&&!key.startsWith('record-live/users/')){
        routes[key]=await reviewWorkspace({key,api:request,esc,card,note,namedField,sections,onRefresh:()=>draw(),staffAccess:cache.staffAccess});
      }
      if(key.startsWith('case-live/')){
        const caseId=key.split('/')[1];cache.case=await request('/admin/cases/'+caseId);const messages=cache.staffAccess?.managed&&!cache.staffAccess.grants.includes('GET /admin/cases/{id}/messages')?{items:[]}:await request('/admin/cases/'+caseId+'/messages');
        routes[key]={key,id:'A06',title:'Дело и апелляция',subtitle:caseId,section:'Модерация',actions:'<button id="refresh-data" type="button">Обновить</button>',body:()=>`<div class="grid cols2">${card('Обстоятельства',`${badge(esc(cache.case.status))}<p>${esc(cache.case.description??cache.case.reason_code)}</p><p>${esc(cache.case.appeal_reason??'')}</p><p>${esc(cache.case.reason??'')}</p>${cache.case.target_snapshot?`<details><summary>Зафиксированный материал · версия ${esc(cache.case.target_version)}</summary><pre>${esc(JSON.stringify(cache.case.target_snapshot,null,2))}</pre></details>`:''}${cache.case.evidence_minimized_at?note('Часть материалов минимизирована по опубликованной политике хранения. Сведения о решении сохранены.'):''}${cache.case.target_context?.changed?note('Материал после обращения изменён. Решение не удаляет другую версию.','warn'):''}${cache.case.status==='resolved'?'':`<form id="case-decision" class="stack"><label>Решение</label><select name="decision">${cache.case.status==='appealed'?'<option value="sanction_upheld">Оставить решение</option><option value="overturned">Отменить решение</option>':'<option value="no_violation">Нарушение не подтверждено</option><option value="content_removed">Скрыть материал</option><option value="sanction_upheld">Подтвердить существующее ограничение</option>'}</select>${namedField('Основание решения','reason','textarea')}${cache.case.reporter_private?namedField('Объяснение субъекту без данных заявителя','public_reason','textarea'):''}<button class="primary">${cache.case.status==='appealed'?'Решение по апелляции':'Зафиксировать решение'}</button></form>`}`)}${cache.case.appeal_upload_ids?.length?card('Материалы апелляции',`<form id="case-appeal-evidence" class="stack"><label for="appeal-evidence-file">Файл</label><select id="appeal-evidence-file" name="upload_id">${cache.case.appeal_upload_ids.map((id,index)=>`<option value="${esc(id)}">Файл ${index+1}</option>`).join('')}</select>${namedField('Служебная причина просмотра материалов','reason','textarea')}<button class="primary">Скачать материал</button></form>`):''}${card('Переписка по делу',`${messages.items.map(m=>`<div class="event"><b>${m.internal?'Внутренняя заметка':(m.author_type==='staff'||m.owner===session.user.id)?'Сотрудник':'Участник'}</b><p>${m.tombstone?'Текст удалён по сроку хранения':esc(m.text)}</p><time>${esc(m.created_at)}</time></div>`).join('')}<form id="case-reply" class="stack">${namedField('Сообщение участникам','text','textarea')}${namedField('Служебная причина','reason','textarea')}<button class="primary">Отправить сообщение</button></form>`)}</div>`};
      }

    }
  }catch(e){if(g!==generation||location.hash!==viewHash)return;error=e.message;if(!['login','mfa'].includes(key))routes[key]={key,id:'',title:'Карточка недоступна',subtitle:'',section:'',actions:'',body:()=>note(esc(e.message),'danger')};if(e.code==='TOKEN_EXPIRED'){clearStaffState();location.hash='login';return;}}
  if(g!==generation||location.hash!==viewHash)return;render(); if(session&&cache.staffAccess?.is_owner){const nav=document.querySelector('.nav');if(nav&&!nav.querySelector('[href="#staff-access"]'))nav.insertAdjacentHTML('beforeend','<a href="#staff-access">Роли и сотрудники</a>');}document.querySelector('.workspace')?.removeAttribute('aria-busy');document.querySelector('.statebar')?.remove();
  if(session){
    const portfolioLink=document.querySelector('.nav a[href="#portfolio"]');if(portfolioLink&&!document.querySelector('.nav a[href="#contractors"]')){const link=document.createElement('a');link.href='#contractors';link.textContent='Профили исполнителей';portfolioLink.after(link);}
    const nav=document.querySelector('.nav');if(nav&&!nav.querySelector('[href="#legal"]')){const link=document.createElement('a');link.href='#legal';link.textContent='Правовые документы';nav.append(link);}
    document.querySelectorAll('.nav .count').forEach(el=>el.remove());
    const account=document.querySelector('.account');if(account)account.innerHTML=`<span class="avatar">${esc((session.user.display_name||session.user.phone||'').slice(0,2))}</span><div><b>${esc(session.user.display_name||session.user.phone)}</b><small>${esc(session.user.country)} · сотрудник</small></div><button id="staff-logout">Выйти</button>`;
    document.querySelector('#staff-logout')?.addEventListener('click',async()=>{try{await api('/auth/logout','POST');}finally{clearStaffState();location.hash='login';}});
    if(cache.staffAccess?.is_owner&&key==='settings'){const actions=document.querySelector('.pagehead .actions');if(actions)actions.insertAdjacentHTML('beforeend','<a class="btn" href="#operator-profile">Реквизиты и контакты</a><a class="btn" href="#client-presentation">Интерфейс приложения</a>');}
    const regionalSettings=['client-presentation','languages','categories','prices','pricing','verificationPolicies','retention','dictionary','dictionaries','placements','ranking','referrals','referral-preview','campaigns','banner-detail','settings','monetization','legal','push-compose'];
    if(cache.staffAccess?.is_owner&&countryScope==='ALL'&&regionalSettings.includes(key)){const notice=document.createElement('div');notice.innerHTML=note('Региональные настройки ниже: '+countryNames[session.user.country]+'. Чтобы изменить настройки другой страны, выберите её в фильтре «Страна».');document.querySelector('.workspace')?.prepend(notice);}
    const country=document.querySelector('.select-country');if(country){
      if(key==='operator-profile')country.textContent='Контакты платформы';
      else if(key==='staff-access')country.textContent='Сотрудники: '+countryNames[session.user.country];
      else if(cache.staffAccess?.is_owner){country.innerHTML=`<label for="admin-country-filter" class="tiny">Страна</label><select id="admin-country-filter" aria-label="Фильтр по стране">${Object.entries(countryNames).map(([code,name])=>`<option value="${code}" ${countryScope===code?'selected':''}>${name}</option>`).join('')}</select>`;
       country.querySelector('select').onchange=event=>{countryScope=event.target.value;for(const k of Object.keys(cursors))delete cursors[k];cache={staffAccess:cache.staffAccess};draw();};
      }else country.textContent=countryNames[session.user.country]||session.user.country;
    }
    if(cache.staffAccess?.is_owner&&!['support','support-new','staff-access','client-presentation','operator-profile'].includes(key)){
      const options=Object.entries(countryNames).map(([code,name])=>`<option value="${code}" ${countryScope===code?'selected':''}>${name}</option>`).join('');
      let forms=[...document.querySelectorAll('.workspace form.filters')];
      if(!forms.length){const panel=document.createElement('div');panel.className='filters country-section-filter';document.querySelector('.pagehead')?.after(panel);forms=[panel];}
      forms.forEach((form,index)=>{const label=document.createElement('label');label.className='country-filter-label';label.innerHTML=`<span>Страна</span><select id="section-country-filter-${index}" data-admin-country-filter aria-label="Страна в разделе">${options}</select>`;form.prepend(label);label.querySelector('select').onchange=event=>{countryScope=event.target.value;for(const k of Object.keys(cursors))delete cursors[k];cache={staffAccess:cache.staffAccess};draw();};});
    }
    const env=document.querySelector('.env');if(env)env.textContent='API · служебный доступ';
    const demo=document.querySelector('.demobadge');if(demo)demo.textContent='API';
    const foot=document.querySelector('.sidebarfoot .tiny');if(foot)foot.textContent='JOBA · ТЗ v1.1';
    const status=document.querySelector('.statusbar');if(status)status.textContent='Данные API · '+(cache.staffAccess?.is_owner?countryNames[countryScope]:countryNames[session.user.country]);
  }
  if(error&&!['login','mfa'].includes(key)){const el=document.createElement('div');el.innerHTML=note(esc(error),'danger');el.setAttribute('role','alert');document.querySelector('.workspace')?.prepend(el);}
  bind(key);
  routes[key]?.bind?.();if(!designMode)prepareAdministrativeForms();disposeWorkspace=routes[key]?.dispose;
  if(cache.staffAccess?.managed){const nav=document.querySelector('.nav');for(const [route,endpoint,label] of [['languages','languages','Языки общения'],['financial-journal','payment-transactions','Финансовый журнал'],['refunds','refund-requests','Возвраты']])if(nav&&cache.staffAccess.grants.includes('GET /admin/'+endpoint)&&!nav.querySelector('[href="#'+route+'"]'))nav.insertAdjacentHTML('beforeend','<a href="#'+route+'">'+label+'</a>');if(!cache.staffAccess.grants.includes('GET /admin/search'))document.querySelectorAll('.topbar .search').forEach(el=>el.style.display='none');}
  if(cache.staffAccess?.managed){const grants=cache.staffAccess.grants;const extra={dashboard:'dashboard',analytics:'analytics',monetization:'monetization-configs',countries:'country-controls',settings:'runtime-settings',legal:'legal',security:'security-events',jobs:'jobs',branding:'brand-icons',top100:'boost-reports','financial-journal':'payment-transactions',refunds:'refund-requests'};document.querySelectorAll('.nav a').forEach(link=>{const key=link.hash.slice(1),endpoint=sections[key]?.[0]??extra[key];link.hidden=!endpoint||!grants.some(g=>g.startsWith('GET /admin/'+endpoint)&&(!g.split(' ')[1].slice(('/admin/'+endpoint).length)||g.split(' ')[1].slice(('/admin/'+endpoint).length).startsWith('/')));link.style.display=link.hidden?'none':'';});const current=sections[key]?.[0]??sections[key.split('/')[1]]?.[0]??(key==='support-new'||key.startsWith('support-live/')?'support-threads':key.startsWith('case-live/')?'cases':extra[key]),canWrite=current&&grants.some(g=>!g.startsWith('GET ')&&g.includes('/admin/'+current));if(current&&!canWrite)document.querySelectorAll('.workspace form:not(#list-filters):not(#scenario-picker) button,.workspace button.primary').forEach(button=>{if(button.closest('form[data-staff-read]'))return;button.disabled=true;button.title='Роль разрешает только просмотр этого раздела';});}
  if(cache.staffAccess?.managed){const g=cache.staffAccess.grants;for(const [selector,grant] of [['#reply-support button','POST /admin/support-threads/{id}/messages'],['#assign-support','support.command.assign'],['#case-reply button','POST /admin/cases/{id}/messages']])if(!g.includes(grant))document.querySelectorAll(selector).forEach(button=>{button.disabled=true;button.title='Действие не разрешено вашей ролью';});}
  if(session)wireLiveShell({api,esc,card,onRefresh:()=>draw()});
  refreshMobileLayout();
}
window.addEventListener('hashchange',()=>{error='';draw();});
draw();

// Prototype actions must never present synthetic success in the live panel.
document.addEventListener('click',event=>{
 if(designMode)return;
 const button=event.target.closest('[data-action]');if(!button)return;
 event.stopImmediatePropagation();
 const action=button.dataset.action;
 if(routes[action])location.hash=action;
 else if(action==='navigation')toggleMobileNavigation();
},true);

if(!designMode)observeAdministrativeForms();

if(!designMode)watchUserList({canRefresh:()=>!!session&&location.hash.split('?')[0]==='#users'&&!cursors.users,refresh:()=>draw()});
