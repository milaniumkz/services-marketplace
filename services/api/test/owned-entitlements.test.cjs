const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Marketplace}=require('../dist/marketplace'),{Store}=require('../dist/store');
test('entitlements returns every owned regional grant, without unrelated account or foreign-country rows',async()=>{
 const api=new Marketplace(new Store('memory://'));await api.initialize();try{
 const user=await api.handle('POST','/auth/register',{country:'KZ',phone:'+77000000789',password:'Owned entitlements isolated password'});
 const row=(owner,country)=>({id:randomUUID(),kind:'grant',owner,country,version:1,created_at:new Date().toISOString(),valid_until:'2099-01-01T00:00:00Z',capabilities:['publish_profile']});
 const first=row(user.user.id,'KZ'),second=row(user.user.id,'KZ');for(const r of [first,second,row(randomUUID(),'KZ'),row(user.user.id,'BY')])await api.store.put(r);
 const result=await api.handle('GET','/me/entitlements',{},'Bearer '+user.access_token);assert.deepEqual(result.items.map(r=>r.id).sort(),[first.id,second.id].sort());
 }finally{await api.store.close();}
});
