import 'dart:async';
import 'package:flutter/widgets.dart';
import 'package:flutter/foundation.dart';
import 'api.dart';

/// Declarative text only: never routes, widgets, scripts or payment decisions.
class ClientPresentation extends ChangeNotifier {
  final DateTime Function() _now;
  ClientPresentation({DateTime Function()? now}):_now=now??DateTime.now;
  Map<String,Map<String,String>> _labels={};
  String? _scope;
  DateTime? _next;
  Future<void>? _pending;
  bool _closed=false;
  int _epoch=0;
  String? label(String source,String locale)=>_labels[source]?[locale];
  Future<void> refresh(JobaApi api,String country){
    if(_closed)return Future.value();
    final scope='${api.base}:$country';
    if(_scope!=scope){_scope=scope;_epoch++;_next=null;_pending=null;final changed=_labels.isNotEmpty;_labels={};if(changed)notifyListeners();}
    if(_pending!=null)return _pending!;
    if(_next?.isAfter(_now())==true)return Future.value();
    final epoch=_epoch;
    late Future<void> pending;
    pending=()async{
      try{
        final value=await api.request('/public/client-presentation',authenticated:false,query:{'country':country}).timeout(const Duration(seconds:5));
        if(_closed||epoch!=_epoch)return;
        if(value is! Map||value['schema_version']!=1||value['country']!=country||value['labels'] is! Map)throw const FormatException();
        final labels=<String,Map<String,String>>{};
        if((value['labels'] as Map).length>100)throw const FormatException();
        for(final entry in (value['labels'] as Map).entries){
          if(entry.key is! String||entry.key.length>300||entry.value is! Map)throw const FormatException();
          final translations=<String,String>{};
          for(final translation in (entry.value as Map).entries){
            final text=translation.value;
            if(!['ru','kk','ky','be'].contains(translation.key)||text is! String||text.trim().isEmpty||text.length>300||RegExp(r'[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]').hasMatch(text))throw const FormatException();
            translations[translation.key as String]=text;
          }
          labels[entry.key as String]=translations;
        }
        final changed=labels.length!=_labels.length||labels.entries.any((entry)=>!mapEquals(entry.value,_labels[entry.key]));
        _labels=labels;_next=_now().add(const Duration(seconds:60));if(changed)notifyListeners();
      }catch(_){if(!_closed&&epoch==_epoch)_next=_now().add(const Duration(seconds:60));/* Keep the last valid copy or built-in labels. Never block navigation. */}
    }().whenComplete((){if(identical(_pending,pending))_pending=null;});
    _pending=pending;
    return pending;
  }
  @override
  void dispose(){_closed=true;_epoch++;super.dispose();}
}
class ClientPresentationScope extends InheritedNotifier<ClientPresentation>{
 const ClientPresentationScope({required ClientPresentation controller,required super.child,super.key}):super(notifier:controller);
}
