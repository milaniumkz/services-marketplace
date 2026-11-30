const {randomUUID}=require('node:crypto');
// Isolated subscription/profile state for lifecycle tests; no payment requests.
async function paidSpecialist(api,session,{published=false}={}){
 const u=await api.store.get(session.user.id),base={owner:u.id,country:u.country,version:1,created_at:new Date().toISOString()};
 await api.store.put({...u,roles:[...new Set([...(u.roles??[]),'executor'])]});
 await api.store.put({...base,id:randomUUID(),kind:'grant',role:'executor',plan:'standard',valid_until:new Date(Date.now()+30*86400000).toISOString(),capabilities:['publish_profile','search_full','send_offer'],source:'isolated_paid_specialist_fixture'});
 if(published)await publishedSpecialist(api,session);
}
async function publishedSpecialist(api,session){
 const u=await api.store.get(session.user.id),base={owner:u.id,country:u.country,version:1,created_at:new Date().toISOString()};
 if(!(await api.store.all('contractor',u.country)).some(r=>r.owner===u.id))await api.store.put({...base,id:randomUUID(),kind:'contractor',status:'published',title:'Услуги тестового специалиста',description:'Описание услуг для изолированной проверки рабочих процессов.',city:u.city||'Алматы',category_id:'1',category_ids:['1'],gallery_ids:[],availability:'available'});
}
module.exports={paidSpecialist,publishedSpecialist};
