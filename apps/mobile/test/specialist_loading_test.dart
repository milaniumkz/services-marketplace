import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:services_marketplace/main.dart';
import 'package:services_marketplace/core/api.dart';
import 'package:services_marketplace/core/theme.dart';
import 'package:services_marketplace/screens/marketplace.dart';
import 'widget_test.dart' show MemoryVault;
void main(){
 testWidgets('specialist access has a normal page while slow; times out visibly and retries after a late response',(t)async{
 final pending=Completer<http.Response>();var attempts=0;
 final user={'id':'worker','country':'KZ','locale':'ru','roles':['executor'],'active_role':'executor','verification':'not_started','display_name':'Мастер','city':'Астана','version':1};
 final api=JobaApi('https://isolated.example',vault:MemoryVault(),transport:MockClient((r)async{
  final path=r.url.path.replaceFirst('/api/v1','');dynamic data={'items':[]};
  if(path=='/me')data=user;
  if(path=='/me/entitlements'){attempts++;if(attempts==1)return pending.future;data={'items':[]};}
  return http.Response(jsonEncode({'data':data}),200,headers:{'content-type':'application/json'});
 }));addTearDown(api.dispose);
 await t.pumpWidget(JobaApp(api:api));await t.pumpAndSettle();api.session={'access_token':'fixture','user':user};final dynamic state=t.state(find.byType(Marketplace));state.me=user;state.executor=true;state.go('services');await t.pump();await t.pump(const Duration(milliseconds:100));
 expect(find.byType(AppBar),findsOneWidget);expect(find.text('Проверяем подписку. Это займёт немного времени.'),findsOneWidget);expect(t.widget<Scaffold>(find.byType(Scaffold).last).backgroundColor,canvas);
 await t.pump(const Duration(seconds:21));await t.pumpAndSettle();expect(find.text('Не удалось проверить подписку. Проверьте соединение и повторите попытку.'),findsOneWidget);expect(find.byType(CircularProgressIndicator),findsNothing);
 pending.complete(http.Response(jsonEncode({'data':{'items':[]}}),200,headers:{'content-type':'application/json'}));await t.pumpAndSettle();expect(find.text('Активировать подписку'),findsNothing);
 await t.tap(find.text('Повторить'));await t.pumpAndSettle();expect(attempts,2);expect(find.text('Активировать подписку'),findsOneWidget);expect(t.takeException(),isNull);
 });
}
