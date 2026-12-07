import type {Store,RecordData} from './store';
import {paymentControls} from './payment-controls';
import {subscriptionRole} from './subscription-plans';
export async function freeSpecialistAccess(store:Store,user:RecordData){
 return user.status==='active'&&user.roles?.includes('executor')&&subscriptionRole(user)==='executor'&&!(await paymentControls(store)).specialist_subscription_required;
}
/** Compatibility for installed clients which gate specialist actions on grant capabilities.
 * This is a short-lived policy projection, never a persisted grant/subscription. */
export function specialistPolicyAccess(user:RecordData,now=new Date()){
 return {id:'specialist-policy:'+user.id,kind:'grant',owner:user.id,country:user.country,version:1,created_at:now.toISOString(),source:'subscription_requirement_pause',is_policy_access:true,role:'executor',capabilities:['publish_profile','search_full','send_offer'],valid_until:new Date(now.getTime()+60000).toISOString()};
}
