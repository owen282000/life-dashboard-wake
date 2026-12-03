// Wake for Home Assistant dashboards: the coming days of a Life Dashboard Wake alarm, with
// the light of each morning on one timeline, and the controls to change a day.
// A single ES module with no dependencies and no build step. The pure data functions are
// exported so card/test/data.test.mjs can run them under Node.

export const VERSION = "0.2.0";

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
    offBody: "Nothing goes off until you turn it on.",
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
    pickTitle: "Choose your alarm",
    pickBody: "Pick the Life Dashboard Wake device in the card settings.",
    missingTitle: "Alarm not found",
    missingBody: "The entities of this alarm do not exist. Check the device in the card settings.",
    edDevice: "Alarm",
    edEntity: "Or its status sensor",
    edTitle: "Title (optional)",
    offWould: "Turn it on and it wakes you {when} at {time}.",
    nextAlarm: "Next alarm",
    nextShort: "Next {time}, {when}",
    dryRun: "Test mode",
    statusDry: "In test mode the lights stay off",
    statusRunning: "The alarm is running",
    untilStart: "until the alarm starts",
    unreachable: "Alarm not reachable",
    unreachableBody: "Home Assistant gets no answer from the alarm right now. Check that the integration is running.",
    lightDown: "{name} is not responding",
    lightsDown: "{names} are not responding",
    stopNote: "Lights off for today",
    stopNoteQuiet: "Only for today",
    mainDuringRun: "The switch at the top turns the alarm off for the coming days too.",
    mainSwitchRun: "Alarm, also the coming days",
    confirmStart: "Tap again to start",
    confirmEnd: "Tap again to end it",
    confirmRemove: "Tap again to remove",
    timeEvery: "Wake time every {weekday}",
    timeOnly: "Wake time only on {date}",
    skipAway: "Skipped, you weren't home",
    skipCalendar: "Skipped for your calendar",
    tagAway: "Not home",
    tagCalendar: "Calendar",
    tagPhone: "Phone",
    fromPhone: "Follows the alarm on your phone",
    rowAway: "{date}: skipped, you weren't home",
    rowCalendar: "{date}: skipped for your calendar",
    rowPhone: "{date}: alarm at {time}, from your phone",
    prevWeek: "Previous week",
    nextWeek: "Next week",
    range: "{from} to {to}",
    vacationNew: "New vacation",
    vacationAdd: "Add",
    vacationRemove: "Remove",
    edDays: "Days shown",
    edWeek1: "One week",
    edWeek2: "Two weeks",
    edPresets: "Quick times for one date",
    edPresetName: "Name",
    edPresetTime: "Time",
    edControls: "Controls",
    edFull: "Everything",
    edSnoozeOnly: "Only snooze and turn off (for a child)",
    edCompact: "Compact view",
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
    offBody: "Er gaat niets af tot je hem aanzet.",
    stepOf: "Stap {n} van {total}",
    offAt: "uit om {time}",
    backAt: "weer aan om {time}",
    snooze: "Snooze",
    stop: "Uitzetten",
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
    pickTitle: "Kies je wekker",
    pickBody: "Kies het apparaat van Life Dashboard Wake in de instellingen van de kaart.",
    missingTitle: "Wekker niet gevonden",
    missingBody: "De entiteiten van deze wekker bestaan niet. Controleer het apparaat in de instellingen van de kaart.",
    edDevice: "Wekker",
    edEntity: "Of de statussensor",
    edTitle: "Titel (optioneel)",
    offWould: "Zet je hem aan, dan wekt hij je {when} om {time}.",
    nextAlarm: "Volgende wekker",
    nextShort: "Volgende {time}, {when}",
    dryRun: "Proefstand",
    statusDry: "In de proefstand blijven de lampen uit",
    statusRunning: "De wekker loopt",
    untilStart: "tot de wekker begint",
    unreachable: "Wekker niet bereikbaar",
    unreachableBody: "Home Assistant krijgt nu geen antwoord van de wekker. Kijk of de integratie draait.",
    lightDown: "{name} reageert niet",
    lightsDown: "{names} reageren niet",
    stopNote: "Licht uit voor vandaag",
    stopNoteQuiet: "Alleen voor vandaag",
    mainDuringRun: "De schakelaar bovenaan zet de wekker helemaal uit, ook voor de komende dagen.",
    mainSwitchRun: "Wekker, ook de komende dagen",
    confirmStart: "Tik nogmaals om te starten",
    confirmEnd: "Tik nogmaals om te beëindigen",
    confirmRemove: "Tik nogmaals om weg te halen",
    timeEvery: "Wektijd elke {weekday}",
    timeOnly: "Wektijd alleen op {date}",
    skipAway: "Overgeslagen, je was niet thuis",
    skipCalendar: "Overgeslagen door je agenda",
    tagAway: "Niet thuis",
    tagCalendar: "Agenda",
    tagPhone: "Telefoon",
    fromPhone: "Volgt de wekker van je telefoon",
    rowAway: "{date}: overgeslagen, je was niet thuis",
    rowCalendar: "{date}: overgeslagen door je agenda",
    rowPhone: "{date}: wekker om {time}, van je telefoon",
    prevWeek: "Vorige week",
    nextWeek: "Volgende week",
    range: "{from} t/m {to}",
    vacationNew: "Nieuwe vakantie",
    vacationAdd: "Toevoegen",
    vacationRemove: "Weghalen",
    edDays: "Aantal dagen",
    edWeek1: "Eén week",
    edWeek2: "Twee weken",
    edPresets: "Snelknoppen voor één datum",
    edPresetName: "Naam",
    edPresetTime: "Tijd",
    edControls: "Bediening",
    edFull: "Alles",
    edSnoozeOnly: "Alleen snooze en uitzetten (kindstand)",
    edCompact: "Compacte weergave",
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
    offBody: "Nichts geht los, bis du ihn einschaltest.",
    stepOf: "Stufe {n} von {total}",
    offAt: "aus um {time}",
    backAt: "wieder an um {time}",
    snooze: "Schlummern",
    stop: "Ausschalten",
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
    pickTitle: "Wecker wählen",
    pickBody: "Wähle in den Karteneinstellungen das Gerät von Life Dashboard Wake.",
    missingTitle: "Wecker nicht gefunden",
    missingBody: "Die Entitäten dieses Weckers gibt es nicht. Prüfe das Gerät in den Karteneinstellungen.",
    edDevice: "Wecker",
    edEntity: "Oder der Statussensor",
    edTitle: "Titel (optional)",
    offWould: "Schaltest du ihn ein, weckt er dich {when} um {time}.",
    nextAlarm: "Nächster Wecker",
    nextShort: "Nächster {time}, {when}",
    dryRun: "Testmodus",
    statusDry: "Im Testmodus bleiben die Lampen aus",
    statusRunning: "Der Wecker läuft",
    untilStart: "bis der Wecker startet",
    unreachable: "Wecker nicht erreichbar",
    unreachableBody: "Home Assistant bekommt gerade keine Antwort vom Wecker. Prüfe, ob die Integration läuft.",
    lightDown: "{name} reagiert nicht",
    lightsDown: "{names} reagieren nicht",
    stopNote: "Licht aus für heute",
    stopNoteQuiet: "Nur für heute",
    mainDuringRun: "Der Schalter oben schaltet den Wecker ganz aus, auch für die nächsten Tage.",
    mainSwitchRun: "Wecker, auch die nächsten Tage",
    confirmStart: "Zum Starten erneut tippen",
    confirmEnd: "Zum Beenden erneut tippen",
    confirmRemove: "Zum Entfernen erneut tippen",
    timeEvery: "Weckzeit jeden {weekday}",
    timeOnly: "Weckzeit nur am {date}",
    skipAway: "Übersprungen, du warst nicht zu Hause",
    skipCalendar: "Übersprungen wegen deines Kalenders",
    tagAway: "Nicht da",
    tagCalendar: "Kalender",
    tagPhone: "Handy",
    fromPhone: "Folgt dem Wecker deines Handys",
    rowAway: "{date}: übersprungen, du warst nicht zu Hause",
    rowCalendar: "{date}: übersprungen wegen deines Kalenders",
    rowPhone: "{date}: Wecker um {time}, vom Handy",
    prevWeek: "Vorherige Woche",
    nextWeek: "Nächste Woche",
    range: "{from} bis {to}",
    vacationNew: "Neuer Urlaub",
    vacationAdd: "Hinzufügen",
    vacationRemove: "Entfernen",
    edDays: "Angezeigte Tage",
    edWeek1: "Eine Woche",
    edWeek2: "Zwei Wochen",
    edPresets: "Schnellzeiten für ein Datum",
    edPresetName: "Name",
    edPresetTime: "Uhrzeit",
    edControls: "Bedienung",
    edFull: "Alles",
    edSnoozeOnly: "Nur Schlummern und Ausschalten (für Kinder)",
    edCompact: "Kompakte Ansicht",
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
    offBody: "No sonará nada hasta que la actives.",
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
    pickTitle: "Elige tu alarma",
    pickBody: "Elige el dispositivo de Life Dashboard Wake en los ajustes de la tarjeta.",
    missingTitle: "Alarma no encontrada",
    missingBody: "Las entidades de esta alarma no existen. Revisa el dispositivo en los ajustes de la tarjeta.",
    edDevice: "Alarma",
    edEntity: "O su sensor de estado",
    edTitle: "Título (opcional)",
    offWould: "Si la activas, te despierta {when} a las {time}.",
    nextAlarm: "Próxima alarma",
    nextShort: "Próxima {time}, {when}",
    dryRun: "Modo de prueba",
    statusDry: "En modo de prueba las luces siguen apagadas",
    statusRunning: "La alarma está en marcha",
    untilStart: "hasta que empiece la alarma",
    unreachable: "Alarma no disponible",
    unreachableBody: "Home Assistant no recibe respuesta de la alarma ahora mismo. Comprueba que la integración funciona.",
    lightDown: "{name} no responde",
    lightsDown: "{names} no responden",
    stopNote: "Luz apagada por hoy",
    stopNoteQuiet: "Solo por hoy",
    mainDuringRun: "El interruptor de arriba apaga la alarma del todo, también los próximos días.",
    mainSwitchRun: "Alarma, también los próximos días",
    confirmStart: "Toca otra vez para empezar",
    confirmEnd: "Toca otra vez para terminar",
    confirmRemove: "Toca otra vez para quitar",
    timeEvery: "Hora de despertar cada {weekday}",
    timeOnly: "Hora de despertar solo el {date}",
    skipAway: "Omitida, no estabas en casa",
    skipCalendar: "Omitida por tu calendario",
    tagAway: "Fuera",
    tagCalendar: "Calendario",
    tagPhone: "Teléfono",
    fromPhone: "Sigue la alarma de tu teléfono",
    rowAway: "{date}: omitida, no estabas en casa",
    rowCalendar: "{date}: omitida por tu calendario",
    rowPhone: "{date}: alarma a las {time}, del teléfono",
    prevWeek: "Semana anterior",
    nextWeek: "Semana siguiente",
    range: "{from} al {to}",
    vacationNew: "Nuevas vacaciones",
    vacationAdd: "Añadir",
    vacationRemove: "Quitar",
    edDays: "Días visibles",
    edWeek1: "Una semana",
    edWeek2: "Dos semanas",
    edPresets: "Horas rápidas para una fecha",
    edPresetName: "Nombre",
    edPresetTime: "Hora",
    edControls: "Controles",
    edFull: "Todo",
    edSnoozeOnly: "Solo posponer y apagar (para niños)",
    edCompact: "Vista compacta",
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
    offBody: "Rien ne se déclenche tant que vous ne l'activez pas.",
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
    pickTitle: "Choisissez votre réveil",
    pickBody: "Choisissez l'appareil Life Dashboard Wake dans les réglages de la carte.",
    missingTitle: "Réveil introuvable",
    missingBody: "Les entités de ce réveil n'existent pas. Vérifiez l'appareil dans les réglages de la carte.",
    edDevice: "Réveil",
    edEntity: "Ou son capteur d'état",
    edTitle: "Titre (facultatif)",
    offWould: "Activez-le et il vous réveille {when} à {time}.",
    nextAlarm: "Prochain réveil",
    nextShort: "Prochain {time}, {when}",
    dryRun: "Mode test",
    statusDry: "En mode test, les lampes restent éteintes",
    statusRunning: "Le réveil est en cours",
    untilStart: "avant le début du réveil",
    unreachable: "Réveil injoignable",
    unreachableBody: "Home Assistant ne reçoit pas de réponse du réveil pour l'instant. Vérifiez que l'intégration fonctionne.",
    lightDown: "{name} ne répond pas",
    lightsDown: "{names} ne répondent pas",
    stopNote: "Lumière éteinte pour aujourd'hui",
    stopNoteQuiet: "Seulement pour aujourd'hui",
    mainDuringRun: "L'interrupteur en haut désactive le réveil complètement, aussi pour les jours suivants.",
    mainSwitchRun: "Réveil, aussi les jours suivants",
    confirmStart: "Touchez encore pour démarrer",
    confirmEnd: "Touchez encore pour terminer",
    confirmRemove: "Touchez encore pour retirer",
    timeEvery: "Heure du réveil chaque {weekday}",
    timeOnly: "Heure du réveil seulement le {date}",
    skipAway: "Ignoré, vous n'étiez pas là",
    skipCalendar: "Ignoré à cause de votre agenda",
    tagAway: "Absent",
    tagCalendar: "Agenda",
    tagPhone: "Téléphone",
    fromPhone: "Suit le réveil de votre téléphone",
    rowAway: "{date} : ignoré, vous n'étiez pas là",
    rowCalendar: "{date} : ignoré à cause de votre agenda",
    rowPhone: "{date} : réveil à {time}, du téléphone",
    prevWeek: "Semaine précédente",
    nextWeek: "Semaine suivante",
    range: "du {from} au {to}",
    vacationNew: "Nouvelles vacances",
    vacationAdd: "Ajouter",
    vacationRemove: "Retirer",
    edDays: "Jours affichés",
    edWeek1: "Une semaine",
    edWeek2: "Deux semaines",
    edPresets: "Heures rapides pour une date",
    edPresetName: "Nom",
    edPresetTime: "Heure",
    edControls: "Commandes",
    edFull: "Tout",
    edSnoozeOnly: "Seulement répéter et éteindre (pour un enfant)",
    edCompact: "Vue compacte",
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
    offBody: "Non suona nulla finché non la riattivi.",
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
    pickTitle: "Scegli la sveglia",
    pickBody: "Scegli il dispositivo di Life Dashboard Wake nelle impostazioni della scheda.",
    missingTitle: "Sveglia non trovata",
    missingBody: "Le entità di questa sveglia non esistono. Controlla il dispositivo nelle impostazioni della scheda.",
    edDevice: "Sveglia",
    edEntity: "Oppure il sensore di stato",
    edTitle: "Titolo (facoltativo)",
    offWould: "Se la attivi, ti sveglia {when} alle {time}.",
    nextAlarm: "Prossima sveglia",
    nextShort: "Prossima {time}, {when}",
    dryRun: "Modalità prova",
    statusDry: "In modalità prova le luci restano spente",
    statusRunning: "La sveglia è in corso",
    untilStart: "all'avvio della sveglia",
    unreachable: "Sveglia non raggiungibile",
    unreachableBody: "Home Assistant non riceve risposta dalla sveglia in questo momento. Controlla che l'integrazione sia attiva.",
    lightDown: "{name} non risponde",
    lightsDown: "{names} non rispondono",
    stopNote: "Luce spenta per oggi",
    stopNoteQuiet: "Solo per oggi",
    mainDuringRun: "L'interruttore in alto spegne la sveglia del tutto, anche per i prossimi giorni.",
    mainSwitchRun: "Sveglia, anche i prossimi giorni",
    confirmStart: "Tocca di nuovo per avviare",
    confirmEnd: "Tocca di nuovo per terminare",
    confirmRemove: "Tocca di nuovo per rimuovere",
    timeEvery: "Ora della sveglia ogni {weekday}",
    timeOnly: "Ora della sveglia solo il {date}",
    skipAway: "Saltata, non eri in casa",
    skipCalendar: "Saltata per il tuo calendario",
    tagAway: "Fuori casa",
    tagCalendar: "Calendario",
    tagPhone: "Telefono",
    fromPhone: "Segue la sveglia del telefono",
    rowAway: "{date}: saltata, non eri in casa",
    rowCalendar: "{date}: saltata per il tuo calendario",
    rowPhone: "{date}: sveglia alle {time}, dal telefono",
    prevWeek: "Settimana precedente",
    nextWeek: "Settimana successiva",
    range: "dal {from} al {to}",
    vacationNew: "Nuova vacanza",
    vacationAdd: "Aggiungi",
    vacationRemove: "Rimuovi",
    edDays: "Giorni mostrati",
    edWeek1: "Una settimana",
    edWeek2: "Due settimane",
    edPresets: "Orari rapidi per una data",
    edPresetName: "Nome",
    edPresetTime: "Ora",
    edControls: "Comandi",
    edFull: "Tutto",
    edSnoozeOnly: "Solo posticipa e spegni (per bambini)",
    edCompact: "Vista compatta",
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
    offBody: "Nada dispara até o ligar.",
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
    pickTitle: "Escolha o alarme",
    pickBody: "Escolha o dispositivo do Life Dashboard Wake nas definições do cartão.",
    missingTitle: "Alarme não encontrado",
    missingBody: "As entidades deste alarme não existem. Verifique o dispositivo nas definições do cartão.",
    edDevice: "Alarme",
    edEntity: "Ou o sensor de estado",
    edTitle: "Título (opcional)",
    offWould: "Se o ligar, acorda-o {when} às {time}.",
    nextAlarm: "Próximo alarme",
    nextShort: "Próximo {time}, {when}",
    dryRun: "Modo de teste",
    statusDry: "No modo de teste as luzes ficam apagadas",
    statusRunning: "O alarme está a decorrer",
    untilStart: "até o alarme começar",
    unreachable: "Alarme inacessível",
    unreachableBody: "O Home Assistant não recebe resposta do alarme neste momento. Verifique se a integração está a funcionar.",
    lightDown: "{name} não responde",
    lightsDown: "{names} não respondem",
    stopNote: "Luz apagada por hoje",
    stopNoteQuiet: "Só por hoje",
    mainDuringRun: "O interruptor no topo desliga o alarme por completo, também nos próximos dias.",
    mainSwitchRun: "Alarme, também os próximos dias",
    confirmStart: "Toque de novo para iniciar",
    confirmEnd: "Toque de novo para terminar",
    confirmRemove: "Toque de novo para remover",
    timeEvery: "Hora de despertar cada {weekday}",
    timeOnly: "Hora de despertar só em {date}",
    skipAway: "Ignorado, não estava em casa",
    skipCalendar: "Ignorado pelo seu calendário",
    tagAway: "Fora",
    tagCalendar: "Calendário",
    tagPhone: "Telemóvel",
    fromPhone: "Segue o alarme do telemóvel",
    rowAway: "{date}: ignorado, não estava em casa",
    rowCalendar: "{date}: ignorado pelo seu calendário",
    rowPhone: "{date}: alarme às {time}, do telemóvel",
    prevWeek: "Semana anterior",
    nextWeek: "Semana seguinte",
    range: "{from} a {to}",
    vacationNew: "Novas férias",
    vacationAdd: "Adicionar",
    vacationRemove: "Remover",
    edDays: "Dias visíveis",
    edWeek1: "Uma semana",
    edWeek2: "Duas semanas",
    edPresets: "Horas rápidas para uma data",
    edPresetName: "Nome",
    edPresetTime: "Hora",
    edControls: "Controlos",
    edFull: "Tudo",
    edSnoozeOnly: "Só adiar e desligar (para crianças)",
    edCompact: "Vista compacta",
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
    offBody: "オンにするまで何も作動しません。",
    stepOf: "ステップ {n}/{total}",
    offAt: "{time}に消灯",
    backAt: "{time}に再開",
    snooze: "スヌーズ",
    stop: "止める",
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
    pickTitle: "アラームを選択",
    pickBody: "カードの設定でLife Dashboard Wakeのデバイスを選んでください。",
    missingTitle: "アラームが見つかりません",
    missingBody: "このアラームのエンティティが存在しません。カードの設定でデバイスを確認してください。",
    edDevice: "アラーム",
    edEntity: "またはステータスセンサー",
    edTitle: "タイトル(任意)",
    offWould: "オンにすると{when}の{time}に起こします。",
    nextAlarm: "次のアラーム",
    nextShort: "次は{when} {time}",
    dryRun: "テストモード",
    statusDry: "テストモードのためライトは点きません",
    statusRunning: "アラーム作動中",
    untilStart: "アラーム開始まで",
    unreachable: "アラームに接続できません",
    unreachableBody: "Home Assistantがアラームから応答を受け取れません。統合が動作しているか確認してください。",
    lightDown: "{name}が応答しません",
    lightsDown: "{names}が応答しません",
    stopNote: "今日はライトを消す",
    stopNoteQuiet: "今日だけ",
    mainDuringRun: "上のスイッチはアラームを完全にオフにします。翌日以降も鳴りません。",
    mainSwitchRun: "アラーム(翌日以降も)",
    confirmStart: "もう一度タップで開始",
    confirmEnd: "もう一度タップで終了",
    confirmRemove: "もう一度タップで削除",
    timeEvery: "毎週{weekday}の起床時刻",
    timeOnly: "{date}のみの起床時刻",
    skipAway: "不在だったためスキップ",
    skipCalendar: "カレンダーによりスキップ",
    tagAway: "不在",
    tagCalendar: "カレンダー",
    tagPhone: "スマホ",
    fromPhone: "スマホのアラームに合わせます",
    rowAway: "{date}: 不在だったためスキップ",
    rowCalendar: "{date}: カレンダーによりスキップ",
    rowPhone: "{date}: {time}にアラーム(スマホ)",
    prevWeek: "前の週",
    nextWeek: "次の週",
    range: "{from}から{to}",
    vacationNew: "新しい休暇",
    vacationAdd: "追加",
    vacationRemove: "削除",
    edDays: "表示する日数",
    edWeek1: "1週間",
    edWeek2: "2週間",
    edPresets: "1日だけのクイック時刻",
    edPresetName: "名前",
    edPresetTime: "時刻",
    edControls: "操作",
    edFull: "すべて",
    edSnoozeOnly: "スヌーズと停止のみ(子ども用)",
    edCompact: "コンパクト表示",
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
    offBody: "开启前不会触发。",
    stepOf: "第{n}步,共{total}步",
    offAt: "{time}关灯",
    backAt: "{time}再次亮起",
    snooze: "贪睡",
    stop: "关掉",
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
    pickTitle: "选择闹钟",
    pickBody: "在卡片设置中选择 Life Dashboard Wake 设备。",
    missingTitle: "未找到闹钟",
    missingBody: "此闹钟的实体不存在。请在卡片设置中检查设备。",
    edDevice: "闹钟",
    edEntity: "或其状态传感器",
    edTitle: "标题(可选)",
    offWould: "开启后将在{when}{time}叫醒你。",
    nextAlarm: "下一个闹钟",
    nextShort: "下一个 {when} {time}",
    dryRun: "测试模式",
    statusDry: "测试模式下灯不会亮",
    statusRunning: "闹钟正在运行",
    untilStart: "距离闹钟开始",
    unreachable: "无法连接闹钟",
    unreachableBody: "Home Assistant 目前收不到闹钟的响应。请检查集成是否在运行。",
    lightDown: "{name}没有响应",
    lightsDown: "{names}没有响应",
    stopNote: "今天关灯",
    stopNoteQuiet: "仅限今天",
    mainDuringRun: "顶部的开关会彻底关闭闹钟,之后几天也不会响。",
    mainSwitchRun: "闹钟,包括之后几天",
    confirmStart: "再点一次开始",
    confirmEnd: "再点一次结束",
    confirmRemove: "再点一次删除",
    timeEvery: "每{weekday}的唤醒时间",
    timeOnly: "仅{date}的唤醒时间",
    skipAway: "已跳过,你不在家",
    skipCalendar: "因日历已跳过",
    tagAway: "不在家",
    tagCalendar: "日历",
    tagPhone: "手机",
    fromPhone: "跟随手机闹钟",
    rowAway: "{date}:已跳过,你不在家",
    rowCalendar: "{date}:因日历已跳过",
    rowPhone: "{date}:{time}闹钟,来自手机",
    prevWeek: "上一周",
    nextWeek: "下一周",
    range: "{from}至{to}",
    vacationNew: "新的休假",
    vacationAdd: "添加",
    vacationRemove: "删除",
    edDays: "显示天数",
    edWeek1: "一周",
    edWeek2: "两周",
    edPresets: "单日快捷时间",
    edPresetName: "名称",
    edPresetTime: "时间",
    edControls: "控制",
    edFull: "全部",
    edSnoozeOnly: "仅贪睡和关闭(儿童)",
    edCompact: "紧凑视图",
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
    offBody: "चालू करने तक कुछ नहीं चलेगा।",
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
    pickTitle: "अपना अलार्म चुनें",
    pickBody: "कार्ड की सेटिंग में Life Dashboard Wake का डिवाइस चुनें।",
    missingTitle: "अलार्म नहीं मिला",
    missingBody: "इस अलार्म की एंटिटी मौजूद नहीं हैं। कार्ड की सेटिंग में डिवाइस जाँचें।",
    edDevice: "अलार्म",
    edEntity: "या उसका स्टेटस सेंसर",
    edTitle: "शीर्षक (वैकल्पिक)",
    offWould: "चालू करने पर यह आपको {when} {time} पर जगाएगा।",
    nextAlarm: "अगला अलार्म",
    nextShort: "अगला {when} {time}",
    dryRun: "परीक्षण मोड",
    statusDry: "परीक्षण मोड में लाइटें बंद रहती हैं",
    statusRunning: "अलार्म चल रहा है",
    untilStart: "अलार्म शुरू होने तक",
    unreachable: "अलार्म से संपर्क नहीं",
    unreachableBody: "Home Assistant को अभी अलार्म से जवाब नहीं मिल रहा। देखें कि इंटीग्रेशन चल रहा है।",
    lightDown: "{name} जवाब नहीं दे रहा",
    lightsDown: "{names} जवाब नहीं दे रहे",
    stopNote: "आज के लिए लाइट बंद",
    stopNoteQuiet: "सिर्फ़ आज के लिए",
    mainDuringRun: "ऊपर का स्विच अलार्म को पूरी तरह बंद करता है, आने वाले दिनों के लिए भी।",
    mainSwitchRun: "अलार्म, आने वाले दिनों के लिए भी",
    confirmStart: "शुरू करने के लिए फिर टैप करें",
    confirmEnd: "खत्म करने के लिए फिर टैप करें",
    confirmRemove: "हटाने के लिए फिर टैप करें",
    timeEvery: "हर {weekday} जागने का समय",
    timeOnly: "सिर्फ़ {date} जागने का समय",
    skipAway: "छोड़ा गया, आप घर पर नहीं थे",
    skipCalendar: "आपके कैलेंडर की वजह से छोड़ा गया",
    tagAway: "घर पर नहीं",
    tagCalendar: "कैलेंडर",
    tagPhone: "फ़ोन",
    fromPhone: "आपके फ़ोन के अलार्म के अनुसार",
    rowAway: "{date}: छोड़ा गया, आप घर पर नहीं थे",
    rowCalendar: "{date}: कैलेंडर की वजह से छोड़ा गया",
    rowPhone: "{date}: {time} पर अलार्म, फ़ोन से",
    prevWeek: "पिछला हफ़्ता",
    nextWeek: "अगला हफ़्ता",
    range: "{from} से {to}",
    vacationNew: "नई छुट्टी",
    vacationAdd: "जोड़ें",
    vacationRemove: "हटाएँ",
    edDays: "दिखाए गए दिन",
    edWeek1: "एक हफ़्ता",
    edWeek2: "दो हफ़्ते",
    edPresets: "एक तारीख़ के लिए झटपट समय",
    edPresetName: "नाम",
    edPresetTime: "समय",
    edControls: "नियंत्रण",
    edFull: "सब कुछ",
    edSnoozeOnly: "सिर्फ़ स्नूज़ और बंद (बच्चों के लिए)",
    edCompact: "कॉम्पैक्ट दृश्य",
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
    offBody: "لن يعمل شيء حتى تفعّله.",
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
    pickTitle: "اختر المنبّه",
    pickBody: "اختر جهاز Life Dashboard Wake في إعدادات البطاقة.",
    missingTitle: "المنبّه غير موجود",
    missingBody: "كيانات هذا المنبّه غير موجودة. تحقق من الجهاز في إعدادات البطاقة.",
    edDevice: "المنبّه",
    edEntity: "أو مستشعر الحالة",
    edTitle: "العنوان (اختياري)",
    offWould: "إذا فعّلته فسيوقظك {when} في {time}.",
    nextAlarm: "المنبّه التالي",
    nextShort: "التالي {when} {time}",
    dryRun: "وضع التجربة",
    statusDry: "في وضع التجربة تبقى الأضواء مطفأة",
    statusRunning: "المنبّه يعمل",
    untilStart: "حتى يبدأ المنبّه",
    unreachable: "تعذّر الوصول إلى المنبّه",
    unreachableBody: "لا يتلقى Home Assistant ردًا من المنبّه الآن. تحقق من أن التكامل يعمل.",
    lightDown: "{name} لا يستجيب",
    lightsDown: "{names} لا تستجيب",
    stopNote: "إطفاء الضوء لليوم",
    stopNoteQuiet: "لليوم فقط",
    mainDuringRun: "المفتاح في الأعلى يوقف المنبّه تمامًا، في الأيام القادمة أيضًا.",
    mainSwitchRun: "المنبّه، والأيام القادمة أيضًا",
    confirmStart: "اضغط مرة أخرى للبدء",
    confirmEnd: "اضغط مرة أخرى للإنهاء",
    confirmRemove: "اضغط مرة أخرى للإزالة",
    timeEvery: "وقت الاستيقاظ أيام {weekday}",
    timeOnly: "وقت الاستيقاظ في {date} فقط",
    skipAway: "تم التخطي، لم تكن في المنزل",
    skipCalendar: "تم التخطي بسبب تقويمك",
    tagAway: "خارج المنزل",
    tagCalendar: "التقويم",
    tagPhone: "الهاتف",
    fromPhone: "يتبع منبّه هاتفك",
    rowAway: "{date}: تم التخطي، لم تكن في المنزل",
    rowCalendar: "{date}: تم التخطي بسبب تقويمك",
    rowPhone: "{date}: المنبّه في {time}، من الهاتف",
    prevWeek: "الأسبوع السابق",
    nextWeek: "الأسبوع التالي",
    range: "{from} إلى {to}",
    vacationNew: "إجازة جديدة",
    vacationAdd: "إضافة",
    vacationRemove: "إزالة",
    edDays: "الأيام المعروضة",
    edWeek1: "أسبوع واحد",
    edWeek2: "أسبوعان",
    edPresets: "أوقات سريعة ليوم واحد",
    edPresetName: "الاسم",
    edPresetTime: "الوقت",
    edControls: "التحكم",
    edFull: "الكل",
    edSnoozeOnly: "الغفوة والإيقاف فقط (للأطفال)",
    edCompact: "عرض مضغوط",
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

// ---------------------------------------------------------------- the card's own settings

export const DAY_COUNTS = [7, 14];
export const CONTROLS = ["full", "snooze_only"];
// How far ahead the card can page, in days: as far as get_schedule looks.
export const REACH = 31;
const MAX_PRESETS = 6;

/**
 * The card configuration, checked and with its defaults: `days` 7 or 14, `controls` full or
 * snooze_only, `compact` and `presets` as { name, minutes }. A preset without a name or a
 * time is left out, as the editor has it while it is being typed.
 */
export function readConfig(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("Invalid configuration");
  for (const key of ["device_id", "entity", "title"]) {
    if (config[key] !== undefined && config[key] !== null && typeof config[key] !== "string") {
      throw new Error(`\`${key}\` must be text`);
    }
  }
  const unset = (value) => value === undefined || value === null || value === "";
  const days = unset(config.days) ? 7 : Number(config.days);
  if (!DAY_COUNTS.includes(days)) throw new Error("`days` must be 7 or 14");
  const controls = unset(config.controls) ? "full" : config.controls;
  if (!CONTROLS.includes(controls)) throw new Error("`controls` must be full or snooze_only");
  if (!unset(config.compact) && typeof config.compact !== "boolean") throw new Error("`compact` must be true or false");
  if (!unset(config.presets) && !Array.isArray(config.presets)) throw new Error("`presets` must be a list of names and times");
  const presets = (Array.isArray(config.presets) ? config.presets : [])
    .map((item) => ({
      name: typeof item?.name === "string" ? item.name.trim() : "",
      minutes: parseClock(typeof item?.time === "string" ? item.time : ""),
    }))
    .filter((item) => item.name && item.minutes !== null)
    .slice(0, MAX_PRESETS);
  return { ...config, days, controls, compact: config.compact === true, presets };
}

/** The furthest the window of `count` days can be paged on, in whole weeks. */
export function maxOffset(count) {
  return Math.max(0, Math.floor((REACH - count) / 7) * 7);
}

// ---------------------------------------------------------------- what the integration tells

function finite(value) {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * The `exceptions` attribute as a map from date to { skip, time, shift, effective }. Each
 * entry of the list is { date, skip: true }, { date, time: "05:15" } or { date,
 * shift_minutes: -120 }, with `effective` the wake time the integration really keeps.
 */
export function readExceptions(list) {
  const out = new Map();
  for (const item of Array.isArray(list) ? list : []) {
    if (!item || typeof item !== "object" || dateValue(item.date) === null) continue;
    const time = parseClock(item.time);
    const shift = finite(item.shift_minutes);
    const effective = parseClock(item.effective);
    if (item.skip === true) out.set(item.date, { skip: true, time: null, shift: null, effective: null });
    else if (time !== null) out.set(item.date, { skip: false, time, shift: null, effective });
    else if (shift !== null) out.set(item.date, { skip: false, time: null, shift: Math.round(shift), effective });
  }
  return out;
}

/**
 * The `vacations` attribute: periods of { start, end }, both dates included, in order.
 * Overlapping periods become one; periods that only touch stay two, so each can go.
 */
export function readVacations(list) {
  const periods = (Array.isArray(list) ? list : [])
    .filter((item) => item && typeof item === "object" && dateValue(item.start) !== null &&
      dateValue(item.end) !== null && item.end >= item.start)
    .map(({ start, end }) => ({ start, end }))
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const merged = [];
  for (const period of periods) {
    const last = merged[merged.length - 1];
    if (last && period.start <= last.end) {
      if (period.end > last.end) last.end = period.end;
    } else merged.push(period);
  }
  return merged;
}

// Why the integration can leave out a day the schedule has.
export const SKIP_REASONS = ["away", "calendar"];

/**
 * The answer of get_schedule, { days: [{ date, wake, source, skipped_reason }] }, as a map
 * from date to { source, reason, wake } with the wake in minutes since midnight.
 */
export function readSchedule(response, timeZone) {
  const out = new Map();
  for (const day of Array.isArray(response?.days) ? response.days : []) {
    if (!day || typeof day !== "object" || dateValue(day.date) === null) continue;
    const wake = toInstant(day.wake);
    out.set(day.date, {
      source: typeof day.source === "string" ? day.source : null,
      reason: typeof day.skipped_reason === "string" ? day.skipped_reason : null,
      wake: wake === null ? null : clockMinutes(wake, timeZone),
    });
  }
  return out;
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
 * The days from `start` on. A row is one date: what the schedule says for its weekday
 * (`base`, `dayOn`), what happens on this date (`kind`: on, off, skipped or vacation), when
 * (`wake`, minutes since midnight), how far that is from the schedule (`shift`), why the
 * integration leaves it out (`reason`: away or calendar), whether the phone sets it
 * (`phone`), and where the light sits on the timeline (`start`, `rampEnd`, `end`).
 * `schedule` is what get_schedule and the sensors tell about single dates.
 */
export function weekPlan({ today, start = today, nowMinutes = null, days = {}, exceptions = new Map(), vacations = [],
  ramp = DEFAULT_RAMP, count = 7, schedule = null }) {
  const rows = [];
  const clamp = (minutes) => Math.min(Math.max(minutes, 0), DAY_MINUTES - 1);
  for (let index = 0; index < count; index += 1) {
    const date = addDays(start, index);
    const weekday = DAYS[weekdayIndex(date)];
    const base = finite(days[weekday]?.time);
    const dayOn = base !== null && days[weekday]?.on !== false;
    const exception = exceptions.get(date) ?? null;
    const vacation = vacations.find((period) => date >= period.start && date <= period.end) ?? null;
    const row = { date, weekday, today: date === today, base, dayOn, exception, vacation, kind: "off", wake: null,
      shift: null, once: false, reason: null, phone: false, start: null, rampEnd: null, end: null, past: false };
    let anchor = null;
    if (vacation) {
      row.kind = "vacation";
    } else if (exception?.skip) {
      row.kind = dayOn ? "skipped" : "off";
      if (dayOn) anchor = base;
    } else if (exception && exception.time !== null) {
      row.kind = "on";
      row.wake = exception.time;
      row.once = !dayOn;
    } else if (dayOn) {
      // A shift stays within its own date, as the integration keeps it.
      row.kind = "on";
      row.wake = clamp(base + (exception?.shift ?? 0));
    }
    // Where the integration says a changed date really lands goes before the card's own sum.
    if (row.kind === "on" && exception?.effective !== null && exception?.effective !== undefined) row.wake = exception.effective;
    const told = schedule?.get(date);
    if (told && row.kind !== "vacation") {
      const reason = SKIP_REASONS.includes(told.reason) ? told.reason : SKIP_REASONS.includes(told.source) ? told.source : null;
      if (reason && row.kind === "on") {
        row.kind = "skipped";
        row.reason = reason;
        anchor = row.wake;
        row.wake = null;
        row.once = false;
      } else if (!reason && told.source === "phone" && told.wake !== null) {
        row.kind = "on";
        row.wake = told.wake;
        row.phone = true;
        row.once = false;
      }
    }
    if (row.kind === "on") {
      anchor = row.wake;
      if (dayOn && !row.phone && !row.once) row.shift = row.wake - base || null;
    }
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
    return row.exception?.skip ? clear : { service: "set_exception", data: { date: row.date, skip: true } };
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

/**
 * The service call that gives one date its own wake time, from the time field or a preset.
 * On a day that is off it becomes a one-off alarm. The time of the schedule takes the date
 * back to the schedule, unless the integration had left the date out for a reason of its own.
 */
export function timeRequest(row, minutes) {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes) || row.kind === "vacation") return null;
  if (row.kind === "on" && !row.phone && minutes === row.wake) return null;
  if (row.dayOn && minutes === row.base && !row.reason && !row.phone) {
    return row.exception ? { service: "clear_exception", data: { date: row.date } } : null;
  }
  return { service: "set_exception", data: { date: row.date, time: clockText(minutes) } };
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
  return [ids.main, ids.status, ids.next, ids.today, ...DAYS.flatMap((day) => [ids.days[day].time, ids.days[day].switch])].filter(Boolean);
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

/** What a person calls an entity: its friendly name, its name in the registry, or its id in words. */
export function entityName(hass, entityId) {
  const named = hass?.states?.[entityId]?.attributes?.friendly_name || hass?.entities?.[entityId]?.name;
  if (typeof named === "string" && named.trim()) return named.trim();
  return String(entityId).split(".").pop().replace(/_/g, " ");
}

/** The name of the alarm: its device as the user named it, else its main switch. */
export function alarmName(hass, ids) {
  const device = ids?.deviceId ? hass?.devices?.[ids.deviceId] : null;
  const name = device?.name_by_user || device?.name || hass?.states?.[ids?.main]?.attributes?.friendly_name;
  return typeof name === "string" && name.trim() ? name.trim() : null;
}

const GONE = ["unavailable", "unknown"];

/**
 * Everything the card draws, read from the states of one alarm. Null when none of it exists.
 * `view` picks the window: `count` days from `offset` days after today, and `schedule` is the
 * last answer of get_schedule as readSchedule gives it.
 */
export function readModel(hass, ids, now = Date.now(), view = {}) {
  const states = hass?.states ?? {};
  const state = (id) => (id ? states[id] : undefined);
  if (!ids || !entityList(ids).some((id) => state(id))) return null;
  const { timeZone } = localeSettings(hass);
  const count = DAY_COUNTS.includes(view.count) ? view.count : 7;
  const offset = Math.min(Math.max(Math.round((finite(view.offset) ?? 0) / 7) * 7, 0), maxOffset(count));
  const nextState = state(ids.next);
  const statusState = state(ids.status);
  const mainState = state(ids.main);
  const todayState = state(ids.today);
  // A next alarm that is unknown is no alarm planned; the switch and the status have no such meaning.
  const unreachable = GONE.includes(mainState?.state) || GONE.includes(statusState?.state) || nextState?.state === "unavailable";
  const attributes = nextState?.attributes ?? {};
  const statusAttributes = statusState?.attributes ?? {};
  const next = toInstant(nextState?.state);
  const ramp = readRamp(attributes, next);
  const exceptions = readExceptions(attributes.exceptions);
  const vacations = readVacations(attributes.vacations);
  const enabled = mainState && !GONE.includes(mainState.state) ? mainState.state === "on" : true;
  const days = {};
  for (const day of DAYS) {
    const toggle = state(ids.days[day].switch);
    days[day] = { time: parseClock(state(ids.days[day].time)?.state), on: toggle ? toggle.state === "on" : true };
  }
  const today = dayKey(now, timeZone);
  const nowMinutes = clockMinutes(now, timeZone);
  const source = typeof attributes.source === "string" ? attributes.source : null;
  const schedule = new Map(view.schedule instanceof Map ? view.schedule : []);
  // The sensors are newer than the last answer of get_schedule.
  const todaySource = todayState?.attributes?.source;
  if (SKIP_REASONS.includes(todaySource)) schedule.set(today, { source: todaySource, reason: todaySource, wake: null });
  if (source === "phone" && next !== null) {
    schedule.set(dayKey(next, timeZone), { source: "phone", reason: null, wake: clockMinutes(next, timeZone) });
  }
  const plan = { today, nowMinutes, days, exceptions, vacations, ramp, schedule };
  const rows = weekPlan({ ...plan, start: addDays(today, offset), count });
  // What the alarm would do if it were on, for a card that says it is off.
  let would = null;
  if (!enabled) {
    const row = weekPlan({ ...plan, count: REACH }).find((item) => item.kind === "on" && !(item.today && nowMinutes >= item.start));
    if (row) would = { date: row.date, wake: row.wake };
  }
  const status = STATUSES.includes(statusState?.state) ? statusState.state : enabled ? "scheduled" : "off";
  let live = null;
  if (!unreachable && (status === "ramping" || status === "holding" || status === "snoozed")) {
    const rampStart = toInstant(statusAttributes.ramp_start);
    const steps = finite(statusAttributes.step_count);
    live = {
      rampStart,
      rampEnd: toInstant(statusAttributes.ramp_end) ?? (rampStart === null ? null : rampStart + ramp.minutes * MIN),
      endsAt: toInstant(statusAttributes.ends_at),
      step: finite(statusAttributes.step),
      stepCount: steps !== null && steps > 0 ? steps : ramp.steps.length,
    };
  }
  const lights = Array.isArray(statusAttributes.unavailable_lights) ? statusAttributes.unavailable_lights : [];
  return {
    ids,
    name: alarmName(hass, ids),
    target: ids.deviceId ? { device_id: ids.deviceId } : { entity_id: ids.status },
    enabled,
    // A switch that does not answer has no position to show.
    mainKnown: Boolean(mainState) && !GONE.includes(mainState.state),
    status,
    unreachable,
    dryRun: statusAttributes.dry_run === true || attributes.dry_run === true,
    controlLights: attributes.control_lights !== false,
    source,
    next,
    rampStart: toInstant(attributes.ramp_start) ?? (next === null ? null : next - ramp.lead * MIN),
    presenceOk: attributes.presence_ok !== false,
    ramp,
    vacations,
    vacation: vacations.find((period) => today >= period.start && today <= period.end) ?? null,
    today,
    nowMinutes,
    count,
    offset,
    rows,
    axis: axisFor(rows),
    live,
    would,
    timesKnown: DAYS.some((day) => days[day].time !== null),
    unavailableLights: [...new Set(lights.filter((id) => typeof id === "string" && id))]
      .map((id) => ({ id, name: entityName(hass, id) })),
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

const listFormats = new Map();
function listFormat(language, type = "unit") {
  const key = `${language}|${type}`;
  if (!listFormats.has(key)) listFormats.set(key, new Intl.ListFormat(language, { style: "long", type }));
  return listFormats.get(key);
}

/**
 * "9h 40m", or "2d 5h" from a day on, in the user's language. `long` writes the units out,
 * "9 hours, 40 minutes", for a screen reader that would read "m" as metres.
 */
export function formatDuration(minutes, language = "en", display = "narrow") {
  if (!(minutes >= 0) || !Number.isFinite(minutes)) return "";
  const style = display === "long" ? "long" : "narrow";
  const total = Math.round(minutes);
  const days = Math.floor(total / DAY_MINUTES);
  const hours = Math.floor((total % DAY_MINUTES) / 60);
  const rest = total % 60;
  const parts = [];
  if (days) parts.push(unitFormat(language, "day", style).format(days));
  if (hours) parts.push(unitFormat(language, "hour", style).format(hours));
  if ((rest && !days) || !parts.length) parts.push(unitFormat(language, "minute", style).format(rest));
  return style === "long" ? listFormat(language).format(parts) : parts.join(" ");
}

/** "-2h" or "+30m": how far a date sits from the schedule. */
export function formatShift(minutes, language = "en") {
  return `${minutes < 0 ? "-" : "+"}${formatDuration(Math.abs(minutes), language)}`;
}

/** Names as a list, "A, B and C", in the user's language. */
export function formatList(names, language = "en") {
  return listFormat(language, "conjunction").format(names);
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

/** "today", "tomorrow, Friday 4 December" or "Monday 7 December"; `short` gives "Mon 7". */
export function formatWhen(key, today, language = "en", short = false) {
  const distance = daysBetween(today, key);
  if (distance !== 0 && distance !== 1) return formatDay(key, language, short ? "short" : "long");
  const relative = new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(distance, "day");
  return distance === 0 || short ? relative : `${relative}, ${formatDay(key, language, "long")}`;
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
const ALERT = ["M10.3 4.2 2.6 17.5a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z", "M12 9.5v4", "M12 17h.01"];
const BACK = ["M15 6l-6 6 6 6"];
const ON = ["M9 6l6 6-6 6"];
const SUITCASE = ["M4 8.5h16v10H4z", "M9 8.5V6h6v2.5"];

// The time a pressed button waits for its second tap.
const CONFIRM_MS = 3000;

const STYLE = `
  :host {
    --_warm: var(--life-dashboard-wake-warm, #955200);
    --_vacation: var(--life-dashboard-wake-vacation, #1f6f8b);
    --_warn: var(--life-dashboard-wake-warn, #b3401a);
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
    --_warn: var(--life-dashboard-wake-warn, #ff9f80);
    color-scheme: dark;
  }
  ha-card { height: 100%; box-sizing: border-box; }
  .root { container-type: inline-size; padding: 16px; color: var(--_ink); font-size: var(--ha-font-size-m, 0.875rem); }
  button, input { font: inherit; color: inherit; }
  button { -webkit-tap-highlight-color: transparent; }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--_accent); outline-offset: 2px; }
  [aria-disabled="true"] { opacity: 0.45; cursor: not-allowed !important; }
  svg { width: 1.43em; height: 1.43em; display: block; fill: none; stroke: currentColor; stroke-width: 2;
    stroke-linecap: round; stroke-linejoin: round; }

  .head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; min-height: 44px; }
  .chip { width: 2.6em; height: 2.6em; border-radius: var(--ha-tile-icon-border-radius, 12px); flex: none;
    display: grid; place-items: center; color: var(--_warm);
    background: color-mix(in srgb, var(--_warm) 18%, transparent); }
  .head .names { min-width: 0; flex: 1 1 auto; }
  .head .t { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; font-weight: 500; font-size: 1.07em;
    line-height: 1.3; overflow-wrap: anywhere; }
  .badge { font-size: 0.74em; font-weight: 700; line-height: 1.2; padding: 0.25em 0.7em; border-radius: 999px;
    white-space: nowrap; color: var(--_vacation); background: color-mix(in srgb, var(--_vacation) 14%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_vacation) 55%, transparent); }
  .head .s { color: var(--_muted); font-size: 0.9em; }
  .head.down .s { color: var(--_warn); font-weight: 600; }
  .head.down .chip { color: var(--_warn); background: color-mix(in srgb, var(--_warn) 16%, transparent); }

  .sw { flex: none; width: 52px; height: 44px; padding: 0; margin-inline-end: -6px; border: 0; background: none;
    cursor: pointer; display: grid; place-items: center; border-radius: 12px; }
  .sw i { display: block; position: relative; width: 40px; height: 24px; border-radius: 999px;
    background: color-mix(in srgb, var(--_ink) 42%, transparent); transition: background 140ms ease; }
  .sw i::after { content: ""; position: absolute; top: 3px; inset-inline-start: 3px; width: 18px; height: 18px;
    border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
    transition: inset-inline-start 140ms ease; }
  .sw[aria-checked="true"] i { background: var(--_accent); }
  .sw[aria-checked="true"] i::after { inset-inline-start: 19px; }

  .hero { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
  .hero.one { grid-template-columns: minmax(0, 1fr); }
  .box { background: var(--_raised); border-radius: 14px; padding: 12px; min-width: 0; }
  .box .v { font-size: 1.57em; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.01em;
    line-height: 1.2; white-space: nowrap; }
  .box .v.words { font-size: 1.21em; letter-spacing: 0; white-space: normal; }
  .box .k { color: var(--_muted); font-size: 0.86em; margin-top: 2px; }
  .box .k + .k { margin-top: 4px; }
  @container (max-width: 20em) { .hero { grid-template-columns: minmax(0, 1fr); } }

  .warn { display: flex; gap: 10px; align-items: flex-start; margin: 0 0 14px; padding: 10px 12px; border-radius: 12px;
    color: var(--_warn); background: color-mix(in srgb, var(--_warn) 11%, transparent); font-size: 0.93em; font-weight: 600; }
  .warn svg { flex: none; margin-top: -0.05em; }
  .warn.big { padding: 14px; }
  .warn .wt { font-weight: 700; font-size: 1.08em; line-height: 1.3; }
  .warn p { margin: 4px 0 0; color: var(--_ink); font-weight: 400; }
  .warn + .warn { margin-top: -6px; }

  .live { border-radius: 14px; padding: 16px 12px 12px; margin-bottom: 14px;
    background: color-mix(in srgb, var(--_warm) 11%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 32%, transparent); }
  .bar { position: relative; height: 14px; margin-bottom: 10px; direction: ltr; }
  .bar-in { position: absolute; inset: 0; display: flex; border-radius: 7px; overflow: hidden;
    background: var(--_raised); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 40%, transparent); }
  .bar-in .hold { flex: 1 1 0; }
  .bar .now { position: absolute; top: -4px; bottom: -4px; width: 3px; margin-left: -1.5px; border-radius: 2px;
    background: var(--_ink); box-shadow: 0 0 0 2px var(--_surface); }
  .live .s { font-size: 0.93em; color: var(--_muted); font-variant-numeric: tabular-nums; }
  .live .s::first-letter { text-transform: uppercase; }
  .actions { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5em), 1fr)); gap: 8px; margin-top: 12px; }
  .btn { min-height: 52px; padding: 8px 14px; border: 0; border-radius: 12px; cursor: pointer; font-weight: 600;
    font-size: 1em; line-height: 1.2; overflow-wrap: anywhere; hyphens: auto; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 2px; background: color-mix(in srgb, var(--_ink) 9%, transparent); }
  .btn.primary { background: var(--_accent); color: var(--text-primary-color, #fff); }
  .btn .l2 { font-size: 0.8em; font-weight: 500; opacity: 0.9; }
  .hint { margin: 10px 2px 0; font-size: 0.86em; color: var(--_muted); }

  .note { margin: -4px 0 14px; color: var(--_muted); font-size: 0.9em; }

  .nav { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: -6px 0 0; }
  .nav .range { font-size: 0.86em; font-weight: 600; color: var(--_muted); min-width: 0; }
  .pager { display: flex; flex: none; margin-inline-end: -10px; }
  .navb { width: 44px; height: 44px; padding: 0; border: 0; background: none; border-radius: 50%; cursor: pointer;
    display: grid; place-items: center; color: var(--_ink); }
  :host(:dir(rtl)) .navb svg { transform: scaleX(-1); }

  .tl { display: grid; grid-template-columns: minmax(0, 1fr); row-gap: 2px; margin: 0 -8px; }
  .row { display: grid; grid-template-columns: 3.6em minmax(0, 1fr) 6.6em; column-gap: 10px; align-items: center;
    min-height: 48px; padding: 0 8px; margin: 0; border: 0; border-radius: 10px; background: none;
    text-align: start; width: 100%; box-sizing: border-box; }
  button.row { cursor: pointer; }
  .ticks { position: relative; height: 1.4em; margin: 4px calc(6.6em + 18px) 0 calc(3.6em + 18px); direction: ltr;
    font-size: 0.75em; color: var(--_muted); font-variant-numeric: tabular-nums; }
  @supports (grid-template-columns: subgrid) {
    .tl { grid-template-columns: max-content minmax(0, 1fr) max-content; column-gap: 10px; }
    .row { grid-column: 1 / -1; grid-template-columns: subgrid; }
    .ticks { grid-column: 2; margin: 4px 0 0; }
    .panel { grid-column: 1 / -1; }
  }
  @media (hover: hover) { button.row:hover:not([aria-disabled="true"]) { background: color-mix(in srgb, var(--_ink) 4%, transparent); } }
  .row[aria-expanded="true"] { background: var(--_raised); }
  .row .d { color: var(--_muted); white-space: nowrap; font-size: 0.93em; }
  .row.today .d, .row[aria-expanded="true"] .d { color: var(--_ink); font-weight: 700; }
  .row .m { display: flex; align-items: center; justify-content: flex-end; gap: 6px; white-space: nowrap;
    font-variant-numeric: tabular-nums; }
  .row .m b { font-weight: 600; }
  .row .m .st { color: var(--_muted); font-size: 0.9em; }
  .tag { font-size: 0.82em; font-weight: 600; padding: 0.17em 0.6em; border-radius: 999px; color: var(--_warm);
    background: color-mix(in srgb, var(--_warm) 16%, transparent); }
  .tag.away { color: var(--_muted); background: var(--_raised); }
  .row.past .m b, .tl.disabled .row .m b { color: var(--_muted); font-weight: 500; }

  .track { position: relative; align-self: stretch; min-height: 30px; direction: ltr; display: flex; align-items: center; }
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
  .vac { inset: 0 0 -2px 0; background: color-mix(in srgb, var(--_vacation) 14%, transparent);
    box-shadow: inset 3px 0 0 var(--_vacation); }
  .vac.first { top: 3px; border-top-left-radius: 8px; border-top-right-radius: 8px; }
  .vac.last { bottom: 3px; border-bottom-left-radius: 8px; border-bottom-right-radius: 8px; }
  .vac-label { position: relative; padding: 6px 12px; font-size: 0.86em; font-weight: 600; line-height: 1.25;
    color: var(--_vacation); overflow-wrap: anywhere; unicode-bidi: plaintext; }
  :host(:dir(rtl)) .track.labelled { justify-content: flex-end; }
  :host(:dir(rtl)) .vac { box-shadow: inset -3px 0 0 var(--_vacation); }

  .ticks span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
  .ticks span.start, .ticks.sparse span.first { transform: none; }
  .ticks span.end, .ticks.sparse span.last { transform: translateX(-100%); }
  .ticks.sparse span:not(.first):not(.last) { display: none; }

  @container (max-width: 21.5em) {
    .tl, .row { grid-template-columns: minmax(0, 1fr) max-content; }
    .row { padding-block: 6px 4px; }
    .track { grid-column: 1 / -1; grid-row: 2; min-height: 24px; }
    .row .m { grid-column: 2; grid-row: 1; }
    .ticks { grid-column: 1 / -1; margin: 4px 8px 0; }
    .vac, .vac.first, .vac.last { top: 0; bottom: 0; border-radius: 7px; }
  }

  .strip { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; margin: 0 -4px; }
  @container (max-width: 21.5em) { .strip { grid-template-columns: repeat(auto-fill, minmax(4.2em, 1fr)); } }
  .cell { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-height: 56px;
    min-width: 0; padding: 6px 2px; margin: 0; border: 0; border-radius: 10px; background: none; text-align: center;
    box-sizing: border-box; }
  button.cell { cursor: pointer; }
  .cell .cd { font-size: 0.79em; color: var(--_muted); white-space: nowrap; }
  .cell b { font-size: 0.86em; font-weight: 600; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; line-height: 1.15; }
  .cell svg { width: 1.2em; height: 1.2em; }
  .cell.on { background: color-mix(in srgb, var(--_warm) 13%, transparent); }
  .cell.moved b { color: var(--_warm); }
  .cell.skipped { outline: 1px dashed color-mix(in srgb, var(--_muted) 70%, transparent); outline-offset: -1px; }
  .cell.skipped b { color: var(--_muted); font-weight: 500; text-decoration: line-through; }
  .cell.off b { display: block; width: 12px; height: 2px; border-radius: 1px; background: var(--_hairline); }
  .cell.vacation { color: var(--_vacation); background: color-mix(in srgb, var(--_vacation) 14%, transparent); }
  .cell.today .cd { color: var(--_ink); font-weight: 700; }
  .cell[aria-expanded="true"] { box-shadow: inset 0 0 0 2px var(--_accent); }
  .panel.below { margin: 8px 0 0; }

  .panel { background: var(--_raised); border-radius: 14px; padding: 12px; margin: 2px 8px 8px; display: grid; gap: 10px; }
  .panel.wide { margin: 8px 0 0; }
  .p-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-inline-start: 2px; }
  .p-title { font-weight: 700; }
  .p-title::first-letter, .p-k::first-letter, .box .k::first-letter { text-transform: uppercase; }
  .x { width: 44px; height: 44px; margin: -8px; padding: 0; border: 0; background: none; border-radius: 50%; cursor: pointer;
    display: grid; place-items: center; color: var(--_muted); flex: none; }
  .p-sec { border-radius: 12px; padding: 12px; background: var(--_surface);
    box-shadow: inset 0 0 0 1px var(--_hairline); }
  .p-k { font-size: 0.93em; font-weight: 600; margin-bottom: 10px; }
  .p-line { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
  .p-line + .chips, .chips + .chips, .chips + .p-line { margin-top: 10px; }
  .field { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: 0.96em; }
  .field.stack { flex-direction: column; align-items: stretch; flex: 1 1 8em; min-width: 0; color: var(--_muted); font-size: 0.86em; }
  input[type="time"], input[type="date"] { font-size: max(16px, 1.14em); font-variant-numeric: tabular-nums; min-height: 44px;
    box-sizing: border-box; padding: 6px 10px; border-radius: 10px; color: var(--_ink); background: var(--_surface);
    border: 1px solid color-mix(in srgb, var(--_ink) 38%, transparent); min-width: 0; max-width: 100%; }
  .onoff { display: flex; align-items: center; gap: 2px; font-size: 0.96em; }
  .onoff .sw { margin-inline-end: -6px; }
  .p-now { font-weight: 600; margin-bottom: 10px; font-variant-numeric: tabular-nums; }
  .p-now span { color: var(--_muted); font-weight: 400; }
  .p-text { margin: 0 0 10px; font-size: 0.93em; color: var(--_muted); }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .pick { min-height: 44px; min-width: 3.4em; padding: 4px 14px; border: 0; border-radius: 999px; cursor: pointer;
    font-weight: 600; font-size: 0.96em; line-height: 1.2; font-variant-numeric: tabular-nums;
    background: color-mix(in srgb, var(--_ink) 9%, transparent); }
  .pick[aria-pressed="true"] { color: var(--_warm); background: color-mix(in srgb, var(--_warm) 20%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 50%, transparent); }
  .pick.primary { background: var(--_accent); color: var(--text-primary-color, #fff); }
  .pick.quiet { background: none; color: var(--_accent); padding: 4px 10px; }
  .pick .pt { font-weight: 500; opacity: 0.75; margin-inline-start: 0.35em; }
  .pick.armed, .link.armed, .btn.armed { color: var(--_warn); background: color-mix(in srgb, var(--_warn) 14%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warn) 55%, transparent); }

  .vlist { display: grid; gap: 8px; }
  .vitem { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px;
    min-height: 44px; padding-inline-start: 12px; border-radius: 10px;
    background: color-mix(in srgb, var(--_vacation) 14%, transparent); box-shadow: inset 3px 0 0 var(--_vacation); }
  :host(:dir(rtl)) .vitem { box-shadow: inset -3px 0 0 var(--_vacation); }
  .vitem .vband { color: var(--_vacation); font-weight: 600; font-size: 0.93em; }

  .key { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 10px; font-size: 0.79em; color: var(--_muted); }
  .key span { display: inline-flex; align-items: center; gap: 5px; }
  .key i { width: 16px; height: 8px; border-radius: 2px; display: block; flex: none;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 55%, transparent); }
  .key i.now { width: 2px; height: 10px; border-radius: 1px; background: var(--_ink); box-shadow: none; margin: 0 3px; }

  .foot { display: flex; flex-wrap: wrap; gap: 0 4px; margin: 10px 0 -8px; padding-top: 4px;
    border-top: 1px solid var(--_hairline); }
  .link { min-height: 44px; padding: 4px 10px; border: 0; background: none; border-radius: 10px; cursor: pointer;
    color: var(--_accent); font-weight: 600; font-size: 0.93em; line-height: 1.2; }
  .foot .link:first-child:not(.armed) { margin-inline-start: -10px; }

  .empty { padding: 20px 4px; text-align: center; }
  .empty-figure { font-size: 1.14em; font-weight: 500; }
  .empty-body { margin: 6px 0 0; color: var(--_muted); font-size: 0.93em; overflow-wrap: anywhere; }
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
    this._strip = el("div", { class: "strip", role: "group" });
    // Said aloud when a button asks for its second tap.
    this._said = el("div", { class: "vh", "aria-live": "polite" });
    this._open = null;
    this._panel = null;
    this._vacationOpen = false;
    this._vacationForm = null;
    this._offset = 0;
    this._armed = null;
    this._schedule = null;
    this._scheduleKey = null;
    this._renders = 0;
  }

  static getConfigElement() {
    return document.createElement(`${TAG}-editor`);
  }

  static getStubConfig(hass) {
    return guessConfig(hass);
  }

  setConfig(config) {
    this._options = readConfig(config);
    this._config = { ...config };
    this._ids = undefined;
    this._seen = undefined;
    this._open = null;
    this._panel = null;
    this._offset = 0;
    this._vacationOpen = false;
    this._vacationForm = null;
    this._scheduleKey = null;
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
    if (!this._resize && typeof ResizeObserver !== "undefined") {
      this._resize = new ResizeObserver(() => this._fitTicks());
      this._resize.observe(this._root);
    }
    this._update();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._armTimer);
    this._panel?.timers.forEach(clearTimeout);
  }

  getCardSize() {
    return this._options?.compact ? 4 : 8;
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

  get _kid() {
    return this._options?.controls === "snooze_only";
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
      hass.themes?.darkMode, this._ids, hass.devices, this._schedule, ...entityList(this._ids).map((id) => hass.states?.[id]),
      ...(this._model?.unavailableLights ?? []).map(({ id }) => hass.states?.[id])];
    if (this._seen && view.length === this._seen.length && view.every((value, index) => value === this._seen[index])) return;
    this._seen = view;
    this._render();
  }

  /**
   * Asks the integration for the days ahead, once per change of the alarm: only it knows which
   * dates the calendar takes out and when the phone rings. Without an answer the card plans
   * from the states alone.
   */
  _fetchSchedule() {
    const hass = this._hass;
    const ids = this._ids;
    const next = hass?.states?.[ids?.next];
    if (!ids || (!ids.deviceId && !ids.status) || !next || next.state === "unavailable" || typeof hass.callService !== "function") return;
    const reach = Math.min(REACH, this._offset + this._options.days);
    const key = JSON.stringify([ids.deviceId ?? ids.status, reach, next.state, next.attributes?.exceptions,
      next.attributes?.vacations, next.attributes?.source, hass.states?.[ids.today]?.state, hass.states?.[ids.main]?.state,
      Math.floor(this._now() / (15 * MIN))]);
    if (key === this._scheduleKey) return;
    this._scheduleKey = key;
    const target = ids.deviceId ? { device_id: ids.deviceId } : { entity_id: ids.status };
    let pending;
    try {
      pending = hass.callService(DOMAIN, "get_schedule", { ...target, days: reach }, undefined, false, true);
    } catch {
      return;
    }
    Promise.resolve(pending).then((result) => {
      if (this._scheduleKey !== key || !result?.response) return;
      this._schedule = readSchedule(result.response, localeSettings(this._hass).timeZone);
      this._update();
    }, () => {});
  }

  _render() {
    if (!this._hass || !this._config) return;
    this._renders += 1;
    this._fetchSchedule();
    const model = readModel(this._hass, this._ids, this._now(),
      { count: this._options.days, offset: this._offset, schedule: this._schedule });
    this._model = model;
    if (!model) {
      this._panel = null;
      this._vacationForm = null;
      const picked = this._config.device_id || this._config.entity;
      this._root.replaceChildren(...this._empty(this._t(picked ? "missingTitle" : "pickTitle"), this._t(picked ? "missingBody" : "pickBody")));
      return;
    }
    if (this._open && (!this._editable(model) || !model.rows.some((row) => row.date === this._open))) this._open = null;
    if (!this._editable(model)) this._vacationOpen = false;
    const held = this.shadowRoot.activeElement?.getAttribute?.("data-focus");
    sync(this._root, this._build(model));
    if (held && this.shadowRoot.activeElement?.getAttribute?.("data-focus") !== held) {
      [...this.shadowRoot.querySelectorAll("[data-focus]")].find((node) => node.getAttribute("data-focus") === held)?.focus();
    }
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => this._fitTicks());
  }

  /** Days can be changed: not in the child's card, and not while the alarm cannot be reached. */
  _editable(model) {
    return !this._kid && !model.unreachable;
  }

  /** Only the first and the last time stay on the axis when the labels would run into each other. */
  _fitTicks() {
    const ticks = this.shadowRoot.querySelector(".ticks");
    if (!ticks) return;
    ticks.classList.remove("sparse");
    const boxes = [...ticks.children].map((span) => span.getBoundingClientRect());
    if (!ticks.getBoundingClientRect().width) return;
    const tight = boxes.some((box, index) => index > 0 && box.left < boxes[index - 1].right + 6);
    ticks.classList.toggle("sparse", tight);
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

  _switch(checked, label, key, toggle, off = false) {
    const button = el("button", { type: "button", class: "sw", role: "switch", "aria-checked": String(checked),
      "aria-label": label, title: label, "data-focus": key, "aria-disabled": off ? "true" : null }, el("i"));
    button.addEventListener("click", () => { if (!off) toggle(!checked); });
    return button;
  }

  _button(cls, label, key, action, attributes = {}, off = false) {
    const button = el("button", { type: "button", class: cls, "data-focus": key, ...attributes,
      "aria-disabled": off ? "true" : attributes["aria-disabled"] }, label);
    button.addEventListener("click", (event) => { if (!off) action(event); });
    return button;
  }

  /**
   * A button that asks for a second tap within three seconds, for what a sleepy thumb should
   * not do by accident.
   */
  _confirm(cls, label, ask, key, action, attributes = {}, off = false) {
    const armed = this._armed === key;
    return this._button(`${cls}${armed ? " armed" : ""}`, armed ? ask : label, key, () => {
      if (this._armed === key) {
        this._disarm();
        action();
        this._render();
      } else this._arm(key, ask);
    }, armed ? { ...attributes, "aria-label": null } : attributes, off);
  }

  _arm(key, said) {
    clearTimeout(this._armTimer);
    this._armed = key;
    this._said.textContent = said;
    this._armTimer = setTimeout(() => {
      this._armed = null;
      this._render();
    }, CONFIRM_MS);
    this._render();
  }

  _disarm() {
    clearTimeout(this._armTimer);
    this._armed = null;
    this._said.textContent = "";
  }

  _head(model, settings) {
    const down = model?.unreachable === true;
    const title = this._config.title || model?.name || this._t("title");
    const label = model?.live ? this._t("mainSwitchRun") : this._t("mainSwitch");
    return el("div", { class: down ? "head down" : "head" },
      el("span", { class: "chip", "aria-hidden": "true" }, icon(down ? ALERT : SUNRISE)),
      el("div", { class: "names" },
        el("div", { class: "t" }, el("span", {}, title), model?.dryRun ? el("span", { class: "badge" }, this._t("dryRun")) : null),
        model ? el("div", { class: "s" }, this._statusText(model, settings)) : null),
      model?.ids.main && model.mainKnown && !this._kid ? this._switch(model.enabled, label, "main",
        (on) => this._call("switch", on ? "turn_on" : "turn_off", { entity_id: model.ids.main }), down) : null);
  }

  _statusText(model, settings) {
    const { status, live } = model;
    if (model.unreachable) return this._t("unreachable");
    const quiet = model.dryRun ? "statusDry" : model.controlLights ? null : "statusRunning";
    if (status === "ramping") return this._t(quiet ?? "statusRamping");
    if (status === "holding") return this._t(quiet ?? "statusHolding");
    if (status === "snoozed") {
      return live.endsAt === null ? this._t("snooze") : this._t("statusSnoozed", { time: formatClock(live.endsAt, settings) });
    }
    if (status === "vacation" && model.vacation) {
      return this._t("statusVacation", { date: formatDay(model.vacation.end, settings.language, "date") });
    }
    if (status === "vacation") return this._t("vacation");
    if (status === "off" || !model.enabled) return this._t("statusOff");
    if (this._options.compact && model.next !== null) {
      return this._t("nextShort", { time: formatClock(model.next, settings),
        when: formatWhen(dayKey(model.next, settings.timeZone), model.today, settings.language, true) });
    }
    return this._t("statusScheduled");
  }

  _ramp(model) {
    const dark = this._hass.themes?.darkMode === true;
    return { ramp: rampGradient(model.ramp.steps, dark), hold: holdGradient(model.ramp.steps, dark) };
  }

  _build(model) {
    const settings = localeSettings(this._hass);
    const { compact } = this._options;
    const editable = this._editable(model);
    const nodes = [this._head(model, settings)];
    if (model.unreachable) nodes.push(this._down());
    else if (model.live) nodes.push(this._live(model, settings));
    else if (!compact) nodes.push(this._hero(model, settings));
    nodes.push(...this._notes(model, settings));
    if (model.timesKnown || !model.unreachable) {
      if (editable) nodes.push(this._nav(model, settings));
      const range = this._t("range", { from: formatDay(model.rows[0].date, settings.language, "long"),
        to: formatDay(model.rows[model.rows.length - 1].date, settings.language, "long") });
      if (compact) {
        sync(this._strip, this._cells(model, settings));
        this._strip.setAttribute("aria-label", range);
        nodes.push(this._strip);
        const row = model.rows.find((item) => item.date === this._open);
        if (row) nodes.push(this._dayPanel(row, model, settings));
        else this._panel = null;
      } else {
        sync(this._list, this._rows(model, settings));
        this._list.classList.toggle("disabled", !model.enabled);
        this._list.setAttribute("aria-label", range);
        nodes.push(this._list, this._key(model, settings));
      }
    }
    if (!this._kid) nodes.push(this._foot(model));
    if (this._vacationOpen) nodes.push(this._vacation(model, settings));
    nodes.push(this._said);
    return nodes;
  }

  _down() {
    return el("div", { class: "warn big" }, icon(ALERT),
      el("div", {}, el("div", { class: "wt" }, this._t("unreachable")), el("p", {}, this._t("unreachableBody"))));
  }

  /** What the user should know besides the times: lamps that do not answer, nobody home. */
  _notes(model, settings) {
    const notes = [];
    const lights = model.unavailableLights.map((light) => light.name);
    if (lights.length) {
      const text = lights.length === 1 ? this._t("lightDown", { name: lights[0] })
        : this._t("lightsDown", { names: formatList(lights, settings.language) });
      notes.push(el("div", { class: "warn" }, icon(ALERT), el("div", {}, text)));
    }
    if (!model.unreachable && !model.presenceOk && model.status === "scheduled") notes.push(el("p", { class: "note" }, this._t("away")));
    return notes;
  }

  _hero(model, settings) {
    const { language, timeZone } = settings;
    if (!model.enabled || model.next === null) {
      let body = this._t(model.enabled ? "noAlarmBody" : "offBody");
      if (!model.enabled && model.would) {
        body += ` ${this._t("offWould", { when: formatWhen(model.would.date, model.today, language), time: formatMinutes(model.would.wake, settings) })}`;
      }
      return el("div", { class: "hero one" }, el("div", { class: "box" },
        el("div", { class: "v words" }, this._t("noAlarm")),
        el("div", { class: "k" }, body)));
    }
    const left = ((model.rampStart ?? model.next) - this._now()) / MIN;
    const quiet = model.dryRun || !model.controlLights;
    return el("div", { class: left >= 1 ? "hero" : "hero one", role: "group", "aria-label": this._t("nextAlarm") },
      el("div", { class: "box" }, el("div", { class: "v" }, formatClock(model.next, settings)),
        el("div", { class: "k" }, formatWhen(dayKey(model.next, timeZone), model.today, language)),
        model.source === "phone" ? el("div", { class: "k" }, this._t("fromPhone")) : null),
      left >= 1 ? el("div", { class: "box" },
        el("div", { class: "v" }, el("span", { "aria-hidden": "true" }, formatDuration(left, language)),
          el("span", { class: "vh" }, formatDuration(left, language, "long"))),
        el("div", { class: "k" }, this._t(quiet ? "untilStart" : "untilLight"))) : null);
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
    const stop = this._t("stop");
    const today = this._t(model.dryRun || !model.controlLights ? "stopNoteQuiet" : "stopNote");
    return el("div", { class: "live" },
      bar,
      facts.length ? el("div", { class: "s" }, facts.join(" · ")) : null,
      el("div", { class: "actions" },
        snoozed ? null : this._button("btn", this._t("snooze"), "snooze", () => this._wake("snooze")),
        this._button("btn primary", [el("span", {}, stop), el("span", { class: "l2" }, today)], "stop",
          () => this._wake("stop"), { "aria-label": `${stop}, ${today}` })),
      model.ids.main && model.mainKnown && !this._kid ? el("p", { class: "hint" }, this._t("mainDuringRun")) : null);
  }

  _nav(model, settings) {
    const { language } = settings;
    const first = model.rows[0].date;
    const last = model.rows[model.rows.length - 1].date;
    const page = (delta) => {
      this._offset = Math.min(Math.max(model.offset + delta, 0), maxOffset(model.count));
      this._open = null;
      this._panel = null;
      this._render();
    };
    return el("div", { class: "nav" },
      el("div", { class: "range" }, this._t("range", { from: formatDay(first, language, "medium"), to: formatDay(last, language, "medium") })),
      el("div", { class: "pager" },
        this._button("navb", icon(BACK), "prev", () => page(-7), { "aria-label": this._t("prevWeek"), title: this._t("prevWeek") },
          model.offset <= 0),
        this._button("navb", icon(ON), "next", () => page(7), { "aria-label": this._t("nextWeek"), title: this._t("nextWeek") },
          model.offset >= maxOffset(model.count))));
  }

  /** The words a screen reader says for a date, and the value the row shows. */
  _describe(row, model, settings) {
    const { language } = settings;
    const long = formatDay(row.date, language, "long");
    const time = row.wake === null ? null : formatMinutes(row.wake, settings);
    if (row.kind === "vacation") return { words: this._t("rowVacation", { date: long }), value: null };
    if (row.kind === "skipped" && row.reason) {
      return { words: this._t(row.reason === "away" ? "rowAway" : "rowCalendar", { date: long }),
        value: el("span", { class: "tag away" }, this._t(row.reason === "away" ? "tagAway" : "tagCalendar")) };
    }
    if (row.kind === "skipped") return { words: this._t("rowSkipped", { date: long }), value: el("span", { class: "st" }, this._t("skipped")) };
    if (row.kind === "off") return { words: this._t("rowOff", { date: long }), value: el("span", { class: "st" }, this._t("dayOff")) };
    if (row.phone) return { words: this._t("rowPhone", { date: long, time }), value: [el("span", { class: "tag" }, this._t("tagPhone")), el("b", {}, time)] };
    // A time picked from a preset is named after it: in a roster "Early" says more than "-1h 30m".
    const preset = row.exception?.time !== null && row.exception?.time !== undefined
      ? this._options.presets.find((item) => item.minutes === row.wake) : null;
    if (preset) {
      return { words: this._t("rowOnce", { date: long, time: `${time}, ${preset.name}` }),
        value: [el("span", { class: "tag" }, preset.name), el("b", {}, time)] };
    }
    if (row.shift) {
      const change = this._t(row.shift < 0 ? "earlier" : "later", { duration: formatDuration(Math.abs(row.shift), language, "long") });
      return { words: this._t("rowChanged", { date: long, time, change }),
        value: [el("span", { class: "tag" }, formatShift(row.shift, language)), el("b", {}, time)] };
    }
    if (row.once) return { words: this._t("rowOnce", { date: long, time }), value: [el("span", { class: "tag" }, this._t("once")), el("b", {}, time)] };
    return { words: this._t("rowOn", { date: long, time }), value: el("b", {}, time) };
  }

  /** A day as something to tap, or as a line to read in the child's card. */
  _dayNode(tag, cls, row, model, words, children) {
    const open = this._open === row.date;
    if (this._kid) return el("div", { class: cls, role: "listitem", "aria-label": words }, children);
    const node = el("button", { type: "button", class: cls, "aria-expanded": String(open), "aria-controls": open ? "day-panel" : null,
      "aria-label": words, title: words, "data-focus": `${tag}:${row.date}`, "aria-disabled": model.unreachable ? "true" : null }, children);
    node.addEventListener("click", () => {
      if (model.unreachable) return;
      this._open = open ? null : row.date;
      this._render();
    });
    return node;
  }

  _rows(model, settings) {
    const { language } = settings;
    const { axis, rows } = model;
    const span = axis.to - axis.from;
    const pct = (minutes) => Math.max(0, Math.min(100, ((minutes - axis.from) / span) * 100));
    const light = this._ramp(model);
    const nodes = [];
    this._list.setAttribute("role", this._kid ? "list" : "group");
    rows.forEach((row, index) => {
      const marks = [];
      let label = null;
      if (row.kind === "vacation") {
        const first = rows[index - 1]?.vacation !== row.vacation;
        const last = rows[index + 1]?.vacation !== row.vacation;
        marks.push(el("span", { class: `vac${first ? " first" : ""}${last ? " last" : ""}` }));
        if (first) label = el("b", { class: "vac-label" }, this._t("vacationThrough", { date: formatDay(row.vacation.end, language, "medium") }));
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
      const { words, value } = this._describe(row, model, settings);
      nodes.push(this._dayNode("row", `row ${row.kind}${row.today ? " today" : ""}${row.past ? " past" : ""}`, row, model, words, [
        el("span", { class: "d" }, formatDay(row.date, language, "short")),
        el("span", { class: label ? "track labelled" : "track", "aria-hidden": "true" }, marks, label),
        el("span", { class: "m", "aria-hidden": this._kid ? "true" : null }, value)]));
      if (this._open === row.date) nodes.push(this._dayPanel(row, model, settings));
    });
    if (!this._open) this._panel = null;
    const ticks = axisTicks(axis);
    nodes.push(el("div", { class: "ticks", "aria-hidden": "true" }, ticks.map((at, index) => el("span", {
      class: [index === 0 ? "first" : null, index === ticks.length - 1 ? "last" : null,
        at === axis.from ? "start" : null, at === axis.to ? "end" : null].filter(Boolean).join(" ") || null,
      style: { left: `${pct(at)}%` } }, formatMinutes(at, settings, true)))));
    return nodes;
  }

  /** The compact card: a strip of days, each a time to tap. */
  _cells(model, settings) {
    const { language } = settings;
    this._strip.setAttribute("role", this._kid ? "list" : "group");
    return model.rows.map((row) => {
      const { words } = this._describe(row, model, settings);
      let value;
      if (row.kind === "vacation") value = icon(SUITCASE);
      else if (row.kind === "off") value = el("b", { "aria-hidden": "true" });
      else if (row.kind === "skipped") value = el("b", {}, row.start === null ? "" : formatMinutes(row.start + model.ramp.lead, settings));
      else value = el("b", {}, formatMinutes(row.wake, settings));
      const moved = row.kind === "on" && (row.shift || row.once || row.phone);
      return this._dayNode("cell", `cell ${row.kind}${row.today ? " today" : ""}${moved ? " moved" : ""}`, row, model, words, [
        el("span", { class: "cd", "aria-hidden": "true" }, formatDay(row.date, language, "short")),
        el("span", { "aria-hidden": "true" }, value)]);
    });
  }

  _dayPanel(row, model, settings) {
    const { language } = settings;
    if (!this._panel || this._panel.date !== row.date) this._panel = this._makePanel(row.date);
    const panel = this._panel;
    panel.row = row;
    panel.node.classList.toggle("below", this._options.compact);
    const ids = model.ids.days[row.weekday];
    const weekday = formatDay(row.date, language, "weekday");
    const long = formatDay(row.date, language, "long");
    panel.node.setAttribute("aria-label", long);
    panel.title.textContent = long;
    panel.close.setAttribute("aria-label", this._t("close"));

    // Every weekday: the time of the schedule, and whether this weekday rings at all.
    const every = this._t("every", { weekday });
    panel.every.textContent = every;
    panel.everyLabel.textContent = this._t("wakeTime");
    panel.input.setAttribute("aria-label", this._t("timeEvery", { weekday }));
    panel.timeId = ids.time;
    panel.input.disabled = !ids.time;
    this._fill(panel.input, panel.dirty.every, row.base);
    panel.toggle.replaceChildren(...(ids.switch ? [
      el("span", { "aria-hidden": "true" }, this._t("on")),
      this._switch(row.dayOn, every, "day-on", (on) => this._call("switch", on ? "turn_on" : "turn_off", { entity_id: ids.switch })),
    ] : []));

    // Only this date: its own time, the presets, the shifts, skip and back to the schedule.
    panel.only.textContent = this._t("only", { date: long });
    let content;
    if (row.kind === "vacation") {
      content = [panel.only,
        el("p", { class: "p-text" }, this._t("vacationNote", { date: formatDay(row.vacation.end, language, "date") })),
        el("div", { class: "chips" }, this._confirm("pick", this._t("vacationEnd"), this._t("confirmEnd"), "vacation-end",
          () => this._wake("clear_vacation", { start: row.vacation.start })))];
    } else {
      const send = (request) => { if (request) this._wake(request.service, request.data); };
      panel.onlyLabel.textContent = this._t("wakeTime");
      panel.dateInput.setAttribute("aria-label", this._t("timeOnly", { date: long }));
      this._fill(panel.dateInput, panel.dirty.date, row.kind === "on" ? row.wake : null);
      const time = row.wake === null ? null : formatMinutes(row.wake, settings);
      let now = null;
      if (row.kind === "skipped") now = this._t(row.reason === "away" ? "skipAway" : row.reason === "calendar" ? "skipCalendar" : "skipped");
      else if (row.kind === "on") {
        let why = this._t("asScheduled");
        if (row.phone) why = this._t("fromPhone");
        else if (row.shift) why = this._t(row.shift < 0 ? "earlier" : "later", { duration: formatDuration(Math.abs(row.shift), language) });
        else if (row.once) why = this._t("once");
        now = [time, " ", el("span", {}, why)];
      }
      const presets = this._options.presets.map((preset) => this._button("pick", [preset.name, el("span", { class: "pt" },
        formatMinutes(preset.minutes, settings))], `preset:${preset.name}`, () => send(timeRequest(row, preset.minutes)),
      { "aria-pressed": String(row.kind === "on" && row.wake === preset.minutes) }));
      const movable = row.kind === "on" || (row.kind === "skipped" && row.dayOn);
      const shifts = movable ? SHIFTS.map((delta) => this._button("pick", formatShift(delta, language), `shift:${delta}`,
        () => send(exceptionRequest(row, { shift: delta })),
        { "aria-label": this._t(delta < 0 ? "earlier" : "later", { duration: formatDuration(Math.abs(delta), language, "long") }) })) : [];
      const skip = row.dayOn && (row.kind === "on" || row.exception?.skip)
        ? this._button("pick", this._t("skip"), "skip", () => send(exceptionRequest(row, { skip: true })),
          { "aria-pressed": String(row.exception?.skip === true) }) : null;
      const reset = row.exception ? this._button("pick quiet", this._t("reset"), "reset", () => send(exceptionRequest(row, { reset: true }))) : null;
      content = [panel.only,
        now === null ? null : el("div", { class: "p-now" }, now),
        presets.length ? el("div", { class: "chips" }, presets) : null,
        panel.dateLine,
        shifts.length ? el("div", { class: "chips" }, shifts) : null,
        skip || reset ? el("div", { class: "chips" }, skip, reset) : null].filter(Boolean);
    }
    sync(panel.section, content);
    // Said aloud when a tap changes the date, since the focus stays on the button.
    const said = panel.section.querySelector(".p-now")?.textContent ?? "";
    if (panel.said !== undefined && panel.said !== said) panel.live.textContent = said;
    panel.said = said;
    return panel.node;
  }

  /** Puts a time in a field, unless the user is in it or has just changed it. */
  _fill(input, dirty, minutes) {
    const value = minutes === null ? "" : clockText(minutes, false);
    if (!dirty && this.shadowRoot.activeElement !== input && input.value !== value) input.value = value;
  }

  _makePanel(date) {
    const input = el("input", { type: "time", "data-focus": "time" });
    const dateInput = el("input", { type: "time", "data-focus": "date-time" });
    const everyLabel = el("span");
    const onlyLabel = el("span");
    const title = el("div", { class: "p-title" });
    const every = el("div", { class: "p-k" });
    const only = el("div", { class: "p-k" });
    const toggle = el("div", { class: "onoff" });
    const dateLine = el("div", { class: "p-line" }, el("label", { class: "field" }, onlyLabel, dateInput));
    const dateSection = el("div", { class: "p-sec" });
    const close = this._button("x", icon(CROSS), "close", () => {
      this._open = null;
      this._render();
      [...this.shadowRoot.querySelectorAll("[data-focus]")].find((node) => node.getAttribute("data-focus")?.endsWith(`:${date}`))?.focus();
    });
    const live = el("span", { class: "vh", "aria-live": "polite" });
    const node = el("div", { class: "panel", id: "day-panel", role: "region" },
      el("div", { class: "p-head" }, title, close),
      el("div", { class: "p-sec" }, every, el("div", { class: "p-line" }, el("label", { class: "field" }, everyLabel, input), toggle)),
      dateSection, live);
    node.addEventListener("keydown", (event) => { if (event.key === "Escape") close.click(); });
    const panel = { date, node, input, dateInput, everyLabel, onlyLabel, title, every, only, toggle, dateLine, section: dateSection,
      close, live, timeId: null, row: null, dirty: { every: false, date: false }, timers: [] };
    // A picker with wheels reports every turn; a time is sent once it rests.
    const field = (target, slot, commit) => {
      const done = () => {
        clearTimeout(panel.timers[slot]);
        panel.dirty[slot === 0 ? "every" : "date"] = false;
        commit(parseClock(target.value));
      };
      target.addEventListener("change", () => {
        clearTimeout(panel.timers[slot]);
        panel.dirty[slot === 0 ? "every" : "date"] = true;
        panel.timers[slot] = setTimeout(done, 500);
      });
      target.addEventListener("blur", () => { if (panel.dirty[slot === 0 ? "every" : "date"]) done(); });
    };
    field(input, 0, (minutes) => {
      if (minutes === null || minutes === panel.row?.base || !panel.timeId) return;
      panel.row = { ...panel.row, base: minutes };
      this._call("time", "set_value", { entity_id: panel.timeId, time: clockText(minutes) });
    });
    field(dateInput, 1, (minutes) => {
      const request = panel.row ? timeRequest(panel.row, minutes) : null;
      if (request) this._wake(request.service, request.data);
    });
    return panel;
  }

  _key(model, settings) {
    const { language } = settings;
    const { ramp } = model;
    const light = this._ramp(model);
    const item = (key, minutes) => [el("span", { "aria-hidden": "true" }, this._t(key, { duration: formatDuration(minutes, language) })),
      el("span", { class: "vh" }, this._t(key, { duration: formatDuration(minutes, language, "long") }))];
    return el("div", { class: "key" },
      el("span", {}, el("i", { style: { background: light.ramp } }), item("legendRamp", ramp.minutes)),
      ramp.hold > 0 ? el("span", {}, el("i", { style: { background: light.hold } }), item("legendHold", ramp.hold)) : null,
      el("span", {}, el("i", { class: "now" }), this._t("legendNow")));
  }

  _foot(model) {
    const off = model.unreachable;
    return el("div", { class: "foot" },
      this._button("link", this._t("vacationSet"), "vacation", () => {
        this._vacationOpen = !this._vacationOpen;
        if (!this._vacationOpen) this._vacationForm = null;
        this._render();
      }, { "aria-expanded": String(this._vacationOpen) }, off),
      model.live ? null : this._confirm("link", this._t("startNow"), this._t("confirmStart"), "start", () => this._wake("start"), {}, off));
  }

  _vacation(model, settings) {
    const { language } = settings;
    if (!this._vacationForm) this._vacationForm = this._makeVacationForm(model);
    const form = this._vacationForm;
    const periods = model.vacations.filter((period) => period.end >= model.today);
    sync(form.list, periods.map((period) => {
      const text = this._t("range", { from: formatDay(period.start, language, "medium"), to: formatDay(period.end, language, "medium") });
      return el("div", { class: "vitem", role: "listitem" }, el("span", { class: "vband" }, text),
        this._confirm("pick quiet", this._t("vacationRemove"), this._t("confirmRemove"), `vacation-remove:${period.start}`,
          () => this._wake("clear_vacation", { start: period.start }), { "aria-label": `${this._t("vacationRemove")}: ${text}` }));
    }));
    form.list.hidden = periods.length === 0;
    form.fresh.hidden = periods.length === 0;
    form.fresh.textContent = this._t("vacationNew");
    return form.node;
  }

  _makeVacationForm(model) {
    const shut = () => {
      this._vacationOpen = false;
      this._vacationForm = null;
      this._render();
      [...this.shadowRoot.querySelectorAll("[data-focus]")].find((node) => node.getAttribute("data-focus") === "vacation")?.focus();
    };
    const from = el("input", { type: "date", min: model.today, "data-focus": "vacation-from" });
    const to = el("input", { type: "date", min: model.today, "data-focus": "vacation-to" });
    const reset = () => {
      from.value = addDays(model.today, 1);
      to.value = addDays(model.today, 7);
    };
    reset();
    from.addEventListener("change", () => {
      if (dateValue(from.value) !== null && (dateValue(to.value) === null || to.value < from.value)) to.value = from.value;
    });
    const add = this._button("pick primary", this._t("vacationAdd"), "vacation-add", () => {
      if (dateValue(from.value) === null || dateValue(to.value) === null) return;
      this._wake("set_vacation", { start: from.value, end: to.value < from.value ? from.value : to.value });
      reset();
    });
    const list = el("div", { class: "vlist", role: "list" });
    const fresh = el("div", { class: "p-k" });
    const node = el("div", { class: "panel wide", role: "group", "aria-label": this._t("vacation") },
      el("div", { class: "p-head" }, el("div", { class: "p-title" }, this._t("vacation")),
        this._button("x", icon(CROSS), "vacation-close", shut, { "aria-label": this._t("close") })),
      list,
      el("div", {}, fresh,
        el("div", { class: "p-line" },
          el("label", { class: "field stack" }, el("span", {}, this._t("vacationFrom")), from),
          el("label", { class: "field stack" }, el("span", {}, this._t("vacationTo")), to)),
        el("div", { class: "chips" }, add)));
    node.addEventListener("keydown", (event) => { if (event.key === "Escape") shut(); });
    return { node, list, fresh };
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

  _schema(language) {
    const t = (key) => translate(language, key);
    return [
      { name: "device_id", selector: { device: { filter: { integration: DOMAIN } } } },
      { name: "entity", selector: { entity: { filter: { integration: DOMAIN, domain: "sensor" } } } },
      { name: "title", selector: { text: {} } },
      { name: "days", selector: { select: { mode: "dropdown", options: [
        { value: "7", label: t("edWeek1") }, { value: "14", label: t("edWeek2") }] } } },
      { name: "controls", selector: { select: { mode: "dropdown", options: [
        { value: "full", label: t("edFull") }, { value: "snooze_only", label: t("edSnoozeOnly") }] } } },
      { name: "compact", selector: { boolean: {} } },
      { name: "presets", selector: { object: { multiple: true, label_field: "name", description_field: "time", fields: {
        name: { label: t("edPresetName"), required: true, selector: { text: {} } },
        time: { label: t("edPresetTime"), required: true, selector: { time: {} } },
      } } } },
    ];
  }

  _label(name) {
    const key = { device_id: "edDevice", entity: "edEntity", title: "edTitle", days: "edDays", controls: "edControls",
      compact: "edCompact", presets: "edPresets" }[name];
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
        if (config.days !== undefined) config.days = Number(config.days);
        // What is the default stays out of the YAML.
        const defaults = { days: 7, controls: "full", compact: false };
        for (const [key, value] of Object.entries(config)) {
          if (value === "" || value === undefined || value === null || defaults[key] === value ||
            (Array.isArray(value) && value.length === 0)) delete config[key];
        }
        this._config = config;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      this.shadowRoot.replaceChildren(this._form);
    }
    const language = localeSettings(this._hass).language;
    this._form.hass = this._hass;
    if (!this._form.schema || this._language !== language) {
      this._language = language;
      this._form.schema = this._schema(language);
    }
    this._form.data = { ...this._config, days: String(this._config.days ?? 7), controls: this._config.controls ?? "full",
      compact: this._config.compact === true };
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
      description: "The coming days of a wake-up light: each morning on one timeline, with the controls to change a day.",
      preview: true,
      documentationURL: "https://github.com/owen282000/life-dashboard-wake",
    });
  }
}
