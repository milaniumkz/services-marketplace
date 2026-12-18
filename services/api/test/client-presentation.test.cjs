const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Marketplace}=require('../dist/marketplace'),{Store}=require('../dist/store');
const {validateClientLabels}=require('../dist/client-presentation');
const {presentSubscriptions}=require('../dist/subscription-periods');
test('runtime copy accepts known plain text only, never payment configuration or executable markup',()=>{
 assert.deepEqual(validateClientLabels({'Мой доступ':{ru:'Открыть доступ',ky:'Кирүү'}}),{'Мой доступ':{ru:'Открыть доступ',ky:'Кирүү'}});
 for(const labels of [[],null,{'bank_url':{ru:'https://evil.example'}},{'Мой доступ':{sr:'text'}},{'Мой доступ':{ru:'<script>alert(1)</script>'}},{'Мой доступ':{ru:'x'.repeat(301)}},{'Мой доступ':{ru:'x\u202ey'}},{'Мой доступ':{ru:42}}])assert.throws(()=>validateClientLabels(labels));
});
test('owner publishes regional copy, conflicts are rejected, revisions retained and defaults restored without payment changes',async()=>{
 const app=new Marketplace(new Store('memory://'));await app.initialize();try{
 const password='Runtime copy test password',registered=await app.handle('POST','/auth/register',{country:'KZ',phone:'+77000000651',password});await app.store.put({...await app.store.get(registered.user.id),staff_permissions:['platform_owner']});
 const owner=await app.handle('POST','/auth/staff-login',{country:'KZ',phone:registered.user.phone,password});
 const call=(method,path,body={},token=owner.access_token,query={})=>app.handle(method,path,body,token?'Bearer '+token:undefined,randomUUID(),query);
 const before=await call('GET','/admin/payment-controls');
 assert.equal((await call('GET','/public/client-presentation',{},null,{country:'KZ'})).version,0);
 const labels={'Подписка за рекламу':{ru:'Нажмите, чтобы получить подписку за рекламу'}};
 const saved=await call('PUT','/admin/client-presentation',{expected_version:0,labels,reason:'Подчеркнуть доступность рекламного доступа'});assert.equal(saved.version,1);
 assert.deepEqual((await call('GET','/public/client-presentation',{},null,{country:'KZ'})).labels,labels);
 assert.deepEqual((await call('GET','/public/client-presentation',{},null,{country:'RU'})).labels,{});
 await assert.rejects(()=>call('PUT','/admin/client-presentation',{expected_version:0,labels,reason:'Конфликт версии настроек'}),e=>e.getStatus()===409);
 await assert.rejects(()=>call('PUT','/admin/client-presentation',{expected_version:1,labels},registered.access_token),e=>e.getStatus()===403);
 const reset=await call('PUT','/admin/client-presentation',{expected_version:1,labels:{},reason:'Возврат встроенных подписей'});assert.equal(reset.version,2);assert.deepEqual(reset.labels,{});
 assert.deepEqual((await app.store.all('client_presentation_revision','KZ'))[0].labels,labels);
 assert.deepEqual(await call('GET','/admin/payment-controls'),before);
 assert.equal((await app.store.all('payment_transaction','KZ')).length,0);
 await assert.rejects(()=>call('GET','/public/client-presentation',{},null,{country:'XX'}),e=>e.getStatus()===422);
 }finally{await app.store.close();}
});
test('current tariff changes independently of historical purchase for every plan and currency',()=>{
 for(const currency of ['KZT','KGS','RUB','BYN'])for(const plan of ['standard','premium','customer','top100']){
 const historic={amount_minor:70000,currency,period:'days'},record={id:'fixture',kind:'subscription',country:'KZ',owner:'fixture',version:1,created_at:'2026-01-01',plan,price_snapshot:{...historic,plan},status:'active'};
 const original=structuredClone(record),catalog={version:9,items:plan==='top100'?[]:[{code:plan,amount_minor:3500,currency,duration_days:30}],addons:plan==='top100'?[{code:plan,amount_minor:3500,currency,duration_days:30}]:[]};
 let displayed=presentSubscriptions([record],catalog)[0];assert.equal(displayed.renewal_price.amount_minor,3500);assert.equal(displayed.price.amount_minor,70000);assert.deepEqual(displayed.purchase_price,displayed.price);assert.deepEqual(record,original);
 catalog.version=10;[...catalog.items,...catalog.addons][0].amount_minor=4200;displayed=presentSubscriptions([record],catalog)[0];assert.equal(displayed.renewal_price.amount_minor,4200);assert.equal(displayed.pricing_version,10);assert.equal(displayed.price.amount_minor,70000);
 assert.equal(presentSubscriptions([record],{version:11,items:[],addons:[]})[0].renewal_price,null);
 }
});
test('existing subscription endpoints preserve price contracts and refresh renewal tariff without modifying purchases',async()=>{
 const app=new Marketplace(new Store('memory://'));await app.initialize();try{
 const user=await app.handle('POST','/auth/register',{country:'KZ',phone:'+77000000652',password:'Subscription presentation test password'}),now=new Date().toISOString();
 const subscription={id:randomUUID(),kind:'subscription',owner:user.user.id,country:'KZ',version:1,created_at:now,status:'active',plan:'customer',valid_until:'2099-01-01T00:00:00Z',price_snapshot:{plan:'customer',amount_minor:70000,currency:'KZT'}};
 await app.store.put(subscription);const catalog={id:randomUUID(),kind:'subscription_catalog',country:'KZ',owner:'system',version:9,created_at:now,prices:{customer:3500,standard:3500,premium:5000,top100:3500}};await app.store.put(catalog);
 const get=path=>app.handle('GET',path,{},'Bearer '+user.access_token);
 const displayed=(await get('/me/subscriptions')).items.find(s=>s.id===subscription.id);assert.equal(displayed.renewal_price.amount_minor,3500);assert.equal(displayed.price.amount_minor,70000);assert.equal(displayed.pricing_version,9);
 await app.store.put({...catalog,version:10,prices:{...catalog.prices,customer:4200}});
 assert.equal((await get('/me/subscriptions/'+subscription.id)).renewal_price.amount_minor,4200);
 assert.deepEqual(await app.store.get(subscription.id),subscription);
 const other={...subscription,id:randomUUID(),owner:randomUUID()};await app.store.put(other);
 assert.equal((await get('/me/subscriptions')).items.some(s=>s.id===other.id),false);
 await assert.rejects(()=>get('/me/subscriptions/'+other.id),e=>e.getStatus()===404);
 }finally{await app.store.close();}
});
