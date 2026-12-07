import 'dart:async';
import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:services_marketplace/main.dart';
import 'package:services_marketplace/core/api.dart';
import 'package:services_marketplace/screens/marketplace.dart';
import 'widget_test.dart' show MemoryVault;
void main(){testWidgets('services starts three reads together and both navigation paths reuse the same results',(t)async{
 final gates={for(final path in ['/me/entitlements','/me/contractor-profile','/catalog/categories'])path:Completer<http.Response>()},calls=<String,int>{};
 final user={'id':'worker','country':'KZ','locale':'ru','roles':['executor'],'active_role':'executor','verification':'not_started','display_name':'Мастер','city':'Астана','version':1};
 http.Response response(dynamic data)=>http.Response(jsonEncode({'data':data}),200,headers:{'content-type':'application/json'});
 final api=JobaApi('https://isolated.example',vault:MemoryVault(),transport:MockClient((r)async{final path=r.url.path.replaceFirst('/api/v1','');if(gates.containsKey(path)){calls[path]=(calls[path]??0)+1;return gates[path]!.future;}return response(path=='/me'?user:{'items':[]});}));addTearDown(api.dispose);
 await t.pumpWidget(JobaApp(api:api));await t.pumpAndSettle();api.session={'access_token':'a','user':user};final dynamic state=t.state(find.byType(Marketplace));state.me=user;state.executor=true;state.selectMainTab('services');await t.pump();await t.pump(const Duration(milliseconds:50));expect(calls.values.toList(),[1,1,1]);
 gates['/me/contractor-profile']!.complete(response({'profile':null,'communication_languages':[{'code':'ru','title':'Русский'}]}));gates['/catalog/categories']!.complete(response({'items':[{'id':'1','name':'Ремонт'}]}));gates['/me/entitlements']!.complete(response({'items':[{'role':'executor','capabilities':['publish_profile'],'valid_until':'2099-01-01T00:00:00Z'}]}));await t.pumpAndSettle();expect(find.text('Категории услуг'),findsOneWidget);
 state.go('account');await t.pumpAndSettle();state.go('services');await t.pumpAndSettle();expect(find.text('Категории услуг'),findsOneWidget);expect(calls.values.toList(),[1,1,1]);expect(t.takeException(),isNull);
});}
