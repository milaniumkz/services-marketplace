import 'dart:async';
import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:services_marketplace/core/api.dart';
void main(){
 http.Response response(dynamic data)=>http.Response(jsonEncode({'data':data}),200,headers:{'content-type':'application/json'});
 final active={'items':[{'role':'executor','capabilities':['publish_profile'],'valid_until':'2099-01-01T00:00:00Z'}]};
 test('navigation reads reuse fresh results; ordinary reads remain fresh and mutations invalidate',()async{
  var reads=0;final api=JobaApi('https://isolated.example',transport:MockClient((r)async{if(r.method=='GET')reads++;return response(r.url.path.endsWith('/entitlements')?active:{'revision':reads});}))..session={'access_token':'a','user':{'id':'one'}};addTearDown(api.dispose);
  await api.readFast('/me/entitlements');await api.readFast('/me/entitlements');expect(reads,1);
  await api.request('/me/activity',method:'POST',body:{'screen':'services'});await api.readFast('/me/entitlements');expect(reads,1);
  await api.request('/me/entitlements');expect(reads,2);
  await api.request('/me/contractor-profile',method:'PUT',body:{});await api.readFast('/me/entitlements');expect(reads,3);
  api.session={'access_token':'b','user':{'id':'two'}};await api.readFast('/me/entitlements');expect(reads,4);
 });
 test('denied access and failed reads are never sticky; expiry reloads',()async{
  var reads=0,enabled=false,fail=false;final api=JobaApi('https://isolated.example',transport:MockClient((r)async{reads++;if(fail)return http.Response('{}',503);return response(enabled?active:{'items':[]});}))..session={'access_token':'a','user':{'id':'one'}};addTearDown(api.dispose);
  await api.readFast('/me/entitlements');enabled=true;await api.readFast('/me/entitlements');expect(reads,2);
  api.clock.synchronize('2090-01-01T00:00:00Z');await api.readFast('/me/entitlements');expect(reads,3);
  api.invalidateFastReads();fail=true;await expectLater(api.readFast('/catalog/categories'),throwsA(isA<ApiException>()));fail=false;await api.readFast('/catalog/categories');expect(reads,5);
 });
 test('a read completed after a mutation cannot restore a stale navigation snapshot',()async{
  final pending=Completer<http.Response>();var reads=0;
  final api=JobaApi('https://isolated.example',transport:MockClient((r)async{if(r.method!='GET')return response({});reads++;if(reads==1)return pending.future;return response({'revision':2});}))..session={'access_token':'a','user':{'id':'one'}};addTearDown(api.dispose);
  final old=api.readFast('/me/contractor-profile');await Future<void>.delayed(Duration.zero);await api.request('/me/contractor-profile',method:'PUT',body:{});
  final fresh=await api.readFast('/me/contractor-profile');expect(fresh['revision'],2);pending.complete(response({'revision':1}));await old;expect((await api.readFast('/me/contractor-profile'))['revision'],2);expect(reads,2);
 });
 test('access snapshots expire with the grant so queued renewals are checked immediately',()async{
  var reads=0;final api=JobaApi('https://isolated.example',transport:MockClient((r)async{reads++;return response({'items':[{'role':'executor','capabilities':['publish_profile'],'valid_until':reads==1?'2080-01-01T00:00:02Z':'2099-01-01T00:00:00Z'}]});}))..session={'access_token':'a','user':{'id':'one'}};addTearDown(api.dispose);
  api.clock.synchronize('2080-01-01T00:00:00Z');await api.readFast('/me/entitlements');api.clock.synchronize('2080-01-01T00:00:03Z');await api.readFast('/me/entitlements');expect(reads,2);
 });

}
