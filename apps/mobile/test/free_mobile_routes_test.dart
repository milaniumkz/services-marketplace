import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/testing.dart';
import 'package:services_marketplace/core/api.dart';
import 'package:services_marketplace/core/release_channel.dart';
import 'package:services_marketplace/main.dart';
import 'package:services_marketplace/screens/marketplace.dart';

import 'widget_test.dart' show MemoryVault, ok;

void main() {
  test('iOS basic neither advertises bank checkout nor loads grants', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    addTearDown(() => debugDefaultTargetPlatformOverride = null);
    final paths = <String>[];
    final api = JobaApi('https://isolated.example', vault: MemoryVault(),
        transport: MockClient((request) async {
      paths.add(request.url.path);
      expect(request.headers['X-Joba-Client'], 'ios-basic-v2');
      expect(request.headers['X-Joba-Payments'], isNull);
      return ok({'items': []});
    }));
    addTearDown(api.dispose);
    await api.request('/public/mobile-release', authenticated: false);
    for (final path in ['/me/entitlements', '/me/subscriptions', '/me/boosts']) {
      expect((await api.request(path))['items'], isEmpty);
    }
    expect(paths, hasLength(1));
  }, skip: !freeMobileRelease);

  testWidgets('free edition cannot construct purchase screens through restored routes',
      (tester) async {
    final requested = <String>[];
    final api = JobaApi('https://isolated.example', vault: MemoryVault(),
        transport: MockClient((request) async {
      requested.add(request.url.path);
      return ok({'items': []});
    }));
    for (final route in mobilePaidRoutes) {
      await tester.pumpWidget(JobaApp(key: UniqueKey(), api: api));
      await tester.pumpAndSettle();
      final dynamic state = tester.state(find.byType(Marketplace));
      requested.clear();
      state.route = route;
      await tester.pumpWidget(MaterialApp(home: state.screen() as Widget));
      await tester.pumpAndSettle();
      expect(find.text('Мобильное приложение бесплатно. Подписки и платное продвижение в этой версии не предлагаются.'), findsOneWidget, reason: route);
      expect(requested, isEmpty, reason: route);
      expect(tester.takeException(), isNull, reason: route);
    }
    await tester.pumpWidget(const SizedBox.shrink());
    api.dispose();
  }, skip: !freeMobileRelease);
}
