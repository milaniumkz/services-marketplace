import 'package:flutter/material.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:services_marketplace/screens/executor_access.dart';
void main(){
 setUpAll(()=>initializeDateFormatting());
 for(final plan in ['standard','premium','customer'])testWidgets('renewal uses current $plan tariff, historic purchase remains in history',(t)async{
  final current=plan=='premium'?5000:3500;
  final historic={'amount_minor':70000,'currency':'KZT','period':'days','duration_days':30};
  await t.pumpWidget(MaterialApp(home:Scaffold(body:ExecutorAccess(choosing:false,customer:plan=='customer',grants:[],subscriptions:[{'id':'past-purchase','plan':plan,'status':'active','valid_until':'2099-01-01T00:00:00Z','price':historic}],config:{'plans':[{'code':plan,'amount_minor':current,'currency':'KZT','duration_days':30}]},onGo:(_,__){}))));
  await t.scrollUntilVisible(find.text('Цена продления сейчас'),200,scrollable:find.byType(Scrollable).first);expect(find.text('${current~/100} ₸ / 30 дней'),findsOneWidget);expect(find.textContaining('700 ₸'),findsNothing);
  await t.scrollUntilVisible(find.text('История доступа'),200,scrollable:find.byType(Scrollable).first);await t.ensureVisible(find.text('История доступа'));await t.pumpAndSettle();await t.tap(find.text('История доступа'));await t.pumpAndSettle();expect(find.textContaining('Цена при оформлении: 700 ₸'),findsOneWidget);expect(historic['amount_minor'],70000);await t.pumpWidget(const SizedBox());
 });
 testWidgets('renewal quote wins over catalog; an upgrade quote never labels renewal',(t)async{
  await t.pumpWidget(MaterialApp(home:Scaffold(body:ExecutorAccess(choosing:false,grants:[],subscriptions:[{'id':'old','plan':'premium','status':'active','valid_until':'2099-01-01T00:00:00Z','price':{'amount_minor':70000,'currency':'KZT'}}],config:{'plans':[{'code':'premium','amount_minor':5000,'currency':'KZT','duration_days':30}],'offers':[{'plan':'premium','offer_kind':'upgrade','amount_minor':500,'currency':'KZT'},{'plan':'premium','offer_kind':'renewal','amount_minor':4500,'currency':'KZT','period':'days','duration_days':30}]},onGo:(_,__){}))));
  await t.scrollUntilVisible(find.text('Цена продления сейчас'),200,scrollable:find.byType(Scrollable).first);expect(find.text('45 ₸ / 30 дней'),findsOneWidget);expect(find.textContaining('700 ₸'),findsNothing);await t.pumpWidget(const SizedBox());
 });
 testWidgets('missing current price cannot turn the old purchase into a future charge',(t)async{
  await t.pumpWidget(MaterialApp(home:Scaffold(body:ExecutorAccess(choosing:false,grants:[],subscriptions:[{'id':'old','plan':'standard','status':'active','valid_until':'2099-01-01T00:00:00Z','price':{'amount_minor':70000,'currency':'KZT'}}],config:{},onGo:(_,__){}))));await t.scrollUntilVisible(find.text('Цена продления сейчас'),200,scrollable:find.byType(Scrollable).first);expect(find.text('Уточняется в разделе доступа'),findsOneWidget);expect(find.textContaining('700 ₸'),findsNothing);await t.pumpWidget(const SizedBox());
 });
 testWidgets('server renewal presentation updates price without reusing purchase snapshot',(t)async{
  await t.pumpWidget(MaterialApp(home:Scaffold(body:ExecutorAccess(choosing:false,grants:[],subscriptions:[{'id':'old','plan':'standard','status':'active','valid_until':'2099-01-01T00:00:00Z','price':{'amount_minor':70000,'currency':'KZT'},'renewal_price':{'plan':'standard','amount_minor':3500,'currency':'KZT','period':'days','duration_days':30,'catalog_version':9}}],config:{},onGo:(_,__){}))));
  await t.scrollUntilVisible(find.text('Цена продления сейчас'),200,scrollable:find.byType(Scrollable).first);expect(find.text('35 ₸ / 30 дней'),findsOneWidget);expect(find.textContaining('700 ₸'),findsNothing);await t.pumpWidget(const SizedBox());
 });

}
