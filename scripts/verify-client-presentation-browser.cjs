const {chromium}=require('@playwright/test'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.JOBA_CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{const page=await browser.newPage({viewport:{width:390,height:844}});await page.setContent('<main class=workspace></main>');await page.addStyleTag({content:await fs.readFile('apps/admin/styles.css','utf8')});await page.addStyleTag({content:await fs.readFile('apps/admin/mobile.css','utf8')});
 const code=(await fs.readFile('apps/admin/client-presentation-workspace.js','utf8')).replace('export async function','async function');
 await page.addScriptTag({content:code});
 await page.evaluate(async()=>{
  const config={country:'KZ',version:3,labels:{'Мой доступ':{ru:'Открыть доступ',ky:'Кирүү'}},available_labels:['Мой доступ','Подписка за рекламу','Цена новой подписки берётся из текущих тарифов. Стоимость при оформлении указана в истории доступа.'],locales:['ru','kk','ky','be']};
  window.saved=[];
  const workspace=await clientPresentationWorkspace({api:async(path,method,body)=>{if(!method)return config;window.saved.push(structuredClone(body));return {version:config.version+1};},esc:value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])),card:(title,body)=>`<section><h2>${title}</h2>${body}</section>`,note:text=>`<p>${text}</p>`});
  document.querySelector('main').innerHTML=workspace.body();workspace.bind();
 });
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Copy editor must fit a narrow phone');
 assert.equal(await page.locator('#client-copy-text').inputValue(),'Открыть доступ');
 await page.locator('#client-copy-key').selectOption('Подписка за рекламу');await page.locator('#client-copy-text').fill('Нажмите и смотрите рекламу');await page.locator('[name=reason]').fill('Уточнение кнопки доступа');await page.locator('button.primary').click();await page.locator('#client-copy-status').filter({hasText:'Версия 4'}).waitFor();
 let saved=await page.evaluate(()=>window.saved[0]);assert.equal(saved.expected_version,3);assert.equal(saved.labels['Мой доступ'].ky,'Кирүү');assert.equal(saved.labels['Подписка за рекламу'].ru,'Нажмите и смотрите рекламу');
 await page.locator('#client-copy-text').fill('');await page.locator('button.primary').click();await page.locator('#client-copy-status').filter({hasText:'Версия 5'}).waitFor();saved=await page.evaluate(()=>window.saved[1]);assert.equal(saved.expected_version,4);assert.equal(saved.labels['Подписка за рекламу'],undefined);assert.equal(saved.labels['Мой доступ'].ky,'Кирүү');
 console.log('PASS: admin copy editor saves, previews and restores defaults while preserving other languages (isolated browser fixtures).');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
