import {randomUUID} from 'node:crypto';
import {HttpException} from '@nestjs/common';
import {Store,RecordData} from './store';
import {isStaffOwner} from './staff-access';
// Text only. These keys cannot change routes, prices, permissions or bank protocols.
export const clientLabels=[
 'Стандарт','Премиум','Заказчик','Исполнитель','Топ-100 отдельно','Получить доступ','Продолжить просмотр',
 'Главная','Мои заказы','Заказы','Мои услуги','Портфолио','Сообщения','События','Профиль',
 'Ищу специалиста','Предлагаю услугу','Мой доступ','Доступ к JOBA','Подписка JOBA',
 'Подписка за рекламу','Смотреть рекламу','Получить подписку','Опубликовать','Сохранить черновик',
 'Ваш профиль специалиста опубликован и доступен заказчикам.',
 'Цена продления сейчас','Цена при оформлении','Уточняется в разделе доступа',
 'Цена новой подписки берётся из текущих тарифов. Стоимость при оформлении указана в истории доступа.',
 'Продлить доступ','Продлить или сменить тариф','Управление подпиской','Выбрать доступ',
 'Приглашения и бонусы','Поддержка','Написать в поддержку',
 'Проверяем подписку. Это займёт немного времени.',
 'Не удалось проверить подписку. Проверьте соединение и повторите попытку.'
] as const;
const locales=['ru','kk','ky','be'];
const fail=(message:string,status=422):never=>{throw new HttpException({error:{code:status===403?'FORBIDDEN':status===409?'STATE_CONFLICT':'VALIDATION_ERROR',message,retryable:false}},status);};
export function validateClientLabels(input:unknown):Record<string,Record<string,string>>{
 if(!input||typeof input!=='object'||Array.isArray(input))fail('Укажите подписи интерфейса.');
 const result:Record<string,Record<string,string>>={};
 for(const [key,value] of Object.entries(input as object)){
  if(!clientLabels.includes(key as any)||!value||typeof value!=='object'||Array.isArray(value))fail('Неизвестная подпись интерфейса.');
  const translations:Record<string,string>={};
  for(const [locale,label] of Object.entries(value)){
   if(!locales.includes(locale)||typeof label!=='string'||label.trim().length<1||label.length>300||/[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(label))fail('Проверьте язык и текст подписи (до 300 символов, без HTML).');
   translations[locale]=(label as string).trim();
  }
  if(Object.keys(translations).length)result[key]=translations;
 }
 return result;
}
export async function publicClientPresentation(store:Store,country:string){
 if(!['KZ','KG','RU','BY'].includes(country))fail('Выберите страну.');
 const current=(await store.all('client_presentation',country)).find(r=>r.status==='published');
 return {schema_version:1,country,version:current?.version??0,refresh_after_seconds:60,labels:current?.labels??{}};
}
export async function adminClientPresentation(store:Store,a:{id:string,country:string,user:RecordData,mfa:boolean},method:string,b:any){
 if(!a.mfa||!isStaffOwner(a.user))fail('Нужен вход владельца с двухфакторной проверкой.',403);
 if(!['KZ','KG','RU','BY'].includes(a.country))fail('Выберите одну страну.');
 if(method==='PUT')await store.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['client-presentation:'+a.country]);
 const old=(await store.all('client_presentation',a.country)).find(r=>r.status==='published');
 if(method==='GET')return {...await publicClientPresentation(store,a.country),available_labels:clientLabels,locales};
 if(method!=='PUT')fail('Действие не поддерживается.');
 if(b.expected_version!==(old?.version??0))fail('Подписи уже изменились. Обновите страницу.',409);
 if(typeof b.reason!=='string'||b.reason.trim().length<10||b.reason.length>1000)fail('Укажите причину изменения (от 10 символов).');
 const labels=validateClientLabels(b.labels),now=new Date().toISOString(),id=old?.id??randomUUID();
 if(old)await store.put({id:randomUUID(),kind:'client_presentation_revision',owner:a.id,country:a.country,version:1,created_at:now,source_id:old.id,source_version:old.version,labels:old.labels});
 await store.put({...old,id,kind:'client_presentation',owner:a.id,country:a.country,created_at:old?.created_at??now,version:(old?.version??0)+1,status:'published',labels,updated_at:now});
 await store.put({id:randomUUID(),kind:'audit',owner:a.id,country:a.country,version:1,created_at:now,actor_id:a.id,action:'client_presentation.updated',target_id:id,reason:b.reason.trim(),occurred_at:now});
 return publicClientPresentation(store,a.country);
}
