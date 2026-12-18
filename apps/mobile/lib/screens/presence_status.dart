import 'dart:async';
import 'package:flutter/material.dart';
import '../core/api.dart';
import '../core/l10n.dart';

/// Connection presence is separate from verification and historical activity.
class PresenceStatus extends StatefulWidget {
  const PresenceStatus(
      {super.key,
      required this.api,
      required this.userId,
      this.initial,
      this.compact = false});
  final JobaApi api;
  final String userId;
  final bool? initial;
  final bool compact;
  @override
  State<PresenceStatus> createState() => _PresenceStatusState();
}

class _PresenceStatusState extends State<PresenceStatus>
    with WidgetsBindingObserver {
  Timer? timer;
  bool? online;
  DateTime? lastSeen;
  bool pending = false, foreground = true;
  int generation = 0;
  @override
  void initState() {
    super.initState();
    online = widget.initial;
    WidgetsBinding.instance.addObserver(this);
    load();
    timer = Timer.periodic(const Duration(seconds: 10), (_) => load());
  }

  @override
  void didUpdateWidget(PresenceStatus old) {
    super.didUpdateWidget(old);
    if (old.userId != widget.userId || old.api != widget.api) {
      generation++;
      pending = false;
      online = widget.initial;
      lastSeen = null;
      load();
    }
  }

  Future<void> load() async {
    if (pending || !foreground || widget.userId.isEmpty) return;
    pending = true;
    final current = generation;
    try {
      final data = await widget.api.request('/users/${widget.userId}/presence');
      if (mounted && current == generation)
        setState(() {
          online = data['online'] is bool ? data['online'] : null;
          lastSeen = DateTime.tryParse(data['last_seen_at'] as String? ?? '');
        });
    } catch (_) {
      if (mounted && current == generation) setState(() => online = null);
    } finally {
      if (current == generation) pending = false;
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    foreground = state == AppLifecycleState.resumed;
    if (foreground) load();
  }

  @override
  void dispose() {
    generation++;
    timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final label = online == true
        ? localize(context,'Онлайн')
        : online == false
            ? lastSeenLabel(lastSeen, widget.api.clock.now,Localizations.localeOf(context).languageCode)
            : localize(context,'Статус уточняется');
    return Semantics(
        label: label,
        child: Tooltip(
            message: label,
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              Icon(Icons.circle,
                  size: 8,
                  color: online == true
                      ? const Color(0xFF21A566)
                      : online == false
                          ? const Color(0xFFCB5361)
                          : const Color(0xFF8A96A8)),
              if (!widget.compact) ...[
                const SizedBox(width: 5),
                ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 220),
                    child: Text(label,
                        softWrap: true,
                        style: const TextStyle(
                            fontSize: 11, color: Color(0xFF627187))))
              ]
            ])));
  }
}

String lastSeenLabel(DateTime? seen, DateTime now,[String locale='ru']) {
  String phrase(String ru,String kk,String be,String ky)=>{'kk':kk,'be':be,'ky':ky}[locale]??ru;
  if(seen==null)return phrase('Не в сети','Желіде емес','Не ў сетцы','Тармакта эмес');
  final age=now.toUtc().difference(seen.toUtc());
  if(locale!='ru'){
    if(age.inMinutes<1)return phrase('Был(а) в сети только что','Желіде жаңа ғана болды','Быў(-ла) у сетцы толькі што','Азыр эле онлайн болгон');
    if(age.inDays==1)return phrase('Был(а) в сети вчера','Кеше желіде болды','Быў(-ла) у сетцы ўчора','Кечээ онлайн болгон');
    final n=age.inHours<1?age.inMinutes:age.inHours<24?age.inHours:age.inDays;
    final unit=age.inHours<1?'minute':age.inHours<24?'hour':'day';
    final kk={'minute':'минут','hour':'сағат','day':'күн'}[unit],ky={'minute':'мүнөт','hour':'саат','day':'күн'}[unit];
    final endings=unit=='minute'?['хвіліну','хвіліны','хвілін']:unit=='hour'?['гадзіну','гадзіны','гадзін']:['дзень','дні','дзён'];
    final be=endings[n%100>=11&&n%100<=14?2:n%10==1?0:n%10>=2&&n%10<=4?1:2];
    return phrase('','Соңғы рет желіде: $n $kk бұрын','Быў(-ла) у сетцы $n $be таму','Акыркы жолу $n $ky мурун онлайн болгон');
  }
  final elapsed = now.toUtc().difference(seen.toUtc());
  if (elapsed.inMinutes < 1) return 'Был(а) в сети только что';
  String units(int n, String one, String few, String many) =>
      n % 100 >= 11 && n % 100 <= 14
          ? many
          : n % 10 == 1
              ? one
              : n % 10 >= 2 && n % 10 <= 4
                  ? few
                  : many;
  if (elapsed.inHours < 1) {
    final n = elapsed.inMinutes;
    return 'Был(а) в сети $n ${units(n, 'минуту', 'минуты', 'минут')} назад';
  }
  if (elapsed.inHours < 24) {
    final n = elapsed.inHours;
    return 'Был(а) в сети $n ${units(n, 'час', 'часа', 'часов')} назад';
  }
  if (elapsed.inDays == 1) return 'Был(а) в сети вчера';
  final n = elapsed.inDays;
  return 'Был(а) в сети $n ${units(n, 'день', 'дня', 'дней')} назад';
}
