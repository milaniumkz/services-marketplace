const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Marketplace}=require('../dist/marketplace'),{Store}=require('../dist/store');
test('subscription requirement can pause specialist work without creating purchases; resuming blocks new work and preserves content and paid access',async()=>{
 const app=new Marketplace(new Store('memory://'));await app.initialize();try{
 const password='Isolated free specialist access password',ownerUser=await app.handle('POST','/auth/register',{country:'KZ',phone:'+77000000671',password});await app.store.put({...await app.store.get(ownerUser.user.id),staff_permissions:['platform_owner']});const owner=await app.handle('POST','/auth/staff-login',{country:'KZ',phone:ownerUser.user.phone,password});
 const specialist=await app.handle('POST','/auth/register',{country:'KZ',phone:'+77000000672',password}),customer=await app.handle('POST','/auth/register',{country:'KZ',phone:'+77000000673',password});await app.store.put({...await app.store.get(specialist.user.id),roles:['customer','executor'],active_role:'executor'});
 const call=(u,m,p,b={})=>app.handle(m,p,b,'Bearer '+u.access_token,randomUUID());
 const controls=()=>call(owner,'GET','/admin/payment-controls');let config=await controls();assert.equal(config.specialist_subscription_required,true);const original={...config};
 const blocked=e=>e.getResponse().error.code==='ENTITLEMENT_REQUIRED';const category=(await call(specialist,'GET','/catalog/categories')).items[0].id,fields={title:'Ремонт и установка техники',description:'Выполняю ремонт и установку бытовой техники.',category_id:category,city:'Астана'};
 await assert.rejects(()=>call(specialist,'PUT','/me/contractor-profile',fields),blocked);
 config=await call(owner,'PUT','/admin/payment-controls',{expected_version:config.version,specialist_subscription_required:false});
 for(const field of ['bcc_enabled','vtb_enabled','rewarded_enabled'])assert.equal(config[field],original[field]);
 const grants=(await call(specialist,'GET','/me/entitlements')).items,policy=grants.find(g=>g.is_policy_access);assert.ok(policy);assert.deepEqual(policy.capabilities,['publish_profile','search_full','send_offer']);assert.equal(policy.capabilities.includes('top100'),false);assert.ok(Date.parse(policy.valid_until)>Date.now());
 assert.equal((await app.store.all('grant')).length,0);assert.equal((await app.store.all('subscription')).length,0);assert.equal((await app.store.all('payment_transaction')).length,0);
 assert.equal((await call(customer,'GET','/me/entitlements')).items.some(g=>g.is_policy_access),false);
 const draft={id:randomUUID(),kind:'order',owner:customer.user.id,country:'KZ',version:1,revision:1,created_at:new Date().toISOString(),status:'draft'};await app.store.put(draft);await assert.rejects(()=>call(customer,'POST','/orders/'+draft.id+'/publish',{expected_version:1}),blocked);
 const saved=await call(specialist,'PUT','/me/contractor-profile',fields),published=await call(specialist,'POST','/me/contractor-profile/publish',{expected_version:saved.version});assert.equal(published.status,'published');
 const project=await call(specialist,'POST','/me/portfolio-projects',{title:'Пример работы специалиста',description:'',category_id:category});assert.equal(project.status,'draft');
 const order={id:randomUUID(),kind:'order',owner:customer.user.id,country:'KZ',version:1,revision:1,created_at:new Date().toISOString(),status:'open',title:'Изолированный заказ',category_id:category,city:'Астана',currency:'KZT',amount:10000};await app.store.put(order);
 const offer=await call(specialist,'POST','/orders/'+order.id+'/offers',{text:'Готов выполнить ремонт',amount:10000,acknowledged_revision:1});assert.equal(offer.status,'active');
 config=await call(owner,'PUT','/admin/payment-controls',{expected_version:config.version,specialist_subscription_required:true});
 assert.equal((await call(specialist,'GET','/me/entitlements')).items.some(g=>g.is_policy_access),false);
 await assert.rejects(()=>call(specialist,'PUT','/me/contractor-profile/draft',{fields:{title:'Новый черновик'}}),blocked);
 assert.equal((await app.store.get(published.id)).status,'published');assert.equal((await app.store.get(project.id)).status,'draft');assert.equal((await app.store.get(offer.id)).status,'active');
 const grant={id:randomUUID(),kind:'grant',owner:specialist.user.id,country:'KZ',version:1,created_at:new Date().toISOString(),valid_until:'2099-01-01T00:00:00Z',role:'executor',plan:'standard',capabilities:['publish_profile','search_full','send_offer'],source:'subscription'};await app.store.put(grant);
 await call(specialist,'PUT','/me/contractor-profile/draft',{fields:{title:'С доступом редактирование разрешено'}});assert.deepEqual(await app.store.get(grant.id),grant);
 }finally{await app.store.close();}
});
