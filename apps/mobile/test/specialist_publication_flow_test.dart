import 'dart:convert';
import 'widget_test.dart' show MemoryVault;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:services_marketplace/main.dart';
import 'package:services_marketplace/core/api.dart';
import 'package:services_marketplace/screens/marketplace.dart';
void main(){for(final failed in [false,true]){testWidgets('publication confirmation requires successful server publication; failure=$failed',(t)async{
 final user=<String,dynamic>{'id':'worker','country':'KZ','locale':'ru','roles':['executor'],'active_role':'executor','verification':'not_started','display_name':'Мастер','city':'Астана','version':1};
 final profile=<String,dynamic>{'id':'service','version':1,'status':'draft','title':'Ремонт техники','description':'Ремонтирую бытовую технику с выездом на дом.','category_id':'1','category_ids':['1'],'city':'Астана','languages':['ru'],'work_modes':['onsite'],'service_cities':['Астана'],'price':{'mode':'negotiable','currency':'KZT'},'gallery_ids':[]};final writes=<String>[];
 final api=JobaApi('https://isolated.example',vault:MemoryVault(),transport:MockClient((r)async{
 final path=r.url.path.replaceFirst('/api/v1','');dynamic data={'items':[]};
 if(path=='/me')data=user;
 if(path=='/me/entitlements')data={'items':[{'role':'executor','capabilities':['publish_profile'],'valid_until':DateTime.now().toUtc().add(const Duration(days:30)).toIso8601String()}]};
 if(path=='/catalog/categories')data={'items':[{'id':'1','name':'Ремонт'}]};
 if(path=='/me/contractor-profile'){if(r.method=='PUT'){writes.add('save');profile['version']=2;}data={'profile':profile,'communication_languages':[{'code':'ru','title':'Русский'}]};if(r.method=='PUT')data=profile;}
 if(path=='/me/contractor-profile/publish'){writes.add('publish');if(failed)return http.Response(jsonEncode({'error':{'code':'PROVIDER_UNAVAILABLE','message':'Isolated failure'}}),503,headers:{'content-type':'application/json'});profile['version']=3;profile['status']='published';data=profile;}
 return http.Response(jsonEncode({'data':data}),200,headers:{'content-type':'application/json'});
 }));addTearDown(api.dispose);
 await t.pumpWidget(JobaApp(api:api));await t.pumpAndSettle();api.session={'access_token':'fixture','user':user};final dynamic state=t.state(find.byType(Marketplace));state.me=user;state.executor=true;state.go('services');await t.pumpAndSettle();
 await t.scrollUntilVisible(find.text('Опубликовать'),350,scrollable:find.byWidgetPredicate((w)=>w is Scrollable&&w.axisDirection==AxisDirection.down).first);await t.tap(find.text('Опубликовать'));await t.pump();await t.pump(const Duration(seconds:1));await t.pump(const Duration(seconds:1));expect(writes,['save','publish']);
 expect(find.text('Ваш профиль специалиста опубликован и доступен заказчикам. Теперь вы можете откликаться на заказы.'),failed?findsNothing:findsOneWidget);
 if(!failed){expect(find.byType(AlertDialog),findsOneWidget);await t.tap(find.text('Понятно'));await t.pumpAndSettle();}
 });}}
