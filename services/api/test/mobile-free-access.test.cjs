const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {Marketplace}=require('../dist/marketplace');
const {Store}=require('../dist/store');

test('free mobile pricing preserves identity, account restrictions, web pricing and staff authorization',async()=>{
 const previous=process.env.JOBA_MOBILE_FREE_ACCESS;
 process.env.JOBA_MOBILE_FREE_ACCESS='1';
 const api=new Marketplace(new Store('memory://'));await api.initialize();
 try {
  const session=await api.handle('POST','/auth/register',{country:'KZ',phone:'+77000000990',password:'Isolated mobile channel test!'});
  const call=(path,channel='web')=>api.handle('GET',path,{},'Bearer '+session.access_token,undefined,{},'local',channel);
  assert.deepEqual((await call('/contractors','mobile-free-v1')).items,[]);
  const user=await api.store.get(session.user.id);await api.store.put({...user,roles:['customer','executor'],active_role:'executor'});
  const results=await Promise.allSettled([call('/orders','mobile-free-v1'),call('/orders')]);
  assert.equal(results[0].status,'fulfilled');assert.equal(results[1].status,'rejected');
  assert.equal(results[1].reason.getResponse().error.code,'ENTITLEMENT_REQUIRED');
  assert.equal((await api.store.all('grant','KZ')).filter(g=>g.owner===user.id).length,0);
  const command=(method,path,body={})=>api.handle(method,path,body,'Bearer '+session.access_token,randomUUID(),{},'local','mobile-free-v1');
  const needsAccess=e=>e.getResponse().error.code==='ENTITLEMENT_REQUIRED';
  await assert.rejects(()=>command('PUT','/me/contractor-profile',{title:'Услуги специалиста',description:'Профиль не должен публиковаться через устаревший заголовок.',category_id:'1',city:'Алматы'}),needsAccess);
  await assert.rejects(()=>command('PUT','/me/contractor-profile/draft',{fields:{title:'Начало'}}),needsAccess);
  await assert.rejects(()=>command('POST','/me/portfolio-projects',{title:'Работа специалиста',category_id:'1'}),needsAccess);
  const draft=await command('POST','/orders',{title:'Заказ для проверки доступа',description:'Проверяем, что публичный заголовок не позволяет обойти оплату.',category_id:'1',city:'Алматы'});
  await assert.rejects(()=>command('POST','/orders/'+draft.id+'/publish',{expected_version:draft.version}),needsAccess);

  await assert.rejects(()=>call('/admin/users','mobile-free-v1'),e=>e.getStatus()===403);
  process.env.JOBA_MOBILE_FREE_ACCESS='0';
  await assert.rejects(()=>call('/orders','mobile-free-v1'),e=>e.getResponse().error.code==='ENTITLEMENT_REQUIRED');
  process.env.JOBA_MOBILE_FREE_ACCESS='1';
  await api.store.put({...await api.store.get(user.id),status:'restricted'});
  await assert.rejects(()=>call('/contractors','mobile-free-v1'),e=>e.getStatus()===403);
 } finally {
  await api.store.close();
  if(previous===undefined)delete process.env.JOBA_MOBILE_FREE_ACCESS;else process.env.JOBA_MOBILE_FREE_ACCESS=previous;
 }
});

test('iOS basic does not import paid entitlements or expose payment offers',async()=>{
 const api=new Marketplace(new Store('memory://'));await api.initialize();
 try {
  const session=await api.handle('POST','/auth/register',{country:'KZ',phone:'+77000000991',password:'Isolated basic edition test!'});
  const call=(path,channel='ios-basic-v2')=>api.handle('GET',path,{},'Bearer '+session.access_token,undefined,{},'local',channel);
  const user=await api.store.get(session.user.id);
  await api.store.put({...user,roles:['customer','executor'],active_role:'executor'});
  const post=(path,body,key=randomUUID())=>api.handle('POST',path,body,'Bearer '+session.access_token,key,{},'local','ios-basic-v2');
  const create=()=>post('/orders',{title:'Проверка публикации',description:'Публикация заказа без подписки в приложении.',category_id:'1',city:'Алматы'});
  assert.deepEqual((await call('/orders')).items,[]);
  const first=await create(),key=randomUUID();
  const publish=order=>post('/orders/'+order.id+'/publish',{expected_version:order.version},key);
  assert.equal((await publish(first)).status,'open');
  assert.equal((await publish(first)).status,'open');
  const grant={id:randomUUID(),kind:'grant',owner:user.id,country:'KZ',source:'subscription',plan:'premium',version:1,created_at:new Date().toISOString(),valid_until:new Date(Date.now()+86400000).toISOString(),capabilities:['search_full','publish_profile','send_offer','top100']};
  await api.store.put(grant);
  const second=await create();
  await assert.rejects(()=>publish(second),e=>e.getResponse().error.code==='BASIC_LIMIT');
  assert.equal((await call('/public/mobile-release')).purchases_enabled,false);
  assert.equal((await call('/me/monetization-config')).checkout_enabled,false);
  assert.deepEqual((await call('/me/entitlements')).items,[]);
  assert.deepEqual((await call('/promoted-listings')).items,[]);
  assert.equal((await call('/me/overview')).subscription_until,null);
  await assert.rejects(()=>call('/billing/offers'),e=>e.getResponse().error.code==='BASIC_EDITION');
  await assert.rejects(()=>call('/admin/users'),e=>e.getStatus()===403);
  assert.ok((await call('/me/entitlements','web')).items.some(g=>g.id===grant.id));
 } finally {await api.store.close();}
});
