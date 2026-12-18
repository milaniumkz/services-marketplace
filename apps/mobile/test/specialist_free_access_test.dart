import 'dart:convert';
import 'widget_test.dart' show MemoryVault;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:services_marketplace/main.dart';
import 'package:services_marketplace/core/api.dart';
import 'package:services_marketplace/screens/marketplace.dart';
void main(){
 testWidgets('existing capability gate opens free specialist editor and locks again when server resumes subscriptions',(t)async{
  var free=true;final user={'id':'worker','country':'KZ','locale':'ru','roles':['executor'],'active_role':'executor','verification':'not_started','display_name':'Мастер','city':'Астана','version':1};
  final api=JobaApi('https://isolated.example',vault:MemoryVault(),transport:MockClient((r)async{
   final path=r.url.path.replaceFirst('/api/v1','');dynamic data={'items':[]};
   if(path=='/me')data=user;
   if(path=='/me/entitlements')data={'items':free?[{'id':'specialist-policy:worker','role':'executor','is_policy_access':true,'source':'subscription_requirement_pause','capabilities':['publish_profile','search_full','send_offer'],'valid_until':DateTime.now().toUtc().add(const Duration(seconds:60)).toIso8601String()}]:[]};
   if(path=='/catalog/categories')data={'items':[{'id':'cat','name':'Ремонт','schema':{'properties':{},'required':[]}}]};
   if(path=='/me/contractor-profile')data={'profile':null,'communication_languages':[]};
   return http.Response(jsonEncode({'data':data}),200,headers:{'content-type':'application/json'});
  }));
  await t.pumpWidget(JobaApp(api:api));await t.pumpAndSettle();api.session={'access_token':'fixture','user':user};final dynamic state=t.state(find.byType(Marketplace));state.me=user;state.executor=true;state.go('services');await t.pumpAndSettle();
  expect(find.text('Активировать подписку'),findsNothing);expect(find.text('Категории услуг'),findsOneWidget);
  free=false;api.invalidateFastReads();state.go('account');await t.pumpAndSettle();state.go('services');await t.pumpAndSettle();expect(find.text('Активировать подписку'),findsOneWidget);expect(find.text('Категории услуг'),findsNothing);expect(t.takeException(),isNull);
  await t.pumpWidget(const SizedBox());api.dispose();
 });
}
