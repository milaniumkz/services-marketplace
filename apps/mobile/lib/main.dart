import 'core/client_presentation.dart';
import 'core/native_diagnostics.dart';
import 'dart:ui';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_crashlytics/firebase_crashlytics.dart';
import 'package:flutter/foundation.dart';
import 'core/push_notifications.dart';
import 'screens/web_push_permission_prompt.dart';
import 'core/navigation_shell.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'core/api.dart';
import 'core/regions.dart';
import 'core/theme.dart';
import 'screens/marketplace.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  PaintingBinding.instance.imageCache.maximumSizeBytes=48*1024*1024;
  PaintingBinding.instance.imageCache.maximumSize=60;
  if(!kIsWeb&&(defaultTargetPlatform==TargetPlatform.android||defaultTargetPlatform==TargetPlatform.iOS)){
    await NativeDiagnostics.initialize(collect:kReleaseMode);
    FlutterError.onError=(details){FlutterError.presentError(details);NativeDiagnostics.record(details.exception,details.stack,kind:'flutter',fatal:false);};
    PlatformDispatcher.instance.onError=(error,stack){NativeDiagnostics.record(error,stack,kind:'unhandled_dart');return true;};
    try{
      await Firebase.initializeApp();
      await FirebaseCrashlytics.instance.setCrashlyticsCollectionEnabled(kReleaseMode);
      NativeDiagnostics.firebaseReady=kReleaseMode;
      NativeDiagnostics.installNativeHandler();
    }catch(_){/* Diagnostics initialization must never prevent startup. */}
  }
  runApp(const JobaApp());
}

class JobaApp extends StatefulWidget {
  final JobaApi? api;
  final RegionGateway? regions;
  final DevicePreferences? preferences;
  const JobaApp({this.api, this.regions, this.preferences, super.key});
  @override
  State<JobaApp> createState() => _JobaAppState();
}

class _JobaAppState extends State<JobaApp> {
  String locale = 'ru';
  final presentation=ClientPresentation();
  final navigation = ValueNotifier<NavigationState?>(null);
  @override
  void dispose() {
    navigation.dispose();
    presentation.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
      locale: Locale(locale),
      supportedLocales: const [
        Locale('ru'),
        Locale('kk'),
        Locale('ky'),
        Locale('be')
      ],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      title: 'JOBA',
      debugShowCheckedModeBanner: false,
      theme: jobaTheme(),
      builder: (context, child) => ClientPresentationScope(controller:presentation,child:ValueListenableBuilder<NavigationState?>(
          valueListenable: navigation,
          builder: (context, value, _) => NavigationFrame(
              navigation: value,
              child: Stack(fit: StackFit.expand, children: [
                child!,
                if (kIsWeb && value != null)
                  WebPushPermissionPrompt(controller: JobaPush.instance)
              ])))),
      home: Marketplace(
          presentation:presentation,
          onNavigationChanged: (value) {
            if (mounted &&
                !(value?.sameAs(navigation.value) ?? navigation.value == null))
              navigation.value = value;
          },
          api: widget.api,
          regions: widget.regions,
          preferences: widget.preferences,
          onLocaleChanged: (value) {
            if (locale != value) setState(() => locale = value);
          }));
}
