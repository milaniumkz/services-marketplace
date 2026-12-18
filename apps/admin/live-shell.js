let searchHotkey;
const labels={user:'Пользователь',order:'Заказ',case:'Дело',support:'Поддержка',verification:'Проверка'};
const links={user:'record-live/users',order:'record-live/orders',case:'case-live',support:'support-live',verification:'record-live/verification'};
export function clearStaffDialogs(){if(searchHotkey){document.removeEventListener('keydown',searchHotkey);searchHotkey=undefined;}document.querySelectorAll('[data-staff-dialog]').forEach(dialog=>{dialog.close();dialog.remove();});}
export function wireLiveShell({api,esc,card,onRefresh}){
 // The static prototype's page numbers are replaced by actual cursor controls.
 document.querySelectorAll('.cardfoot>span:last-child').forEach(span=>{if(span.textContent.includes('›'))span.remove();});
 const createDialog=title=>{
  clearStaffDialogs();const dialog=document.createElement('dialog');dialog.dataset.staffDialog='true';
  dialog.style.cssText='width:min(680px,calc(100vw - 32px));max-height:85vh;border:1px solid #E5EAF2;border-radius:16px;padding:24px;color:#172B4D';
  dialog.innerHTML=`<div class="cardhead"><h2>${esc(title)}</h2><button type="button" id="close-staff-dialog">Закрыть</button></div><div id="staff-dialog-body"></div>`;
  document.body.append(dialog);dialog.querySelector('#close-staff-dialog').onclick=()=>{dialog.close();dialog.remove();};
  dialog.addEventListener('cancel',()=>dialog.remove());dialog.showModal();return dialog;
 };
 const search=document.querySelector('.topbar .search');
 if(search){
  const openSearch=async()=>{
   const dialog=createDialog('Поиск по данным платформы'),body=dialog.querySelector('#staff-dialog-body');
   body.innerHTML='<p role="status">Загрузка…</p>';
   try{
    const scope=await api('/admin/search');if(!dialog.isConnected)return;
    body.innerHTML=`<form id="staff-global-search" class="stack"><label for="staff-search-query">Имя, телефон, город, название или ID</label><input id="staff-search-query" name="q" minlength="2" maxlength="120" required autocomplete="off"><label for="staff-search-kind">Тип записи</label><select id="staff-search-kind" name="kind"><option value="">Все доступные</option>${scope.kinds.map(kind=>`<option value="${esc(kind)}">${esc(labels[kind])}</option>`).join('')}</select><button class="primary">Найти</button><div id="staff-search-results" role="status"></div></form>`;
    body.querySelector('input').focus();let generation=0;
    body.querySelector('form').onsubmit=async event=>{event.preventDefault();const run=++generation,form=event.currentTarget,results=form.querySelector('#staff-search-results');
      form.querySelector('button').disabled=true;
      try{const values=Object.fromEntries(new FormData(form));if(!values.kind)delete values.kind;
       const data=await api('/admin/search?'+new URLSearchParams(values));if(!dialog.isConnected||run!==generation)return;
       results.innerHTML=data.items.length?data.items.map(item=>`<div class="event"><a href="#${links[item.kind]}/${item.id}"><b>${esc(item.title||item.phone||item.id)}</b></a><p>${esc(({KZ:'Казахстан',BY:'Беларусь',RU:'Россия',KG:'Кыргызстан'})[item.country]||item.country)} · ${esc([item.city,item.phone,labels[item.kind]].filter(Boolean).join(' · '))} · ${esc(item.id)}</p></div>`).join(''):'Нет результатов';
      }catch(error){if(dialog.isConnected)results.textContent=error.message;}
      finally{if(dialog.isConnected)form.querySelector('button').disabled=false;}
    };
   }catch(error){if(dialog.isConnected)body.textContent=error.message;}
  };
  search.tabIndex=0;search.setAttribute('role','button');search.setAttribute('aria-label','Поиск по данным платформы');search.onclick=openSearch;
  searchHotkey=event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();search.click();}};document.addEventListener('keydown',searchHotkey);
  search.onkeydown=event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();openSearch();}};
 }
 const notifications=document.querySelector('.dotmenu');if(notifications){
  notifications.removeAttribute('data-action');notifications.onclick=async()=>{
   const dialog=createDialog('Уведомления сотрудника'),body=dialog.querySelector('#staff-dialog-body');body.textContent='Загрузка…';
   try{
    body.innerHTML='<label>Показать <select id="staff-notification-filter"><option value="all">Все</option><option value="unread">Непрочитанные</option><option value="read">Прочитанные</option></select></label><div id="staff-notification-items"></div>';
    const filter=body.querySelector('#staff-notification-filter'),target=body.querySelector('#staff-notification-items');
    const render=async()=>{const data=await api('/me/notifications?limit=20&read='+filter.value);if(!dialog.isConnected)return;target.innerHTML=data.items.length?data.items.map(item=>`<div class="event"><b>${esc(item.type==='support.message.created'?'Сообщение по обращению':item.title||item.type)}</b><p>${esc(item.created_at)}</p><strong>${item.read?'✓ Прочитано':'● Не прочитано'}</strong>${item.read?'':` <button data-notification="${esc(item.id)}">Отметить прочитанным</button>`}${item.type.startsWith('support.')&&item.target_id?` <a href="#support-live/${esc(item.target_id)}" data-open-notification="${esc(item.id)}">Открыть обращение</a>`:''}</div>`).join(''):'Уведомлений по выбранному фильтру нет';
    target.querySelectorAll('[data-notification],[data-open-notification]').forEach(button=>button.onclick=async event=>{event.preventDefault();button.disabled=true;try{await api('/me/notifications/'+(button.dataset.notification||button.dataset.openNotification)+'/read','POST');if(button.dataset.openNotification){const href=button.getAttribute('href');dialog.close();dialog.remove();location.hash=href.slice(1);}else await render();}catch(error){button.disabled=false;const alert=document.createElement('p');alert.role='alert';alert.textContent=error.message;body.append(alert);}});};
    filter.onchange=()=>void render().catch(error=>target.textContent=error.message);await render();
   }catch(error){if(dialog.isConnected)body.textContent=error.message;}
  };
 }
}
