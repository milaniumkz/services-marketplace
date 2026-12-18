const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Marketplace}=require('../dist/marketplace'),{Store}=require('../dist/store');
test('specialist subscription gates editing, drafts and publication; draft is private and retired only after publication',async()=>{
 const api=new Marketplace(new Store('memory://'));await api.initialize();try{
 const u=await api.handle('POST','/auth/register',{country:'KZ',phone:'+77000000783',password:'Specialist isolated test password'});
 const reader=await api.handle('POST','/auth/register',{country:'KZ',phone:'+77000000784',password:'Specialist isolated test password'});
 const call=(m,p,b={})=>api.handle(m,p,b,'Bearer '+u.access_token,randomUUID());const category=(await call('GET','/catalog/categories')).items[0].id;
 const fields={title:'Ремонт и установка',description:'Выполняю ремонт и установку бытовой техники.',category_id:category,city:'Астана'};
 const blocked=e=>e.getResponse().error.code==='ENTITLEMENT_REQUIRED';
 await assert.rejects(call('PUT','/me/contractor-profile',fields),blocked);
 await assert.rejects(call('PUT','/me/contractor-profile/draft',{fields:{title:'Начало'}}),blocked);
 await assert.rejects(call('POST','/me/portfolio-projects',{title:'Пример работы',category_id:category}),blocked);
 const grant={id:randomUUID(),kind:'grant',country:'KZ',owner:u.user.id,version:1,created_at:new Date().toISOString(),valid_until:new Date(Date.now()+86400000).toISOString(),role:'executor',plan:'standard',capabilities:['publish_profile','search_full','send_offer'],source:'isolated_reward_fixture'};await api.store.put({...grant,valid_from:new Date(Date.now()+86400000).toISOString()});await assert.rejects(call('PUT','/me/contractor-profile',fields),blocked);await api.store.put(grant);
 await call('PUT','/me/contractor-profile/draft',{fields:{title:'Начало'},category_ids:[category]});let own=await call('GET','/me/contractor-profile');assert.equal(own.profile,null);assert.equal(own.saved_draft.fields.title,'Начало');assert.equal((await api.handle('GET','/contractors',{},'Bearer '+reader.access_token)).items.length,0);
 const saved=await call('PUT','/me/contractor-profile',fields);assert.equal(saved.status,'draft');const published=await call('POST','/me/contractor-profile/publish',{expected_version:saved.version});assert.equal(published.status,'published');own=await call('GET','/me/contractor-profile');assert.equal(own.profile.public_visible,true);assert.equal(own.saved_draft,null);
 assert.equal((await api.handle('GET','/contractors/'+published.id,{},'Bearer '+reader.access_token)).title,fields.title);
 await api.store.put({...grant,version:2,valid_until:new Date(Date.now()-1000).toISOString()});await assert.rejects(call('PUT','/me/contractor-profile',{...fields,expected_version:published.version}),blocked);assert.equal((await api.store.get(published.id)).title,fields.title);
 }finally{await api.store.close();}
});
