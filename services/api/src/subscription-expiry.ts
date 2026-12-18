import type {RecordData,Store} from './store';
import {basePeriod,periodActive,periodPlan} from './subscription-periods';
import {notificationTitle} from './notification-catalog';
const role=(r:RecordData)=>periodPlan(r)==='customer'?'customer':'executor';
const activeGrant=(g:RecordData,now:Date)=>Date.parse(g.valid_until)>now.getTime()&&(!g.valid_from||Date.parse(g.valid_from)<=now.getTime())&&(g.balance===undefined||g.balance>0);
/** An expired row is not proof that the owner's current access has ended. */
export function expiryNoticeType(expired:RecordData,periods:RecordData[],grants:RecordData[],now=new Date()):string|null{
 if(expired.status!=='expired'||Date.parse(expired.valid_until)>now.getTime())return null;
 const same=periods.filter(p=>p.owner===expired.owner&&p.country===expired.country&&p.id!==expired.id&&role(p)===role(expired)&&periodActive(p,now));
 const access=grants.filter(g=>g.owner===expired.owner&&g.country===expired.country&&activeGrant(g,now)&&((g.role==='customer'||g.plan==='customer'||g.capabilities?.includes('publish_order'))?'customer':'executor')===role(expired));
 if(!basePeriod(expired))return same.some(p=>['premium','top100'].includes(periodPlan(p)))||access.some(g=>g.capabilities?.includes('top100'))?null:'subscription.top100_expired';
 if(same.some(basePeriod)||access.some(g=>g.capabilities?.some((cap:string)=>role(expired)==='customer'?cap==='publish_order':['search_full','send_offer'].includes(cap))))return null;
 return 'subscription.expired';
}
export function expiryNoticeTitle(period:RecordData,type:string){
 if(type==='subscription.top100_expired')return notificationTitle(type);
 return periodPlan(period)==='customer'?'Срок подписки заказчика закончился':periodPlan(period)==='premium'?'Срок подписки Премиум специалиста закончился':'Срок подписки специалиста закончился';
}
export async function currentExpiryPushTitle(store:Store,entry:RecordData,type:string){
 if(!['subscription.expired','subscription.top100_expired'].includes(type))return notificationTitle(type);
 const source=await store.read(entry.target_id);return source?.kind==='subscription'&&source.owner===entry.recipient_id&&source.country===entry.country?expiryNoticeTitle(source,type):notificationTitle(type);
}
async function coverage(store:Store,owner:string,country:string){
 const rows=(await store.db.query<{data:RecordData}>("SELECT data FROM records WHERE country=$1 AND owner=$2 AND kind IN ('subscription','grant')",[country,owner])).rows.map(r=>r.data);
 return {periods:rows.filter(r=>r.kind==='subscription'),grants:rows.filter(r=>r.kind==='grant')};
}
export async function subscriptionExpiryType(store:Store,record:RecordData,now=new Date()){
 const {periods,grants}=await coverage(store,record.owner,record.country);return expiryNoticeType(record,periods,grants,now);
}
export async function currentExpiryPushType(store:Store,entry:RecordData,now=new Date()):Promise<string|null>{
 if(!['subscription.expired','subscription.top100_expired'].includes(entry.type))return entry.type;
 const source=await store.read(entry.target_id);if(!source||source.kind!=='subscription'||source.owner!==entry.recipient_id||source.country!==entry.country)return null;
 return subscriptionExpiryType(store,source,now);
}
/** Keep the historical event, but don't show it as a fresh loss of current access. */
export async function presentExpiryNotices(store:Store,items:RecordData[],owner:string,country:string,now=new Date()){
 if(!items.some(n=>['subscription.expired','subscription.top100_expired'].includes(n.type)))return items;
 const {periods,grants}=await coverage(store,owner,country),byId=new Map(periods.map(p=>[p.id,p]));
 return items.map(n=>{
  if(!['subscription.expired','subscription.top100_expired'].includes(n.type))return n;
  const source=byId.get(n.target_id);if(!source)return n;
  const type=expiryNoticeType(source,periods,grants,now);
  if(type===null)return {...n,read:true,superseded:true,title:'Завершился предыдущий период доступа',body:'Это уведомление относится к предыдущему периоду. Актуальный доступ указан в разделе «Мой доступ».'};
  const otherRoleActive=periods.some(p=>role(p)!==role(source)&&basePeriod(p)&&periodActive(p,now));
  return {...n,type,title:expiryNoticeTitle(source,type),...(otherRoleActive?{body:'Подписка для другой роли продолжает действовать. Актуальный доступ указан в разделе «Мой доступ».'}:{})};
 });
}
