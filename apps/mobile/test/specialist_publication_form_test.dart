import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:services_marketplace/core/widgets.dart';
import 'package:services_marketplace/core/design_widgets.dart';
void main(){
 testWidgets('incomplete specialist form saves draft without validation; complete form publishes',(t)async{
 Map<String,String>? draft,published;
 await t.pumpWidget(MaterialApp(home:Scaffold(body:ActionForm(fields:const [InputSpec('title','Название'),InputSpec('description','Описание')],button:'Опубликовать',submit:(v)async{published=v;},saveDraft:(v)async{draft=v;}))));
 expect(find.text('Сохранить черновик'),findsOneWidget);
 await t.enterText(find.byType(TextFormField).first,'Начало анкеты');await t.tap(find.text('Сохранить черновик'));await t.pumpAndSettle();expect(draft?['title'],'Начало анкеты');expect(published,isNull);
 await t.enterText(find.byType(TextFormField).last,'Полное описание');await t.pump();expect(find.text('Сохранить черновик'),findsNothing);
 await t.tap(find.text('Опубликовать'));await t.pumpAndSettle();expect(published?['description'],'Полное описание');
 });
 testWidgets('specialist services are a visible bottom navigation destination',(t)async{String? route;await t.pumpWidget(MaterialApp(home:Scaffold(bottomNavigationBar:JobaNavigation(route:'services',executor:true,onSelect:(v)=>route=v))));await t.tap(find.text('Мои услуги'));expect(route,'services');expect(t.takeException(),isNull);});
}
