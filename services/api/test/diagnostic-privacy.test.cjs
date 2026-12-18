const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),{spawnSync}=require('child_process');
const root=path.resolve(__dirname,'../../..');
test('diagnostic lookup masking runs before lookup environments and pricing reports use encrypted publication',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'joba-diagnostic-mask-'));try{
 const event=path.join(dir,'event.json');fs.writeFileSync(event,JSON.stringify({inputs:{account_phone:'+70000000000'}}));const result=spawnSync('python3',[path.join(root,'scripts/mask-diagnostic-inputs.py')],{env:{...process.env,GITHUB_EVENT_PATH:event},encoding:'utf8'});assert.equal(result.status,0);assert.equal(result.stdout,'::add-mask::+70000000000\n::add-mask::70000000000\n');
 const workflow=fs.readFileSync(path.join(root,'.github/workflows/server-diagnostics.yml'),'utf8');assert.ok(workflow.indexOf('run: python3 scripts/mask-diagnostic-inputs.py')<workflow.indexOf('JOBA_LOOKUP_PHONE:'));assert.match(workflow,/test "\$JOBA_PRICING_STATUS" = '1'; then\n\s+python3 scripts\/encrypt-mobile-crash-export.py/);const pricing=workflow.match(/elif test "\$JOBA_PRICING_STATUS" = '1'; then([\s\S]*?)\n          else/)[1];assert.ok(pricing.includes('JOBA_LOOKUP_ACCOUNT'));assert.ok(!pricing.includes('JOBA_LOOKUP_PHONE'));const query=fs.readFileSync(path.join(root,'scripts/diagnose-account-pricing.py'),'utf8');assert.ok(!query.includes('credentials'));assert.ok(!query.includes("data->>'phone'"));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('diagnostic encryption fails closed without an ephemeral recipient key',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'joba-diagnostic-encryption-'));try{
 fs.writeFileSync(path.join(dir,'account-diagnosis.json'),JSON.stringify({private_marker:'must-not-be-published'}));const result=spawnSync('python3',[path.join(root,'scripts/encrypt-mobile-crash-export.py')],{cwd:dir,env:{...process.env,JOBA_DIAGNOSTIC_PUBLIC_KEY:''},encoding:'utf8'});assert.notEqual(result.status,0);assert.equal(result.stdout,'');assert.ok(!result.stderr.includes('must-not-be-published'));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('pricing metadata is encrypted before artifact publication and only the recipient can read it',()=>{
 const crypto=require('crypto'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'joba-diagnostic-envelope-'));try{
 const keys=crypto.generateKeyPairSync('rsa',{modulusLength:2048}),payload={read_only:true,billing:[{private_marker:'private-fixture',amount_minor:3500}]};
 fs.symlinkSync(path.join(root,'scripts'),path.join(dir,'scripts'),'dir');fs.writeFileSync(path.join(dir,'account-diagnosis.json'),JSON.stringify(payload));
 const result=spawnSync('python3',[path.join(root,'scripts/encrypt-mobile-crash-export.py')],{cwd:dir,env:{...process.env,JOBA_DIAGNOSTIC_PUBLIC_KEY:keys.publicKey.export({type:'spki',format:'der'}).toString('base64'),JOBA_DIAGNOSTIC_RUN_ID:'isolated-pricing'},encoding:'utf8'});assert.equal(result.status,0);assert.equal(JSON.parse(result.stdout).encrypted,true);assert.ok(!result.stdout.includes('private-fixture'));
 const encoded=fs.readFileSync(path.join(dir,'account-diagnosis.json'),'utf8'),envelope=JSON.parse(encoded);assert.ok(!encoded.includes('private-fixture'));
 const key=crypto.privateDecrypt({key:keys.privateKey,padding:crypto.constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},Buffer.from(envelope.wrapped_key,'base64')),decipher=crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(envelope.iv,'base64'));decipher.setAAD(Buffer.from('joba-mobile-crashes:isolated-pricing'));decipher.setAuthTag(Buffer.from(envelope.tag,'base64'));assert.deepEqual(JSON.parse(Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext,'base64')),decipher.final()])),payload);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
