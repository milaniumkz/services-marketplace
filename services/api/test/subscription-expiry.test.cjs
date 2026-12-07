const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Marketplace}=require('../dist/marketplace'),{Store}=require('../dist/store');
const {expiryNoticeType,currentExpiryPushType,currentExpiryPushTitle,expiryNoticeTitle}=require('../dist/subscription-expiry');
const now=new Date('2026-12-07T10:00:00Z'),row=(plan,until,status='active',extra={})=>({id:randomUUID(),kind:'subscription',owner:'isolated',country:'KZ',version:1,created_at:'2026-11-01T00:00:00Z',status,plan,valid_from:'2026-11-01T00:00:00Z',valid_until:until,...extra});
test('Nov expiry cannot claim Dec access ended; roles, future starts, upgrades and Top100 stay distinct',()=>{
 const expired=row('standard','2026-11-30T00:00:00Z','expired'),renewal=row('standard','2026-12-30T00:00:00Z');
 assert.equal(expiryNoticeType(expired,[expired,renewal],[],now),null);
 assert.equal(expiryNoticeType(expired,[expired,{...renewal,status:'scheduled',valid_from:'2026-12-07T10:00:00Z'}],[],now),null);
 assert.equal(expiryNoticeType(expired,[expired,{...renewal,valid_from:'2026-12-08T00:00:00Z'}],[],now),'subscription.expired');
 assert.equal(expiryNoticeType(expired,[expired,{...renewal,owner:'another-account'}],[],now),'subscription.expired');
 assert.equal(expiryNoticeType(expired,[expired,{...renewal,plan:'customer'}],[],now),'subscription.expired');
 assert.equal(expiryNoticeType({...expired,valid_until:'2026-12-30T00:00:00Z'},[],[],now),null);
 const top=row('top100','2026-11-30T00:00:00Z','expired');assert.equal(expiryNoticeType(top,[top,renewal],[],now),'subscription.top100_expired');assert.equal(expiryNoticeType(top,[top,{...renewal,plan:'premium'}],[],now),null);
 assert.equal(expiryNoticeType({...top,is_upgrade:true,plan:'premium'},[renewal],[],now),'subscription.top100_expired');
 assert.equal(expiryNoticeType(expired,[],[{owner:'isolated',country:'KZ',valid_until:renewal.valid_until,capabilities:['search_full','send_offer']}],now),null);
 assert.equal(expiryNoticeType(expired,[],[{owner:'isolated',country:'KZ',valid_until:renewal.valid_until,balance:0,capabilities:['search_full']}],now),'subscription.expired');
});
test('renewal suppresses a queued stale push, presents historical inbox accurately and preserves real subscriptions',async()=>{
 const app=new Marketplace(new Store('memory://'));await app.initialize();try{
 const u=await app.handle('POST','/auth/register',{country:'KZ',phone:'+77000000681',password:'Isolated renewal regression password'}),owner=u.user.id;
 const past=new Date(Date.now()-10000).toISOString(),future=new Date(Date.now()+30*86400000).toISOString();
 const original=row('standard',past,'active',{owner});await app.store.put(original);const expired={...original,status:'expired',version:2};await app.store.put(expired);
 const notice=(await app.store.all('notification','KZ')).find(n=>n.type==='subscription.expired');assert.ok(notice);
 const outbox=(await app.store.all('outbox','KZ')).find(n=>n.event_id===notice.id);assert.ok(outbox);assert.equal(await currentExpiryPushType(app.store,outbox),'subscription.expired');
 const renewal=row('standard',future,'active',{owner});await app.store.put(renewal);const originalRenewal=structuredClone(renewal);
 assert.equal(await currentExpiryPushType(app.store,outbox),null);
 let sent=0;app.providers.push={send:async()=>{sent++;return {accepted:true};}};
 await app.deliverOutbox();assert.equal(sent,0);assert.equal((await app.store.get(outbox.id)).status,'suppressed');
 const list=await app.handle('GET','/me/notifications',{},'Bearer '+u.access_token);const presented=list.items.find(n=>n.id===notice.id);assert.equal(presented.superseded,true);assert.equal(presented.read,true);assert.notEqual(presented.title,'Срок подписки закончился');
 assert.equal((await app.store.get(notice.id)).title,'Срок подписки специалиста закончился');assert.deepEqual(await app.store.get(renewal.id),originalRenewal);assert.equal((await app.store.get(original.id)).status,'expired');
 }finally{await app.store.close();}
});

test('expired Premium specialist access is named separately while customer access remains active',async()=>{
 const store=new Store('memory://');await store.initialize();try{
 const owner=randomUUID(),expired=row('premium','2026-12-05T15:46:47Z','expired',{owner}),customer=row('customer','2026-12-30T14:09:54Z','active',{owner});await store.put(expired);await store.put(customer);
 const {presentExpiryNotices}=require('../dist/subscription-expiry'),notice={id:randomUUID(),kind:'notification',owner,country:'KZ',type:'subscription.expired',target_id:expired.id,read:false,title:'Срок подписки закончился'};
 const displayed=(await presentExpiryNotices(store,[notice],owner,'KZ',now))[0];assert.equal(displayed.title,'Срок подписки Премиум специалиста закончился');assert.ok(displayed.body.includes('другой роли продолжает действовать'));assert.equal(displayed.read,false);
 assert.equal(expiryNoticeTitle(customer,'subscription.expired'),'Срок подписки заказчика закончился');assert.equal(await currentExpiryPushTitle(store,{...notice,recipient_id:owner},'subscription.expired'),'Срок подписки Премиум специалиста закончился');assert.deepEqual(await store.get(customer.id),customer);
 }finally{await store.close();}
});
