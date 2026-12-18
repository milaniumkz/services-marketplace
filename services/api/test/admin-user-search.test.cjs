const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Marketplace}=require('../dist/marketplace'),{Store}=require('../dist/store');

test('admin user search matches profile fields and formatted phones within scope',async()=>{
 const app=new Marketplace(new Store('memory://'));await app.initialize();
 try{
  const password='Isolated account search password!';
  const register=phone=>app.handle('POST','/auth/register',{country:'KZ',phone,password});
  const boss=await register('+77000000881'),customer=await register('+77001234567');
  await app.store.put({...await app.store.get(boss.user.id),staff_permissions:['platform_owner']});
  const user={...await app.store.get(customer.user.id),display_name:'Семён Ким',city:'Алматы',languages:['ru','kk']};
  await app.store.put(user);
  for(const extra of [{country:'RU'},{status:'deleted'},{staff_permissions:['support']}]){
   const id=randomUUID();await app.store.put({...user,id,owner:id,...extra});
  }
  const session=await app.handle('POST','/auth/staff-login',{country:'KZ',phone:boss.user.phone,password});
  const get=(path,q)=>app.handle('GET',path,{},'Bearer '+session.access_token,randomUUID(),{...q,admin_country:'KZ'});
  for(const path of ['/admin/users','/admin/search']){
   for(const q of ['СЕМЕН','ким','АЛМАТЫ','+7 (700) 123-45-67','8 700 123 45 67','4567',user.id,'kk']){
    const {items}=await get(path,{q});
    assert.deepEqual(items.map(x=>x.id),[user.id],path+' '+q);
    assert.equal(items[0].phone,user.phone);
   }
   for(const q of ['%%','__','+77000000881'])assert.deepEqual((await get(path,{q})).items,[]);
  }
  assert.equal((await get('/admin/users/'+user.id,{})).phone,user.phone);
  assert.deepEqual((await get('/admin/users',{q:'4567',status:'blocked'})).items,[]);
 }finally{await app.store.close();}
});
