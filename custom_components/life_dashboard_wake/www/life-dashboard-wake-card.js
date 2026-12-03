// Wake for Home Assistant dashboards: the coming week of a Life Dashboard Wake alarm, with
// the light of each morning on one timeline, and the controls to change a day.
// A single ES module with no dependencies and no build step. The pure data functions are
// exported so card/test/data.test.mjs can run them under Node.

export const VERSION = "0.1.0";

const TAG = "life-dashboard-wake-card";
export const DOMAIN = "life_dashboard_wake";
const MIN = 60000;
const DAY_MINUTES = 1440;
export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
export const STATUSES = ["off", "scheduled", "ramping", "snoozed", "holding", "vacation"];
// What the alarm does when the integration does not say: five steps in eight minutes, then
// forty minutes of light.
export const DEFAULT_RAMP = Object.freeze({
  minutes: 8,
  lead: 0,
  hold: 40,
  steps: Object.freeze([
    { brightness: 5, kelvin: 2200 },
    { brightness: 15, kelvin: 2200 },
    { brightness: 30, kelvin: 2500 },
    { brightness: 50, kelvin: 2800 },
    { brightness: 70, kelvin: 3000 },
  ]),
});
// A light that stays on has no end; this much of it is drawn after the ramp.
const OPEN_TAIL = 30;
// The steps a day can move by in the panel, in minutes.
export const SHIFTS = [-60, -30, 30, 60];

const STRINGS = {
  en: {
    title: "Wake",
    statusOff: "Alarm is off",
    statusScheduled: "Alarm is on",
    statusRamping: "Lights are coming on",
    statusHolding: "Lights are on",
    statusSnoozed: "Snoozed until {time}",
    statusVacation: "Vacation through {date}",
    untilLight: "until the lights come on",
    noAlarm: "No alarm planned",
    noAlarmBody: "Turn on a day to be woken.",
    offBody: "Nothing goes off while the alarm is off.",
    stepOf: "Step {n} of {total}",
    offAt: "off at {time}",
    backAt: "back on at {time}",
    snooze: "Snooze",
    stop: "Turn off",
    away: "Nobody is home right now, so the alarm would not go off.",
    mainSwitch: "Alarm",
    dayOff: "Off",
    skipped: "Skipped",
    vacation: "Vacation",
    vacationThrough: "Vacation through {date}",
    once: "One-off",
    earlier: "{duration} earlier",
    later: "{duration} later",
    rowOn: "{date}: alarm at {time}",
    rowChanged: "{date}: alarm at {time}, {change}, only this date",
    rowOnce: "{date}: alarm at {time}, only this date",
    rowSkipped: "{date}: skipped",
    rowOff: "{date}: no alarm",
    rowVacation: "{date}: vacation",
    every: "Every {weekday}",
    wakeTime: "Wake time",
    on: "On",
    only: "Only {date}",
    asScheduled: "As scheduled",
    skip: "Skip",
    reset: "Back to schedule",
    close: "Close",
    vacationSet: "Vacation",
    vacationFrom: "From",
    vacationTo: "Through",
    save: "Save",
    vacationEnd: "End vacation",
    vacationNote: "No alarm during the vacation, through {date}.",
    startNow: "Start now",
    legendRamp: "Brightening, {duration}",
    legendHold: "Stays on, {duration}",
    legendNow: "Now",
    week: "The next seven days",
    pickTitle: "Choose your alarm",
    pickBody: "Pick the Life Dashboard Wake device in the card settings.",
    missingTitle: "Alarm not found",
    missingBody: "The entities of this alarm do not exist. Check the device in the card settings.",
    edDevice: "Alarm",
    edEntity: "Or its status sensor",
    edTitle: "Title (optional)",
  },
  nl: {
    title: "Wakker worden",
    statusOff: "Wekker staat uit",
    statusScheduled: "Wekker staat aan",
    statusRamping: "Het licht gaat aan",
    statusHolding: "Het licht is aan",
    statusSnoozed: "Snooze tot {time}",
    statusVacation: "Vakantie tot en met {date}",
    untilLight: "tot het licht aangaat",
    noAlarm: "Geen wekker gepland",
    noAlarmBody: "Zet een dag aan om gewekt te worden.",
    offBody: "Er gaat niets af zolang de wekker uit staat.",
    stepOf: "Stap {n} van {total}",
    offAt: "uit om {time}",
    backAt: "weer aan om {time}",
    snooze: "Snooze",
    stop: "Uit",
    away: "Er is nu niemand thuis, dus de wekker zou niet afgaan.",
    mainSwitch: "Wekker",
    dayOff: "Uit",
    skipped: "Overgeslagen",
    vacation: "Vakantie",
    vacationThrough: "Vakantie t/m {date}",
    once: "Eenmalig",
    earlier: "{duration} eerder",
    later: "{duration} later",
    rowOn: "{date}: wekker om {time}",
    rowChanged: "{date}: wekker om {time}, {change}, alleen deze datum",
    rowOnce: "{date}: wekker om {time}, alleen deze datum",
    rowSkipped: "{date}: overgeslagen",
    rowOff: "{date}: geen wekker",
    rowVacation: "{date}: vakantie",
    every: "Elke {weekday}",
    wakeTime: "Wektijd",
    on: "Aan",
    only: "Alleen {date}",
    asScheduled: "Volgens schema",
    skip: "Overslaan",
    reset: "Terug naar schema",
    close: "Sluiten",
    vacationSet: "Vakantie",
    vacationFrom: "Van",
    vacationTo: "Tot en met",
    save: "Opslaan",
    vacationEnd: "Vakantie beëindigen",
    vacationNote: "Geen wekker tijdens de vakantie, tot en met {date}.",
    startNow: "Nu starten",
    legendRamp: "Opbouw, {duration}",
    legendHold: "Blijft aan, {duration}",
    legendNow: "Nu",
    week: "De komende zeven dagen",
    pickTitle: "Kies je wekker",
    pickBody: "Kies het apparaat van Life Dashboard Wake in de instellingen van de kaart.",
    missingTitle: "Wekker niet gevonden",
    missingBody: "De entiteiten van deze wekker bestaan niet. Controleer het apparaat in de instellingen van de kaart.",
    edDevice: "Wekker",
    edEntity: "Of de statussensor",
    edTitle: "Titel (optioneel)",
  },
  de: {
    title: "Aufwachen",
    statusOff: "Wecker ist aus",
    statusScheduled: "Wecker ist an",
    statusRamping: "Das Licht geht an",
    statusHolding: "Das Licht ist an",
    statusSnoozed: "Schlummern bis {time}",
    statusVacation: "Urlaub bis einschließlich {date}",
    untilLight: "bis das Licht angeht",
    noAlarm: "Kein Wecker geplant",
    noAlarmBody: "Schalte einen Tag ein, um geweckt zu werden.",
    offBody: "Solange der Wecker aus ist, geht nichts los.",
    stepOf: "Stufe {n} von {total}",
    offAt: "aus um {time}",
    backAt: "wieder an um {time}",
    snooze: "Schlummern",
    stop: "Aus",
    away: "Gerade ist niemand zu Hause, der Wecker würde also nicht losgehen.",
    mainSwitch: "Wecker",
    dayOff: "Aus",
    skipped: "Übersprungen",
    vacation: "Urlaub",
    vacationThrough: "Urlaub bis einschl. {date}",
    once: "Einmalig",
    earlier: "{duration} früher",
    later: "{duration} später",
    rowOn: "{date}: Wecker um {time}",
    rowChanged: "{date}: Wecker um {time}, {change}, nur an diesem Datum",
    rowOnce: "{date}: Wecker um {time}, nur an diesem Datum",
    rowSkipped: "{date}: übersprungen",
    rowOff: "{date}: kein Wecker",
    rowVacation: "{date}: Urlaub",
    every: "Jeden {weekday}",
    wakeTime: "Weckzeit",
    on: "An",
    only: "Nur {date}",
    asScheduled: "Nach Plan",
    skip: "Überspringen",
    reset: "Zurück zum Plan",
    close: "Schließen",
    vacationSet: "Urlaub",
    vacationFrom: "Von",
    vacationTo: "Bis einschließlich",
    save: "Speichern",
    vacationEnd: "Urlaub beenden",
    vacationNote: "Kein Wecker im Urlaub, bis einschließlich {date}.",
    startNow: "Jetzt starten",
    legendRamp: "Aufhellen, {duration}",
    legendHold: "Bleibt an, {duration}",
    legendNow: "Jetzt",
    week: "Die nächsten sieben Tage",
    pickTitle: "Wecker wählen",
    pickBody: "Wähle in den Karteneinstellungen das Gerät von Life Dashboard Wake.",
    missingTitle: "Wecker nicht gefunden",
    missingBody: "Die Entitäten dieses Weckers gibt es nicht. Prüfe das Gerät in den Karteneinstellungen.",
    edDevice: "Wecker",
    edEntity: "Oder der Statussensor",
    edTitle: "Titel (optional)",
  },
  es: {
    title: "Despertar",
    statusOff: "La alarma está apagada",
    statusScheduled: "La alarma está activada",
    statusRamping: "La luz se está encendiendo",
    statusHolding: "La luz está encendida",
    statusSnoozed: "Pospuesta hasta las {time}",
    statusVacation: "Vacaciones hasta el {date} incluido",
    untilLight: "hasta que se encienda la luz",
    noAlarm: "Ninguna alarma prevista",
    noAlarmBody: "Activa un día para que te despierte.",
    offBody: "No se activa nada mientras la alarma esté apagada.",
    stepOf: "Paso {n} de {total}",
    offAt: "se apaga a las {time}",
    backAt: "vuelve a las {time}",
    snooze: "Posponer",
    stop: "Apagar",
    away: "Ahora no hay nadie en casa, así que la alarma no se activaría.",
    mainSwitch: "Alarma",
    dayOff: "Apagada",
    skipped: "Omitida",
    vacation: "Vacaciones",
    vacationThrough: "Vacaciones hasta el {date}",
    once: "Puntual",
    earlier: "{duration} antes",
    later: "{duration} después",
    rowOn: "{date}: alarma a las {time}",
    rowChanged: "{date}: alarma a las {time}, {change}, solo esta fecha",
    rowOnce: "{date}: alarma a las {time}, solo esta fecha",
    rowSkipped: "{date}: omitida",
    rowOff: "{date}: sin alarma",
    rowVacation: "{date}: vacaciones",
    every: "Cada {weekday}",
    wakeTime: "Hora de despertar",
    on: "Activada",
    only: "Solo el {date}",
    asScheduled: "Según el horario",
    skip: "Omitir",
    reset: "Volver al horario",
    close: "Cerrar",
    vacationSet: "Vacaciones",
    vacationFrom: "Desde",
    vacationTo: "Hasta (incluido)",
    save: "Guardar",
    vacationEnd: "Terminar las vacaciones",
    vacationNote: "Sin alarma durante las vacaciones, hasta el {date} incluido.",
    startNow: "Empezar ahora",
    legendRamp: "Aumento de luz, {duration}",
    legendHold: "Sigue encendida, {duration}",
    legendNow: "Ahora",
    week: "Los próximos siete días",
    pickTitle: "Elige tu alarma",
    pickBody: "Elige el dispositivo de Life Dashboard Wake en los ajustes de la tarjeta.",
    missingTitle: "Alarma no encontrada",
    missingBody: "Las entidades de esta alarma no existen. Revisa el dispositivo en los ajustes de la tarjeta.",
    edDevice: "Alarma",
    edEntity: "O su sensor de estado",
    edTitle: "Título (opcional)",
  },
  fr: {
    title: "Réveil",
    statusOff: "Le réveil est désactivé",
    statusScheduled: "Le réveil est activé",
    statusRamping: "La lumière s'allume",
    statusHolding: "La lumière est allumée",
    statusSnoozed: "Répétition jusqu'à {time}",
    statusVacation: "Vacances jusqu'au {date} inclus",
    untilLight: "avant que la lumière s'allume",
    noAlarm: "Aucun réveil prévu",
    noAlarmBody: "Activez un jour pour être réveillé.",
    offBody: "Rien ne se déclenche tant que le réveil est désactivé.",
    stepOf: "Étape {n} sur {total}",
    offAt: "extinction à {time}",
    backAt: "de retour à {time}",
    snooze: "Répéter",
    stop: "Éteindre",
    away: "Personne n'est à la maison pour l'instant, le réveil ne se déclencherait donc pas.",
    mainSwitch: "Réveil",
    dayOff: "Désactivé",
    skipped: "Ignoré",
    vacation: "Vacances",
    vacationThrough: "Vacances jusqu'au {date}",
    once: "Ponctuel",
    earlier: "{duration} plus tôt",
    later: "{duration} plus tard",
    rowOn: "{date} : réveil à {time}",
    rowChanged: "{date} : réveil à {time}, {change}, seulement à cette date",
    rowOnce: "{date} : réveil à {time}, seulement à cette date",
    rowSkipped: "{date} : ignoré",
    rowOff: "{date} : pas de réveil",
    rowVacation: "{date} : vacances",
    every: "Chaque {weekday}",
    wakeTime: "Heure du réveil",
    on: "Activé",
    only: "Seulement le {date}",
    asScheduled: "Comme prévu",
    skip: "Ignorer",
    reset: "Revenir à l'horaire",
    close: "Fermer",
    vacationSet: "Vacances",
    vacationFrom: "Du",
    vacationTo: "Au (inclus)",
    save: "Enregistrer",
    vacationEnd: "Terminer les vacances",
    vacationNote: "Pas de réveil pendant les vacances, jusqu'au {date} inclus.",
    startNow: "Démarrer maintenant",
    legendRamp: "Montée de la lumière, {duration}",
    legendHold: "Reste allumée, {duration}",
    legendNow: "Maintenant",
    week: "Les sept prochains jours",
    pickTitle: "Choisissez votre réveil",
    pickBody: "Choisissez l'appareil Life Dashboard Wake dans les réglages de la carte.",
    missingTitle: "Réveil introuvable",
    missingBody: "Les entités de ce réveil n'existent pas. Vérifiez l'appareil dans les réglages de la carte.",
    edDevice: "Réveil",
    edEntity: "Ou son capteur d'état",
    edTitle: "Titre (facultatif)",
  },
  it: {
    title: "Risveglio",
    statusOff: "La sveglia è spenta",
    statusScheduled: "La sveglia è attiva",
    statusRamping: "La luce si sta accendendo",
    statusHolding: "La luce è accesa",
    statusSnoozed: "Posticipata fino alle {time}",
    statusVacation: "Vacanza fino al {date} compreso",
    untilLight: "all'accensione della luce",
    noAlarm: "Nessuna sveglia in programma",
    noAlarmBody: "Attiva un giorno per essere svegliato.",
    offBody: "Non parte nulla finché la sveglia è spenta.",
    stepOf: "Passo {n} di {total}",
    offAt: "si spegne alle {time}",
    backAt: "riparte alle {time}",
    snooze: "Posticipa",
    stop: "Spegni",
    away: "Ora non c'è nessuno in casa, quindi la sveglia non partirebbe.",
    mainSwitch: "Sveglia",
    dayOff: "Spenta",
    skipped: "Saltata",
    vacation: "Vacanza",
    vacationThrough: "Vacanza fino al {date}",
    once: "Una tantum",
    earlier: "{duration} prima",
    later: "{duration} dopo",
    rowOn: "{date}: sveglia alle {time}",
    rowChanged: "{date}: sveglia alle {time}, {change}, solo in questa data",
    rowOnce: "{date}: sveglia alle {time}, solo in questa data",
    rowSkipped: "{date}: saltata",
    rowOff: "{date}: nessuna sveglia",
    rowVacation: "{date}: vacanza",
    every: "Ogni {weekday}",
    wakeTime: "Ora della sveglia",
    on: "Attiva",
    only: "Solo {date}",
    asScheduled: "Come da programma",
    skip: "Salta",
    reset: "Torna al programma",
    close: "Chiudi",
    vacationSet: "Vacanza",
    vacationFrom: "Dal",
    vacationTo: "Al (compreso)",
    save: "Salva",
    vacationEnd: "Termina la vacanza",
    vacationNote: "Nessuna sveglia durante la vacanza, fino al {date} compreso.",
    startNow: "Avvia ora",
    legendRamp: "Luce in aumento, {duration}",
    legendHold: "Resta accesa, {duration}",
    legendNow: "Adesso",
    week: "I prossimi sette giorni",
    pickTitle: "Scegli la sveglia",
    pickBody: "Scegli il dispositivo di Life Dashboard Wake nelle impostazioni della scheda.",
    missingTitle: "Sveglia non trovata",
    missingBody: "Le entità di questa sveglia non esistono. Controlla il dispositivo nelle impostazioni della scheda.",
    edDevice: "Sveglia",
    edEntity: "Oppure il sensore di stato",
    edTitle: "Titolo (facoltativo)",
  },
  pt: {
    title: "Despertar",
    statusOff: "O alarme está desligado",
    statusScheduled: "O alarme está ligado",
    statusRamping: "A luz está a acender",
    statusHolding: "A luz está acesa",
    statusSnoozed: "Adiado até às {time}",
    statusVacation: "Férias até {date}, inclusive",
    untilLight: "até a luz acender",
    noAlarm: "Nenhum alarme previsto",
    noAlarmBody: "Ligue um dia para ser acordado.",
    offBody: "Nada dispara enquanto o alarme estiver desligado.",
    stepOf: "Passo {n} de {total}",
    offAt: "desliga às {time}",
    backAt: "volta às {time}",
    snooze: "Adiar",
    stop: "Desligar",
    away: "Agora não está ninguém em casa, por isso o alarme não dispararia.",
    mainSwitch: "Alarme",
    dayOff: "Desligado",
    skipped: "Ignorado",
    vacation: "Férias",
    vacationThrough: "Férias até {date}",
    once: "Pontual",
    earlier: "{duration} mais cedo",
    later: "{duration} mais tarde",
    rowOn: "{date}: alarme às {time}",
    rowChanged: "{date}: alarme às {time}, {change}, só nesta data",
    rowOnce: "{date}: alarme às {time}, só nesta data",
    rowSkipped: "{date}: ignorado",
    rowOff: "{date}: sem alarme",
    rowVacation: "{date}: férias",
    every: "Cada {weekday}",
    wakeTime: "Hora de despertar",
    on: "Ligado",
    only: "Só {date}",
    asScheduled: "Conforme o horário",
    skip: "Ignorar",
    reset: "Voltar ao horário",
    close: "Fechar",
    vacationSet: "Férias",
    vacationFrom: "De",
    vacationTo: "Até (inclusive)",
    save: "Guardar",
    vacationEnd: "Terminar as férias",
    vacationNote: "Sem alarme durante as férias, até {date}, inclusive.",
    startNow: "Iniciar agora",
    legendRamp: "Luz a aumentar, {duration}",
    legendHold: "Fica acesa, {duration}",
    legendNow: "Agora",
    week: "Os próximos sete dias",
    pickTitle: "Escolha o alarme",
    pickBody: "Escolha o dispositivo do Life Dashboard Wake nas definições do cartão.",
    missingTitle: "Alarme não encontrado",
    missingBody: "As entidades deste alarme não existem. Verifique o dispositivo nas definições do cartão.",
    edDevice: "Alarme",
    edEntity: "Ou o sensor de estado",
    edTitle: "Título (opcional)",
  },
  ja: {
    title: "目覚まし",
    statusOff: "アラームはオフ",
    statusScheduled: "アラームはオン",
    statusRamping: "ライトを徐々に点灯中",
    statusHolding: "ライトが点いています",
    statusSnoozed: "{time}までスヌーズ",
    statusVacation: "{date}まで休暇",
    untilLight: "ライトが点くまで",
    noAlarm: "予定されたアラームなし",
    noAlarmBody: "起こしてほしい曜日をオンにしてください。",
    offBody: "アラームがオフの間は何も作動しません。",
    stepOf: "ステップ {n}/{total}",
    offAt: "{time}に消灯",
    backAt: "{time}に再開",
    snooze: "スヌーズ",
    stop: "オフ",
    away: "今は誰も家にいないため、アラームは作動しません。",
    mainSwitch: "アラーム",
    dayOff: "オフ",
    skipped: "スキップ",
    vacation: "休暇",
    vacationThrough: "{date}まで休暇",
    once: "1回のみ",
    earlier: "{duration}早く",
    later: "{duration}遅く",
    rowOn: "{date}: {time}にアラーム",
    rowChanged: "{date}: {time}にアラーム、{change}、この日のみ",
    rowOnce: "{date}: {time}にアラーム、この日のみ",
    rowSkipped: "{date}: スキップ",
    rowOff: "{date}: アラームなし",
    rowVacation: "{date}: 休暇",
    every: "毎週{weekday}",
    wakeTime: "起床時刻",
    on: "オン",
    only: "{date}のみ",
    asScheduled: "スケジュールどおり",
    skip: "スキップ",
    reset: "スケジュールに戻す",
    close: "閉じる",
    vacationSet: "休暇",
    vacationFrom: "開始日",
    vacationTo: "終了日(この日を含む)",
    save: "保存",
    vacationEnd: "休暇を終了",
    vacationNote: "休暇中はアラームなし({date}まで)。",
    startNow: "今すぐ開始",
    legendRamp: "徐々に点灯、{duration}",
    legendHold: "点灯を維持、{duration}",
    legendNow: "現在",
    week: "これからの7日間",
    pickTitle: "アラームを選択",
    pickBody: "カードの設定でLife Dashboard Wakeのデバイスを選んでください。",
    missingTitle: "アラームが見つかりません",
    missingBody: "このアラームのエンティティが存在しません。カードの設定でデバイスを確認してください。",
    edDevice: "アラーム",
    edEntity: "またはステータスセンサー",
    edTitle: "タイトル(任意)",
  },
  zh: {
    title: "唤醒",
    statusOff: "闹钟已关闭",
    statusScheduled: "闹钟已开启",
    statusRamping: "灯光正在亮起",
    statusHolding: "灯光已亮",
    statusSnoozed: "贪睡至{time}",
    statusVacation: "休假至{date}(含当天)",
    untilLight: "距离灯光亮起",
    noAlarm: "没有计划的闹钟",
    noAlarmBody: "开启某一天即可被唤醒。",
    offBody: "闹钟关闭期间不会触发。",
    stepOf: "第{n}步,共{total}步",
    offAt: "{time}关灯",
    backAt: "{time}再次亮起",
    snooze: "贪睡",
    stop: "关闭",
    away: "现在家里没有人,所以闹钟不会触发。",
    mainSwitch: "闹钟",
    dayOff: "关闭",
    skipped: "已跳过",
    vacation: "休假",
    vacationThrough: "休假至{date}",
    once: "仅一次",
    earlier: "提前{duration}",
    later: "推迟{duration}",
    rowOn: "{date}:{time}闹钟",
    rowChanged: "{date}:{time}闹钟,{change},仅此日期",
    rowOnce: "{date}:{time}闹钟,仅此日期",
    rowSkipped: "{date}:已跳过",
    rowOff: "{date}:无闹钟",
    rowVacation: "{date}:休假",
    every: "每{weekday}",
    wakeTime: "唤醒时间",
    on: "开启",
    only: "仅{date}",
    asScheduled: "按计划",
    skip: "跳过",
    reset: "恢复计划",
    close: "关闭",
    vacationSet: "休假",
    vacationFrom: "开始日期",
    vacationTo: "结束日期(含当天)",
    save: "保存",
    vacationEnd: "结束休假",
    vacationNote: "休假期间没有闹钟,至{date}(含当天)。",
    startNow: "立即开始",
    legendRamp: "逐渐变亮,{duration}",
    legendHold: "保持亮起,{duration}",
    legendNow: "现在",
    week: "接下来的七天",
    pickTitle: "选择闹钟",
    pickBody: "在卡片设置中选择 Life Dashboard Wake 设备。",
    missingTitle: "未找到闹钟",
    missingBody: "此闹钟的实体不存在。请在卡片设置中检查设备。",
    edDevice: "闹钟",
    edEntity: "或其状态传感器",
    edTitle: "标题(可选)",
  },
  hi: {
    title: "जागना",
    statusOff: "अलार्म बंद है",
    statusScheduled: "अलार्म चालू है",
    statusRamping: "रोशनी धीरे-धीरे बढ़ रही है",
    statusHolding: "रोशनी चालू है",
    statusSnoozed: "{time} तक स्नूज़",
    statusVacation: "{date} तक छुट्टी",
    untilLight: "रोशनी जलने तक",
    noAlarm: "कोई अलार्म तय नहीं",
    noAlarmBody: "जगाए जाने के लिए कोई दिन चालू करें।",
    offBody: "अलार्म बंद रहने तक कुछ नहीं चलेगा।",
    stepOf: "चरण {n} / {total}",
    offAt: "{time} पर बंद",
    backAt: "{time} पर फिर चालू",
    snooze: "स्नूज़",
    stop: "बंद करें",
    away: "अभी घर पर कोई नहीं है, इसलिए अलार्म नहीं चलेगा।",
    mainSwitch: "अलार्म",
    dayOff: "बंद",
    skipped: "छोड़ा गया",
    vacation: "छुट्टी",
    vacationThrough: "{date} तक छुट्टी",
    once: "एक बार",
    earlier: "{duration} पहले",
    later: "{duration} बाद",
    rowOn: "{date}: {time} पर अलार्म",
    rowChanged: "{date}: {time} पर अलार्म, {change}, सिर्फ़ इस तारीख़ को",
    rowOnce: "{date}: {time} पर अलार्म, सिर्फ़ इस तारीख़ को",
    rowSkipped: "{date}: छोड़ा गया",
    rowOff: "{date}: कोई अलार्म नहीं",
    rowVacation: "{date}: छुट्टी",
    every: "हर {weekday}",
    wakeTime: "जागने का समय",
    on: "चालू",
    only: "सिर्फ़ {date}",
    asScheduled: "तय समय के अनुसार",
    skip: "छोड़ें",
    reset: "तय समय पर वापस",
    close: "बंद करें",
    vacationSet: "छुट्टी",
    vacationFrom: "से",
    vacationTo: "तक (यह दिन शामिल)",
    save: "सहेजें",
    vacationEnd: "छुट्टी खत्म करें",
    vacationNote: "छुट्टी के दौरान कोई अलार्म नहीं, {date} तक।",
    startNow: "अभी शुरू करें",
    legendRamp: "रोशनी बढ़ती है, {duration}",
    legendHold: "जलती रहती है, {duration}",
    legendNow: "अभी",
    week: "अगले सात दिन",
    pickTitle: "अपना अलार्म चुनें",
    pickBody: "कार्ड की सेटिंग में Life Dashboard Wake का डिवाइस चुनें।",
    missingTitle: "अलार्म नहीं मिला",
    missingBody: "इस अलार्म की एंटिटी मौजूद नहीं हैं। कार्ड की सेटिंग में डिवाइस जाँचें।",
    edDevice: "अलार्म",
    edEntity: "या उसका स्टेटस सेंसर",
    edTitle: "शीर्षक (वैकल्पिक)",
  },
  ar: {
    title: "الاستيقاظ",
    statusOff: "المنبّه متوقف",
    statusScheduled: "المنبّه مفعّل",
    statusRamping: "الضوء يزداد تدريجيًا",
    statusHolding: "الضوء مضاء",
    statusSnoozed: "غفوة حتى {time}",
    statusVacation: "إجازة حتى نهاية {date}",
    untilLight: "حتى يضيء الضوء",
    noAlarm: "لا يوجد منبّه مجدول",
    noAlarmBody: "فعّل يومًا ليتم إيقاظك.",
    offBody: "لن يعمل شيء ما دام المنبّه متوقفًا.",
    stepOf: "الخطوة {n} من {total}",
    offAt: "ينطفئ في {time}",
    backAt: "يعود في {time}",
    snooze: "غفوة",
    stop: "إيقاف",
    away: "لا أحد في المنزل الآن، لذلك لن يعمل المنبّه.",
    mainSwitch: "المنبّه",
    dayOff: "متوقف",
    skipped: "تم التخطي",
    vacation: "إجازة",
    vacationThrough: "إجازة حتى {date}",
    once: "مرة واحدة",
    earlier: "أبكر بـ {duration}",
    later: "متأخر بـ {duration}",
    rowOn: "{date}: المنبّه في {time}",
    rowChanged: "{date}: المنبّه في {time}، {change}، لهذا التاريخ فقط",
    rowOnce: "{date}: المنبّه في {time}، لهذا التاريخ فقط",
    rowSkipped: "{date}: تم التخطي",
    rowOff: "{date}: لا يوجد منبّه",
    rowVacation: "{date}: إجازة",
    every: "أيام {weekday}",
    wakeTime: "وقت الاستيقاظ",
    on: "مفعّل",
    only: "{date} فقط",
    asScheduled: "حسب الجدول",
    skip: "تخطي",
    reset: "العودة إلى الجدول",
    close: "إغلاق",
    vacationSet: "إجازة",
    vacationFrom: "من",
    vacationTo: "حتى نهاية يوم",
    save: "حفظ",
    vacationEnd: "إنهاء الإجازة",
    vacationNote: "لا منبّه خلال الإجازة، حتى نهاية {date}.",
    startNow: "ابدأ الآن",
    legendRamp: "ازدياد الضوء، {duration}",
    legendHold: "يبقى مضاءً، {duration}",
    legendNow: "الآن",
    week: "الأيام السبعة القادمة",
    pickTitle: "اختر المنبّه",
    pickBody: "اختر جهاز Life Dashboard Wake في إعدادات البطاقة.",
    missingTitle: "المنبّه غير موجود",
    missingBody: "كيانات هذا المنبّه غير موجودة. تحقق من الجهاز في إعدادات البطاقة.",
    edDevice: "المنبّه",
    edEntity: "أو مستشعر الحالة",
    edTitle: "العنوان (اختياري)",
  },
};

export function missingStrings() {
  const keys = Object.keys(STRINGS.en);
  return Object.entries(STRINGS).flatMap(([language, table]) =>
    keys.filter((key) => typeof table[key] !== "string").map((key) => [language, key]));
}

export function translate(language, key, values = {}) {
  const base = String(language || "en").split("-")[0].toLowerCase();
  const template = STRINGS[base]?.[key] ?? STRINGS.en[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ""));
}

// ---------------------------------------------------------------- time

/** An ISO 8601 string, epoch seconds or epoch milliseconds, as milliseconds; else null. */
export function toInstant(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value < 1e11 ? value * 1000 : value;
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

const clockFormats = new Map();
const dayFormats = new Map();

/** Minutes since local midnight of an instant. */
export function clockMinutes(instant, timeZone) {
  const key = timeZone || "";
  if (!clockFormats.has(key)) {
    clockFormats.set(key, new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));
  }
  const parts = clockFormats.get(key).formatToParts(new Date(instant));
  const part = (type) => Number(parts.find((p) => p.type === type)?.value) || 0;
  return part("hour") * 60 + part("minute");
}

/** The local date of an instant, as "2026-12-03". */
export function dayKey(instant, timeZone) {
  const key = timeZone || "";
  if (!dayFormats.has(key)) {
    dayFormats.set(key, new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }));
  }
  return dayFormats.get(key).format(new Date(instant));
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A date key as the instant of its midnight in UTC; null when it is not a date. */
export function dateValue(key) {
  const match = DATE.exec(typeof key === "string" ? key : "");
  if (!match) return null;
  const value = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Date(value).toISOString().slice(0, 10) === key ? value : null;
}

export function addDays(key, days) {
  return new Date(dateValue(key) + days * 86400000).toISOString().slice(0, 10);
}

export function daysBetween(from, to) {
  return Math.round((dateValue(to) - dateValue(from)) / 86400000);
}

/** 0 for Monday up to 6 for Sunday. */
export function weekdayIndex(key) {
  return (new Date(dateValue(key)).getUTCDay() + 6) % 7;
}

/** "07:15" or "07:15:00" as minutes since midnight; else null. */
export function parseClock(text) {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(typeof text === "string" ? text.trim() : "");
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

/** Minutes since midnight as "07:15:00", the form a time entity takes. */
export function clockText(minutes, seconds = true) {
  const total = ((Math.round(minutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  const text = `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  return seconds ? `${text}:00` : text;
}

// ---------------------------------------------------------------- what the integration tells

function finite(value) {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * The `exceptions` attribute as a map from date to { skip, time, shift }. Each entry of the
 * list is { date, skip: true }, { date, time: "05:15" } or { date, shift_minutes: -120 }.
 */
export function readExceptions(list) {
  const out = new Map();
  for (const item of Array.isArray(list) ? list : []) {
    if (!item || typeof item !== "object" || dateValue(item.date) === null) continue;
    const time = parseClock(item.time);
    const shift = finite(item.shift_minutes);
    if (item.skip === true) out.set(item.date, { skip: true, time: null, shift: null });
    else if (time !== null) out.set(item.date, { skip: false, time, shift: null });
    else if (shift !== null) out.set(item.date, { skip: false, time: null, shift: Math.round(shift) });
  }
  return out;
}

/** The `vacation` attribute, { start, end } with both dates included; else null. */
export function readVacation(value) {
  if (!value || typeof value !== "object") return null;
  const { start, end } = value;
  if (dateValue(start) === null || dateValue(end) === null || end < start) return null;
  return { start, end };
}

/**
 * How the light comes on: `ramp_minutes`, `ramp_steps` ({ brightness in percent, kelvin }),
 * `hold_minutes` until it goes off (0 is never) and `ramp_lead_minutes`, how long before the
 * wake time the ramp begins. Without the last, it is the distance from `ramp_start` to the
 * next wake moment.
 */
export function readRamp(attributes = {}, next = null) {
  const steps = (Array.isArray(attributes.ramp_steps) ? attributes.ramp_steps : [])
    .map((step) => ({ brightness: finite(step?.brightness), kelvin: finite(step?.kelvin) }))
    .filter((step) => step.brightness !== null)
    .map((step) => ({ brightness: Math.min(Math.max(step.brightness, 0), 100), kelvin: step.kelvin }));
  const minutes = finite(attributes.ramp_minutes);
  const hold = finite(attributes.hold_minutes);
  const rampStart = toInstant(attributes.ramp_start);
  const given = finite(attributes.ramp_lead_minutes);
  const length = minutes !== null && minutes > 0 ? minutes : DEFAULT_RAMP.minutes;
  const lead = given ?? (next !== null && rampStart !== null ? (next - rampStart) / MIN : DEFAULT_RAMP.lead);
  return {
    minutes: length,
    lead: Math.min(Math.max(Math.round(lead), 0), length),
    hold: hold !== null && hold >= 0 ? hold : DEFAULT_RAMP.hold,
    steps: steps.length ? steps : DEFAULT_RAMP.steps.map((step) => ({ ...step })),
  };
}

// ---------------------------------------------------------------- color

/** The color of a black body at a temperature, as [r, g, b]. */
export function kelvinRgb(kelvin) {
  const value = finite(kelvin) ?? 2700;
  const t = Math.min(Math.max(value, 1000), 12000) / 100;
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [r, g, b].map((channel) => Math.round(Math.min(Math.max(channel, 0), 255)));
}

/**
 * A step of the ramp as a color: the kelvin gives the hue, the brightness lifts it. On a dark
 * card a dim step lets the card show through; on a light card that would read as bright, so
 * there a dim step is a deeper color instead.
 */
export function stepColor(step, fade = 1, dark = true) {
  const level = Math.min(Math.max((finite(step?.brightness) ?? 100) / 100, 0), 1);
  const hue = kelvinRgb(step?.kelvin);
  const lifted = (channel) => channel + (255 - channel) * 0.45;
  const [r, g, b] = hue.map((channel) => Math.round(dark
    ? channel + (lifted(channel) - channel) * level
    : channel * 0.6 + (lifted(channel) - channel * 0.6) * level ** 0.6));
  const alpha = (dark ? 0.4 + 0.6 * Math.sqrt(level) : 1) * fade;
  return `rgb(${r} ${g} ${b} / ${alpha.toFixed(2)})`;
}

/** The ramp as a gradient from its first step to its last. */
export function rampGradient(steps, dark = true) {
  const list = steps?.length ? steps : DEFAULT_RAMP.steps;
  if (list.length === 1) return stepColor(list[0], 1, dark);
  const stops = list.map((step, index) => `${stepColor(step, 1, dark)} ${Math.round((index / (list.length - 1)) * 100)}%`);
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

/** The light after the ramp: the last step, fading towards the moment it goes off. */
export function holdGradient(steps, dark = true) {
  const list = steps?.length ? steps : DEFAULT_RAMP.steps;
  const last = list[list.length - 1];
  return `linear-gradient(90deg, ${stepColor(last, 1, dark)}, ${stepColor(last, 0.85, dark)} 45%, ${stepColor(last, 0.22, dark)})`;
}

// ---------------------------------------------------------------- the week

/**
 * The coming days, today first. A row is one date: what the schedule says for its weekday
 * (`base`, `dayOn`), what happens on this date (`kind`: on, off, skipped or vacation), when
 * (`wake`, minutes since midnight), how far that is from the schedule (`shift`), and where
 * the light sits on the timeline (`start`, `rampEnd`, `end`).
 */
export function weekPlan({ today, nowMinutes = null, days = {}, exceptions = new Map(), vacation = null, ramp = DEFAULT_RAMP, count = 7 }) {
  const rows = [];
  for (let index = 0; index < count; index += 1) {
    const date = addDays(today, index);
    const weekday = DAYS[weekdayIndex(date)];
    const base = finite(days[weekday]?.time);
    const dayOn = base !== null && days[weekday]?.on !== false;
    const exception = exceptions.get(date) ?? null;
    const row = { date, weekday, today: index === 0, base, dayOn, exception, kind: "off", wake: null, shift: null,
      once: false, start: null, rampEnd: null, end: null, past: false };
    if (vacation && date >= vacation.start && date <= vacation.end) {
      row.kind = "vacation";
    } else if (exception?.skip) {
      row.kind = dayOn ? "skipped" : "off";
    } else if (exception && exception.time !== null) {
      row.kind = "on";
      row.wake = exception.time;
      if (dayOn) row.shift = exception.time - base || null;
      else row.once = true;
    } else if (dayOn) {
      // A shift stays within its own date, as the integration keeps it.
      row.kind = "on";
      row.wake = Math.min(Math.max(base + (exception?.shift ?? 0), 0), DAY_MINUTES - 1);
      row.shift = row.wake - base || null;
    }
    const anchor = row.kind === "on" ? row.wake : row.kind === "skipped" ? base : null;
    if (anchor !== null) {
      row.start = anchor - ramp.lead;
      row.rampEnd = row.start + ramp.minutes;
      row.end = row.rampEnd + (ramp.hold > 0 ? ramp.hold : OPEN_TAIL);
    }
    row.past = row.today && row.kind === "on" && nowMinutes !== null && nowMinutes >= row.end;
    rows.push(row);
  }
  return rows;
}

/** The part of the day the timeline spans, in minutes since midnight, around the mornings it shows. */
export function axisFor(rows) {
  const drawn = rows.filter((row) => row.start !== null);
  if (!drawn.length) return { from: 6 * 60, to: 10 * 60 };
  let from = Math.floor((Math.min(...drawn.map((row) => row.start)) - 15) / 30) * 30;
  let to = Math.ceil((Math.max(...drawn.map((row) => row.end)) + 15) / 30) * 30;
  from = Math.max(from, 0);
  to = Math.min(Math.max(to, from + 180), DAY_MINUTES);
  return { from: Math.min(from, to - 180), to };
}

export function axisTicks(axis) {
  const span = axis.to - axis.from;
  const step = span <= 5 * 60 ? 60 : span <= 10 * 60 ? 120 : 240;
  const ticks = [];
  for (let at = Math.ceil(axis.from / step) * step; at <= axis.to; at += step) ticks.push(at);
  return ticks;
}

/**
 * The service call that changes one date. `change` is { shift: minutes } to move it further,
 * { skip: true } to skip it or take that back, or { reset: true } to return to the schedule.
 */
export function exceptionRequest(row, change) {
  const clear = { service: "clear_exception", data: { date: row.date } };
  if (change.reset) return clear;
  if (change.skip) {
    return row.kind === "skipped" ? clear : { service: "set_exception", data: { date: row.date, skip: true } };
  }
  const delta = finite(change.shift) ?? 0;
  if (!row.dayOn) {
    // A one-off time on a day that is off has no schedule to move from, and stays on its date.
    if (row.wake === null) return null;
    const moved = Math.min(Math.max(row.wake + delta, 0), DAY_MINUTES - 1);
    return { service: "set_exception", data: { date: row.date, time: clockText(moved) } };
  }
  const current = row.kind === "on" ? row.wake - row.base : 0;
  const total = Math.min(Math.max(current + delta, -row.base), DAY_MINUTES - 1 - row.base);
  if (total === 0) return clear;
  return { service: "set_exception", data: { date: row.date, shift_minutes: total } };
}

// ---------------------------------------------------------------- entities

function domainOf(entityId) {
  return String(entityId).split(".")[0];
}

/**
 * The entities of one alarm. By device: every entity of the integration on it, told apart by
 * translation key (`monday` to `sunday` for the times and the day switches, `next`, `today`
 * and `status` for the sensors), with the end of the entity id as a second way. Without the
 * registry, by name from the status sensor: `sensor.<name>_status` gives `switch.<name>`,
 * `time.<name>_monday` and so on.
 */
export function resolveEntities(hass, config = {}) {
  const registry = hass?.entities ?? {};
  const entity = typeof config.entity === "string" && config.entity ? config.entity : null;
  const deviceId = (typeof config.device_id === "string" && config.device_id) || registry[entity]?.device_id || null;
  const days = Object.fromEntries(DAYS.map((day) => [day, { time: null, switch: null }]));
  if (deviceId) {
    const entries = Object.values(registry).filter((entry) => entry?.device_id === deviceId &&
      (!entry.platform || entry.platform === DOMAIN));
    const find = (domain, key) => entries.find((entry) => domainOf(entry.entity_id) === domain &&
      (entry.translation_key === key || entry.entity_id.endsWith(`_${key}`)))?.entity_id ?? null;
    for (const day of DAYS) days[day] = { time: find("time", day), switch: find("switch", day) };
    const daySwitches = new Set(DAYS.map((day) => days[day].switch));
    const main = entries.find((entry) => domainOf(entry.entity_id) === "switch" && !daySwitches.has(entry.entity_id))?.entity_id ?? null;
    const ids = { deviceId, main, status: find("sensor", "status"), next: find("sensor", "next"), today: find("sensor", "today"), days };
    if (ids.status || ids.next || ids.main || DAYS.some((day) => days[day].time)) return ids;
  }
  const match = /^sensor\.(.+)_status$/.exec(entity ?? "");
  if (!match) return deviceId ? { deviceId, main: null, status: null, next: null, today: null, days } : null;
  const name = match[1];
  for (const day of DAYS) days[day] = { time: `time.${name}_${day}`, switch: `switch.${name}_${day}` };
  return { deviceId, main: `switch.${name}`, status: entity, next: `sensor.${name}_next`, today: `sensor.${name}_today`, days };
}

/** Every entity the card reads, so it can tell when one of them changed. */
export function entityList(ids) {
  if (!ids) return [];
  return [ids.main, ids.status, ids.next, ...DAYS.flatMap((day) => [ids.days[day].time, ids.days[day].switch])].filter(Boolean);
}

/** The first alarm in this Home Assistant, for the picker's first guess. */
export function guessConfig(hass) {
  const entry = Object.values(hass?.entities ?? {}).find((item) => item?.platform === DOMAIN && item.device_id);
  if (entry) return { device_id: entry.device_id };
  const states = hass?.states ?? {};
  const status = Object.keys(states).find((id) => /^sensor\..+_status$/.test(id) &&
    STATUSES.includes(states[id]?.state) && states[`sensor.${id.slice(7, -7)}_next`]);
  return status ? { entity: status } : {};
}

/** Everything the card draws, read from the states of one alarm. Null when none of it exists. */
export function readModel(hass, ids, now = Date.now()) {
  const states = hass?.states ?? {};
  const state = (id) => (id ? states[id] : undefined);
  if (!ids || !entityList(ids).some((id) => state(id))) return null;
  const { timeZone } = localeSettings(hass);
  const nextState = state(ids.next);
  const statusState = state(ids.status);
  const mainState = state(ids.main);
  const attributes = nextState?.attributes ?? {};
  const next = toInstant(nextState?.state);
  const ramp = readRamp(attributes, next);
  const exceptions = readExceptions(attributes.exceptions);
  const vacation = readVacation(attributes.vacation);
  const enabled = mainState ? mainState.state === "on" : true;
  const days = {};
  for (const day of DAYS) {
    const toggle = state(ids.days[day].switch);
    days[day] = { time: parseClock(state(ids.days[day].time)?.state), on: toggle ? toggle.state === "on" : true };
  }
  const today = dayKey(now, timeZone);
  const nowMinutes = clockMinutes(now, timeZone);
  const rows = weekPlan({ today, nowMinutes, days, exceptions, vacation, ramp });
  const status = STATUSES.includes(statusState?.state) ? statusState.state : enabled ? "scheduled" : "off";
  let live = null;
  if (status === "ramping" || status === "holding" || status === "snoozed") {
    const from = statusState.attributes ?? {};
    const rampStart = toInstant(from.ramp_start);
    const count = finite(from.step_count);
    live = {
      rampStart,
      rampEnd: toInstant(from.ramp_end) ?? (rampStart === null ? null : rampStart + ramp.minutes * MIN),
      endsAt: toInstant(from.ends_at),
      step: finite(from.step),
      stepCount: count !== null && count > 0 ? count : ramp.steps.length,
    };
  }
  return {
    ids,
    target: ids.deviceId ? { device_id: ids.deviceId } : { entity_id: ids.status },
    enabled,
    status,
    next,
    rampStart: toInstant(attributes.ramp_start) ?? (next === null ? null : next - ramp.lead * MIN),
    presenceOk: attributes.presence_ok !== false,
    ramp,
    vacation,
    today,
    nowMinutes,
    rows,
    axis: axisFor(rows),
    live,
  };
}

// ---------------------------------------------------------------- formatting

const unitFormats = new Map();
function unitFormat(language, unit, display = "narrow") {
  const key = `${language}|${unit}|${display}`;
  if (!unitFormats.has(key)) {
    unitFormats.set(key, new Intl.NumberFormat(language, { style: "unit", unit, unitDisplay: display }));
  }
  return unitFormats.get(key);
}

/** "9h 40m", or "2d 5h" from a day on, in the user's language. */
export function formatDuration(minutes, language = "en") {
  if (!(minutes >= 0) || !Number.isFinite(minutes)) return "";
  const total = Math.round(minutes);
  const days = Math.floor(total / DAY_MINUTES);
  const hours = Math.floor((total % DAY_MINUTES) / 60);
  const rest = total % 60;
  const parts = [];
  if (days) parts.push(unitFormat(language, "day").format(days));
  if (hours) parts.push(unitFormat(language, "hour").format(hours));
  if ((rest && !days) || !parts.length) parts.push(unitFormat(language, "minute").format(rest));
  return parts.join(" ");
}

/** "-2h" or "+30m": how far a date sits from the schedule. */
export function formatShift(minutes, language = "en") {
  return `${minutes < 0 ? "-" : "+"}${formatDuration(Math.abs(minutes), language)}`;
}

export function localeSettings(hass) {
  const locale = hass?.locale ?? {};
  const language = locale.language || hass?.language || "en";
  // The alarm runs on the clock of the house, so the card does too, wherever the browser is.
  const timeZone = hass?.config?.time_zone || undefined;
  let hour12;
  if (locale.time_format === "12" || locale.time_format === "am_pm") hour12 = true;
  else if (locale.time_format === "24") hour12 = false;
  else {
    const source = locale.time_format === "system" ? undefined : language;
    hour12 = new Intl.DateTimeFormat(source, { hour: "numeric" }).resolvedOptions().hour12 === true;
  }
  return { language, timeZone, hour12 };
}

export function formatClock(instant, { language, timeZone, hour12 }, short = false) {
  const cycle = hour12 ? { hour12: true } : { hourCycle: "h23" };
  const options = short && hour12 ? { hour: "numeric" } : { hour: hour12 ? "numeric" : "2-digit", minute: "2-digit" };
  return new Intl.DateTimeFormat(language, { ...options, ...cycle, timeZone }).format(new Date(instant));
}

/** A time of day given as minutes since midnight, formatted through a fixed day in UTC. */
export function formatMinutes(minutes, settings, short = false) {
  const wrapped = ((Math.round(minutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return formatClock(Date.UTC(2024, 0, 1) + wrapped * MIN, { ...settings, timeZone: "UTC" }, short);
}

const DAY_STYLES = {
  short: { weekday: "short", day: "numeric" },
  long: { weekday: "long", day: "numeric", month: "long" },
  date: { day: "numeric", month: "long" },
  medium: { day: "numeric", month: "short" },
  weekday: { weekday: "long" },
};

/** A date key in words: "Fri 4", "Friday 4 December", "4 December", "4 Dec" or "Friday". */
export function formatDay(key, language = "en", style = "short") {
  const value = dateValue(key);
  if (value === null) return "";
  return new Intl.DateTimeFormat(language, { ...DAY_STYLES[style], timeZone: "UTC" }).format(new Date(value));
}

/** "today", "tomorrow, Friday 4 December" or "Monday 7 December". */
export function formatWhen(key, today, language = "en") {
  const distance = daysBetween(today, key);
  if (distance !== 0 && distance !== 1) return formatDay(key, language, "long");
  const relative = new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(distance, "day");
  return distance === 0 ? relative : `${relative}, ${formatDay(key, language, "long")}`;
}

// ---------------------------------------------------------------- DOM

// DOM is only ever built through these helpers: values reach the page as text nodes and
// attribute values, never as markup.
function el(tag, attributes = {}, ...children) {
  return applyTo(document.createElement(tag), attributes, children);
}
function svg(tag, attributes = {}, ...children) {
  return applyTo(document.createElementNS("http://www.w3.org/2000/svg", tag), attributes, children);
}
function applyTo(node, attributes, children) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    if (name === "style" && typeof value === "object") {
      for (const [prop, v] of Object.entries(value)) if (v !== undefined && v !== null) node.style.setProperty(prop, String(v));
    } else node.setAttribute(name, String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/**
 * Makes `nodes` the children of `parent` without touching the ones that stay: a node that is
 * kept is never taken out of the page, so an open time picker survives a new state.
 */
function sync(parent, nodes) {
  const keep = new Set(nodes);
  for (const child of [...parent.childNodes]) if (!keep.has(child)) child.remove();
  let cursor = parent.firstChild;
  for (const node of nodes) {
    if (node === cursor) cursor = cursor.nextSibling;
    else parent.insertBefore(node, cursor);
  }
}

function icon(paths) {
  return svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, paths.map((d) => svg("path", { d })));
}

// The sun halfway over the horizon.
const SUNRISE = ["M3 18h18", "M7 18a5 5 0 0 1 10 0", "M12 5.5V8", "M5 11l1.8 1.8", "M19 11l-1.8 1.8"];
const CROSS = ["M7 7l10 10", "M17 7L7 17"];

const STYLE = `
  :host {
    --_warm: var(--life-dashboard-wake-warm, #955200);
    --_vacation: var(--life-dashboard-wake-vacation, #1f6f8b);
    --_ink: var(--primary-text-color, #1c1c1c);
    --_muted: var(--secondary-text-color, #5f6368);
    --_hairline: var(--divider-color, rgba(127, 127, 127, 0.25));
    --_raised: color-mix(in srgb, var(--_ink) 6%, transparent);
    --_accent: var(--primary-color, #03a9f4);
    --_surface: var(--ha-card-background, var(--card-background-color, #fff));
    display: block;
    height: 100%;
  }
  :host([dark]) {
    --_warm: var(--life-dashboard-wake-warm, #f7b955);
    --_vacation: var(--life-dashboard-wake-vacation, #7fcbe0);
    color-scheme: dark;
  }
  ha-card { height: 100%; box-sizing: border-box; }
  .root { container-type: inline-size; padding: 16px; color: var(--_ink); }
  button, input { font: inherit; color: inherit; }
  button { -webkit-tap-highlight-color: transparent; }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--_accent); outline-offset: 2px; }

  .head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; min-height: 44px; }
  .chip { width: 36px; height: 36px; border-radius: var(--ha-tile-icon-border-radius, 12px); flex: none;
    display: grid; place-items: center; color: var(--_warm);
    background: color-mix(in srgb, var(--_warm) 18%, transparent); }
  svg { width: 20px; height: 20px; display: block; fill: none; stroke: currentColor; stroke-width: 2;
    stroke-linecap: round; stroke-linejoin: round; }
  .head .names { min-width: 0; flex: 1 1 auto; }
  .head .t { font-weight: 500; font-size: 15px; line-height: 1.3; overflow-wrap: anywhere; }
  .head .s { color: var(--_muted); font-size: 12.5px; }

  .sw { flex: none; width: 52px; height: 44px; padding: 0; margin-inline-end: -6px; border: 0; background: none;
    cursor: pointer; display: grid; place-items: center; border-radius: 12px; }
  .sw i { display: block; position: relative; width: 40px; height: 24px; border-radius: 999px;
    background: color-mix(in srgb, var(--_ink) 42%, transparent); transition: background 140ms ease; }
  .sw i::after { content: ""; position: absolute; top: 3px; inset-inline-start: 3px; width: 18px; height: 18px;
    border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
    transition: inset-inline-start 140ms ease; }
  .sw[aria-checked="true"] i { background: var(--_accent); }
  .sw[aria-checked="true"] i::after { inset-inline-start: 19px; }

  .hero { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; margin-bottom: 14px; }
  .hero.one { grid-template-columns: minmax(0, 1fr); }
  .box { background: var(--_raised); border-radius: 14px; padding: 12px; }
  .box .v { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; line-height: 1.2; }
  .box .v.words { font-size: 17px; letter-spacing: 0; }
  .box .k { color: var(--_muted); font-size: 12px; margin-top: 2px; }
  @container (max-width: 300px) { .hero { grid-template-columns: minmax(0, 1fr); } }

  .live { border-radius: 14px; padding: 16px 12px 12px; margin-bottom: 14px;
    background: color-mix(in srgb, var(--_warm) 11%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 32%, transparent); }
  .bar { position: relative; height: 14px; margin-bottom: 10px; direction: ltr; }
  .bar-in { position: absolute; inset: 0; display: flex; border-radius: 7px; overflow: hidden;
    background: var(--_raised); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 40%, transparent); }
  .bar-in .hold { flex: 1 1 0; }
  .bar .now { position: absolute; top: -4px; bottom: -4px; width: 3px; margin-left: -1.5px; border-radius: 2px;
    background: var(--_ink); box-shadow: 0 0 0 2px var(--_surface); }
  .live .s { font-size: 13px; color: var(--_muted); font-variant-numeric: tabular-nums; }
  .live .s::first-letter { text-transform: uppercase; }
  .actions { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; margin-top: 12px; }
  .actions.one { grid-template-columns: minmax(0, 1fr); }
  .btn { min-height: 44px; padding: 0 14px; border: 0; border-radius: 12px; cursor: pointer; font-weight: 600;
    font-size: 14px; background: color-mix(in srgb, var(--_ink) 9%, transparent); }
  .btn.primary { background: var(--_accent); color: var(--text-primary-color, #fff); }

  .note { margin: -4px 0 14px; color: var(--_muted); font-size: 12.5px; }

  .tl { display: grid; grid-template-columns: minmax(0, 1fr); row-gap: 2px; margin: 0 -8px; }
  .row { display: grid; grid-template-columns: 3.6em minmax(0, 1fr) 6.6em; column-gap: 10px; align-items: center;
    min-height: 38px; padding: 0 8px; margin: 0; border: 0; border-radius: 10px; background: none; cursor: pointer;
    text-align: start; font-size: 13px; width: 100%; box-sizing: border-box; }
  .ticks { position: relative; height: 14px; margin: 4px calc(6.6em + 18px) 0 calc(3.6em + 18px); direction: ltr;
    font-size: 10.5px; color: var(--_muted); font-variant-numeric: tabular-nums; }
  @supports (grid-template-columns: subgrid) {
    .tl { grid-template-columns: max-content minmax(0, 1fr) max-content; column-gap: 10px; }
    .row { grid-column: 1 / -1; grid-template-columns: subgrid; }
    .ticks { grid-column: 2; margin: 4px 0 0; }
    .panel { grid-column: 1 / -1; }
  }
  @media (hover: hover) { .row:hover { background: color-mix(in srgb, var(--_ink) 4%, transparent); } }
  .row[aria-expanded="true"] { background: var(--_raised); }
  .row .d { color: var(--_muted); white-space: nowrap; }
  .row.today .d, .row[aria-expanded="true"] .d { color: var(--_ink); font-weight: 700; }
  .row .m { display: flex; align-items: center; justify-content: flex-end; gap: 6px; white-space: nowrap;
    font-variant-numeric: tabular-nums; }
  .row .m b { font-size: 14px; font-weight: 600; }
  .row .m .st { color: var(--_muted); font-size: 12.5px; }
  .tag { font-size: 11.5px; font-weight: 600; padding: 2px 7px; border-radius: 999px; color: var(--_warm);
    background: color-mix(in srgb, var(--_warm) 16%, transparent); }
  .row.past .m b, .tl.disabled .row .m b { color: var(--_muted); font-weight: 500; }

  .track { position: relative; align-self: stretch; min-height: 30px; direction: ltr; display: block; }
  .track::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; height: 6px; margin-top: -3px;
    border-radius: 3px; background: var(--_raised); }
  .track > span { position: absolute; }
  .blk { top: 50%; height: 18px; margin-top: -9px; display: flex; border-radius: 5px; overflow: hidden; min-width: 6px;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 55%, transparent); }
  .blk .hold { flex: 1 1 0; }
  :host([dark]) .blk:not(.ghost) { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 55%, transparent),
    0 0 10px rgb(255 190 120 / 0.22); }
  .blk.ghost { box-shadow: none; border: 1px dashed color-mix(in srgb, var(--_muted) 70%, transparent); box-sizing: border-box; }
  .row.past .blk { opacity: 0.4; }
  .tl.disabled .blk { opacity: 0.35; filter: grayscale(1); }
  .track .now { top: 3px; bottom: 3px; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--_ink); }
  .track .now::before { content: ""; position: absolute; top: -3px; left: -2px; width: 6px; height: 6px;
    border-radius: 50%; background: var(--_ink); }
  .row.vacation .track::before { display: none; }
  .vac { inset: 0 0 -2px 0; display: flex; align-items: center; overflow: hidden;
    background: color-mix(in srgb, var(--_vacation) 14%, transparent); box-shadow: inset 3px 0 0 var(--_vacation); }
  .vac.first { top: 3px; border-top-left-radius: 8px; border-top-right-radius: 8px; }
  .vac.last { bottom: 3px; border-bottom-left-radius: 8px; border-bottom-right-radius: 8px; }
  .vac b { padding: 0 12px; font-size: 12px; font-weight: 600; color: var(--_vacation); white-space: nowrap;
    overflow: hidden; text-overflow: ellipsis; }
  :host(:dir(rtl)) .vac { justify-content: flex-end; box-shadow: inset -3px 0 0 var(--_vacation); }

  .ticks span { position: absolute; transform: translateX(-50%); white-space: nowrap; }

  @container (max-width: 300px) {
    .tl, .row { grid-template-columns: minmax(0, 1fr) max-content; }
    .row { padding-block: 6px 4px; }
    .track { grid-column: 1 / -1; grid-row: 2; min-height: 24px; }
    .row .m { grid-column: 2; grid-row: 1; }
    .ticks { grid-column: 1 / -1; margin: 4px 8px 0; }
    .ticks span.start { transform: none; }
    .ticks span.end { transform: translateX(-100%); }
    .vac, .vac.first, .vac.last { top: 0; bottom: 0; border-radius: 7px; }
  }

  .panel { background: var(--_raised); border-radius: 14px; padding: 12px; margin: 2px 8px 8px; display: grid; gap: 12px; }
  .panel.wide { margin: 8px 0 0; }
  .p-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .p-title { font-weight: 600; font-size: 14px; }
  .p-title::first-letter, .p-k::first-letter, .box .k::first-letter { text-transform: uppercase; }
  .x { width: 40px; height: 40px; margin: -10px; border: 0; background: none; border-radius: 50%; cursor: pointer;
    display: grid; place-items: center; color: var(--_muted); flex: none; }
  .p-sec + .p-sec { border-top: 1px solid var(--_hairline); padding-top: 12px; }
  .p-k { font-size: 12px; color: var(--_muted); margin-bottom: 8px; }
  .p-line { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
  .field { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: 13.5px; }
  .field.stack { flex-direction: column; align-items: stretch; flex: 1 1 130px; min-width: 0; color: var(--_muted); font-size: 12px; }
  input[type="time"], input[type="date"] { font-size: 16px; font-variant-numeric: tabular-nums; min-height: 44px;
    box-sizing: border-box; padding: 6px 10px; border-radius: 10px; color: var(--_ink); background: var(--_surface);
    border: 1px solid color-mix(in srgb, var(--_ink) 38%, transparent); min-width: 0; max-width: 100%; }
  .onoff { display: flex; align-items: center; gap: 2px; font-size: 13.5px; }
  .onoff .sw { margin-inline-end: -6px; }
  .p-now { font-size: 14px; font-weight: 600; margin-bottom: 10px; font-variant-numeric: tabular-nums; }
  .p-now span { color: var(--_muted); font-weight: 400; }
  .p-text { margin: 0 0 10px; font-size: 13px; color: var(--_muted); }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chips + .chips { margin-top: 8px; }
  .pick { min-height: 40px; min-width: 60px; padding: 0 14px; border: 0; border-radius: 999px; cursor: pointer;
    font-weight: 600; font-size: 13.5px; font-variant-numeric: tabular-nums;
    background: color-mix(in srgb, var(--_ink) 9%, transparent); }
  .pick[aria-pressed="true"] { color: var(--_warm); background: color-mix(in srgb, var(--_warm) 20%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 50%, transparent); }
  .pick.primary { background: var(--_accent); color: var(--text-primary-color, #fff); }
  .pick.quiet { background: none; color: var(--_accent); padding: 0 8px; }

  .key { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 10px; font-size: 11px; color: var(--_muted); }
  .key span { display: inline-flex; align-items: center; gap: 5px; }
  .key i { width: 16px; height: 8px; border-radius: 2px; display: block; flex: none;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 55%, transparent); }
  .key i.now { width: 2px; height: 10px; border-radius: 1px; background: var(--_ink); box-shadow: none; margin: 0 3px; }

  .foot { display: flex; flex-wrap: wrap; gap: 0 4px; margin: 10px 0 -8px; padding-top: 4px;
    border-top: 1px solid var(--_hairline); }
  .link { min-height: 40px; padding: 0 10px; border: 0; background: none; border-radius: 10px; cursor: pointer;
    color: var(--_accent); font-weight: 600; font-size: 13px; }
  .foot .link:first-child { margin-inline-start: -10px; }

  .empty { padding: 20px 4px; text-align: center; }
  .empty-figure { font-size: 16px; font-weight: 500; }
  .empty-body { margin: 6px 0 0; color: var(--_muted); font-size: 13px; overflow-wrap: anywhere; }
  .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  @media (prefers-reduced-motion: reduce) { .sw i, .sw i::after { transition: none; } }
`;

// ---------------------------------------------------------------- card

const Base = globalThis.HTMLElement ?? class {};

class WakeCard extends Base {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.append(el("style", {}, STYLE));
    this._card = el("ha-card");
    this._root = el("div", { class: "root" });
    this._card.append(this._root);
    this.shadowRoot.append(this._card);
    this._list = el("div", { class: "tl", role: "group" });
    this._open = null;
    this._panel = null;
    this._vacationOpen = false;
    this._vacationForm = null;
    this._renders = 0;
  }

  static getConfigElement() {
    return document.createElement(`${TAG}-editor`);
  }

  static getStubConfig(hass) {
    return guessConfig(hass);
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    for (const key of ["device_id", "entity", "title"]) {
      if (config[key] !== undefined && config[key] !== null && typeof config[key] !== "string") {
        throw new Error(`\`${key}\` must be text`);
      }
    }
    this._config = { ...config };
    this._ids = undefined;
    this._seen = undefined;
    this._open = null;
    this._vacationOpen = false;
    if (this._hass) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._config) this._update();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    // The countdown and the now mark move with the clock, also when no state changes.
    clearInterval(this._timer);
    this._timer = setInterval(() => this._update(), 20000);
    this._update();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._timeTimer);
  }

  getCardSize() {
    return 8;
  }

  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 6 };
  }

  _now() {
    return Date.now();
  }

  _t(key, values) {
    return translate(localeSettings(this._hass).language, key, values);
  }

  _update() {
    const hass = this._hass;
    if (!hass || !this._config) return;
    this.toggleAttribute("dark", hass.themes?.darkMode === true);
    if (this._ids === undefined || hass.entities !== this._registry) {
      this._registry = hass.entities;
      this._ids = resolveEntities(hass, this._config);
    }
    const view = [Math.floor(this._now() / MIN), hass.locale?.language, hass.locale?.time_format, hass.config?.time_zone,
      hass.themes?.darkMode, this._ids, ...entityList(this._ids).map((id) => hass.states?.[id])];
    if (this._seen && view.length === this._seen.length && view.every((value, index) => value === this._seen[index])) return;
    this._seen = view;
    this._render();
  }

  _render() {
    if (!this._hass || !this._config) return;
    this._renders += 1;
    const model = readModel(this._hass, this._ids, this._now());
    this._model = model;
    if (!model) {
      this._panel = null;
      this._vacationForm = null;
      const picked = this._config.device_id || this._config.entity;
      this._root.replaceChildren(...this._empty(this._t(picked ? "missingTitle" : "pickTitle"), this._t(picked ? "missingBody" : "pickBody")));
      return;
    }
    if (this._open && !model.rows.some((row) => row.date === this._open)) this._open = null;
    const held = this.shadowRoot.activeElement?.getAttribute?.("data-focus");
    sync(this._root, this._build(model));
    if (held && this.shadowRoot.activeElement?.getAttribute?.("data-focus") !== held) {
      [...this.shadowRoot.querySelectorAll("[data-focus]")].find((node) => node.getAttribute("data-focus") === held)?.focus();
    }
  }

  _call(domain, service, data) {
    try {
      const done = this._hass.callService(domain, service, data);
      // Home Assistant shows its own message when a service fails.
      if (done && typeof done.catch === "function") done.catch(() => {});
    } catch { /* the same message */ }
  }

  _wake(service, data = {}) {
    this._call(DOMAIN, service, { ...this._model.target, ...data });
  }

  _empty(title, body) {
    return [
      this._head(null),
      el("div", { class: "empty" }, el("div", { class: "empty-figure" }, title), body ? el("p", { class: "empty-body" }, body) : null),
    ];
  }

  _switch(checked, label, key, toggle) {
    const button = el("button", { type: "button", class: "sw", role: "switch", "aria-checked": String(checked),
      "aria-label": label, title: label, "data-focus": key }, el("i"));
    button.addEventListener("click", () => toggle(!checked));
    return button;
  }

  _button(cls, label, key, action, attributes = {}) {
    const button = el("button", { type: "button", class: cls, "data-focus": key, ...attributes }, label);
    button.addEventListener("click", action);
    return button;
  }

  _head(model, settings) {
    return el("div", { class: "head" },
      el("span", { class: "chip", "aria-hidden": "true" }, icon(SUNRISE)),
      el("div", { class: "names" }, el("div", { class: "t" }, this._config.title || this._t("title")),
        model ? el("div", { class: "s" }, this._statusText(model, settings)) : null),
      model?.ids.main ? this._switch(model.enabled, this._t("mainSwitch"), "main",
        (on) => this._call("switch", on ? "turn_on" : "turn_off", { entity_id: model.ids.main })) : null);
  }

  _statusText(model, settings) {
    const { status, live } = model;
    if (status === "ramping") return this._t("statusRamping");
    if (status === "holding") return this._t("statusHolding");
    if (status === "snoozed") {
      return live.endsAt === null ? this._t("snooze") : this._t("statusSnoozed", { time: formatClock(live.endsAt, settings) });
    }
    if (status === "vacation" && model.vacation) {
      return this._t("statusVacation", { date: formatDay(model.vacation.end, settings.language, "date") });
    }
    if (status === "vacation") return this._t("vacation");
    return this._t(status === "off" || !model.enabled ? "statusOff" : "statusScheduled");
  }

  _ramp(model) {
    const dark = this._hass.themes?.darkMode === true;
    return { ramp: rampGradient(model.ramp.steps, dark), hold: holdGradient(model.ramp.steps, dark) };
  }

  _build(model) {
    const settings = localeSettings(this._hass);
    sync(this._list, this._rows(model, settings));
    this._list.classList.toggle("disabled", !model.enabled);
    this._list.setAttribute("aria-label", this._t("week"));
    return [
      this._head(model, settings),
      model.live ? this._live(model, settings) : this._hero(model, settings),
      model.presenceOk || model.status !== "scheduled" ? null : el("p", { class: "note" }, this._t("away")),
      this._list,
      this._key(model, settings),
      this._foot(model),
      this._vacationOpen ? this._vacation(model, settings) : null,
    ].filter(Boolean);
  }

  _hero(model, settings) {
    const { language, timeZone } = settings;
    if (model.next === null) {
      return el("div", { class: "hero one" }, el("div", { class: "box" },
        el("div", { class: "v words" }, this._t("noAlarm")),
        el("div", { class: "k" }, this._t(model.enabled ? "noAlarmBody" : "offBody"))));
    }
    const left = ((model.rampStart ?? model.next) - this._now()) / MIN;
    return el("div", { class: left >= 1 ? "hero" : "hero one" },
      el("div", { class: "box" }, el("div", { class: "v" }, formatClock(model.next, settings)),
        el("div", { class: "k" }, formatWhen(dayKey(model.next, timeZone), model.today, language))),
      left >= 1 ? el("div", { class: "box" }, el("div", { class: "v" }, formatDuration(left, language)),
        el("div", { class: "k" }, this._t("untilLight"))) : null);
  }

  _live(model, settings) {
    const { live, status } = model;
    const light = this._ramp(model);
    const now = this._now();
    const snoozed = status === "snoozed";
    const end = live.endsAt ?? live.rampEnd;
    let bar = null;
    if (!snoozed && live.rampStart !== null && end !== null && end > live.rampStart) {
      const span = end - live.rampStart;
      const share = Math.min(1, Math.max(0, (live.rampEnd - live.rampStart) / span));
      const at = Math.min(1, Math.max(0, (now - live.rampStart) / span));
      bar = el("div", { class: "bar", "aria-hidden": "true" },
        el("div", { class: "bar-in" },
          el("span", { style: { flex: `0 0 ${(share * 100).toFixed(2)}%`, background: light.ramp } }),
          el("span", { class: "hold", style: { background: light.hold } })),
        el("span", { class: "now", style: { left: `${(at * 100).toFixed(2)}%` } }));
    }
    const facts = [];
    if (status === "ramping" && live.step !== null) facts.push(this._t("stepOf", { n: live.step, total: live.stepCount }));
    if (live.endsAt !== null) facts.push(this._t(snoozed ? "backAt" : "offAt", { time: formatClock(live.endsAt, settings) }));
    return el("div", { class: "live" },
      bar,
      facts.length ? el("div", { class: "s" }, facts.join(" · ")) : null,
      el("div", { class: snoozed ? "actions one" : "actions" },
        snoozed ? null : this._button("btn", this._t("snooze"), "snooze", () => this._wake("snooze")),
        this._button("btn primary", this._t("stop"), "stop", () => this._wake("stop"))));
  }

  _rows(model, settings) {
    const { language } = settings;
    const { axis, rows } = model;
    const span = axis.to - axis.from;
    const pct = (minutes) => Math.max(0, Math.min(100, ((minutes - axis.from) / span) * 100));
    const light = this._ramp(model);
    const nodes = [];
    rows.forEach((row, index) => {
      const marks = [];
      if (row.kind === "vacation") {
        const first = rows[index - 1]?.kind !== "vacation";
        const last = rows[index + 1]?.kind !== "vacation";
        marks.push(el("span", { class: `vac${first ? " first" : ""}${last ? " last" : ""}` },
          first ? el("b", {}, this._t("vacationThrough", { date: formatDay(model.vacation.end, language, "medium") })) : null));
      } else if (row.start !== null && pct(row.end) > pct(row.start)) {
        const left = pct(row.start);
        const width = pct(row.end) - left;
        const share = Math.min(100, ((pct(row.rampEnd) - left) / width) * 100);
        marks.push(row.kind === "skipped"
          ? el("span", { class: "blk ghost", style: { left: `${left}%`, width: `${width}%` } })
          : el("span", { class: "blk", style: { left: `${left}%`, width: `${width}%` } },
            el("span", { style: { flex: `0 0 ${share.toFixed(2)}%`, background: light.ramp } }),
            el("span", { class: "hold", style: { background: light.hold } })));
      }
      if (row.today && model.nowMinutes >= axis.from && model.nowMinutes <= axis.to) {
        marks.push(el("span", { class: "now", style: { left: `${pct(model.nowMinutes)}%` } }));
      }
      const long = formatDay(row.date, language, "long");
      const time = row.wake === null ? null : formatMinutes(row.wake, settings);
      let words;
      let value;
      if (row.kind === "vacation") {
        words = this._t("rowVacation", { date: long });
        value = null;
      } else if (row.kind === "skipped") {
        words = this._t("rowSkipped", { date: long });
        value = el("span", { class: "st" }, this._t("skipped"));
      } else if (row.kind === "off") {
        words = this._t("rowOff", { date: long });
        value = el("span", { class: "st" }, this._t("dayOff"));
      } else if (row.shift) {
        const change = this._t(row.shift < 0 ? "earlier" : "later", { duration: formatDuration(Math.abs(row.shift), language) });
        words = this._t("rowChanged", { date: long, time, change });
        value = [el("span", { class: "tag" }, formatShift(row.shift, language)), el("b", {}, time)];
      } else if (row.once) {
        words = this._t("rowOnce", { date: long, time });
        value = [el("span", { class: "tag" }, this._t("once")), el("b", {}, time)];
      } else {
        words = this._t("rowOn", { date: long, time });
        value = el("b", {}, time);
      }
      const open = this._open === row.date;
      const button = el("button", { type: "button", class: `row ${row.kind}${row.today ? " today" : ""}${row.past ? " past" : ""}`,
        "aria-expanded": String(open), "aria-controls": open ? "day-panel" : null, "aria-label": words, title: words,
        "data-focus": `row:${row.date}` },
      el("span", { class: "d" }, formatDay(row.date, language, "short")),
      el("span", { class: "track", "aria-hidden": "true" }, marks),
      el("span", { class: "m" }, value));
      button.addEventListener("click", () => {
        this._open = open ? null : row.date;
        this._render();
      });
      nodes.push(button);
      if (open) nodes.push(this._dayPanel(row, model, settings));
    });
    if (!this._open) this._panel = null;
    const ticks = axisTicks(axis);
    nodes.push(el("div", { class: "ticks", "aria-hidden": "true" }, ticks.map((at) => el("span", {
      class: at === axis.from ? "start" : at === axis.to ? "end" : null,
      style: { left: `${pct(at)}%` } }, formatMinutes(at, settings, true)))));
    return nodes;
  }

  _dayPanel(row, model, settings) {
    const { language } = settings;
    if (!this._panel || this._panel.date !== row.date) this._panel = this._makePanel(row.date);
    const panel = this._panel;
    const ids = model.ids.days[row.weekday];
    const weekday = formatDay(row.date, language, "weekday");
    panel.node.setAttribute("aria-label", formatDay(row.date, language, "long"));
    panel.title.textContent = formatDay(row.date, language, "long");
    panel.close.setAttribute("aria-label", this._t("close"));
    panel.every.textContent = this._t("every", { weekday });
    panel.timeLabel.textContent = this._t("wakeTime");
    panel.timeId = ids.time;
    panel.base = row.base;
    panel.input.disabled = !ids.time;
    const value = row.base === null ? "" : clockText(row.base, false);
    if (!panel.dirty && this.shadowRoot.activeElement !== panel.input && panel.input.value !== value) panel.input.value = value;
    panel.toggle.replaceChildren(...(ids.switch ? [
      el("span", { "aria-hidden": "true" }, this._t("on")),
      this._switch(row.dayOn, `${weekday}: ${this._t("on")}`, "day-on",
        (on) => this._call("switch", on ? "turn_on" : "turn_off", { entity_id: ids.switch })),
    ] : []));
    const once = this._once(row, model, settings);
    panel.once.replaceChildren(...once);
    panel.once.hidden = once.length === 0;
    // Said aloud when a tap changes the date, since the focus stays on the button.
    const said = panel.once.querySelector(".p-now")?.textContent ?? "";
    if (panel.said !== undefined && panel.said !== said) panel.live.textContent = said;
    panel.said = said;
    return panel.node;
  }

  _makePanel(date) {
    const input = el("input", { type: "time", "data-focus": "time" });
    const timeLabel = el("span");
    const title = el("div", { class: "p-title" });
    const every = el("div", { class: "p-k" });
    const toggle = el("div", { class: "onoff" });
    const once = el("div", { class: "p-sec" });
    const close = this._button("x", icon(CROSS), "close", () => {
      this._open = null;
      this._render();
      [...this.shadowRoot.querySelectorAll("[data-focus]")].find((node) => node.getAttribute("data-focus") === `row:${date}`)?.focus();
    });
    const live = el("span", { class: "vh", "aria-live": "polite" });
    const node = el("div", { class: "panel", id: "day-panel", role: "region" },
      el("div", { class: "p-head" }, title, close),
      el("div", { class: "p-sec" }, every, el("div", { class: "p-line" }, el("label", { class: "field" }, timeLabel, input), toggle)),
      once, live);
    node.addEventListener("keydown", (event) => { if (event.key === "Escape") close.click(); });
    const panel = { date, node, input, timeLabel, title, every, toggle, once, close, live, timeId: null, base: null, dirty: false };
    const commit = () => {
      clearTimeout(this._timeTimer);
      panel.dirty = false;
      const minutes = parseClock(input.value);
      if (minutes === null || minutes === panel.base || !panel.timeId) return;
      panel.base = minutes;
      this._call("time", "set_value", { entity_id: panel.timeId, time: clockText(minutes) });
    };
    // A picker with wheels reports every turn; the time is sent once it rests.
    input.addEventListener("change", () => {
      clearTimeout(this._timeTimer);
      panel.dirty = true;
      this._timeTimer = setTimeout(commit, 500);
    });
    input.addEventListener("blur", commit);
    return panel;
  }

  /** What can change for this one date. */
  _once(row, model, settings) {
    const { language } = settings;
    if (row.kind === "off" && !row.exception) return [];
    const heading = el("div", { class: "p-k" }, this._t("only", { date: formatDay(row.date, language, "long") }));
    const send = (change) => {
      const request = exceptionRequest(row, change);
      if (request) this._wake(request.service, request.data);
    };
    const reset = row.exception ? this._button("pick quiet", this._t("reset"), "reset", () => send({ reset: true })) : null;
    if (row.kind === "vacation") {
      return [heading,
        el("p", { class: "p-text" }, this._t("vacationNote", { date: formatDay(model.vacation.end, language, "date") })),
        el("div", { class: "chips" }, this._button("pick", this._t("vacationEnd"), "vacation-end", () => this._wake("clear_vacation")))];
    }
    if (row.kind === "off") return [heading, el("div", { class: "chips" }, reset)];
    const time = row.wake === null ? null : formatMinutes(row.wake, settings);
    let now;
    if (row.kind === "skipped") now = this._t("skipped");
    else if (row.shift) {
      now = [time, " ", el("span", {}, this._t(row.shift < 0 ? "earlier" : "later", { duration: formatDuration(Math.abs(row.shift), language) }))];
    } else if (row.once) now = [time, " ", el("span", {}, this._t("once"))];
    else now = [time, " ", el("span", {}, this._t("asScheduled"))];
    const shifts = SHIFTS.map((delta) => this._button("pick", formatShift(delta, language), `shift:${delta}`,
      () => send({ shift: delta }),
      { "aria-label": this._t(delta < 0 ? "earlier" : "later", { duration: formatDuration(Math.abs(delta), language) }) }));
    return [heading,
      el("div", { class: "p-now" }, now),
      el("div", { class: "chips" }, shifts),
      el("div", { class: "chips" },
        row.dayOn ? this._button("pick", this._t("skip"), "skip", () => send({ skip: true }), { "aria-pressed": String(row.kind === "skipped") }) : null,
        reset)];
  }

  _key(model, settings) {
    const { language } = settings;
    const { ramp } = model;
    const light = this._ramp(model);
    return el("div", { class: "key" },
      el("span", {}, el("i", { style: { background: light.ramp } }),
        this._t("legendRamp", { duration: formatDuration(ramp.minutes, language) })),
      ramp.hold > 0 ? el("span", {}, el("i", { style: { background: light.hold } }),
        this._t("legendHold", { duration: formatDuration(ramp.hold, language) })) : null,
      el("span", {}, el("i", { class: "now" }), this._t("legendNow")));
  }

  _foot(model) {
    return el("div", { class: "foot" },
      this._button("link", this._t("vacationSet"), "vacation", () => {
        this._vacationOpen = !this._vacationOpen;
        if (!this._vacationOpen) this._vacationForm = null;
        this._render();
      }, { "aria-expanded": String(this._vacationOpen) }),
      model.live ? null : this._button("link", this._t("startNow"), "start", () => this._wake("start")));
  }

  _vacation(model, settings) {
    if (this._vacationForm) return this._vacationForm;
    const shut = () => {
      this._vacationOpen = false;
      this._vacationForm = null;
      this._render();
      [...this.shadowRoot.querySelectorAll("[data-focus]")].find((node) => node.getAttribute("data-focus") === "vacation")?.focus();
    };
    const from = el("input", { type: "date", min: model.today, "data-focus": "vacation-from" });
    const to = el("input", { type: "date", min: model.today, "data-focus": "vacation-to" });
    from.value = model.vacation?.start ?? addDays(model.today, 1);
    to.value = model.vacation?.end ?? addDays(model.today, 7);
    from.addEventListener("change", () => {
      if (dateValue(from.value) !== null && (dateValue(to.value) === null || to.value < from.value)) to.value = from.value;
    });
    const save = this._button("pick primary", this._t("save"), "vacation-save", () => {
      if (dateValue(from.value) === null || dateValue(to.value) === null) return;
      const end = to.value < from.value ? from.value : to.value;
      this._wake("set_vacation", { start: from.value, end });
      shut();
    });
    const end = model.vacation ? this._button("pick quiet", this._t("vacationEnd"), "vacation-clear", () => {
      this._wake("clear_vacation");
      shut();
    }) : null;
    this._vacationForm = el("div", { class: "panel wide", role: "group", "aria-label": this._t("vacation") },
      el("div", { class: "p-head" }, el("div", { class: "p-title" }, this._t("vacation")),
        this._button("x", icon(CROSS), "vacation-close", shut, { "aria-label": this._t("close") })),
      el("div", { class: "p-line" },
        el("label", { class: "field stack" }, el("span", {}, this._t("vacationFrom")), from),
        el("label", { class: "field stack" }, el("span", {}, this._t("vacationTo")), to)),
      el("div", { class: "chips" }, save, end));
    this._vacationForm.addEventListener("keydown", (event) => { if (event.key === "Escape") shut(); });
    return this._vacationForm;
  }
}

// ---------------------------------------------------------------- editor

class WakeEditor extends Base {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
  }

  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  connectedCallback() {
    this._render();
  }

  _schema() {
    return [
      { name: "device_id", selector: { device: { filter: { integration: DOMAIN } } } },
      { name: "entity", selector: { entity: { filter: { integration: DOMAIN, domain: "sensor" } } } },
      { name: "title", selector: { text: {} } },
    ];
  }

  _label(name) {
    const key = { device_id: "edDevice", entity: "edEntity", title: "edTitle" }[name];
    return translate(localeSettings(this._hass).language, key ?? name);
  }

  _render() {
    if (!this.shadowRoot || !this.isConnected || !this._hass) return;
    if (!customElements.get("ha-form")) {
      if (!this._waiting) {
        this._waiting = true;
        customElements.whenDefined("ha-form").then(() => this._render());
      }
      return;
    }
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (item) => this._label(item.name);
      this._form.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        const config = { ...this._config, ...event.detail.value };
        for (const [key, value] of Object.entries(config)) {
          if (value === "" || value === undefined || value === null) delete config[key];
        }
        this._config = config;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      this.shadowRoot.replaceChildren(this._form);
    }
    this._form.hass = this._hass;
    if (!this._form.schema) this._form.schema = this._schema();
    this._form.data = { ...this._config };
  }
}

if (typeof customElements !== "undefined") {
  if (!customElements.get(TAG)) customElements.define(TAG, WakeCard);
  if (!customElements.get(`${TAG}-editor`)) customElements.define(`${TAG}-editor`, WakeEditor);
}

if (typeof window !== "undefined") {
  window.customCards = window.customCards || [];
  if (!window.customCards.some((card) => card.type === TAG)) {
    window.customCards.push({
      type: TAG,
      name: "Life Dashboard Wake",
      description: "The coming week of a wake-up light: each morning on one timeline, with the controls to change a day.",
      preview: true,
      documentationURL: "https://github.com/owen282000/life-dashboard-wake",
    });
  }
}
