const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{spawnSync}=require('node:child_process'),{resolve}=require('node:path');
const {Store}=require('../dist/store');
test('encrypted account diagnostic SQL executes read-only with scoped subscription periods and notices, excluding unrelated records and secrets',async()=>{
 const store=new Store('memory://');await store.initialize();try{
 const owner=randomUUID(),other=randomUUID(),stamp=new Date().toISOString(),row=(kind,extra={},who=owner)=>({id:randomUUID(),kind,country:'KZ',owner:who,version:1,created_at:stamp,...extra});
 const user={...row('user'),id:owner,owner,status:'active',roles:['executor'],active_role:'executor',phone:'must-not-export-private-phone'};await store.put(user);
 await store.put(row('subscription',{plan:'standard',valid_from:stamp,valid_until:'2026-12-30T00:00:00Z',price_snapshot:{amount_minor:3500,currency:'KZT'},secret_field:'must-not-export-bank-secret'}));
 await store.put(row('grant',{source:'subscription',valid_until:'2026-12-30T00:00:00Z',capabilities:['search_full']}));
 await store.put(row('notification',{type:'subscription.expired',title:'Срок подписки закончился',body:'must-not-export-message'}));
 await store.put(row('notification',{type:'message.created',title:'must-not-export-private-conversation'}));
 await store.put(row('outbox',{type:'subscription.expired',recipient_id:owner,status:'pending',secret:'must-not-export-device-token'}));
 await store.put(row('subscription',{plan:'standard',valid_until:'2099-01-01T00:00:00Z'},other));
 const result=spawnSync('python3',['-c',"import ast,sys\nt=ast.parse(open(sys.argv[1]).read())\nn=next(n for n in t.body if isinstance(n,ast.Assign) and any(isinstance(x,ast.Name) and x.id=='sql' for x in n.targets))\nprint(ast.literal_eval(n.value.left)%sys.argv[2])",resolve(__dirname,'../../../scripts/diagnose-account-pricing.py'),owner],{encoding:'utf8'});assert.equal(result.status,0);
 const before=await store.db.query('SELECT count(*)::int AS n FROM records');const data=(await store.db.query(result.stdout)).rows[0].json_build_object;
 assert.equal(data.read_only,true);assert.equal(data.accounts.length,1);assert.equal(data.billing.length,1);assert.equal(data.notifications.length,1);assert.equal(data.deliveries.length,1);assert.equal(data.access.length,1);assert.equal(data.billing[0].valid_until,'2026-12-30T00:00:00Z');assert.equal(JSON.stringify(data).includes('must-not-export'),false);assert.deepEqual(await store.db.query('SELECT count(*)::int AS n FROM records'),before);
 }finally{await store.close();}
});
