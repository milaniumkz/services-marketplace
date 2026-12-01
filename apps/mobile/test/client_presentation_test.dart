import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:services_marketplace/core/api.dart';
import 'package:services_marketplace/main.dart';
import 'package:services_marketplace/screens/marketplace.dart';
import 'package:services_marketplace/core/client_presentation.dart';
import 'package:services_marketplace/core/l10n.dart';

String banklessResponse(dynamic value)=>jsonEncode({'data':value});

class _EmptyVault implements SessionVault {Future<String?> read()async=>null;Future<void> write(String value)async{}Future<void> clear()async{}}

void main(){
 testWidgets('server label refreshes rendered UI; missing translation keeps built-in; reset restores built-in',(tester)async{
  var country='KZ',calls=0;var now=DateTime.utc(2026,12,1);Map<String,dynamic> labels={'Мой доступ':{'ru':'Открыть подписку'}};
  final api=JobaApi('https://runtime.example',transport:MockClient((r)async{calls++;expect(r.headers['authorization'],isNull);return http.Response(banklessResponse({'schema_version':1,'country':country,'labels':labels}),200,headers:{'content-type':'application/json; charset=utf-8'});}));
  final presentation=ClientPresentation(now:()=>now);
  await tester.pumpWidget(MaterialApp(locale:const Locale('ru'),supportedLocales:const [Locale('ru')],localizationsDelegates:GlobalMaterialLocalizations.delegates,home:ClientPresentationScope(controller:presentation,child:const Scaffold(body:UiText('Мой доступ')))));
  expect(find.text('Мой доступ'),findsOneWidget);
  await presentation.refresh(api,country);await tester.pump();expect(find.text('Открыть подписку'),findsOneWidget);
  await presentation.refresh(api,country);expect(calls,1);
  now=now.add(const Duration(seconds:61));labels={};await presentation.refresh(api,country);await tester.pump();expect(find.text('Мой доступ'),findsOneWidget);
  country='RU';labels={};await presentation.refresh(api,country);await tester.pump();expect(find.text('Мой доступ'),findsOneWidget);
  await tester.pumpWidget(const SizedBox());presentation.dispose();api.dispose();
 });
 test('malformed server configuration and unavailable API retain safe defaults',()async{
  for(final value in [{'schema_version':2,'country':'KZ','labels':{}},{'schema_version':1,'country':'RU','labels':{}},{'schema_version':1,'country':'KZ','labels':{'Мой доступ':{'ru':'<script>x</script>'}}}]){
   final p=ClientPresentation(),api=JobaApi('https://runtime.example',transport:MockClient((_)async=>http.Response(banklessResponse(value),200,headers:{'content-type':'application/json; charset=utf-8'})));
   await p.refresh(api,'KZ');expect(p.label('Мой доступ','ru'),isNull);p.dispose();api.dispose();
  }
  final p=ClientPresentation(),api=JobaApi('https://runtime.example',transport:MockClient((_)async=>throw Exception('offline')));
  await p.refresh(api,'KZ');expect(p.label('Мой доступ','ru'),isNull);p.dispose();api.dispose();
 });
 test('refresh failure retains last valid labels, retries are throttled and disposed controller makes no request',()async{
  var now=DateTime.utc(2026,12,1),calls=0,offline=false;
  final api=JobaApi('https://runtime.example',transport:MockClient((_)async{calls++;if(offline)throw Exception('offline');return http.Response(banklessResponse({'schema_version':1,'country':'KZ','labels':{'Мой доступ':{'ru':'Доступ'}}}),200,headers:{'content-type':'application/json; charset=utf-8'});}));
  final p=ClientPresentation(now:()=>now);await p.refresh(api,'KZ');offline=true;now=now.add(const Duration(seconds:61));await p.refresh(api,'KZ');expect(p.label('Мой доступ','ru'),'Доступ');await p.refresh(api,'KZ');expect(calls,2);p.dispose();await p.refresh(api,'RU');expect(calls,2);api.dispose();
 });
 test('unchanged background configuration never rebuilds an active screen',()async{
  var now=DateTime.utc(2026,12,1),notifications=0,calls=0;
  final api=JobaApi('https://runtime.example',transport:MockClient((_)async{calls++;return http.Response(banklessResponse({'schema_version':1,'country':'KZ','labels':{'Мой доступ':{'ru':'Доступ'}}}),200,headers:{'content-type':'application/json; charset=utf-8'});}));
  final p=ClientPresentation(now:()=>now)..addListener(()=>notifications++);await p.refresh(api,'KZ');expect(notifications,1);now=now.add(const Duration(seconds:61));await p.refresh(api,'KZ');expect(calls,2);expect(notifications,1);p.dispose();api.dispose();
 });
 testWidgets('the actual app applies server labels to navigator dialogs as well as pages',(tester)async{
  final api=JobaApi('https://runtime.example',vault:_EmptyVault(),transport:MockClient((r)async=>http.Response(banklessResponse({'schema_version':1,'country':'KZ','labels':{'Мой доступ':{'ru':'Серверный доступ'}}}),200,headers:{'content-type':'application/json; charset=utf-8'})));
  await tester.pumpWidget(JobaApp(api:api));await tester.pumpAndSettle();
  final context=tester.element(find.byType(Marketplace));
  unawaited(showDialog<void>(context:context,builder:(_)=>const AlertDialog(content:UiText('Мой доступ'))));await tester.pumpAndSettle();expect(find.descendant(of:find.byType(AlertDialog),matching:find.text('Серверный доступ')),findsOneWidget);
  Navigator.of(context).pop();await tester.pumpAndSettle();await tester.pumpWidget(const SizedBox());api.dispose();
 });
 test('late response from previous country cannot leak labels across regions',()async{
  final old=Completer<http.Response>();final api=JobaApi('https://runtime.example',transport:MockClient((r)async=>r.url.queryParameters['country']=='KZ'?old.future:http.Response(banklessResponse({'schema_version':1,'country':'RU','labels':{'Мой доступ':{'ru':'Россия'}}}),200,headers:{'content-type':'application/json; charset=utf-8'})));
  final p=ClientPresentation(),first=p.refresh(api,'KZ');await p.refresh(api,'RU');old.complete(http.Response(banklessResponse({'schema_version':1,'country':'KZ','labels':{'Мой доступ':{'ru':'Казахстан'}}}),200,headers:{'content-type':'application/json; charset=utf-8'}));await first;
  expect(p.label('Мой доступ','ru'),'Россия');p.dispose();api.dispose();
 });
}
