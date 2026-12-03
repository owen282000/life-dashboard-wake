// Wake for Home Assistant dashboards: the next wake-up of a Life Dashboard Wake alarm at a
// glance, with the week and one button, and the full schedule in a dialog: the light of each
// morning on one timeline, and the controls to change a day.
// A single ES module with no dependencies and no build step. The pure data functions are
// exported so card/test/data.test.mjs can run them under Node.

export const VERSION = "0.4.0";

const TAG = "life-dashboard-wake-card";
const DIALOG_TAG = "life-dashboard-wake-dialog";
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
    lightIn: "Lights on in {duration}",
    startIn: "Starts in {duration}",
    inShort: "in {duration}",
    lightSoon: "The lights come on any moment",
    skipAsk: "Skip {when}?",
    skippedWhen: "Skipped {when}",
    skippedAt: "Skipped {when} at {time}",
    confirmSkip: "Tap again to skip {when}",
    again: "Tap again",
    restore: "Bring back",
    restoreLabel: "Wake me {when} after all",
    skipLabel: "Skip the alarm at {time} {when}",
    turnOn: "Turn on",
    turnOnLabel: "Turn the alarm on",
    offShort: "Nothing will go off",
    afterVacation: "Then {when} at {time}",
    nobodyNow: "Nobody is home right now",
    snoozeBack: "The lights come back after that",
    snoozeBackQuiet: "The alarm goes on after that",
    stopToday: "Turn off for today",
    confirmStop: "Tap again to turn it off",
    downShort: "Not reachable",
    downLine: "The alarm does not answer",
    openSchedule: "Open the schedule",
    openDay: "Open this day",
    weekLabel: "The coming week",
    tagBlocked: "Held back",
    tagLightOn: "Light on",
    skipBlocked: "Skipped, something held it back",
    skipLightOn: "Skipped, a light was already on",
    rowBlocked: "{date}: skipped, something held it back",
    rowLightOn: "{date}: skipped, a light was already on",
    edDisplay: "Display",
    edSummary: "Small, with the week",
    edTile: "Tile, one line",
    edFullView: "Everything on the dashboard",
    edDisplayHelp: "Small and Tile open the schedule in a dialog",
    edDaysHelp: "Counts in the schedule",
    setTitle: "Settings",
    setLights: "Lights",
    setLightsNone: "Choose at least one light",
    setNoLights: "No lights found",
    setBuild: "How the light comes on",
    setGentle: "Gentle",
    setStandard: "Standard",
    setQuick: "Quick",
    setCustom: "Custom",
    setSteps: "Steps",
    setCurve: "Curve",
    setCount: "Number of steps",
    setBetween: "Minutes between steps",
    setDuration: "Duration",
    setBrightness: "Brightness",
    setKelvin: "Color temperature",
    setBegin: "Start",
    setFinish: "End",
    setBrightnessBegin: "Brightness at the start",
    setBrightnessFinish: "Brightness at the end",
    setKelvinBegin: "Color temperature at the start",
    setKelvinFinish: "Color temperature at the end",
    setTakes: "Takes {duration}",
    setAutoOff: "Lights off after",
    setAutoOffHelp: "At 0 they stay on.",
    setEndState: "End state before switching off",
    setEndHelp: "So the lights come on warm the next time.",
    setEndKelvin: "End state color temperature",
    setEndBrightness: "End state brightness",
    setSnooze: "Snooze length",
    unitMin: "min",
    setSaving: "Saving",
    setSaved: "Saved",
    setFailed: "Not saved: {error}",
    setRunning: "Saving turns off the alarm that is running now.",
    setLoading: "Reading the settings",
    setLoadFailed: "The settings could not be read.",
    setRange: "From {min} to {max}",
    setAdminOnly: "Only an administrator can change these.",
    edWake: "The alarm",
    edWakeNote: "These settings belong to the alarm itself, not only to this card, and are saved right away.",
    edWakePick: "Choose the alarm above first.",
    setGroupBuild: "Lights and build-up",
    setGroupWhen: "When it does not go",
    setGroupSources: "Phone and calendar",
    setGroupAfter: "After waking",
    setGroupSnooze: "Snooze",
    setGroupNotify: "Notification on your phone",
    setTiming: "When it begins",
    setTimingStart: "At the wake time",
    setTimingFinish: "Done at the wake time",
    setTimingHelp: "Done at the wake time starts earlier, so the light is at its brightest by then.",
    setTransition: "Fade per step",
    setStopOnOff: "Stop when a light goes off",
    setStopOnOffHelp: "Switch a light off while it runs, and the wake-up ends.",
    setSunrise: "Sunrise colors",
    setSunriseHelp: "Color lights start deep red and go by way of orange to warm white.",
    setSelf: "I drive the lights myself",
    setSelfHelp: "The alarm then sends no light commands, only its events, for an automation of your own.",
    setPresence: "Only when present",
    setPresenceHelp: "A person, a tracker, a zone or a sensor such as a bed sensor. Empty: always.",
    setPresenceMode: "Who has to be there",
    setPresenceAny: "Anyone",
    setPresenceAll: "Everyone",
    setBlockers: "Not when",
    setBlockersHelp: "While one of these is on or home, it does not go, such as a Day off switch.",
    setLightOn: "Not when a light is already on",
    setLightOnHelp: "Then you are up already.",
    setPhone: "Follow the alarm of a phone",
    setPhoneHelp: "The Next alarm sensor of the Home Assistant app. On that date the light follows your phone.",
    setCalendar: "Skip days with an appointment",
    setCalendarHelp: "A calendar with days off or shifts.",
    setKeyword: "Word in the appointment",
    setKeywordHelp: "Only appointments with this word count. Empty: every all-day appointment.",
    setNone: "None",
    setAfterSnooze: "Afterwards",
    setSnoozeRamp: "Build up again",
    setSnoozeRestore: "Straight back",
    setNotifyHelp: "While the light comes on, a notification with Snooze and Turn off.",
    setNoPhones: "No phones with the Home Assistant app found",
    setTestSwitch: "Lights stay off",
    setTestHelp: "Everything else runs as usual: the times, the card and the events. Handy to check the times first.",
    setTestOn: "Test mode is on",
    setTestOff: "Test mode is off",
    setAlso: "This is also under {path}",
    setAlsoPath: "Settings > Devices & services",
    sumLights: "{count} lights",
    sumPresentOne: "Only when {name} is home",
    sumPresentAny: "Only when {names} is home",
    sumPresentAll: "Only when {names} are home",
    sumBlockers: "Not when {names}",
    sumLightOn: "Not when a light is on",
    sumAlways: "Every day on the schedule",
    sumPhone: "Follows {name}",
    sumCalendar: "Calendar {name}",
    sumOff: "Off",
    sumOn: "On",
    sumStaysOn: "Lights stay on",
    sumOffAfter: "Off after {duration}",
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
    lightIn: "Licht aan over {duration}",
    startIn: "Begint over {duration}",
    inShort: "over {duration}",
    lightSoon: "Het licht gaat zo aan",
    skipAsk: "{when} overslaan?",
    skippedWhen: "{when} overgeslagen",
    skippedAt: "{when} {time} overgeslagen",
    confirmSkip: "Tik nogmaals om {when} over te slaan",
    again: "Tik nogmaals",
    restore: "Terugzetten",
    restoreLabel: "{when} toch wekken",
    skipLabel: "Wekker van {when} {time} overslaan",
    turnOn: "Aanzetten",
    turnOnLabel: "Wekker aanzetten",
    offShort: "Er gaat niets af",
    afterVacation: "Daarna {when} om {time}",
    nobodyNow: "Nu is er niemand thuis",
    snoozeBack: "Daarna komt het licht terug",
    snoozeBackQuiet: "Daarna gaat de wekker verder",
    stopToday: "Uitzetten voor vandaag",
    confirmStop: "Tik nogmaals om uit te zetten",
    downShort: "Niet bereikbaar",
    downLine: "De wekker antwoordt niet",
    openSchedule: "Schema openen",
    openDay: "Open deze dag",
    weekLabel: "De komende week",
    tagBlocked: "Tegengehouden",
    tagLightOn: "Lamp aan",
    skipBlocked: "Overgeslagen, iets hield de wekker tegen",
    skipLightOn: "Overgeslagen, er was al een lamp aan",
    rowBlocked: "{date}: overgeslagen, iets hield de wekker tegen",
    rowLightOn: "{date}: overgeslagen, er was al een lamp aan",
    edDisplay: "Weergave",
    edSummary: "Klein, met de week",
    edTile: "Tegel, één regel",
    edFullView: "Alles op het dashboard",
    edDisplayHelp: "Klein en Tegel openen het schema in een venster",
    edDaysHelp: "Geldt in het schema",
    setTitle: "Instellingen",
    setLights: "Lampen",
    setLightsNone: "Kies minstens één lamp",
    setNoLights: "Geen lampen gevonden",
    setBuild: "Hoe het licht aangaat",
    setGentle: "Zacht",
    setStandard: "Standaard",
    setQuick: "Snel",
    setCustom: "Zelf instellen",
    setSteps: "Stappen",
    setCurve: "Curve",
    setCount: "Aantal stappen",
    setBetween: "Minuten tussen de stappen",
    setDuration: "Duur",
    setBrightness: "Helderheid",
    setKelvin: "Kleurtemperatuur",
    setBegin: "Begin",
    setFinish: "Eind",
    setBrightnessBegin: "Helderheid aan het begin",
    setBrightnessFinish: "Helderheid aan het eind",
    setKelvinBegin: "Kleurtemperatuur aan het begin",
    setKelvinFinish: "Kleurtemperatuur aan het eind",
    setTakes: "Duurt {duration}",
    setAutoOff: "Lampen uit na",
    setAutoOffHelp: "Bij 0 blijven ze aan.",
    setEndState: "Eindstand voor het uitgaan",
    setEndHelp: "Zodat de lampen de volgende keer warm aangaan.",
    setEndKelvin: "Kleurtemperatuur van de eindstand",
    setEndBrightness: "Helderheid van de eindstand",
    setSnooze: "Duur van een snooze",
    unitMin: "min",
    setSaving: "Bezig met opslaan",
    setSaved: "Opgeslagen",
    setFailed: "Niet opgeslagen: {error}",
    setRunning: "Opslaan zet de wekker uit die nu loopt.",
    setLoading: "Instellingen ophalen",
    setLoadFailed: "De instellingen konden niet worden gelezen.",
    setRange: "Van {min} tot {max}",
    setAdminOnly: "Alleen een beheerder kan dit veranderen.",
    edWake: "De wekker",
    edWakeNote: "Deze instellingen horen bij de wekker zelf, niet alleen bij deze kaart, en worden meteen opgeslagen.",
    edWakePick: "Kies eerst hierboven de wekker.",
    setGroupBuild: "Lampen en opbouw",
    setGroupWhen: "Wanneer hij niet gaat",
    setGroupSources: "Telefoon en agenda",
    setGroupAfter: "Na het wekken",
    setGroupSnooze: "Snooze",
    setGroupNotify: "Melding op je telefoon",
    setTiming: "Wanneer hij begint",
    setTimingStart: "Op de wektijd",
    setTimingFinish: "Klaar op de wektijd",
    setTimingHelp: "Klaar op de wektijd begint eerder, zodat het licht dan op zijn felst is.",
    setTransition: "Overgang per stap",
    setStopOnOff: "Afzetten als een lamp uit gaat",
    setStopOnOffHelp: "Zet je een lamp uit terwijl hij loopt, dan stopt de wekker.",
    setSunrise: "Zonsopkomstkleur",
    setSunriseHelp: "Kleurlampen beginnen diep rood en gaan via oranje naar warm wit.",
    setSelf: "De lampen stuur ik zelf",
    setSelfHelp: "De wekker stuurt dan geen lampen aan, alleen zijn events, voor een eigen automatisering.",
    setPresence: "Alleen bij aanwezigheid",
    setPresenceHelp: "Een persoon, tracker, zone of sensor, zoals een bedsensor. Leeg: altijd.",
    setPresenceMode: "Wie er moet zijn",
    setPresenceAny: "Iemand",
    setPresenceAll: "Allemaal",
    setBlockers: "Niet als",
    setBlockersHelp: "Zolang een hiervan aan of thuis is, gaat hij niet, zoals een schakelaar Vrij.",
    setLightOn: "Niet als een lamp al aan is",
    setLightOnHelp: "Dan ben je al op.",
    setPhone: "De wekker van een telefoon volgen",
    setPhoneHelp: "De sensor Volgende wekker van de Home Assistant-app. Op die datum volgt het licht je telefoon.",
    setCalendar: "Dagen met een afspraak overslaan",
    setCalendarHelp: "Een agenda met vrije dagen of diensten.",
    setKeyword: "Woord in de afspraak",
    setKeywordHelp: "Alleen afspraken met dit woord tellen. Leeg: elke afspraak van een hele dag.",
    setNone: "Geen",
    setAfterSnooze: "Daarna",
    setSnoozeRamp: "Opnieuw opbouwen",
    setSnoozeRestore: "Meteen terug",
    setNotifyHelp: "Zolang het licht aangaat een melding met Snooze en Uitzetten.",
    setNoPhones: "Geen telefoons met de Home Assistant-app gevonden",
    setTestSwitch: "Lampen blijven uit",
    setTestHelp: "De rest loopt gewoon: de tijden, de kaart en de events. Handig om eerst te zien of de tijden kloppen.",
    setTestOn: "Proefstand staat aan",
    setTestOff: "Proefstand staat uit",
    setAlso: "Dit staat ook onder {path}",
    setAlsoPath: "Instellingen > Apparaten & diensten",
    sumLights: "{count} lampen",
    sumPresentOne: "Alleen als {name} thuis is",
    sumPresentAny: "Alleen als {names} thuis is",
    sumPresentAll: "Alleen als {names} thuis zijn",
    sumBlockers: "Niet als {names}",
    sumLightOn: "Niet als er een lamp aan is",
    sumAlways: "Elke dag van het schema",
    sumPhone: "Volgt {name}",
    sumCalendar: "Agenda {name}",
    sumOff: "Uit",
    sumOn: "Aan",
    sumStaysOn: "Lampen blijven aan",
    sumOffAfter: "Uit na {duration}",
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
    lightIn: "Licht an in {duration}",
    startIn: "Startet in {duration}",
    inShort: "in {duration}",
    lightSoon: "Das Licht geht gleich an",
    skipAsk: "{when} überspringen?",
    skippedWhen: "{when} übersprungen",
    skippedAt: "{when} {time} übersprungen",
    confirmSkip: "Erneut tippen, um {when} zu überspringen",
    again: "Erneut tippen",
    restore: "Zurückholen",
    restoreLabel: "{when} doch wecken",
    skipLabel: "Wecker {when} um {time} überspringen",
    turnOn: "Einschalten",
    turnOnLabel: "Wecker einschalten",
    offShort: "Es geht nichts los",
    afterVacation: "Danach {when} um {time}",
    nobodyNow: "Gerade ist niemand zu Hause",
    snoozeBack: "Danach kommt das Licht zurück",
    snoozeBackQuiet: "Danach läuft der Wecker weiter",
    stopToday: "Für heute ausschalten",
    confirmStop: "Zum Ausschalten erneut tippen",
    downShort: "Nicht erreichbar",
    downLine: "Der Wecker antwortet nicht",
    openSchedule: "Plan öffnen",
    openDay: "Diesen Tag öffnen",
    weekLabel: "Die nächste Woche",
    tagBlocked: "Zurückgehalten",
    tagLightOn: "Lampe an",
    skipBlocked: "Übersprungen, etwas hat den Wecker zurückgehalten",
    skipLightOn: "Übersprungen, eine Lampe war schon an",
    rowBlocked: "{date}: übersprungen, etwas hat den Wecker zurückgehalten",
    rowLightOn: "{date}: übersprungen, eine Lampe war schon an",
    edDisplay: "Ansicht",
    edSummary: "Klein, mit der Woche",
    edTile: "Kachel, eine Zeile",
    edFullView: "Alles auf dem Dashboard",
    edDisplayHelp: "Klein und Kachel öffnen den Plan in einem Fenster",
    edDaysHelp: "Gilt im Plan",
    setTitle: "Einstellungen",
    setLights: "Lampen",
    setLightsNone: "Wähle mindestens eine Lampe",
    setNoLights: "Keine Lampen gefunden",
    setBuild: "Wie das Licht angeht",
    setGentle: "Sanft",
    setStandard: "Standard",
    setQuick: "Schnell",
    setCustom: "Selbst einstellen",
    setSteps: "Stufen",
    setCurve: "Kurve",
    setCount: "Anzahl der Stufen",
    setBetween: "Minuten zwischen den Stufen",
    setDuration: "Dauer",
    setBrightness: "Helligkeit",
    setKelvin: "Farbtemperatur",
    setBegin: "Anfang",
    setFinish: "Ende",
    setBrightnessBegin: "Helligkeit am Anfang",
    setBrightnessFinish: "Helligkeit am Ende",
    setKelvinBegin: "Farbtemperatur am Anfang",
    setKelvinFinish: "Farbtemperatur am Ende",
    setTakes: "Dauert {duration}",
    setAutoOff: "Lampen aus nach",
    setAutoOffHelp: "Bei 0 bleiben sie an.",
    setEndState: "Endzustand vor dem Ausschalten",
    setEndHelp: "Damit die Lampen beim nächsten Mal warm angehen.",
    setEndKelvin: "Farbtemperatur des Endzustands",
    setEndBrightness: "Helligkeit des Endzustands",
    setSnooze: "Dauer des Schlummerns",
    unitMin: "min",
    setSaving: "Wird gespeichert",
    setSaved: "Gespeichert",
    setFailed: "Nicht gespeichert: {error}",
    setRunning: "Speichern schaltet den Wecker aus, der gerade läuft.",
    setLoading: "Einstellungen werden gelesen",
    setLoadFailed: "Die Einstellungen konnten nicht gelesen werden.",
    setRange: "Von {min} bis {max}",
    setAdminOnly: "Nur ein Administrator kann das ändern.",
    edWake: "Der Wecker",
    edWakeNote: "Diese Einstellungen gehören zum Wecker selbst, nicht nur zu dieser Karte, und werden sofort gespeichert.",
    edWakePick: "Wähle zuerst oben den Wecker.",
    setGroupBuild: "Lampen und Aufbau",
    setGroupWhen: "Wann er nicht weckt",
    setGroupSources: "Telefon und Kalender",
    setGroupAfter: "Nach dem Wecken",
    setGroupSnooze: "Schlummern",
    setGroupNotify: "Benachrichtigung aufs Telefon",
    setTiming: "Wann er beginnt",
    setTimingStart: "Zur Weckzeit",
    setTimingFinish: "Fertig zur Weckzeit",
    setTimingHelp: "Fertig zur Weckzeit beginnt früher, damit das Licht dann am hellsten ist.",
    setTransition: "Übergang pro Schritt",
    setStopOnOff: "Beenden, wenn eine Lampe ausgeht",
    setStopOnOffHelp: "Schaltest du eine Lampe aus, während er läuft, endet das Wecken.",
    setSunrise: "Sonnenaufgangsfarben",
    setSunriseHelp: "Farblampen beginnen tiefrot und gehen über Orange zu warmem Weiß.",
    setSelf: "Ich steuere die Lampen selbst",
    setSelfHelp: "Der Wecker sendet dann keine Lampenbefehle, nur seine Events, für eine eigene Automatisierung.",
    setPresence: "Nur bei Anwesenheit",
    setPresenceHelp: "Eine Person, ein Tracker, eine Zone oder ein Sensor wie ein Bettsensor. Leer: immer.",
    setPresenceMode: "Wer da sein muss",
    setPresenceAny: "Jemand",
    setPresenceAll: "Alle",
    setBlockers: "Nicht wenn",
    setBlockersHelp: "Solange eins davon an oder zu Hause ist, weckt er nicht, etwa ein Schalter Frei.",
    setLightOn: "Nicht wenn schon eine Lampe an ist",
    setLightOnHelp: "Dann bist du schon wach.",
    setPhone: "Dem Wecker eines Telefons folgen",
    setPhoneHelp: "Der Sensor Nächster Wecker der Home Assistant App. An diesem Tag folgt das Licht deinem Telefon.",
    setCalendar: "Tage mit einem Termin auslassen",
    setCalendarHelp: "Ein Kalender mit freien Tagen oder Schichten.",
    setKeyword: "Wort im Termin",
    setKeywordHelp: "Nur Termine mit diesem Wort zählen. Leer: jeder ganztägige Termin.",
    setNone: "Keiner",
    setAfterSnooze: "Danach",
    setSnoozeRamp: "Neu aufbauen",
    setSnoozeRestore: "Sofort zurück",
    setNotifyHelp: "Während das Licht angeht, eine Benachrichtigung mit Schlummern und Ausschalten.",
    setNoPhones: "Keine Telefone mit der Home Assistant App gefunden",
    setTestSwitch: "Lampen bleiben aus",
    setTestHelp: "Alles andere läuft: die Zeiten, die Karte und die Events. Praktisch, um erst die Zeiten zu prüfen.",
    setTestOn: "Testmodus ist an",
    setTestOff: "Testmodus ist aus",
    setAlso: "Das steht auch unter {path}",
    setAlsoPath: "Einstellungen > Geräte & Dienste",
    sumLights: "{count} Lampen",
    sumPresentOne: "Nur wenn {name} zu Hause ist",
    sumPresentAny: "Nur wenn {names} zu Hause ist",
    sumPresentAll: "Nur wenn {names} zu Hause sind",
    sumBlockers: "Nicht wenn {names}",
    sumLightOn: "Nicht wenn eine Lampe an ist",
    sumAlways: "Jeden Tag laut Plan",
    sumPhone: "Folgt {name}",
    sumCalendar: "Kalender {name}",
    sumOff: "Aus",
    sumOn: "An",
    sumStaysOn: "Lampen bleiben an",
    sumOffAfter: "Aus nach {duration}",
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
    lightIn: "Luz encendida en {duration}",
    startIn: "Empieza en {duration}",
    inShort: "en {duration}",
    lightSoon: "La luz se enciende enseguida",
    skipAsk: "¿Omitir {when}?",
    skippedWhen: "Omitida {when}",
    skippedAt: "Omitida {when} a las {time}",
    confirmSkip: "Toca otra vez para omitir {when}",
    again: "Toca otra vez",
    restore: "Recuperar",
    restoreLabel: "Despertarme {when} de todos modos",
    skipLabel: "Omitir la alarma de {when} a las {time}",
    turnOn: "Activar",
    turnOnLabel: "Activar la alarma",
    offShort: "No sonará nada",
    afterVacation: "Después, {when} a las {time}",
    nobodyNow: "Ahora no hay nadie en casa",
    snoozeBack: "Después vuelve la luz",
    snoozeBackQuiet: "Después la alarma continúa",
    stopToday: "Apagar por hoy",
    confirmStop: "Toca otra vez para apagar",
    downShort: "No disponible",
    downLine: "La alarma no responde",
    openSchedule: "Abrir el horario",
    openDay: "Abrir este día",
    weekLabel: "La próxima semana",
    tagBlocked: "Retenida",
    tagLightOn: "Luz encendida",
    skipBlocked: "Omitida, algo la retuvo",
    skipLightOn: "Omitida, ya había una luz encendida",
    rowBlocked: "{date}: omitida, algo la retuvo",
    rowLightOn: "{date}: omitida, ya había una luz encendida",
    edDisplay: "Vista",
    edSummary: "Pequeña, con la semana",
    edTile: "Mosaico, una línea",
    edFullView: "Todo en el panel",
    edDisplayHelp: "Pequeña y Mosaico abren el horario en una ventana",
    edDaysHelp: "Se aplica en el horario",
    setTitle: "Ajustes",
    setLights: "Luces",
    setLightsNone: "Elige al menos una luz",
    setNoLights: "No hay luces",
    setBuild: "Cómo se enciende la luz",
    setGentle: "Suave",
    setStandard: "Normal",
    setQuick: "Rápido",
    setCustom: "Personalizado",
    setSteps: "Pasos",
    setCurve: "Curva",
    setCount: "Número de pasos",
    setBetween: "Minutos entre pasos",
    setDuration: "Duración",
    setBrightness: "Brillo",
    setKelvin: "Temperatura de color",
    setBegin: "Inicio",
    setFinish: "Final",
    setBrightnessBegin: "Brillo al inicio",
    setBrightnessFinish: "Brillo al final",
    setKelvinBegin: "Temperatura de color al inicio",
    setKelvinFinish: "Temperatura de color al final",
    setTakes: "Dura {duration}",
    setAutoOff: "Apagar las luces tras",
    setAutoOffHelp: "Con 0 se quedan encendidas.",
    setEndState: "Estado final antes de apagar",
    setEndHelp: "Así la próxima vez se encienden cálidas.",
    setEndKelvin: "Temperatura de color del estado final",
    setEndBrightness: "Brillo del estado final",
    setSnooze: "Tiempo al posponer",
    unitMin: "min",
    setSaving: "Guardando",
    setSaved: "Guardado",
    setFailed: "No se guardó: {error}",
    setRunning: "Al guardar se apaga la alarma que está en marcha.",
    setLoading: "Leyendo los ajustes",
    setLoadFailed: "No se pudieron leer los ajustes.",
    setRange: "De {min} a {max}",
    setAdminOnly: "Solo un administrador puede cambiar esto.",
    edWake: "La alarma",
    edWakeNote: "Estos ajustes son de la alarma, no solo de esta tarjeta, y se guardan al momento.",
    edWakePick: "Elige primero la alarma arriba.",
    setGroupBuild: "Luces y encendido",
    setGroupWhen: "Cuándo no suena",
    setGroupSources: "Móvil y calendario",
    setGroupAfter: "Después de despertar",
    setGroupSnooze: "Posponer",
    setGroupNotify: "Aviso en el móvil",
    setTiming: "Cuándo empieza",
    setTimingStart: "A la hora de despertar",
    setTimingFinish: "Lista a la hora de despertar",
    setTimingHelp: "Lista a la hora empieza antes, para que la luz esté al máximo a esa hora.",
    setTransition: "Transición por paso",
    setStopOnOff: "Parar si se apaga una luz",
    setStopOnOffHelp: "Si apagas una luz mientras está en marcha, la alarma termina.",
    setSunrise: "Colores de amanecer",
    setSunriseHelp: "Las luces de color empiezan en rojo intenso y pasan por naranja a blanco cálido.",
    setSelf: "Yo controlo las luces",
    setSelfHelp: "La alarma no envía órdenes a las luces, solo sus eventos, para una automatización propia.",
    setPresence: "Solo con presencia",
    setPresenceHelp: "Una persona, un rastreador, una zona o un sensor como uno de cama. Vacío: siempre.",
    setPresenceMode: "Quién tiene que estar",
    setPresenceAny: "Alguien",
    setPresenceAll: "Todos",
    setBlockers: "No si",
    setBlockersHelp: "Mientras uno esté encendido o en casa, no suena, como un interruptor Día libre.",
    setLightOn: "No si ya hay una luz encendida",
    setLightOnHelp: "Entonces ya estás despierto.",
    setPhone: "Seguir la alarma de un móvil",
    setPhoneHelp: "El sensor Próxima alarma de la app de Home Assistant. Ese día la luz sigue a tu móvil.",
    setCalendar: "Saltar días con una cita",
    setCalendarHelp: "Un calendario con días libres o turnos.",
    setKeyword: "Palabra en la cita",
    setKeywordHelp: "Solo cuentan las citas con esta palabra. Vacío: toda cita de día completo.",
    setNone: "Ninguno",
    setAfterSnooze: "Después",
    setSnoozeRamp: "Volver a subir",
    setSnoozeRestore: "Volver al instante",
    setNotifyHelp: "Mientras la luz se enciende, un aviso con Posponer y Apagar.",
    setNoPhones: "No hay móviles con la app de Home Assistant",
    setTestSwitch: "Las luces siguen apagadas",
    setTestHelp: "Todo lo demás funciona: las horas, la tarjeta y los eventos. Útil para comprobar antes las horas.",
    setTestOn: "El modo de prueba está activado",
    setTestOff: "El modo de prueba está desactivado",
    setAlso: "También está en {path}",
    setAlsoPath: "Ajustes > Dispositivos y servicios",
    sumLights: "{count} luces",
    sumPresentOne: "Solo si {name} está en casa",
    sumPresentAny: "Solo si {names} está en casa",
    sumPresentAll: "Solo si {names} están en casa",
    sumBlockers: "No si {names}",
    sumLightOn: "No si hay una luz encendida",
    sumAlways: "Cada día del horario",
    sumPhone: "Sigue {name}",
    sumCalendar: "Calendario {name}",
    sumOff: "Desactivado",
    sumOn: "Activado",
    sumStaysOn: "Las luces siguen encendidas",
    sumOffAfter: "Apagado tras {duration}",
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
    lightIn: "Lumière dans {duration}",
    startIn: "Commence dans {duration}",
    inShort: "dans {duration}",
    lightSoon: "La lumière s'allume dans un instant",
    skipAsk: "Ignorer {when} ?",
    skippedWhen: "{when} ignoré",
    skippedAt: "{when} à {time} ignoré",
    confirmSkip: "Touchez encore pour ignorer {when}",
    again: "Touchez encore",
    restore: "Rétablir",
    restoreLabel: "Me réveiller {when} quand même",
    skipLabel: "Ignorer le réveil de {time} {when}",
    turnOn: "Activer",
    turnOnLabel: "Activer le réveil",
    offShort: "Rien ne se déclenchera",
    afterVacation: "Ensuite {when} à {time}",
    nobodyNow: "Personne n'est à la maison",
    snoozeBack: "La lumière revient ensuite",
    snoozeBackQuiet: "Le réveil reprend ensuite",
    stopToday: "Éteindre pour aujourd'hui",
    confirmStop: "Touchez encore pour éteindre",
    downShort: "Injoignable",
    downLine: "Le réveil ne répond pas",
    openSchedule: "Ouvrir l'horaire",
    openDay: "Ouvrir ce jour",
    weekLabel: "La semaine à venir",
    tagBlocked: "Retenu",
    tagLightOn: "Lampe allumée",
    skipBlocked: "Ignoré, quelque chose l'a retenu",
    skipLightOn: "Ignoré, une lampe était déjà allumée",
    rowBlocked: "{date} : ignoré, quelque chose l'a retenu",
    rowLightOn: "{date} : ignoré, une lampe était déjà allumée",
    edDisplay: "Affichage",
    edSummary: "Petite, avec la semaine",
    edTile: "Tuile, une ligne",
    edFullView: "Tout sur le tableau de bord",
    edDisplayHelp: "Petite et Tuile ouvrent l'horaire dans une fenêtre",
    edDaysHelp: "S'applique à l'horaire",
    setTitle: "Réglages",
    setLights: "Lampes",
    setLightsNone: "Choisissez au moins une lampe",
    setNoLights: "Aucune lampe trouvée",
    setBuild: "Comment la lumière s'allume",
    setGentle: "Douce",
    setStandard: "Standard",
    setQuick: "Rapide",
    setCustom: "Sur mesure",
    setSteps: "Étapes",
    setCurve: "Courbe",
    setCount: "Nombre d'étapes",
    setBetween: "Minutes entre les étapes",
    setDuration: "Durée",
    setBrightness: "Luminosité",
    setKelvin: "Température de couleur",
    setBegin: "Début",
    setFinish: "Fin",
    setBrightnessBegin: "Luminosité au début",
    setBrightnessFinish: "Luminosité à la fin",
    setKelvinBegin: "Température de couleur au début",
    setKelvinFinish: "Température de couleur à la fin",
    setTakes: "Dure {duration}",
    setAutoOff: "Lampes éteintes après",
    setAutoOffHelp: "À 0, elles restent allumées.",
    setEndState: "État final avant d'éteindre",
    setEndHelp: "Pour qu'elles s'allument en chaud la fois suivante.",
    setEndKelvin: "Température de couleur de l'état final",
    setEndBrightness: "Luminosité de l'état final",
    setSnooze: "Durée de la répétition",
    unitMin: "min",
    setSaving: "Enregistrement",
    setSaved: "Enregistré",
    setFailed: "Non enregistré : {error}",
    setRunning: "Enregistrer éteint le réveil en cours.",
    setLoading: "Lecture des réglages",
    setLoadFailed: "Les réglages n'ont pas pu être lus.",
    setRange: "De {min} à {max}",
    setAdminOnly: "Seul un administrateur peut modifier ceci.",
    edWake: "Le réveil",
    edWakeNote: "Ces réglages appartiennent au réveil lui-même, pas seulement à cette carte, et sont enregistrés tout de suite.",
    edWakePick: "Choisissez d'abord le réveil ci-dessus.",
    setGroupBuild: "Lampes et montée",
    setGroupWhen: "Quand il ne sonne pas",
    setGroupSources: "Téléphone et agenda",
    setGroupAfter: "Après le réveil",
    setGroupSnooze: "Répétition",
    setGroupNotify: "Notification sur le téléphone",
    setTiming: "Quand il commence",
    setTimingStart: "À l'heure du réveil",
    setTimingFinish: "Terminé à l'heure du réveil",
    setTimingHelp: "Terminé à l'heure commence plus tôt, pour que la lumière soit au plus fort à ce moment.",
    setTransition: "Transition par étape",
    setStopOnOff: "Arrêter si une lampe s'éteint",
    setStopOnOffHelp: "Éteignez une lampe pendant qu'il tourne, et le réveil s'arrête.",
    setSunrise: "Couleurs de lever du soleil",
    setSunriseHelp: "Les lampes couleur partent d'un rouge profond et passent par l'orange au blanc chaud.",
    setSelf: "Je pilote les lampes moi-même",
    setSelfHelp: "Le réveil n'envoie alors aucune commande aux lampes, seulement ses événements, pour votre propre automatisation.",
    setPresence: "Seulement si présent",
    setPresenceHelp: "Une personne, un traceur, une zone ou un capteur comme un capteur de lit. Vide : toujours.",
    setPresenceMode: "Qui doit être là",
    setPresenceAny: "Quelqu'un",
    setPresenceAll: "Tout le monde",
    setBlockers: "Pas si",
    setBlockersHelp: "Tant que l'un d'eux est allumé ou là, il ne sonne pas, comme un interrupteur Congé.",
    setLightOn: "Pas si une lampe est déjà allumée",
    setLightOnHelp: "Vous êtes alors déjà levé.",
    setPhone: "Suivre le réveil d'un téléphone",
    setPhoneHelp: "Le capteur Prochaine alarme de l'app Home Assistant. Ce jour-là, la lumière suit votre téléphone.",
    setCalendar: "Sauter les jours avec un rendez-vous",
    setCalendarHelp: "Un agenda avec des congés ou des horaires.",
    setKeyword: "Mot dans le rendez-vous",
    setKeywordHelp: "Seuls les rendez-vous avec ce mot comptent. Vide : tout rendez-vous d'une journée entière.",
    setNone: "Aucun",
    setAfterSnooze: "Ensuite",
    setSnoozeRamp: "Remonter",
    setSnoozeRestore: "Retour direct",
    setNotifyHelp: "Pendant que la lumière s'allume, une notification avec Répéter et Éteindre.",
    setNoPhones: "Aucun téléphone avec l'app Home Assistant",
    setTestSwitch: "Les lampes restent éteintes",
    setTestHelp: "Tout le reste tourne : les heures, la carte et les événements. Pratique pour vérifier d'abord les heures.",
    setTestOn: "Le mode test est activé",
    setTestOff: "Le mode test est désactivé",
    setAlso: "C'est aussi dans {path}",
    setAlsoPath: "Paramètres > Appareils et services",
    sumLights: "{count} lampes",
    sumPresentOne: "Seulement si {name} est là",
    sumPresentAny: "Seulement si {names} est là",
    sumPresentAll: "Seulement si {names} sont là",
    sumBlockers: "Pas si {names}",
    sumLightOn: "Pas si une lampe est allumée",
    sumAlways: "Chaque jour du planning",
    sumPhone: "Suit {name}",
    sumCalendar: "Agenda {name}",
    sumOff: "Désactivé",
    sumOn: "Activé",
    sumStaysOn: "Les lampes restent allumées",
    sumOffAfter: "Éteint après {duration}",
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
    lightIn: "Luce accesa tra {duration}",
    startIn: "Parte tra {duration}",
    inShort: "tra {duration}",
    lightSoon: "La luce si accende a momenti",
    skipAsk: "Saltare {when}?",
    skippedWhen: "{when} saltata",
    skippedAt: "{when} alle {time} saltata",
    confirmSkip: "Tocca di nuovo per saltare {when}",
    again: "Tocca di nuovo",
    restore: "Ripristina",
    restoreLabel: "Svegliami {when} comunque",
    skipLabel: "Salta la sveglia delle {time} {when}",
    turnOn: "Attiva",
    turnOnLabel: "Attiva la sveglia",
    offShort: "Non suonerà nulla",
    afterVacation: "Poi {when} alle {time}",
    nobodyNow: "Ora non c'è nessuno in casa",
    snoozeBack: "Poi la luce torna",
    snoozeBackQuiet: "Poi la sveglia riprende",
    stopToday: "Spegni per oggi",
    confirmStop: "Tocca di nuovo per spegnere",
    downShort: "Non raggiungibile",
    downLine: "La sveglia non risponde",
    openSchedule: "Apri il programma",
    openDay: "Apri questo giorno",
    weekLabel: "La prossima settimana",
    tagBlocked: "Trattenuta",
    tagLightOn: "Luce accesa",
    skipBlocked: "Saltata, qualcosa l'ha trattenuta",
    skipLightOn: "Saltata, una luce era già accesa",
    rowBlocked: "{date}: saltata, qualcosa l'ha trattenuta",
    rowLightOn: "{date}: saltata, una luce era già accesa",
    edDisplay: "Vista",
    edSummary: "Piccola, con la settimana",
    edTile: "Riquadro, una riga",
    edFullView: "Tutto nella dashboard",
    edDisplayHelp: "Piccola e Riquadro aprono il programma in una finestra",
    edDaysHelp: "Vale nel programma",
    setTitle: "Impostazioni",
    setLights: "Luci",
    setLightsNone: "Scegli almeno una luce",
    setNoLights: "Nessuna luce trovata",
    setBuild: "Come si accende la luce",
    setGentle: "Dolce",
    setStandard: "Standard",
    setQuick: "Veloce",
    setCustom: "Personalizza",
    setSteps: "Passi",
    setCurve: "Curva",
    setCount: "Numero di passi",
    setBetween: "Minuti tra i passi",
    setDuration: "Durata",
    setBrightness: "Luminosità",
    setKelvin: "Temperatura di colore",
    setBegin: "Inizio",
    setFinish: "Fine",
    setBrightnessBegin: "Luminosità all'inizio",
    setBrightnessFinish: "Luminosità alla fine",
    setKelvinBegin: "Temperatura di colore all'inizio",
    setKelvinFinish: "Temperatura di colore alla fine",
    setTakes: "Dura {duration}",
    setAutoOff: "Luci spente dopo",
    setAutoOffHelp: "Con 0 restano accese.",
    setEndState: "Stato finale prima di spegnere",
    setEndHelp: "Così la prossima volta si accendono calde.",
    setEndKelvin: "Temperatura di colore dello stato finale",
    setEndBrightness: "Luminosità dello stato finale",
    setSnooze: "Durata del posticipo",
    unitMin: "min",
    setSaving: "Salvataggio",
    setSaved: "Salvato",
    setFailed: "Non salvato: {error}",
    setRunning: "Salvando si spegne la sveglia in corso.",
    setLoading: "Lettura delle impostazioni",
    setLoadFailed: "Non è stato possibile leggere le impostazioni.",
    setRange: "Da {min} a {max}",
    setAdminOnly: "Solo un amministratore può cambiarlo.",
    edWake: "La sveglia",
    edWakeNote: "Queste impostazioni sono della sveglia stessa, non solo di questa scheda, e vengono salvate subito.",
    edWakePick: "Scegli prima la sveglia qui sopra.",
    setGroupBuild: "Luci e accensione",
    setGroupWhen: "Quando non suona",
    setGroupSources: "Telefono e calendario",
    setGroupAfter: "Dopo il risveglio",
    setGroupSnooze: "Posticipo",
    setGroupNotify: "Notifica sul telefono",
    setTiming: "Quando inizia",
    setTimingStart: "All'ora della sveglia",
    setTimingFinish: "Finita all'ora della sveglia",
    setTimingHelp: "Finita all'ora inizia prima, così la luce è al massimo a quell'ora.",
    setTransition: "Transizione per passo",
    setStopOnOff: "Fermare se si spegne una luce",
    setStopOnOffHelp: "Se spegni una luce mentre è in corso, la sveglia finisce.",
    setSunrise: "Colori dell'alba",
    setSunriseHelp: "Le luci colorate partono rosso intenso e passano per l'arancione al bianco caldo.",
    setSelf: "Le luci le comando io",
    setSelfHelp: "La sveglia non invia comandi alle luci, solo i suoi eventi, per un'automazione tua.",
    setPresence: "Solo con presenza",
    setPresenceHelp: "Una persona, un tracker, una zona o un sensore come quello del letto. Vuoto: sempre.",
    setPresenceMode: "Chi deve esserci",
    setPresenceAny: "Qualcuno",
    setPresenceAll: "Tutti",
    setBlockers: "Non se",
    setBlockersHelp: "Finché uno di questi è acceso o a casa, non suona, come un interruttore Giorno libero.",
    setLightOn: "Non se una luce è già accesa",
    setLightOnHelp: "Allora sei già sveglio.",
    setPhone: "Seguire la sveglia di un telefono",
    setPhoneHelp: "Il sensore Prossima sveglia dell'app Home Assistant. In quel giorno la luce segue il telefono.",
    setCalendar: "Saltare i giorni con un appuntamento",
    setCalendarHelp: "Un calendario con giorni liberi o turni.",
    setKeyword: "Parola nell'appuntamento",
    setKeywordHelp: "Contano solo gli appuntamenti con questa parola. Vuoto: ogni appuntamento di tutto il giorno.",
    setNone: "Nessuno",
    setAfterSnooze: "Dopo",
    setSnoozeRamp: "Riaccendere piano",
    setSnoozeRestore: "Subito come prima",
    setNotifyHelp: "Mentre la luce si accende, una notifica con Posticipa e Spegni.",
    setNoPhones: "Nessun telefono con l'app Home Assistant",
    setTestSwitch: "Le luci restano spente",
    setTestHelp: "Tutto il resto funziona: gli orari, la scheda e gli eventi. Utile per controllare prima gli orari.",
    setTestOn: "La modalità prova è attiva",
    setTestOff: "La modalità prova è disattivata",
    setAlso: "Si trova anche in {path}",
    setAlsoPath: "Impostazioni > Dispositivi e servizi",
    sumLights: "{count} luci",
    sumPresentOne: "Solo se {name} è a casa",
    sumPresentAny: "Solo se {names} è a casa",
    sumPresentAll: "Solo se {names} sono a casa",
    sumBlockers: "Non se {names}",
    sumLightOn: "Non se una luce è accesa",
    sumAlways: "Ogni giorno del programma",
    sumPhone: "Segue {name}",
    sumCalendar: "Calendario {name}",
    sumOff: "Disattivato",
    sumOn: "Attivato",
    sumStaysOn: "Le luci restano accese",
    sumOffAfter: "Spente dopo {duration}",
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
    lightIn: "Luz acesa daqui a {duration}",
    startIn: "Começa daqui a {duration}",
    inShort: "daqui a {duration}",
    lightSoon: "A luz acende já a seguir",
    skipAsk: "Ignorar {when}?",
    skippedWhen: "{when} ignorado",
    skippedAt: "{when} às {time} ignorado",
    confirmSkip: "Toque de novo para ignorar {when}",
    again: "Toque de novo",
    restore: "Repor",
    restoreLabel: "Acordar-me {when} na mesma",
    skipLabel: "Ignorar o alarme das {time} {when}",
    turnOn: "Ligar",
    turnOnLabel: "Ligar o alarme",
    offShort: "Nada vai disparar",
    afterVacation: "Depois, {when} às {time}",
    nobodyNow: "Agora não está ninguém em casa",
    snoozeBack: "Depois a luz volta",
    snoozeBackQuiet: "Depois o alarme continua",
    stopToday: "Desligar por hoje",
    confirmStop: "Toque de novo para desligar",
    downShort: "Indisponível",
    downLine: "O alarme não responde",
    openSchedule: "Abrir o horário",
    openDay: "Abrir este dia",
    weekLabel: "A próxima semana",
    tagBlocked: "Retido",
    tagLightOn: "Luz acesa",
    skipBlocked: "Ignorado, algo o reteve",
    skipLightOn: "Ignorado, já havia uma luz acesa",
    rowBlocked: "{date}: ignorado, algo o reteve",
    rowLightOn: "{date}: ignorado, já havia uma luz acesa",
    edDisplay: "Vista",
    edSummary: "Pequeno, com a semana",
    edTile: "Mosaico, uma linha",
    edFullView: "Tudo no painel",
    edDisplayHelp: "Pequeno e Mosaico abrem o horário numa janela",
    edDaysHelp: "Aplica-se no horário",
    setTitle: "Definições",
    setLights: "Luzes",
    setLightsNone: "Escolha pelo menos uma luz",
    setNoLights: "Nenhuma luz encontrada",
    setBuild: "Como a luz acende",
    setGentle: "Suave",
    setStandard: "Normal",
    setQuick: "Rápido",
    setCustom: "Personalizado",
    setSteps: "Passos",
    setCurve: "Curva",
    setCount: "Número de passos",
    setBetween: "Minutos entre passos",
    setDuration: "Duração",
    setBrightness: "Brilho",
    setKelvin: "Temperatura de cor",
    setBegin: "Início",
    setFinish: "Fim",
    setBrightnessBegin: "Brilho no início",
    setBrightnessFinish: "Brilho no fim",
    setKelvinBegin: "Temperatura de cor no início",
    setKelvinFinish: "Temperatura de cor no fim",
    setTakes: "Demora {duration}",
    setAutoOff: "Desligar as luzes após",
    setAutoOffHelp: "Com 0 ficam acesas.",
    setEndState: "Estado final antes de desligar",
    setEndHelp: "Assim acendem quentes da próxima vez.",
    setEndKelvin: "Temperatura de cor do estado final",
    setEndBrightness: "Brilho do estado final",
    setSnooze: "Tempo ao adiar",
    unitMin: "min",
    setSaving: "A guardar",
    setSaved: "Guardado",
    setFailed: "Não guardado: {error}",
    setRunning: "Guardar desliga o alarme que está a decorrer.",
    setLoading: "A ler as definições",
    setLoadFailed: "Não foi possível ler as definições.",
    setRange: "De {min} a {max}",
    setAdminOnly: "Só um administrador pode alterar isto.",
    edWake: "O alarme",
    edWakeNote: "Estas definições são do próprio alarme, não só deste cartão, e são guardadas logo.",
    edWakePick: "Escolha primeiro o alarme acima.",
    setGroupBuild: "Luzes e acendimento",
    setGroupWhen: "Quando não toca",
    setGroupSources: "Telemóvel e calendário",
    setGroupAfter: "Depois de acordar",
    setGroupSnooze: "Adiar",
    setGroupNotify: "Notificação no telemóvel",
    setTiming: "Quando começa",
    setTimingStart: "À hora de acordar",
    setTimingFinish: "Pronta à hora de acordar",
    setTimingHelp: "Pronta à hora começa mais cedo, para a luz estar no máximo a essa hora.",
    setTransition: "Transição por passo",
    setStopOnOff: "Parar se uma luz se apagar",
    setStopOnOffHelp: "Se apagar uma luz enquanto decorre, o alarme termina.",
    setSunrise: "Cores do nascer do sol",
    setSunriseHelp: "As luzes de cor começam vermelho intenso e passam por laranja até branco quente.",
    setSelf: "Eu controlo as luzes",
    setSelfHelp: "O alarme não envia comandos às luzes, só os seus eventos, para uma automação sua.",
    setPresence: "Só com presença",
    setPresenceHelp: "Uma pessoa, um rastreador, uma zona ou um sensor como o da cama. Vazio: sempre.",
    setPresenceMode: "Quem tem de estar",
    setPresenceAny: "Alguém",
    setPresenceAll: "Todos",
    setBlockers: "Não se",
    setBlockersHelp: "Enquanto um destes estiver ligado ou em casa, não toca, como um interruptor Folga.",
    setLightOn: "Não se uma luz já estiver acesa",
    setLightOnHelp: "Então já está acordado.",
    setPhone: "Seguir o alarme de um telemóvel",
    setPhoneHelp: "O sensor Próximo alarme da app Home Assistant. Nesse dia a luz segue o telemóvel.",
    setCalendar: "Saltar dias com um compromisso",
    setCalendarHelp: "Um calendário com folgas ou turnos.",
    setKeyword: "Palavra no compromisso",
    setKeywordHelp: "Só contam compromissos com esta palavra. Vazio: todo compromisso de dia inteiro.",
    setNone: "Nenhum",
    setAfterSnooze: "Depois",
    setSnoozeRamp: "Voltar a subir",
    setSnoozeRestore: "Voltar logo",
    setNotifyHelp: "Enquanto a luz acende, uma notificação com Adiar e Desligar.",
    setNoPhones: "Nenhum telemóvel com a app Home Assistant",
    setTestSwitch: "As luzes ficam apagadas",
    setTestHelp: "O resto funciona: as horas, o cartão e os eventos. Útil para verificar primeiro as horas.",
    setTestOn: "O modo de teste está ligado",
    setTestOff: "O modo de teste está desligado",
    setAlso: "Também está em {path}",
    setAlsoPath: "Definições > Dispositivos e serviços",
    sumLights: "{count} luzes",
    sumPresentOne: "Só se {name} estiver em casa",
    sumPresentAny: "Só se {names} estiver em casa",
    sumPresentAll: "Só se {names} estiverem em casa",
    sumBlockers: "Não se {names}",
    sumLightOn: "Não se uma luz estiver acesa",
    sumAlways: "Todos os dias do horário",
    sumPhone: "Segue {name}",
    sumCalendar: "Calendário {name}",
    sumOff: "Desligado",
    sumOn: "Ligado",
    sumStaysOn: "As luzes ficam acesas",
    sumOffAfter: "Desligam após {duration}",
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
    lightIn: "{duration}後に点灯",
    startIn: "{duration}後に開始",
    inShort: "{duration}後",
    lightSoon: "まもなく点灯します",
    skipAsk: "{when}をスキップしますか?",
    skippedWhen: "{when}はスキップ済み",
    skippedAt: "{when} {time}はスキップ済み",
    confirmSkip: "もう一度タップで{when}をスキップ",
    again: "もう一度タップ",
    restore: "元に戻す",
    restoreLabel: "{when}はやはり起こす",
    skipLabel: "{when} {time}のアラームをスキップ",
    turnOn: "オンにする",
    turnOnLabel: "アラームをオンにする",
    offShort: "何も鳴りません",
    afterVacation: "その後は{when} {time}",
    nobodyNow: "今は誰も家にいません",
    snoozeBack: "その後また点灯します",
    snoozeBackQuiet: "その後アラームが再開します",
    stopToday: "今日はオフにする",
    confirmStop: "もう一度タップで止める",
    downShort: "接続できません",
    downLine: "アラームが応答しません",
    openSchedule: "スケジュールを開く",
    openDay: "この日を開く",
    weekLabel: "これからの1週間",
    tagBlocked: "保留",
    tagLightOn: "点灯中",
    skipBlocked: "条件により保留されたためスキップ",
    skipLightOn: "すでにライトが点灯していたためスキップ",
    rowBlocked: "{date}: 条件により保留されたためスキップ",
    rowLightOn: "{date}: すでにライトが点灯していたためスキップ",
    edDisplay: "表示",
    edSummary: "小、1週間つき",
    edTile: "タイル、1行",
    edFullView: "すべてダッシュボードに表示",
    edDisplayHelp: "小とタイルはスケジュールをダイアログで開きます",
    edDaysHelp: "スケジュールに適用",
    setTitle: "設定",
    setLights: "ライト",
    setLightsNone: "ライトを1つ以上選んでください",
    setNoLights: "ライトが見つかりません",
    setBuild: "ライトのつき方",
    setGentle: "ゆっくり",
    setStandard: "標準",
    setQuick: "速く",
    setCustom: "カスタム",
    setSteps: "ステップ",
    setCurve: "カーブ",
    setCount: "ステップ数",
    setBetween: "ステップの間隔(分)",
    setDuration: "長さ",
    setBrightness: "明るさ",
    setKelvin: "色温度",
    setBegin: "開始",
    setFinish: "終了",
    setBrightnessBegin: "開始時の明るさ",
    setBrightnessFinish: "終了時の明るさ",
    setKelvinBegin: "開始時の色温度",
    setKelvinFinish: "終了時の色温度",
    setTakes: "所要 {duration}",
    setAutoOff: "ライトを消すまで",
    setAutoOffHelp: "0 ならつけたままです。",
    setEndState: "消す前の最終状態",
    setEndHelp: "次につけたときに暖かい色で点灯します。",
    setEndKelvin: "最終状態の色温度",
    setEndBrightness: "最終状態の明るさ",
    setSnooze: "スヌーズの長さ",
    unitMin: "分",
    setSaving: "保存中",
    setSaved: "保存しました",
    setFailed: "保存できませんでした: {error}",
    setRunning: "保存すると、いま動作中のアラームは止まります。",
    setLoading: "設定を読み込み中",
    setLoadFailed: "設定を読み込めませんでした。",
    setRange: "{min} から {max} まで",
    setAdminOnly: "管理者だけが変更できます。",
    edWake: "アラーム",
    edWakeNote: "この設定はこのカードだけでなくアラームそのものに適用され、すぐに保存されます。",
    edWakePick: "まず上でアラームを選んでください。",
    setGroupBuild: "ライトとつき方",
    setGroupWhen: "鳴らないとき",
    setGroupSources: "スマホとカレンダー",
    setGroupAfter: "起きたあと",
    setGroupSnooze: "スヌーズ",
    setGroupNotify: "スマホへの通知",
    setTiming: "始まるタイミング",
    setTimingStart: "起床時刻に開始",
    setTimingFinish: "起床時刻に完了",
    setTimingHelp: "起床時刻に完了は早めに始まり、その時刻に最も明るくなります。",
    setTransition: "ステップごとの移行",
    setStopOnOff: "ライトが消えたら止める",
    setStopOnOffHelp: "動作中にライトを消すとアラームが終わります。",
    setSunrise: "日の出の色",
    setSunriseHelp: "カラーライトは深い赤から始まり、オレンジを経て暖かい白になります。",
    setSelf: "ライトは自分で操作する",
    setSelfHelp: "ライトへの命令は送らず、イベントだけを出します。自分のオートメーション用です。",
    setPresence: "在宅のときだけ",
    setPresenceHelp: "人、トラッカー、ゾーン、ベッドセンサーなど。空なら常に鳴ります。",
    setPresenceMode: "誰がいる必要があるか",
    setPresenceAny: "誰か",
    setPresenceAll: "全員",
    setBlockers: "鳴らさない条件",
    setBlockersHelp: "これらのどれかがオンまたは在宅の間は鳴りません。たとえば休みスイッチ。",
    setLightOn: "ライトがもうついていたら鳴らさない",
    setLightOnHelp: "もう起きているということです。",
    setPhone: "スマホのアラームに合わせる",
    setPhoneHelp: "Home Assistant アプリの次のアラームセンサー。その日はライトがスマホに合わせます。",
    setCalendar: "予定のある日は鳴らさない",
    setCalendarHelp: "休みやシフトのカレンダー。",
    setKeyword: "予定に含まれる語",
    setKeywordHelp: "この語を含む予定だけが対象です。空なら終日の予定すべて。",
    setNone: "なし",
    setAfterSnooze: "そのあと",
    setSnoozeRamp: "もう一度ゆっくり",
    setSnoozeRestore: "すぐ元に戻す",
    setNotifyHelp: "ライトがつく間、スヌーズと止めるのボタン付き通知が届きます。",
    setNoPhones: "Home Assistant アプリのスマホが見つかりません",
    setTestSwitch: "ライトは消したまま",
    setTestHelp: "時刻、カード、イベントは通常どおり動きます。まず時刻の確認に便利です。",
    setTestOn: "テストモードはオンです",
    setTestOff: "テストモードはオフです",
    setAlso: "{path} にもあります",
    setAlsoPath: "設定 > デバイスとサービス",
    sumLights: "ライト {count} 個",
    sumPresentOne: "{name}が在宅のときだけ",
    sumPresentAny: "{names}が在宅のときだけ",
    sumPresentAll: "{names}が全員在宅のときだけ",
    sumBlockers: "{names}のときは鳴らさない",
    sumLightOn: "ライトがついていたら鳴らさない",
    sumAlways: "スケジュールどおり毎日",
    sumPhone: "{name}に合わせる",
    sumCalendar: "カレンダー {name}",
    sumOff: "オフ",
    sumOn: "オン",
    sumStaysOn: "ライトはつけたまま",
    sumOffAfter: "{duration}後に消灯",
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
    lightIn: "{duration}后开灯",
    startIn: "{duration}后开始",
    inShort: "{duration}后",
    lightSoon: "马上开灯",
    skipAsk: "跳过{when}?",
    skippedWhen: "{when}已跳过",
    skippedAt: "{when} {time} 已跳过",
    confirmSkip: "再点一次跳过{when}",
    again: "再点一次",
    restore: "恢复",
    restoreLabel: "{when}还是叫醒我",
    skipLabel: "跳过{when} {time}的闹钟",
    turnOn: "打开",
    turnOnLabel: "打开闹钟",
    offShort: "不会响",
    afterVacation: "之后是{when} {time}",
    nobodyNow: "现在家里没人",
    snoozeBack: "之后灯会再亮",
    snoozeBackQuiet: "之后闹钟继续",
    stopToday: "今天关掉",
    confirmStop: "再点一次关掉",
    downShort: "无法连接",
    downLine: "闹钟没有响应",
    openSchedule: "打开日程",
    openDay: "打开这一天",
    weekLabel: "接下来一周",
    tagBlocked: "被拦下",
    tagLightOn: "灯已开",
    skipBlocked: "已跳过,被条件拦下",
    skipLightOn: "已跳过,灯已经开着",
    rowBlocked: "{date}:已跳过,被条件拦下",
    rowLightOn: "{date}:已跳过,灯已经开着",
    edDisplay: "显示",
    edSummary: "小卡片,带一周",
    edTile: "磁贴,一行",
    edFullView: "全部显示在仪表板上",
    edDisplayHelp: "小卡片和磁贴在对话框中打开日程",
    edDaysHelp: "用于日程",
    setTitle: "设置",
    setLights: "灯",
    setLightsNone: "请至少选择一盏灯",
    setNoLights: "没有找到灯",
    setBuild: "灯光如何亮起",
    setGentle: "柔和",
    setStandard: "标准",
    setQuick: "快速",
    setCustom: "自定义",
    setSteps: "步",
    setCurve: "曲线",
    setCount: "步数",
    setBetween: "每步间隔(分钟)",
    setDuration: "时长",
    setBrightness: "亮度",
    setKelvin: "色温",
    setBegin: "开始",
    setFinish: "结束",
    setBrightnessBegin: "开始时的亮度",
    setBrightnessFinish: "结束时的亮度",
    setKelvinBegin: "开始时的色温",
    setKelvinFinish: "结束时的色温",
    setTakes: "共 {duration}",
    setAutoOff: "多久后关灯",
    setAutoOffHelp: "设为 0 则一直亮着。",
    setEndState: "关灯前的最终状态",
    setEndHelp: "这样下次开灯时是暖光。",
    setEndKelvin: "最终状态的色温",
    setEndBrightness: "最终状态的亮度",
    setSnooze: "贪睡时长",
    unitMin: "分钟",
    setSaving: "正在保存",
    setSaved: "已保存",
    setFailed: "未保存: {error}",
    setRunning: "保存会关闭正在运行的闹钟。",
    setLoading: "正在读取设置",
    setLoadFailed: "无法读取设置。",
    setRange: "{min} 到 {max}",
    setAdminOnly: "只有管理员可以更改这些。",
    edWake: "闹钟",
    edWakeNote: "这些设置属于闹钟本身,不只是这张卡片,并会立即保存。",
    edWakePick: "请先在上方选择闹钟。",
    setGroupBuild: "灯和亮起方式",
    setGroupWhen: "何时不响",
    setGroupSources: "手机和日历",
    setGroupAfter: "唤醒之后",
    setGroupSnooze: "贪睡",
    setGroupNotify: "手机通知",
    setTiming: "何时开始",
    setTimingStart: "在唤醒时间开始",
    setTimingFinish: "在唤醒时间完成",
    setTimingHelp: "在唤醒时间完成会提前开始，到那时灯光最亮。",
    setTransition: "每步过渡",
    setStopOnOff: "有灯关掉时停止",
    setStopOnOffHelp: "运行时关掉一盏灯，唤醒就会结束。",
    setSunrise: "日出色彩",
    setSunriseHelp: "彩色灯从深红开始，经过橙色变为暖白。",
    setSelf: "我自己控制灯",
    setSelfHelp: "闹钟不再控制灯，只发出事件，供你自己的自动化使用。",
    setPresence: "仅在家时",
    setPresenceHelp: "人员、追踪器、区域或床传感器等。留空：总是响。",
    setPresenceMode: "谁需要在家",
    setPresenceAny: "任何一人",
    setPresenceAll: "所有人",
    setBlockers: "以下情况不响",
    setBlockersHelp: "只要其中一个开着或在家，就不响，例如休息日开关。",
    setLightOn: "已有灯亮着时不响",
    setLightOnHelp: "说明你已经起床了。",
    setPhone: "跟随手机闹钟",
    setPhoneHelp: "Home Assistant 应用的下一个闹钟传感器。那天灯光跟随手机。",
    setCalendar: "跳过有日程的日子",
    setCalendarHelp: "记录休息日或班次的日历。",
    setKeyword: "日程中的关键词",
    setKeywordHelp: "只计算含此词的日程。留空：所有全天日程。",
    setNone: "无",
    setAfterSnooze: "之后",
    setSnoozeRamp: "重新渐亮",
    setSnoozeRestore: "立即恢复",
    setNotifyHelp: "灯亮起期间，收到带贪睡和关掉的通知。",
    setNoPhones: "没有找到装有 Home Assistant 应用的手机",
    setTestSwitch: "灯保持熄灭",
    setTestHelp: "其余照常运行：时间、卡片和事件。适合先检查时间是否正确。",
    setTestOn: "测试模式已开启",
    setTestOff: "测试模式已关闭",
    setAlso: "也可在 {path} 中设置",
    setAlsoPath: "设置 > 设备与服务",
    sumLights: "{count} 盏灯",
    sumPresentOne: "仅当{name}在家时",
    sumPresentAny: "仅当{names}在家时",
    sumPresentAll: "仅当{names}都在家时",
    sumBlockers: "{names}时不响",
    sumLightOn: "有灯亮着时不响",
    sumAlways: "按计划每天",
    sumPhone: "跟随{name}",
    sumCalendar: "日历 {name}",
    sumOff: "关",
    sumOn: "开",
    sumStaysOn: "灯一直亮着",
    sumOffAfter: "{duration}后关灯",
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
    lightIn: "{duration} में लाइट जलेगी",
    startIn: "{duration} में शुरू होगा",
    inShort: "{duration} में",
    lightSoon: "लाइट बस जलने वाली है",
    skipAsk: "{when} छोड़ें?",
    skippedWhen: "{when} छोड़ा गया",
    skippedAt: "{when} {time} छोड़ा गया",
    confirmSkip: "{when} छोड़ने के लिए फिर टैप करें",
    again: "फिर टैप करें",
    restore: "वापस लाएं",
    restoreLabel: "{when} फिर भी जगाएं",
    skipLabel: "{when} {time} का अलार्म छोड़ें",
    turnOn: "चालू करें",
    turnOnLabel: "अलार्म चालू करें",
    offShort: "कुछ नहीं बजेगा",
    afterVacation: "उसके बाद {when} {time} पर",
    nobodyNow: "अभी घर पर कोई नहीं है",
    snoozeBack: "उसके बाद लाइट फिर जलेगी",
    snoozeBackQuiet: "उसके बाद अलार्म फिर चलेगा",
    stopToday: "आज के लिए बंद करें",
    confirmStop: "बंद करने के लिए फिर टैप करें",
    downShort: "पहुंच से बाहर",
    downLine: "अलार्म जवाब नहीं दे रहा",
    openSchedule: "शेड्यूल खोलें",
    openDay: "यह दिन खोलें",
    weekLabel: "आने वाला हफ़्ता",
    tagBlocked: "रोका गया",
    tagLightOn: "लाइट जली",
    skipBlocked: "छोड़ा गया, किसी चीज़ ने रोका",
    skipLightOn: "छोड़ा गया, एक लाइट पहले से जली थी",
    rowBlocked: "{date}: छोड़ा गया, किसी चीज़ ने रोका",
    rowLightOn: "{date}: छोड़ा गया, एक लाइट पहले से जली थी",
    edDisplay: "दिखावट",
    edSummary: "छोटा, हफ़्ते के साथ",
    edTile: "टाइल, एक पंक्ति",
    edFullView: "सब कुछ डैशबोर्ड पर",
    edDisplayHelp: "छोटा और टाइल शेड्यूल को एक विंडो में खोलते हैं",
    edDaysHelp: "शेड्यूल में लागू",
    setTitle: "सेटिंग्स",
    setLights: "लाइटें",
    setLightsNone: "कम से कम एक लाइट चुनें",
    setNoLights: "कोई लाइट नहीं मिली",
    setBuild: "रोशनी कैसे बढ़ती है",
    setGentle: "धीमा",
    setStandard: "सामान्य",
    setQuick: "तेज़",
    setCustom: "अपने हिसाब से",
    setSteps: "चरण",
    setCurve: "वक्र",
    setCount: "चरणों की संख्या",
    setBetween: "चरणों के बीच मिनट",
    setDuration: "अवधि",
    setBrightness: "चमक",
    setKelvin: "रंग तापमान",
    setBegin: "शुरुआत",
    setFinish: "अंत",
    setBrightnessBegin: "शुरुआत में चमक",
    setBrightnessFinish: "अंत में चमक",
    setKelvinBegin: "शुरुआत में रंग तापमान",
    setKelvinFinish: "अंत में रंग तापमान",
    setTakes: "कुल {duration}",
    setAutoOff: "लाइटें बंद होंगी इतने बाद",
    setAutoOffHelp: "0 पर वे जलती रहती हैं।",
    setEndState: "बंद होने से पहले अंतिम स्थिति",
    setEndHelp: "ताकि अगली बार लाइटें गर्म रोशनी में जलें।",
    setEndKelvin: "अंतिम स्थिति का रंग तापमान",
    setEndBrightness: "अंतिम स्थिति की चमक",
    setSnooze: "स्नूज़ की अवधि",
    unitMin: "मिनट",
    setSaving: "सहेजा जा रहा है",
    setSaved: "सहेज दिया",
    setFailed: "सहेजा नहीं गया: {error}",
    setRunning: "सहेजने से अभी चल रहा अलार्म बंद हो जाएगा।",
    setLoading: "सेटिंग्स पढ़ी जा रही हैं",
    setLoadFailed: "सेटिंग्स पढ़ी नहीं जा सकीं।",
    setRange: "{min} से {max} तक",
    setAdminOnly: "इन्हें केवल व्यवस्थापक बदल सकता है।",
    edWake: "अलार्म",
    edWakeNote: "ये सेटिंग्स सिर्फ़ इस कार्ड की नहीं, अलार्म की ही हैं, और तुरंत सहेजी जाती हैं।",
    edWakePick: "पहले ऊपर अलार्म चुनें।",
    setGroupBuild: "लाइटें और रोशनी का बढ़ना",
    setGroupWhen: "कब नहीं बजेगा",
    setGroupSources: "फ़ोन और कैलेंडर",
    setGroupAfter: "जगाने के बाद",
    setGroupSnooze: "स्नूज़",
    setGroupNotify: "फ़ोन पर सूचना",
    setTiming: "कब शुरू हो",
    setTimingStart: "जागने के समय पर",
    setTimingFinish: "जागने के समय तक पूरा",
    setTimingHelp: "समय तक पूरा वाला विकल्प पहले शुरू होता है, ताकि उस समय रोशनी सबसे तेज़ हो।",
    setTransition: "हर चरण का बदलाव",
    setStopOnOff: "लाइट बंद होने पर रोकें",
    setStopOnOffHelp: "चलते समय कोई लाइट बंद करें तो अलार्म रुक जाता है।",
    setSunrise: "सूर्योदय के रंग",
    setSunriseHelp: "रंगीन लाइटें गहरे लाल से शुरू होकर नारंगी से गर्म सफ़ेद तक जाती हैं।",
    setSelf: "लाइटें खुद चलाएँ",
    setSelfHelp: "अलार्म लाइटों को आदेश नहीं भेजता, सिर्फ़ अपने इवेंट, आपके अपने ऑटोमेशन के लिए।",
    setPresence: "सिर्फ़ मौजूदगी पर",
    setPresenceHelp: "कोई व्यक्ति, ट्रैकर, ज़ोन या बेड सेंसर जैसा सेंसर। खाली: हमेशा।",
    setPresenceMode: "किसे होना चाहिए",
    setPresenceAny: "कोई भी",
    setPresenceAll: "सभी",
    setBlockers: "तब नहीं जब",
    setBlockersHelp: "जब तक इनमें से कोई चालू या घर पर हो, अलार्म नहीं बजता, जैसे छुट्टी का स्विच।",
    setLightOn: "कोई लाइट पहले से जली हो तो नहीं",
    setLightOnHelp: "तब आप पहले से जागे हैं।",
    setPhone: "फ़ोन के अलार्म के साथ चलें",
    setPhoneHelp: "Home Assistant ऐप का अगला अलार्म सेंसर। उस दिन रोशनी आपके फ़ोन के साथ चलती है।",
    setCalendar: "अपॉइंटमेंट वाले दिन छोड़ें",
    setCalendarHelp: "छुट्टियों या शिफ़्टों वाला कैलेंडर।",
    setKeyword: "अपॉइंटमेंट में शब्द",
    setKeywordHelp: "सिर्फ़ इस शब्द वाले अपॉइंटमेंट गिने जाते हैं। खाली: पूरे दिन का हर अपॉइंटमेंट।",
    setNone: "कोई नहीं",
    setAfterSnooze: "उसके बाद",
    setSnoozeRamp: "फिर से धीरे बढ़ें",
    setSnoozeRestore: "तुरंत वापस",
    setNotifyHelp: "रोशनी बढ़ते समय स्नूज़ और बंद करें वाली सूचना।",
    setNoPhones: "Home Assistant ऐप वाला कोई फ़ोन नहीं मिला",
    setTestSwitch: "लाइटें बंद रहें",
    setTestHelp: "बाकी सब चलता है: समय, कार्ड और इवेंट। पहले समय जाँचने के लिए अच्छा।",
    setTestOn: "परीक्षण मोड चालू है",
    setTestOff: "परीक्षण मोड बंद है",
    setAlso: "यह {path} में भी है",
    setAlsoPath: "सेटिंग्स > डिवाइस और सेवाएँ",
    sumLights: "{count} लाइटें",
    sumPresentOne: "सिर्फ़ जब {name} घर पर हो",
    sumPresentAny: "सिर्फ़ जब {names} घर पर हो",
    sumPresentAll: "सिर्फ़ जब {names} सब घर पर हों",
    sumBlockers: "{names} होने पर नहीं",
    sumLightOn: "कोई लाइट जली हो तो नहीं",
    sumAlways: "शेड्यूल के हर दिन",
    sumPhone: "{name} के साथ",
    sumCalendar: "कैलेंडर {name}",
    sumOff: "बंद",
    sumOn: "चालू",
    sumStaysOn: "लाइटें जलती रहती हैं",
    sumOffAfter: "{duration} बाद बंद",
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
    lightIn: "تضيء الأنوار بعد {duration}",
    startIn: "يبدأ بعد {duration}",
    inShort: "بعد {duration}",
    lightSoon: "ستضيء الأنوار بعد لحظات",
    skipAsk: "تخطي {when}؟",
    skippedWhen: "تم تخطي {when}",
    skippedAt: "تم تخطي {when} في {time}",
    confirmSkip: "اضغط مرة أخرى لتخطي {when}",
    again: "اضغط مرة أخرى",
    restore: "استعادة",
    restoreLabel: "أيقظني {when} على أي حال",
    skipLabel: "تخطي منبه {when} في {time}",
    turnOn: "تشغيل",
    turnOnLabel: "تشغيل المنبه",
    offShort: "لن يرن شيء",
    afterVacation: "بعدها {when} في {time}",
    nobodyNow: "لا أحد في المنزل الآن",
    snoozeBack: "بعدها تعود الأنوار",
    snoozeBackQuiet: "بعدها يستمر المنبه",
    stopToday: "إيقاف لليوم",
    confirmStop: "اضغط مرة أخرى للإيقاف",
    downShort: "غير متاح",
    downLine: "المنبه لا يستجيب",
    openSchedule: "فتح الجدول",
    openDay: "فتح هذا اليوم",
    weekLabel: "الأسبوع القادم",
    tagBlocked: "موقوف",
    tagLightOn: "ضوء مضاء",
    skipBlocked: "تم التخطي، شيء ما أوقفه",
    skipLightOn: "تم التخطي، كان هناك ضوء مضاء",
    rowBlocked: "{date}: تم التخطي، شيء ما أوقفه",
    rowLightOn: "{date}: تم التخطي، كان هناك ضوء مضاء",
    edDisplay: "العرض",
    edSummary: "صغيرة، مع الأسبوع",
    edTile: "مربع، سطر واحد",
    edFullView: "كل شيء على اللوحة",
    edDisplayHelp: "الصغيرة والمربع يفتحان الجدول في نافذة",
    edDaysHelp: "ينطبق على الجدول",
    setTitle: "الإعدادات",
    setLights: "الأضواء",
    setLightsNone: "اختر ضوءًا واحدًا على الأقل",
    setNoLights: "لم يُعثر على أضواء",
    setBuild: "كيف يزداد الضوء",
    setGentle: "هادئ",
    setStandard: "عادي",
    setQuick: "سريع",
    setCustom: "مخصص",
    setSteps: "خطوات",
    setCurve: "منحنى",
    setCount: "عدد الخطوات",
    setBetween: "الدقائق بين الخطوات",
    setDuration: "المدة",
    setBrightness: "السطوع",
    setKelvin: "حرارة اللون",
    setBegin: "البداية",
    setFinish: "النهاية",
    setBrightnessBegin: "السطوع في البداية",
    setBrightnessFinish: "السطوع في النهاية",
    setKelvinBegin: "حرارة اللون في البداية",
    setKelvinFinish: "حرارة اللون في النهاية",
    setTakes: "يستغرق {duration}",
    setAutoOff: "إطفاء الأضواء بعد",
    setAutoOffHelp: "عند 0 تبقى مضاءة.",
    setEndState: "الحالة الأخيرة قبل الإطفاء",
    setEndHelp: "لتضيء دافئة في المرة القادمة.",
    setEndKelvin: "حرارة لون الحالة الأخيرة",
    setEndBrightness: "سطوع الحالة الأخيرة",
    setSnooze: "مدة الغفوة",
    unitMin: "دقيقة",
    setSaving: "جارٍ الحفظ",
    setSaved: "تم الحفظ",
    setFailed: "لم يُحفظ: {error}",
    setRunning: "الحفظ يوقف المنبّه الذي يعمل الآن.",
    setLoading: "جارٍ قراءة الإعدادات",
    setLoadFailed: "تعذرت قراءة الإعدادات.",
    setRange: "من {min} إلى {max}",
    setAdminOnly: "يستطيع المسؤول وحده تغيير هذه.",
    edWake: "المنبّه",
    edWakeNote: "هذه الإعدادات للمنبّه نفسه، وليست لهذه البطاقة فقط، وتُحفظ فورًا.",
    edWakePick: "اختر المنبّه في الأعلى أولًا.",
    setGroupBuild: "الأضواء والتدرج",
    setGroupWhen: "متى لا يعمل",
    setGroupSources: "الهاتف والتقويم",
    setGroupAfter: "بعد الإيقاظ",
    setGroupSnooze: "الغفوة",
    setGroupNotify: "إشعار على الهاتف",
    setTiming: "متى يبدأ",
    setTimingStart: "عند وقت الاستيقاظ",
    setTimingFinish: "يكتمل عند وقت الاستيقاظ",
    setTimingHelp: "يكتمل عند الوقت يبدأ أبكر، ليكون الضوء في أقوى حالاته حينها.",
    setTransition: "الانتقال لكل خطوة",
    setStopOnOff: "الإيقاف عند إطفاء ضوء",
    setStopOnOffHelp: "أطفئ ضوءًا أثناء العمل فينتهي المنبّه.",
    setSunrise: "ألوان الشروق",
    setSunriseHelp: "تبدأ الأضواء الملونة بالأحمر الداكن ثم البرتقالي حتى الأبيض الدافئ.",
    setSelf: "أتحكم بالأضواء بنفسي",
    setSelfHelp: "لا يرسل المنبّه أوامر للأضواء، بل أحداثه فقط، لأتمتة خاصة بك.",
    setPresence: "فقط عند الحضور",
    setPresenceHelp: "شخص أو متتبع أو منطقة أو مستشعر مثل مستشعر السرير. فارغ: دائمًا.",
    setPresenceMode: "من يجب أن يكون موجودًا",
    setPresenceAny: "أي أحد",
    setPresenceAll: "الجميع",
    setBlockers: "ليس عندما",
    setBlockersHelp: "ما دام أحدها مشغّلًا أو في المنزل لا يعمل، مثل مفتاح يوم عطلة.",
    setLightOn: "ليس إذا كان ضوء مضاءً بالفعل",
    setLightOnHelp: "فأنت مستيقظ بالفعل.",
    setPhone: "اتباع منبّه الهاتف",
    setPhoneHelp: "مستشعر المنبّه التالي في تطبيق Home Assistant. في ذلك اليوم يتبع الضوء هاتفك.",
    setCalendar: "تخطي الأيام التي فيها موعد",
    setCalendarHelp: "تقويم بأيام العطل أو المناوبات.",
    setKeyword: "كلمة في الموعد",
    setKeywordHelp: "تُحتسب المواعيد التي فيها هذه الكلمة فقط. فارغ: كل موعد ليوم كامل.",
    setNone: "لا شيء",
    setAfterSnooze: "بعد ذلك",
    setSnoozeRamp: "التدرج من جديد",
    setSnoozeRestore: "العودة فورًا",
    setNotifyHelp: "أثناء إضاءة الضوء، إشعار فيه غفوة وإيقاف.",
    setNoPhones: "لم يُعثر على هواتف عليها تطبيق Home Assistant",
    setTestSwitch: "تبقى الأضواء مطفأة",
    setTestHelp: "يعمل الباقي كالمعتاد: الأوقات والبطاقة والأحداث. مفيد للتحقق من الأوقات أولًا.",
    setTestOn: "وضع التجربة يعمل",
    setTestOff: "وضع التجربة متوقف",
    setAlso: "هذا موجود أيضًا في {path}",
    setAlsoPath: "الإعدادات > الأجهزة والخدمات",
    sumLights: "{count} أضواء",
    sumPresentOne: "فقط عندما يكون {name} في المنزل",
    sumPresentAny: "فقط عندما يكون {names} في المنزل",
    sumPresentAll: "فقط عندما يكون {names} جميعًا في المنزل",
    sumBlockers: "ليس عند {names}",
    sumLightOn: "ليس إذا كان ضوء مضاءً",
    sumAlways: "كل يوم في الجدول",
    sumPhone: "يتبع {name}",
    sumCalendar: "التقويم {name}",
    sumOff: "متوقف",
    sumOn: "يعمل",
    sumStaysOn: "تبقى الأضواء مضاءة",
    sumOffAfter: "تنطفئ بعد {duration}",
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
// summary: the next wake-up, one button and the week; tile: one line; full: the whole schedule.
export const DISPLAYS = ["summary", "tile", "full"];
// How far ahead the card can page, in days: as far as get_schedule looks.
export const REACH = 31;
const MAX_PRESETS = 6;

/**
 * The card configuration, checked and with its defaults: `display` summary, tile or full,
 * `days` 7 or 14, `controls` full or snooze_only, and `presets` as { name, minutes }. A preset
 * without a name or a time is left out, as the editor has it while it is being typed. The
 * `compact` of 0.2.0 is gone: the week of the small card took its place, so it is ignored.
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
  const display = unset(config.display) ? "summary" : config.display;
  if (!DISPLAYS.includes(display)) throw new Error("`display` must be summary, tile or full");
  if (!unset(config.presets) && !Array.isArray(config.presets)) throw new Error("`presets` must be a list of names and times");
  const presets = (Array.isArray(config.presets) ? config.presets : [])
    .map((item) => ({
      name: typeof item?.name === "string" ? item.name.trim() : "",
      minutes: parseClock(typeof item?.time === "string" ? item.time : ""),
    }))
    .filter((item) => item.name && item.minutes !== null)
    .slice(0, MAX_PRESETS);
  const { compact, ...rest } = config;
  return { ...rest, display, days, controls, presets };
}

/** The furthest the window of `count` days can be paged on, in whole weeks. */
export function maxOffset(count) {
  return Math.max(0, Math.floor((REACH - count) / 7) * 7);
}

// ---------------------------------------------------------------- the settings of the alarm

// Every setting of the alarm, as get_settings gives them and configure takes them: the same as
// under Configure. They live in the integration, so every card shows the same; these are its
// defaults.
export const DEFAULT_SETTINGS = Object.freeze({
  lights: Object.freeze([]), ramp_mode: "steps", steps: DEFAULT_RAMP.steps, step_minutes: 2,
  curve_start_brightness: 5, curve_start_kelvin: 2200, curve_end_brightness: 70, curve_end_kelvin: 3000,
  curve_duration: 8, curve_interval: 30, ramp_timing: "start_at_wake_time", transition: 10, auto_off: 40,
  end_state: true, end_kelvin: 2200, end_brightness: 40, stop_on_light_off: true, sunrise_color: false, snooze: 9,
  after_snooze: "ramp_again", control_lights: true, presence: Object.freeze([]), presence_mode: "any",
  blockers: Object.freeze([]), skip_if_light_on: false, phone_alarm: null, calendar: null, calendar_keyword: "",
  notify_services: Object.freeze([]), dry_run: false,
});
export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);

// What each entity of the settings may be, the same filters as the pickers under Configure.
export const ENTITY_FILTERS = Object.freeze({
  lights: Object.freeze({ domain: ["light"] }),
  presence: Object.freeze({ domain: ["person", "device_tracker", "zone", "binary_sensor"] }),
  blockers: Object.freeze({ domain: ["binary_sensor", "input_boolean", "switch", "person", "device_tracker", "group"] }),
  phone_alarm: Object.freeze({ domain: ["sensor"], device_class: "timestamp" }),
  calendar: Object.freeze({ domain: ["calendar"] }),
});

// The limits the integration checks, the same as under Configure; `count` is the card's own.
export const LIMITS = Object.freeze({
  brightness: [1, 100], kelvin: [1000, 10000], step_minutes: [0.5, 60], curve_duration: [1, 120],
  curve_interval: [5, 600], transition: [0, 300], auto_off: [0, 240], snooze: [1, 120], count: [1, 20],
});

// Three ways to come on that cover most mornings: the default of five steps in eight minutes,
// slower in fifteen, and the same steps in four.
export const RAMP_PRESETS = Object.freeze({
  gentle: Object.freeze({ step_minutes: 3, steps: Object.freeze([
    { brightness: 5, kelvin: 2200 }, { brightness: 10, kelvin: 2200 }, { brightness: 20, kelvin: 2300 },
    { brightness: 35, kelvin: 2500 }, { brightness: 50, kelvin: 2700 }, { brightness: 70, kelvin: 3000 }]) }),
  standard: Object.freeze({ step_minutes: 2, steps: DEFAULT_RAMP.steps }),
  quick: Object.freeze({ step_minutes: 1, steps: DEFAULT_RAMP.steps }),
});
export const PRESETS = ["gentle", "standard", "quick"];

function within(value, [low, high]) {
  const number = finite(value);
  return number !== null && number >= low && number <= high ? number : null;
}

/** The answer of get_settings, checked, with a default for whatever is missing or wrong. */
export function readSettings(response) {
  const given = response && typeof response === "object" && !Array.isArray(response) ? response : {};
  const number = (key, limits) => within(given[key], limits) ?? DEFAULT_SETTINGS[key];
  const flag = (key) => (typeof given[key] === "boolean" ? given[key] : DEFAULT_SETTINGS[key]);
  const steps = (Array.isArray(given.steps) ? given.steps : [])
    .map((step) => ({ brightness: within(step?.brightness, LIMITS.brightness), kelvin: within(step?.kelvin, LIMITS.kelvin) }))
    .filter((step) => step.brightness !== null && step.kelvin !== null)
    .map((step) => ({ brightness: Math.round(step.brightness), kelvin: Math.round(step.kelvin) }));
  const ids = (key) => [...new Set((Array.isArray(given[key]) ? given[key] : []).filter((id) => typeof id === "string" && id))];
  const one = (key) => (typeof given[key] === "string" && given[key] ? given[key] : null);
  return {
    lights: ids("lights"),
    ramp_mode: given.ramp_mode === "curve" ? "curve" : "steps",
    steps: steps.length ? steps : DEFAULT_SETTINGS.steps.map((step) => ({ ...step })),
    step_minutes: number("step_minutes", LIMITS.step_minutes),
    curve_start_brightness: number("curve_start_brightness", LIMITS.brightness),
    curve_start_kelvin: number("curve_start_kelvin", LIMITS.kelvin),
    curve_end_brightness: number("curve_end_brightness", LIMITS.brightness),
    curve_end_kelvin: number("curve_end_kelvin", LIMITS.kelvin),
    curve_duration: number("curve_duration", LIMITS.curve_duration),
    curve_interval: number("curve_interval", LIMITS.curve_interval),
    ramp_timing: given.ramp_timing === "finish_at_wake_time" ? given.ramp_timing : DEFAULT_SETTINGS.ramp_timing,
    transition: number("transition", LIMITS.transition),
    auto_off: number("auto_off", LIMITS.auto_off),
    end_state: flag("end_state"),
    end_kelvin: number("end_kelvin", LIMITS.kelvin),
    end_brightness: number("end_brightness", LIMITS.brightness),
    stop_on_light_off: flag("stop_on_light_off"),
    sunrise_color: flag("sunrise_color"),
    snooze: number("snooze", LIMITS.snooze),
    after_snooze: given.after_snooze === "restore" ? given.after_snooze : DEFAULT_SETTINGS.after_snooze,
    control_lights: flag("control_lights"),
    presence: ids("presence"),
    presence_mode: given.presence_mode === "all" ? "all" : "any",
    blockers: ids("blockers"),
    skip_if_light_on: flag("skip_if_light_on"),
    phone_alarm: one("phone_alarm"),
    calendar: one("calendar"),
    calendar_keyword: typeof given.calendar_keyword === "string" ? given.calendar_keyword.trim() : "",
    notify_services: ids("notify_services"),
    dry_run: flag("dry_run"),
  };
}

/** Whether an entity is one a field of the settings takes: its domain, and its device class if it asks one. */
export function entityFits(hass, entityId, filter) {
  if (typeof entityId !== "string" || !filter) return false;
  if (!filter.domain.includes(entityId.split(".")[0])) return false;
  return !filter.device_class || hass?.states?.[entityId]?.attributes?.device_class === filter.device_class;
}

/** The entities of the wake-up lights themselves: their next sensor is no phone, their switch no reason to stay in bed. */
export function ownEntities(hass) {
  return Object.values(hass?.entities ?? {}).filter((entry) => entry?.platform === DOMAIN).map((entry) => entry.entity_id);
}

/** The entities to choose from for a field, by name, with what is chosen already. */
export function entityChoices(hass, key, chosen = []) {
  const filter = ENTITY_FILTERS[key];
  const own = new Set(ownEntities(hass));
  const ids = new Set([...Object.keys(hass?.states ?? {}).filter((id) => !own.has(id) && entityFits(hass, id, filter)), ...chosen]);
  const language = localeSettings(hass).language;
  return [...ids].map((id) => ({ id, name: entityName(hass, id) }))
    .sort((a, b) => a.name.localeCompare(b.name, language) || a.id.localeCompare(b.id));
}

/** A name as Home Assistant makes a part of an id of it: "iPhone van Owen" is iphone_van_owen. */
export function slugOf(text) {
  return String(text ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/** The name of the device an entity belongs to, else the entity's own name. */
export function deviceNameOf(hass, entityId) {
  const device = hass?.devices?.[hass?.entities?.[entityId]?.device_id];
  const name = device?.name_by_user || device?.name;
  return typeof name === "string" && name.trim() ? name.trim() : entityName(hass, entityId);
}

/**
 * The phones a notification can go to: the notify services of the Home Assistant app, and
 * those chosen already, each as { service, name } with the name of its phone. The app names
 * its service after the phone, so notify.mobile_app_iphone_van_owen is "iPhone van Owen".
 */
export function notifyChoices(hass, chosen = []) {
  const found = Object.keys(hass?.services?.notify ?? {}).filter((name) => name.startsWith("mobile_app_"))
    .map((name) => `notify.${name}`);
  const devices = Object.values(hass?.devices ?? {});
  const language = localeSettings(hass).language;
  return [...new Set([...found, ...chosen])].map((service) => {
    const own = service.replace(/^notify\./, "");
    const part = own.replace(/^mobile_app_/, "");
    const device = devices.find((item) => [item?.name, item?.name_by_user].some((name) => typeof name === "string" && slugOf(name) === part));
    const words = part.replace(/_/g, " ").trim();
    const name = device ? (device.name_by_user || device.name) : words ? words[0].toUpperCase() + words.slice(1) : own;
    return { service, name };
  }).sort((a, b) => a.name.localeCompare(b.name, language) || a.service.localeCompare(b.service));
}

function sameSteps(a, b) {
  return a.length === b.length && a.every((step, index) => step.brightness === b[index].brightness && step.kelvin === b[index].kelvin);
}

/** Which of the three ways the settings are, or "custom". */
export function presetOf(settings) {
  if (settings?.ramp_mode !== "steps") return "custom";
  return PRESETS.find((name) => RAMP_PRESETS[name].step_minutes === settings.step_minutes &&
    sameSteps(RAMP_PRESETS[name].steps, settings.steps)) ?? "custom";
}

/** The settings with one of the three ways in place of the build-up they had. */
export function withPreset(settings, name) {
  const preset = RAMP_PRESETS[name];
  return { ...settings, ramp_mode: "steps", steps: preset.steps.map((step) => ({ ...step })), step_minutes: preset.step_minutes };
}

/**
 * `count` steps from one end to the other. The brightness rises slowly at first, as the eye
 * sees it: from 5% to 70% in five steps that is 5, 16, 31, 50 and 70. The color temperature
 * goes evenly, in steps of 50 K between the two ends.
 */
export function evenSteps(count, from, to) {
  const total = Math.min(Math.max(Math.round(count), 1), LIMITS.count[1]);
  if (total === 1) return [{ brightness: to.brightness, kelvin: to.kelvin }];
  return Array.from({ length: total }, (_, index) => {
    if (index === 0) return { brightness: from.brightness, kelvin: from.kelvin };
    if (index === total - 1) return { brightness: to.brightness, kelvin: to.kelvin };
    const share = index / (total - 1);
    return {
      brightness: Math.max(1, Math.round(from.brightness + (to.brightness - from.brightness) * share ** 1.3)),
      kelvin: Math.round((from.kelvin + (to.kelvin - from.kelvin) * share) / 50) * 50,
    };
  });
}

/** The steps the settings give and how long they take, the curve worked out as the integration does. */
export function rampOf(settings) {
  if (settings.ramp_mode === "curve") {
    const interval = settings.curve_interval;
    const count = Math.max(1, Math.round((settings.curve_duration * 60) / interval));
    const step = (index) => ({
      brightness: Math.round(settings.curve_start_brightness + (settings.curve_end_brightness - settings.curve_start_brightness) * index / count),
      kelvin: Math.round(settings.curve_start_kelvin + (settings.curve_end_kelvin - settings.curve_start_kelvin) * index / count),
    });
    return { steps: Array.from({ length: count + 1 }, (_, index) => step(index)), minutes: (count * interval) / 60 };
  }
  return { steps: settings.steps, minutes: (settings.steps.length - 1) * settings.step_minutes };
}

/**
 * The fields of "Custom": for steps their number, the minutes between them and both ends; for
 * a curve its length and both ends.
 */
export function customOf(settings) {
  if (settings.ramp_mode === "curve") {
    return { duration: settings.curve_duration, bFrom: settings.curve_start_brightness, bTo: settings.curve_end_brightness,
      kFrom: settings.curve_start_kelvin, kTo: settings.curve_end_kelvin };
  }
  const first = settings.steps[0];
  const last = settings.steps[settings.steps.length - 1];
  return { count: settings.steps.length, between: settings.step_minutes, bFrom: first.brightness, bTo: last.brightness,
    kFrom: first.kelvin, kTo: last.kelvin };
}

const CURVE_FIELDS = { duration: "curve_duration", bFrom: "curve_start_brightness", bTo: "curve_end_brightness",
  kFrom: "curve_start_kelvin", kTo: "curve_end_kelvin" };

/**
 * The settings with one field changed. A field of Custom with steps draws them again from end to
 * end; the minutes between them leave the steps as they are. Other fields are set as such.
 */
export function applySetting(settings, name, value) {
  if (settings.ramp_mode === "curve" && CURVE_FIELDS[name]) return { ...settings, [CURVE_FIELDS[name]]: value };
  if (name === "between") return { ...settings, step_minutes: value };
  if (["count", "bFrom", "bTo", "kFrom", "kTo"].includes(name)) {
    const custom = { ...customOf(settings), [name]: value };
    return { ...settings, steps: evenSteps(custom.count, { brightness: custom.bFrom, kelvin: custom.kFrom },
      { brightness: custom.bTo, kelvin: custom.kTo }) };
  }
  return { ...settings, [name]: value };
}

// The groups of the settings, in the order of Configure, and the title of each.
export const GROUPS = ["build", "when", "sources", "after", "snooze", "notify", "test"];
export const GROUP_TITLES = Object.freeze({ build: "setGroupBuild", when: "setGroupWhen", sources: "setGroupSources",
  after: "setGroupAfter", snooze: "setGroupSnooze", notify: "setGroupNotify", test: "dryRun" });

/**
 * One short line per group, for its head while it is folded and for whoever may only read
 * them: "Only when Owen is home", "Off", "iPhone van Owen". `t` gives the words.
 */
export function settingsSummary(settings, hass, t) {
  const { language } = localeSettings(hass);
  const names = (ids) => ids.map((id) => entityName(hass, id));
  const either = (list) => listFormat(language, "disjunction").format(list);
  const both = (list) => formatList(list, language);
  const join = (parts) => parts.filter(Boolean).join(" · ");
  const minutes = (value) => unitFormat(language, "minute", "short").format(value);
  const presets = { gentle: "setGentle", standard: "setStandard", quick: "setQuick", custom: "setCustom" };
  const { lights, presence, blockers } = settings;
  const present = presence.length === 1 ? t("sumPresentOne", { name: names(presence)[0] })
    : presence.length > 1 && settings.presence_mode === "all" ? t("sumPresentAll", { names: both(names(presence)) })
      : presence.length > 1 ? t("sumPresentAny", { names: either(names(presence)) }) : null;
  const phones = notifyChoices(hass, settings.notify_services)
    .filter((item) => settings.notify_services.includes(item.service)).map((item) => item.name);
  return {
    build: join([lights.length > 2 ? t("sumLights", { count: lights.length }) : both(names(lights)),
      t(presets[presetOf(settings)]), minutes(rampOf(settings).minutes)]),
    when: join([present, blockers.length ? t("sumBlockers", { names: either(names(blockers)) }) : null,
      settings.skip_if_light_on ? t("sumLightOn") : null]) || t("sumAlways"),
    sources: join([settings.phone_alarm ? t("sumPhone", { name: deviceNameOf(hass, settings.phone_alarm) }) : null,
      settings.calendar ? t("sumCalendar", { name: entityName(hass, settings.calendar) }) : null]) || t("sumOff"),
    after: join([settings.auto_off > 0 ? t("sumOffAfter", { duration: minutes(settings.auto_off) }) : t("sumStaysOn"),
      settings.end_state ? `${settings.end_kelvin} K, ${unitFormat(language, "percent").format(settings.end_brightness)}` : null]),
    snooze: join([minutes(settings.snooze), t(settings.after_snooze === "restore" ? "setSnoozeRestore" : "setSnoozeRamp")]),
    notify: phones.length ? both(phones) : t("sumOff"),
    test: t(settings.dry_run ? "sumOn" : "sumOff"),
  };
}

/** What differs between two sets of settings: what configure gets, so nothing else is touched. */
export function settingsChanges(before, after) {
  const out = {};
  for (const key of SETTING_KEYS) {
    if (JSON.stringify(after?.[key]) !== JSON.stringify(before?.[key])) out[key] = after[key];
  }
  return out;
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

// Why the integration can leave out a day the schedule has: nobody home, the calendar, an
// entity of "Not when" that held it back, or a light that was on already.
export const SKIP_REASONS = ["away", "calendar", "blocked", "light_on"];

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
 * How the light comes on: `ramp_minutes`, `ramp_steps` ({ brightness in percent, kelvin, and
 * `hs_color` [hue, saturation] for the red and orange of a sunrise, or null}),
 * `hold_minutes` until it goes off (0 is never) and `ramp_lead_minutes`, how long before the
 * wake time the ramp begins. Without the last, it is the distance from `ramp_start` to the
 * next wake moment.
 */
export function readRamp(attributes = {}, next = null) {
  const steps = (Array.isArray(attributes.ramp_steps) ? attributes.ramp_steps : [])
    .map((step) => ({ brightness: finite(step?.brightness), kelvin: finite(step?.kelvin), hs: readHs(step?.hs_color) }))
    .filter((step) => step.brightness !== null)
    .map((step) => ({ brightness: Math.min(Math.max(step.brightness, 0), 100), kelvin: step.kelvin,
      ...(step.hs ? { hs: step.hs } : {}) }));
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

/** An `hs_color` as [hue 0-360, saturation 0-100]; null when it is not one. */
function readHs(value) {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const hue = finite(value[0]);
  const saturation = finite(value[1]);
  if (hue === null || saturation === null) return null;
  return [((hue % 360) + 360) % 360, Math.min(Math.max(saturation, 0), 100)];
}

// ---------------------------------------------------------------- color

/** A hue and a saturation at full value, as [r, g, b]. */
export function hsRgb(hs) {
  const [hue, saturation] = hs;
  const s = saturation / 100;
  const channel = (n) => {
    const k = (n + hue / 60) % 6;
    return Math.round(255 * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [channel(5), channel(3), channel(1)];
}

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
 * A step of the ramp as a color: its sunrise color or its kelvin gives the hue, the brightness lifts it. On a dark
 * card a dim step lets the card show through; on a light card that would read as bright, so
 * there a dim step is a deeper color instead.
 */
export function stepColor(step, fade = 1, dark = true) {
  const level = Math.min(Math.max((finite(step?.brightness) ?? 100) / 100, 0), 1);
  const hs = readHs(step?.hs);
  const hue = hs ? hsRgb(hs) : kelvinRgb(step?.kelvin);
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
    // The main switch is the switch that is neither a day nor the one of skip_next.
    const others = new Set([...DAYS.map((day) => days[day].switch), find("switch", "skip_next")]);
    const main = find("switch", "enabled") ?? entries.find((entry) => domainOf(entry.entity_id) === "switch" &&
      !others.has(entry.entity_id))?.entity_id ?? null;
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

/** How many alarms of this integration Home Assistant has: with more than one, a small card says its name. */
export function alarmCount(hass) {
  const devices = Object.values(hass?.entities ?? {}).filter((entry) => entry?.platform === DOMAIN && entry.device_id)
    .map((entry) => entry.device_id);
  return new Set(devices).size;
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
  // The morning skip_next took out, while that still lies ahead.
  const skipped = attributes.skipped_next;
  const skippedNext = skipped && typeof skipped === "object" && dateValue(skipped.date) !== null && skipped.date >= today
    ? { date: skipped.date, wake: toInstant(skipped.wake) } : null;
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
    nextDate: next === null ? null : dayKey(next, timeZone),
    rampStart: toInstant(attributes.ramp_start) ?? (next === null ? null : next - ramp.lead * MIN),
    presenceOk: attributes.presence_ok !== false,
    skippedNext,
    sunriseColor: attributes.sunrise_color === true,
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
  wd: { weekday: "short" },
  brief: { weekday: "short", day: "numeric", month: "short" },
};

/** A date key in words: "Fri 4", "Friday 4 December", "4 December", "4 Dec", "Friday", "Fri" or "Fri 4 Dec". */
export function formatDay(key, language = "en", style = "short") {
  const value = dateValue(key);
  if (value === null) return "";
  return new Intl.DateTimeFormat(language, { ...DAY_STYLES[style], timeZone: "UTC" }).format(new Date(value));
}

/**
 * "today", "tomorrow, Friday 4 December" or "Monday 7 December"; `short` gives "Mon 7", and
 * "brief" gives "Mon 7 Dec".
 */
export function formatWhen(key, today, language = "en", short = false) {
  const distance = daysBetween(today, key);
  if (distance !== 0 && distance !== 1) return formatDay(key, language, short === "brief" ? "brief" : short ? "short" : "long");
  const relative = new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(distance, "day");
  return distance === 0 || short ? relative : `${relative}, ${formatDay(key, language, "long")}`;
}

/** The first letter in capitals, for a word that starts a line: "tomorrow" becomes "Tomorrow". */
export function capitalize(text, language = "en") {
  const value = String(text ?? "");
  return value ? value.charAt(0).toLocaleUpperCase(language) + value.slice(1) : value;
}

/** The first letter small again, for a line that goes on after something else. */
function lowerFirst(text, language = "en") {
  const value = String(text ?? "");
  return value ? value.charAt(0).toLocaleLowerCase(language) + value.slice(1) : value;
}

// ---------------------------------------------------------------- the one button

/**
 * What the one button of the small card does, or null when it has none: in the child's card,
 * while it cannot be reached, while the light is on, in a vacation and without a main switch.
 * `on` turns the alarm on when it is off; `undo` takes back the morning skip_next took out;
 * `skip` skips the next wake-up. All three are one service call; skip asks for a second tap.
 */
export function quickAction(model, { kid = false } = {}) {
  if (!model || kid || model.unreachable || model.live || !model.ids?.main || !model.mainKnown) return null;
  if (!model.enabled) return { kind: "on" };
  if (model.status === "vacation" || model.vacation) return null;
  if (model.skippedNext) return { kind: "undo", date: model.skippedNext.date, wake: model.skippedNext.wake };
  if (model.next === null) return null;
  return { kind: "skip", date: model.nextDate, wake: model.next };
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

// The words for a day the integration left out, per reason.
const REASONS = {
  away: { row: "rowAway", tag: "tagAway", text: "skipAway" },
  calendar: { row: "rowCalendar", tag: "tagCalendar", text: "skipCalendar" },
  blocked: { row: "rowBlocked", tag: "tagBlocked", text: "skipBlocked" },
  light_on: { row: "rowLightOn", tag: "tagLightOn", text: "skipLightOn" },
};

/** The element that has the focus, through every shadow root. */
function deepActive() {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

// The colors of the card, from the theme, shared with the dialog.
const TOKENS = `
  :host {
    --_warm: var(--life-dashboard-wake-warm, #955200);
    --_vacation: var(--life-dashboard-wake-vacation, #1f6f8b);
    --_warn: var(--life-dashboard-wake-warn, #b3401a);
    --_ink: var(--primary-text-color, #1c1c1c);
    --_muted: var(--secondary-text-color, #5f6368);
    --_hairline: var(--divider-color, rgba(127, 127, 127, 0.25));
    --_raised: color-mix(in srgb, var(--_ink) 6%, transparent);
    --_accent: var(--primary-color, #03a9f4);
    /* Text on the accent, as Home Assistant puts it on its buttons, and text in the accent: a
       little of the text color in it, so a light or a dark primary color still reads. */
    --_on-accent: var(--text-primary-color, #fff);
    --_accent-ink: color-mix(in srgb, var(--_accent) 78%, var(--_ink));
    --_surface: var(--ha-card-background, var(--card-background-color, #fff));
  }
  :host([dark]) {
    --_warm: var(--life-dashboard-wake-warm, #f7b955);
    --_vacation: var(--life-dashboard-wake-vacation, #7fcbe0);
    --_warn: var(--life-dashboard-wake-warn, #ff9f80);
    color-scheme: dark;
  }
  button, input { font: inherit; color: inherit; }
  button { -webkit-tap-highlight-color: transparent; }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--_accent); outline-offset: 2px; }
  [aria-disabled="true"] { opacity: 0.45; cursor: not-allowed !important; }
  svg { width: 1.43em; height: 1.43em; display: block; fill: none; stroke: currentColor; stroke-width: 2;
    stroke-linecap: round; stroke-linejoin: round; }
  .badge { font-size: 0.74em; font-weight: 700; line-height: 1.2; padding: 0.25em 0.7em; border-radius: 999px;
    white-space: nowrap; color: var(--_vacation); background: color-mix(in srgb, var(--_vacation) 14%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_vacation) 55%, transparent); }
  .sw { flex: none; width: 52px; height: 44px; padding: 0; margin-inline-end: -6px; border: 0; background: none;
    cursor: pointer; display: grid; place-items: center; border-radius: 12px; }
  .sw i { display: block; position: relative; width: 40px; height: 24px; border-radius: 999px;
    background: color-mix(in srgb, var(--_ink) 42%, transparent); transition: background 140ms ease; }
  .sw i::after { content: ""; position: absolute; top: 3px; inset-inline-start: 3px; width: 18px; height: 18px;
    border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
    transition: inset-inline-start 140ms ease; }
  .sw[aria-checked="true"] i { background: var(--_accent); }
  .sw[aria-checked="true"] i::after { inset-inline-start: 19px; }
  @media (prefers-reduced-motion: reduce) { .sw i, .sw i::after { transition: none; } }
`;

// The settings of the alarm, in the window and in the editor. The panel around them is the
// card's own; in the editor they sit under the card's options.
const SETTINGS_STYLE = `
  .sets { display: grid; gap: 10px; container-type: inline-size; color: var(--_ink); }
  .sets [hidden] { display: none !important; }
  .sets .grps { display: grid; gap: 8px; }
  .sets .grp { border-radius: 12px; background: var(--_surface); box-shadow: inset 0 0 0 1px var(--_hairline); }
  .sets .g-head { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; padding: 8px 12px; margin: 0;
    border: 0; border-radius: 12px; background: none; cursor: pointer; text-align: start; box-sizing: border-box; }
  @media (hover: hover) { .sets .g-head:hover { background: color-mix(in srgb, var(--_ink) 4%, transparent); } }
  .sets .g-txt { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .sets .g-t { font-weight: 600; font-size: 0.96em; line-height: 1.3; }
  .sets .g-s { color: var(--_muted); font-size: 0.86em; line-height: 1.35; overflow-wrap: anywhere; }
  .sets .g-c { flex: none; color: var(--_muted); transition: transform 140ms ease; }
  .sets .g-head[aria-expanded="true"] .g-c { transform: rotate(180deg); }
  .sets .g-body { display: grid; gap: 14px; padding: 2px 12px 14px; }
  .sets .opt { display: grid; gap: 6px; min-width: 0; }
  .sets .opt + .opt, .sets .line2 + .opt, .sets .opt + .line2 { padding-top: 12px; border-top: 1px solid var(--_hairline); }
  .sets .opt + .line2.tied { padding-top: 0; border-top: 0; }
  .sets .sub { display: grid; gap: 10px; }
  .sets .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .sets .pick { min-height: 44px; min-width: 3.4em; padding: 4px 14px; border: 0; border-radius: 999px; cursor: pointer;
    font-weight: 600; font-size: 0.96em; line-height: 1.2; font-variant-numeric: tabular-nums;
    background: color-mix(in srgb, var(--_ink) 9%, transparent); }
  .sets .pick[aria-pressed="true"] { color: var(--_warm); background: color-mix(in srgb, var(--_warm) 20%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 50%, transparent); }
  .sets .pick.primary { background: var(--_accent); color: var(--_on-accent); }
  .sets .pick .pt { font-weight: 500; opacity: 0.75; margin-inline-start: 0.35em; }
  .sets .p-k2 { font-size: 0.86em; font-weight: 600; color: var(--_muted); }
  .sets .ways { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  @container (min-width: 36em) { .sets .ways { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  .sets .ways .pick { padding-inline: 10px; }
  .sets .pick.mode { flex: 0 1 auto; }
  .sets .help { margin: 0; font-size: 0.86em; line-height: 1.4; color: var(--_muted); }
  .sets .line2 { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: flex-end; }
  .sets .field.stack { display: flex; flex-direction: column; align-items: stretch; flex: 1 1 7.5em; min-width: 0;
    color: var(--_muted); font-size: 0.86em; gap: 4px; }
  .sets .num { display: flex; align-items: center; gap: 6px; color: var(--_ink); font-size: calc(1em / 0.86); }
  .sets .num .u { color: var(--_muted); font-size: 0.93em; }
  .sets input[type="number"], .sets input[type="text"], .sets select { font-size: max(16px, 1.07em); min-height: 44px; width: 100%;
    min-width: 0; box-sizing: border-box; padding: 6px 10px; border-radius: 10px; color: var(--_ink); background: var(--_surface);
    border: 1px solid color-mix(in srgb, var(--_ink) 38%, transparent); font-family: inherit; }
  .sets input[type="number"] { max-width: 6.5em; font-variant-numeric: tabular-nums; }
  .sets input[type="text"] { max-width: 20em; font-size: max(16px, calc(1.07em / 0.86)); }
  .sets select:focus-visible { outline: 2px solid var(--_accent); outline-offset: 2px; }
  .sets input[aria-invalid="true"] { border-color: var(--_warn); box-shadow: 0 0 0 1px var(--_warn); }
  .sets .ferr { color: var(--_warn); font-weight: 600; font-size: 0.93em; margin: 0; }
  .sets .row2 { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; }
  .sets .row2 > span { min-width: 0; font-size: 0.96em; }
  .sets .opt > .row2 + .help { margin-top: -6px; }
  .sets .pv { display: grid; gap: 6px; padding: 10px 12px; border-radius: 10px; background: var(--_raised); }
  .sets .pv-h { font-weight: 700; font-variant-numeric: tabular-nums; }
  .sets .pv-bar { height: 12px; border-radius: 6px; direction: ltr;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 40%, transparent); }
  .sets .pv-ends { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-size: 0.86em; color: var(--_muted);
    font-variant-numeric: tabular-nums; }
  .sets .lamps { display: grid; gap: 2px; max-height: 15em; overflow: auto; overscroll-behavior: contain; margin: 0 -4px; }
  .sets .lamp { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 4px; border-radius: 8px; cursor: pointer;
    font-size: 0.96em; overflow-wrap: anywhere; }
  .sets .lamp input { width: 20px; height: 20px; margin: 0; flex: none; accent-color: var(--_accent); }
  .sets .phone { display: flex; flex-direction: column; min-width: 0; padding: 4px 0; }
  .sets .phone small { color: var(--_muted); font-size: 0.82em; }
  .sets ha-selector { display: block; }
  .sets .sfoot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
  .sets .sfoot .pick { flex: 0 0 auto; min-width: 7em; }
  .sets .sstat { margin: 0; font-size: 0.93em; font-weight: 600; min-width: 0; }
  .sets .sstat.ok { color: var(--success-color, #2e7d32); }
  .sets .sstat.bad { color: var(--_warn); }
  .sets .srun { margin: 0; font-size: 0.86em; color: var(--_warn); font-weight: 600; }
  .sets .also { margin: 0; font-size: 0.86em; color: var(--_muted); line-height: 1.6; }
  .sets .also a { color: var(--_accent-ink); font-weight: 600; text-decoration: underline; text-underline-offset: 2px;
    padding: 12px 0; overflow-wrap: anywhere; }
  .sets .also a:focus-visible { outline: 2px solid var(--_accent); outline-offset: 2px; border-radius: 4px; }
  .sets .quiet-line { margin: 0; color: var(--_muted); font-size: 0.93em; }
  .sets .ro { display: grid; grid-template-columns: minmax(0, max-content) minmax(0, 1fr); gap: 6px 14px; margin: 0;
    font-size: 0.93em; }
  .sets .ro dt { font-weight: 600; }
  .sets .ro dd { margin: 0; color: var(--_muted); overflow-wrap: anywhere; }
  @container (max-width: 22em) { .sets .ro { grid-template-columns: minmax(0, 1fr); gap: 0; } .sets .ro dd { margin-bottom: 8px; } }
  @media (prefers-reduced-motion: reduce) { .sets .g-c { transition: none; } }
`;

const STYLE = `${TOKENS}
  :host { display: block; height: 100%; }
  ha-card { height: 100%; box-sizing: border-box; }
  :host([embedded]) ha-card { background: none; border: 0; border-radius: 0; box-shadow: none; }
  :host([embedded]) .root { padding: 0; }
  .root { container-type: inline-size; padding: 16px; color: var(--_ink); font-size: var(--ha-font-size-m, 0.875rem); }

  .head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; min-height: 44px; }
  .chip { width: 2.6em; height: 2.6em; border-radius: var(--ha-tile-icon-border-radius, 12px); flex: none;
    display: grid; place-items: center; color: var(--_warm);
    background: color-mix(in srgb, var(--_warm) 18%, transparent); }
  .head .names { min-width: 0; flex: 1 1 auto; }
  .head .t { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; font-weight: 500; font-size: 1.07em;
    line-height: 1.3; overflow-wrap: anywhere; }
  .head .s { color: var(--_muted); font-size: 0.9em; }
  .head.down .s { color: var(--_warn); font-weight: 600; }
  .head.down .chip { color: var(--_warn); background: color-mix(in srgb, var(--_warn) 16%, transparent); }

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
  .btn.primary { background: var(--_accent); color: var(--_on-accent); }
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
  .pick.primary { background: var(--_accent); color: var(--_on-accent); }
  .pick.quiet { background: none; color: var(--_accent-ink); padding: 4px 10px; }
  .pick .pt { font-weight: 500; opacity: 0.75; margin-inline-start: 0.35em; }
  .pick.armed, .link.armed, .btn.armed, .act.armed { color: var(--_warn); background: color-mix(in srgb, var(--_warn) 14%, transparent);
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
    color: var(--_accent-ink); font-weight: 600; font-size: 0.93em; line-height: 1.2; }
  .foot .link:first-child:not(.armed) { margin-inline-start: -10px; }

  .empty { padding: 20px 4px; text-align: center; }
  .empty-figure { font-size: 1.14em; font-weight: 500; }
  .empty-body { margin: 6px 0 0; color: var(--_muted); font-size: 0.93em; overflow-wrap: anywhere; }
  .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

  /* The small card: two rows of a section, 120px with the border of ha-card, and one of 56px for a tile.
     The whole card is the button that opens the schedule; the one button, the week and the
     buttons of a running wake-up lie on top of it. */
  ha-card.small { position: relative; overflow: hidden; isolation: isolate; }
  .sum { container-type: inline-size; color: var(--_ink); font-size: var(--ha-font-size-m, 0.875rem);
    transition: background-color 120ms ease; }
  @media (hover: hover) { .sum:has(.open:hover) { background: color-mix(in srgb, var(--_ink) 4%, transparent); } }
  .sum:has(.open:focus-visible) { outline: 2px solid var(--_accent); outline-offset: -2px;
    border-radius: var(--ha-card-border-radius, 12px); }
  .top { display: flex; align-items: center; gap: 8px; min-height: 54px; padding: 0 10px; box-sizing: border-box; }
  .open { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 7px 0; margin: 0;
    border: 0; background: none; text-align: start; cursor: pointer; }
  .open:focus-visible { outline: none; }
  .open::after { content: ""; position: absolute; inset: 0; }
  .sum .chip { position: relative; width: 36px; height: 36px; }
  .sum .chip svg { width: 20px; height: 20px; }
  .chip.lit { color: #3b2200; background: linear-gradient(135deg, #efa552, #f8d9ae); }
  :host([dark]) .chip.lit { box-shadow: 0 0 14px rgb(255 180 100 / 0.3); }
  .chip.idle { color: var(--_muted); background: var(--_raised); }
  .chip.vacation { color: var(--_vacation); background: color-mix(in srgb, var(--_vacation) 16%, transparent); }
  .chip.down { color: var(--_warn); background: color-mix(in srgb, var(--_warn) 16%, transparent); }
  .chip .dot { position: absolute; top: -3px; inset-inline-end: -3px; width: 10px; height: 10px; border-radius: 50%;
    background: var(--_warn); box-shadow: 0 0 0 2px var(--_surface); }
  .txt { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; }
  .p { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 6px; min-width: 0; height: 1.72em;
    line-height: 1.72em; overflow: hidden; white-space: nowrap; }
  .p .time { font-size: 1.43em; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
  .p .when { font-weight: 500; }
  .p .tag { align-self: center; line-height: 1.4; padding: 0.06em 0.6em; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .p.words { display: block; height: auto; font-size: 1.14em; line-height: 1.5; font-weight: 600; text-overflow: ellipsis; }
  .p.words.quiet { color: var(--_muted); }
  .p.words.warnw { color: var(--_warn); }
  .s { font-size: 0.86em; line-height: 1.33; color: var(--_muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .s .warnt { color: var(--_warn); font-weight: 600; }
  .s .strong { color: var(--_ink); font-weight: 600; }
  .s .dry { color: var(--_vacation); font-weight: 700; }
  .s .slim { display: none; }
  .quick { position: relative; z-index: 1; flex: none; max-width: 46%; min-height: 44px; padding: 0 14px; border: 0;
    border-radius: 999px; background: none; cursor: pointer; font-size: 0.93em; font-weight: 600; line-height: 1.2; }
  .quick::before { content: ""; position: absolute; inset: 4px 0; z-index: -1; border-radius: 999px;
    background: color-mix(in srgb, var(--_ink) 8%, transparent); }
  .quick > span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .quick.accent { color: var(--_accent-ink); }
  .quick.accent::before { background: color-mix(in srgb, var(--_accent) 13%, transparent); }
  .quick.armed { color: var(--_warn); }
  .quick.armed::before { background: color-mix(in srgb, var(--_warn) 14%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warn) 55%, transparent); }
  .quick:focus-visible { outline: none; }
  .quick:focus-visible::before { outline: 2px solid var(--_accent); outline-offset: 2px; }

  .days { position: relative; z-index: 1; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px;
    padding: 0 8px 10px; }
  .day { min-height: 54px; min-width: 0; padding: 2px 0; margin: 0; border: 0; border-radius: 10px; background: none;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; box-sizing: border-box; }
  button.day { cursor: pointer; }
  @media (hover: hover) { button.day:hover:not(.next):not(.vacation) { background: color-mix(in srgb, var(--_ink) 5%, transparent); } }
  .day .d { font-size: 0.79em; line-height: 1.27; color: var(--_muted); white-space: nowrap; }
  .day b { font-size: 0.89em; line-height: 1.28; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .day svg { width: 16px; height: 16px; }
  .day.today .d { color: var(--_ink); font-weight: 700; }
  .day.past b { color: var(--_muted); font-weight: 500; }
  .day.next { background: color-mix(in srgb, var(--_warm) 15%, transparent); }
  .day.next b { color: var(--_warm); font-weight: 700; }
  .day.moved b { color: var(--_warm); }
  .day.skipped b { color: var(--_muted); font-weight: 500; text-decoration: line-through; }
  .day .dash { display: block; width: 10px; height: 2px; margin: 0.45em 0; border-radius: 1px;
    background: color-mix(in srgb, var(--_muted) 55%, transparent); }
  .day.vacation { color: var(--_vacation); background: color-mix(in srgb, var(--_vacation) 13%, transparent); border-radius: 0;
    margin-inline: -1px; }
  .day.vacation .d { color: var(--_vacation); }
  .day.vacation.first { border-start-start-radius: 10px; border-end-start-radius: 10px; margin-inline-start: 0; }
  .day.vacation.last { border-start-end-radius: 10px; border-end-end-radius: 10px; margin-inline-end: 0; }
  .days.disabled b { color: var(--_muted); font-weight: 500; }

  .run { position: relative; z-index: 1; padding: 0 10px 8px; }
  .run .bar { height: 6px; margin: 0 2px 6px; }
  .run .bar-in { border-radius: 3px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_warm) 35%, transparent); }
  .run .bar .now { top: -3px; bottom: -3px; }
  .acts { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); gap: 8px; }
  .acts.one { grid-template-columns: minmax(0, 1fr); padding-top: 12px; }
  .act { min-height: 44px; padding: 4px 12px; border: 0; border-radius: 12px; cursor: pointer; font-weight: 600;
    line-height: 1.2; overflow-wrap: anywhere; background: color-mix(in srgb, var(--_ink) 8%, transparent); }
  .act.primary { background: var(--_accent); color: var(--_on-accent); font-size: 1.07em; }
  .body { position: relative; z-index: 1; margin: 0; min-height: 52px; padding: 0 12px 12px; padding-inline-start: 56px;
    font-size: 0.93em; line-height: 1.4; }

  /* Six columns of a section: the time and the name, nothing to press but the card itself. */
  @container (max-width: 279px) {
    .quick, .days, .p .tag { display: none; }
    .p .time { font-size: 1.14em; }
    .p .when { font-size: 0.93em; }
    .s .wide { display: none; }
    .s .slim { display: inline; }
    .acts { grid-template-columns: minmax(0, 1fr); }
  }
  /* Large text on a phone: the button gets a line of its own and the week two, nothing goes. */
  @container (min-width: 280px) and (max-width: 21em) {
    .top { flex-wrap: wrap; padding-bottom: 8px; }
    .quick { flex: 1 1 100%; max-width: none; }
    .p.words, .s { white-space: normal; }
    .p.words { line-height: 1.25; }
    .days { grid-template-columns: repeat(auto-fill, minmax(2.7em, 1fr)); row-gap: 6px; }
  }
  @media (prefers-reduced-motion: reduce) { .sum { transition: none; } }
${SETTINGS_STYLE}`;

// The page of the integration, where the same settings are under Configure.
export const INTEGRATION_PATH = `/config/integrations/integration/${DOMAIN}`;

// The number fields of the settings: their limits, the step they go by, and their unit.
const NUMBER_FIELDS = {
  count: { limits: LIMITS.count, step: 1, label: "setCount" },
  between: { limits: LIMITS.step_minutes, step: 0.5, unit: "min", label: "setBetween" },
  duration: { limits: LIMITS.curve_duration, step: 1, unit: "min", label: "setDuration" },
  bFrom: { limits: LIMITS.brightness, step: 1, unit: "%", label: "setBegin", spoken: "setBrightnessBegin" },
  bTo: { limits: LIMITS.brightness, step: 1, unit: "%", label: "setFinish", spoken: "setBrightnessFinish" },
  kFrom: { limits: LIMITS.kelvin, step: 50, unit: "K", label: "setBegin", spoken: "setKelvinBegin" },
  kTo: { limits: LIMITS.kelvin, step: 50, unit: "K", label: "setFinish", spoken: "setKelvinFinish" },
  transition: { limits: LIMITS.transition, step: 1, unit: "s", label: "setTransition" },
  auto_off: { limits: LIMITS.auto_off, step: 1, unit: "min", label: "setAutoOff" },
  end_kelvin: { limits: LIMITS.kelvin, step: 50, unit: "K", label: "setKelvin", spoken: "setEndKelvin" },
  end_brightness: { limits: LIMITS.brightness, step: 1, unit: "%", label: "setBrightness", spoken: "setEndBrightness" },
  snooze: { limits: LIMITS.snooze, step: 1, unit: "min", label: "setSnooze" },
};

// The switches. "I drive the lights myself" is control_lights the other way round; test mode
// is sent as soon as it is switched.
const SWITCHES = {
  stop_on_light_off: { label: "setStopOnOff", help: "setStopOnOffHelp" },
  sunrise_color: { label: "setSunrise", help: "setSunriseHelp" },
  control_lights: { label: "setSelf", help: "setSelfHelp", inverted: true },
  skip_if_light_on: { label: "setLightOn", help: "setLightOnHelp" },
  end_state: { label: "setEndState", help: "setEndHelp" },
  dry_run: { label: "setTestSwitch", help: "setTestHelp", now: true },
};

// The choices between two.
const CHOICES = {
  ramp_timing: { label: "setTiming", help: "setTimingHelp",
    options: [["start_at_wake_time", "setTimingStart"], ["finish_at_wake_time", "setTimingFinish"]] },
  presence_mode: { label: "setPresenceMode", options: [["any", "setPresenceAny"], ["all", "setPresenceAll"]] },
  after_snooze: { label: "setAfterSnooze", options: [["ramp_again", "setSnoozeRamp"], ["restore", "setSnoozeRestore"]] },
};

// The entities: Home Assistant's picker with the filters of Configure.
const ENTITY_FIELDS = {
  lights: { label: "setLights", multiple: true },
  presence: { label: "setPresence", help: "setPresenceHelp", multiple: true },
  blockers: { label: "setBlockers", help: "setBlockersHelp", multiple: true },
  phone_alarm: { label: "setPhone", help: "setPhoneHelp" },
  calendar: { label: "setCalendar", help: "setCalendarHelp" },
};

const CHEVRON = ["M6 9l6 6 6-6"];

/**
 * Home Assistant's picker is loaded with its forms, which a dashboard may not have opened yet.
 * The editor of the entities card brings ha-form, and a form with an entity field the picker.
 * When none of that works the card keeps its own lists.
 */
let selectorAsked = false;
function askForSelector(hass) {
  if (selectorAsked || typeof customElements === "undefined" || customElements.get("ha-selector")) return;
  selectorAsked = true;
  (async () => {
    if (!customElements.get("ha-form") && typeof window.loadCardHelpers === "function") {
      const helpers = await window.loadCardHelpers();
      const card = await helpers?.createCardElement?.({ type: "entities", entities: [] });
      await card?.constructor?.getConfigElement?.();
    }
    if (!customElements.get("ha-selector") && customElements.get("ha-form")) {
      const form = document.createElement("ha-form");
      form.hass = hass;
      form.schema = [{ name: "entity", selector: { entity: {} } }];
      form.data = {};
    }
  })().catch(() => {});
}

/**
 * Every setting of the alarm, read with get_settings and saved with configure, in the groups of
 * Configure: the lights and the build-up first and open, the rest folded with a line that says
 * what it is set to. The same in the window, where Save sends what changed, and in the editor,
 * where each change is sent on its own once it rests (`instant`). Test mode is sent as soon as
 * it is switched. Someone who is no administrator gets the lines of the groups to read. The host
 * gives the language, the target and hass, and hears when something it shows may have changed.
 */
class WakeSettings {
  constructor(host, { instant = false, link = true } = {}) {
    this.host = host;
    this.instant = instant;
    this.link = link;
    this.data = null;
    this.draft = null;
    this.loading = false;
    this.failed = false;
    this.status = null;
    this.nowStatus = null;
    this.invalid = new Set();
    this.custom = false;
    this.opened = new Set(["build"]);
    this._key = null;
    this._sending = false;
    this._again = false;
    this._build();
  }

  _t(key, values) {
    return this.host.t(key, values);
  }

  get hass() {
    return this.host.hass();
  }

  get readOnly() {
    return this.host.admin?.() === false;
  }

  /** Reads the settings again, unless nothing changed since or the user is in the middle of a change. */
  load(key = null, force = false) {
    const hass = this.hass;
    const target = this.host.target();
    if (!hass || !target || typeof hass.callService !== "function") return;
    const ask = JSON.stringify([target, key]);
    if (!force && (ask === this._key || this.dirty || this._sending)) return;
    this._key = ask;
    this.loading = this.data === null;
    this.failed = false;
    let pending;
    try {
      pending = hass.callService(DOMAIN, "get_settings", { ...target }, undefined, false, true);
    } catch {
      pending = Promise.reject(new Error("no answer"));
    }
    Promise.resolve(pending).then((result) => {
      if (this._key !== ask) return;
      this.loading = false;
      if (!result?.response) throw new Error("no answer");
      this._take(readSettings(result.response));
    }).catch(() => {
      if (this._key !== ask) return;
      this.loading = false;
      this.failed = this.data === null;
      this._key = null;
      this.render();
      this.host.changed?.();
    });
    this.render();
  }

  /** New settings from the integration; what the user is changing stays. */
  _take(fresh) {
    const edits = this.data && this.draft ? settingsChanges(this.data, this.draft) : {};
    this.data = fresh;
    this.draft = { ...fresh, ...edits };
    if (!Object.keys(edits).length) this.custom = presetOf(fresh) === "custom";
    this.render();
    this.host.changed?.();
  }

  get dirty() {
    return Boolean(this.data && this.draft) && Object.keys(settingsChanges(this.data, this.draft)).length > 0;
  }

  /** Back to what is saved, as when the window closes, with only the first group open. */
  reset() {
    if (this.data) this.draft = { ...this.data };
    this.invalid.clear();
    this.status = null;
    this.nowStatus = null;
    this.opened = new Set(["build"]);
    this.custom = this.data ? presetOf(this.data) === "custom" : false;
    this.render();
  }

  // ---------------------------------------------------------------- the parts of the form

  _number(name) {
    const field = NUMBER_FIELDS[name];
    const [low, high] = field.limits;
    const input = el("input", { type: "number", inputmode: field.step < 1 ? "decimal" : "numeric", min: low, max: high,
      step: field.step, "data-focus": `set:${name}` });
    const label = el("span");
    const error = el("span", { class: "ferr", id: `set-err-${name}`, hidden: true });
    const node = el("label", { class: "field stack" }, label,
      el("span", { class: "num" }, input, field.unit ? el("span", { class: "u", "aria-hidden": "true" }, field.unit) : null), error);
    input.addEventListener("change", () => this._commit(name, input.value));
    input.addEventListener("keydown", (event) => { if (event.key === "Enter") this._commit(name, input.value); });
    return { name, field, node, input, label, error };
  }

  _chip(key, action) {
    const button = el("button", { type: "button", class: "pick", "data-focus": `set:${key}` });
    button.addEventListener("click", () => { if (button.getAttribute("aria-disabled") !== "true") action(); });
    return button;
  }

  /** A switch with its name and a line under it. */
  _switch(key) {
    const spec = SWITCHES[key];
    const label = el("span", { id: `set-l-${key}` });
    const button = el("button", { type: "button", class: "sw", role: "switch", "data-focus": `set:${key}`,
      "aria-labelledby": `set-l-${key}`, "aria-describedby": `set-h-${key}` }, el("i"));
    const help = el("p", { class: "help", id: `set-h-${key}` });
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-disabled") === "true" || !this.draft) return;
      this.draft = { ...this.draft, [key]: !this.draft[key] };
      if (spec.now) this._save([key]);
      else this._changed();
    });
    const node = el("div", { class: "opt" }, el("div", { class: "row2" }, label, button), help);
    return { key, spec, node, label, button, help };
  }

  /** Two options to choose between, as a pair of chips. */
  _choice(key) {
    const spec = CHOICES[key];
    const label = el("div", { class: "p-k2", id: `set-l-${key}` });
    const chips = spec.options.map(([value, words]) => ({ value, words, button: this._chip(`${key}-${value}`, () => {
      this.draft = { ...this.draft, [key]: value };
      this._changed();
    }) }));
    const help = spec.help ? el("p", { class: "help" }) : null;
    const node = el("div", { class: "opt" }, label,
      el("div", { class: "chips", role: "group", "aria-labelledby": `set-l-${key}` }, chips.map((chip) => chip.button)), help);
    return { key, spec, node, label, chips, help };
  }

  /** An entity, or a few: Home Assistant's picker when it is there, else a list to tick or choose from. */
  _entity(key) {
    const spec = ENTITY_FIELDS[key];
    const label = el("div", { class: "p-k2", id: `set-l-${key}` });
    const slot = el("div");
    const help = spec.help ? el("p", { class: "help" }) : null;
    const node = el("div", { class: "opt" }, label, slot, help);
    return { key, spec, node, label, slot, help, picker: null, plain: null };
  }

  _drawEntity(field, hass) {
    const { key, spec, slot, label } = field;
    const value = this.draft[key];
    const chosen = spec.multiple ? value : value ? [value] : [];
    const set = (next) => {
      this.draft = { ...this.draft, [key]: next };
      this._changed();
    };
    if (customElements.get("ha-selector")) {
      label.hidden = true;
      if (!field.picker) {
        field.picker = document.createElement("ha-selector");
        field.picker.addEventListener("value-changed", (event) => {
          event.stopPropagation();
          const given = event.detail?.value;
          const list = (Array.isArray(given) ? given : given ? [given] : []).filter((id) => typeof id === "string" && id);
          set(spec.multiple ? [...new Set(list)] : list[0] ?? null);
        });
        slot.replaceChildren(field.picker);
        field.plain = null;
      }
      const { domain, device_class: deviceClass } = ENTITY_FILTERS[key];
      const own = ownEntities(hass).filter((id) => !chosen.includes(id));
      const selector = { entity: { multiple: Boolean(spec.multiple), ...(own.length ? { exclude_entities: own } : {}),
        filter: { domain: domain.length === 1 ? domain[0] : [...domain], ...(deviceClass ? { device_class: deviceClass } : {}) } } };
      // A new object makes the picker draw itself again, so it only gets one when something changed.
      if (JSON.stringify(selector) !== JSON.stringify(field.picker.selector)) field.picker.selector = selector;
      field.picker.hass = hass;
      if (field.picker.label !== this._t(spec.label)) field.picker.label = this._t(spec.label);
      field.picker.required = key === "lights";
      const shown = spec.multiple ? [...value] : value ?? undefined;
      if (JSON.stringify(field.picker.value ?? (spec.multiple ? [] : null)) !== JSON.stringify(shown ?? null)) field.picker.value = shown;
      return;
    }
    askForSelector(hass);
    if (!this._waiting && typeof customElements.whenDefined === "function") {
      this._waiting = true;
      customElements.whenDefined("ha-selector").then(() => this.render());
    }
    label.hidden = false;
    const choices = entityChoices(hass, key, chosen);
    const drawn = JSON.stringify([choices, value, localeSettings(hass).language]);
    if (drawn === field.plain) return;
    field.plain = drawn;
    const held = this.host.root?.()?.activeElement?.getAttribute?.("data-focus");
    if (!spec.multiple) {
      const select = el("select", { "data-focus": `set:${key}`, "aria-labelledby": `set-l-${key}` },
        el("option", { value: "" }, this._t("setNone")),
        choices.map(({ id, name }) => el("option", { value: id }, name)));
      select.value = value ?? "";
      select.addEventListener("change", () => set(select.value || null));
      slot.replaceChildren(select);
      if (held === `set:${key}`) select.focus();
      return;
    }
    if (!choices.length) {
      slot.replaceChildren(el("p", { class: "quiet-line" }, this._t(key === "lights" ? "setNoLights" : "setNone")));
      return;
    }
    const list = el("div", { class: "lamps", role: "group", "aria-labelledby": `set-l-${key}` }, choices.map(({ id, name }) => {
      const box = el("input", { type: "checkbox", "data-focus": `${key === "lights" ? "lamp" : key}:${id}` });
      box.checked = chosen.includes(id);
      box.addEventListener("change", () => {
        const now = this.draft[key].filter((item) => item !== id);
        set(box.checked ? [...now, id] : now);
      });
      return el("label", { class: "lamp" }, box, el("span", {}, name));
    }));
    slot.replaceChildren(list);
    if (held) list.querySelector(`[data-focus="${CSS.escape(held)}"]`)?.focus();
  }

  /** The phones with the Home Assistant app, to tick. */
  _drawPhones(hass) {
    const chosen = this.draft.notify_services;
    const choices = notifyChoices(hass, chosen);
    const drawn = JSON.stringify([choices, chosen]);
    if (drawn === this._phonesDrawn) return;
    this._phonesDrawn = drawn;
    const held = this.host.root?.()?.activeElement?.getAttribute?.("data-focus");
    if (!choices.length) {
      this.phones.replaceChildren(el("p", { class: "quiet-line" }, this._t("setNoPhones")));
      return;
    }
    const list = el("div", { class: "lamps", role: "group", "aria-label": this._t("setGroupNotify") }, choices.map(({ service, name }) => {
      const box = el("input", { type: "checkbox", "data-focus": `phone:${service}` });
      box.checked = chosen.includes(service);
      box.addEventListener("change", () => {
        const now = this.draft.notify_services.filter((item) => item !== service);
        this.draft = { ...this.draft, notify_services: box.checked ? [...now, service] : now };
        this._changed();
      });
      return el("label", { class: "lamp" }, box, el("span", { class: "phone" }, el("span", {}, name), el("small", {}, service)));
    }));
    this.phones.replaceChildren(list);
    if (held?.startsWith("phone:")) list.querySelector(`[data-focus="${CSS.escape(held)}"]`)?.focus();
  }

  /** A group that folds: its head is a button with its title, and the line of what it is set to while folded. */
  _group(key, ...children) {
    const title = el("span", { class: "g-t" });
    const line = el("span", { class: "g-s" });
    const head = el("button", { type: "button", class: "g-head", id: `set-g-${key}`, "aria-controls": `set-b-${key}`,
      "data-focus": `group:${key}` }, el("span", { class: "g-txt" }, title, line), el("span", { class: "g-c" }, icon(CHEVRON)));
    head.addEventListener("click", () => {
      if (this.opened.has(key)) this.opened.delete(key);
      else this.opened.add(key);
      this.render();
    });
    const body = el("div", { class: "g-body", id: `set-b-${key}`, role: "region", "aria-labelledby": `set-g-${key}` }, children);
    const node = el("section", { class: "grp" }, head, body);
    return { key, node, head, title, line, body };
  }

  _build() {
    this.node = el("div", { class: "sets" });
    this.message = el("p", { class: "quiet-line" });
    this.fields = Object.fromEntries(Object.keys(NUMBER_FIELDS).map((name) => [name, this._number(name)]));
    this.switches = Object.fromEntries(Object.keys(SWITCHES).map((key) => [key, this._switch(key)]));
    this.choices = Object.fromEntries(Object.keys(CHOICES).map((key) => [key, this._choice(key)]));
    this.entities = Object.fromEntries(Object.keys(ENTITY_FIELDS).map((key) => [key, this._entity(key)]));
    const f = this.fields;
    const sw = this.switches;
    const ch = this.choices;
    const en = this.entities;

    // The lights and how they build up.
    this.lightsError = el("p", { class: "ferr", hidden: true });
    this.buildTitle = el("div", { class: "p-k2", id: "set-l-build" });
    this.presets = PRESETS.map((name) => ({ name, button: this._chip(`preset-${name}`, () => {
      this.custom = false;
      this.draft = withPreset(this.draft, name);
      this.invalid.clear();
      this._changed();
    }) }));
    this.customButton = this._chip("custom", () => {
      this.custom = true;
      this.render();
    });
    this.modeSteps = this._chip("mode-steps", () => { this.draft = { ...this.draft, ramp_mode: "steps" }; this._changed(); });
    this.modeCurve = this._chip("mode-curve", () => { this.draft = { ...this.draft, ramp_mode: "curve" }; this._changed(); });
    this.modeSteps.classList.add("mode");
    this.modeCurve.classList.add("mode");
    this.brightnessTitle = el("div", { class: "p-k2", "aria-hidden": "true" });
    this.kelvinTitle = el("div", { class: "p-k2", "aria-hidden": "true" });
    this.customBox = el("div", { class: "sub" },
      el("div", { class: "chips" }, this.modeSteps, this.modeCurve),
      el("div", { class: "line2" }, f.count.node, f.between.node, f.duration.node),
      this.brightnessTitle, el("div", { class: "line2" }, f.bFrom.node, f.bTo.node),
      this.kelvinTitle, el("div", { class: "line2" }, f.kFrom.node, f.kTo.node));
    this.previewHead = el("div", { class: "pv-h" });
    this.previewBar = el("div", { class: "pv-bar", "aria-hidden": "true" });
    this.previewFrom = el("span");
    this.previewTo = el("span");
    this.preview = el("div", { class: "pv" }, this.previewHead, this.previewBar, el("div", { class: "pv-ends" }, this.previewFrom, this.previewTo));
    const build = el("div", { class: "opt" }, this.buildTitle,
      el("div", { class: "ways", role: "group", "aria-labelledby": "set-l-build" }, this.presets.map((preset) => preset.button), this.customButton),
      this.customBox, this.preview);
    // When it does not go.
    this.presenceMode = ch.presence_mode.node;
    // Phone and calendar: the word only counts with a calendar.
    this.keyword = el("input", { type: "text", "data-focus": "set:calendar_keyword", autocomplete: "off", "aria-describedby": "set-h-keyword" });
    this.keyword.addEventListener("change", () => {
      this.draft = { ...this.draft, calendar_keyword: this.keyword.value.trim() };
      this._changed();
    });
    this.keywordLabel = el("span");
    this.keywordHelp = el("p", { class: "help", id: "set-h-keyword" });
    this.keywordNode = el("div", { class: "opt" }, el("label", { class: "field stack" }, this.keywordLabel, this.keyword), this.keywordHelp);
    // After waking: when the lights go off, and the end state they get first.
    this.autoOffHelp = el("p", { class: "help" });
    this.endLine = el("div", { class: "line2 tied" }, f.end_kelvin.node, f.end_brightness.node);
    // The phones.
    this.phones = el("div");
    this.phonesHelp = el("p", { class: "help" });
    this.testState = el("p", { class: "sstat", role: "status", "aria-live": "polite" });

    this.groups = {
      build: this._group("build", en.lights.node, this.lightsError, build, ch.ramp_timing.node,
        el("div", { class: "line2" }, f.transition.node), sw.stop_on_light_off.node, sw.sunrise_color.node, sw.control_lights.node),
      when: this._group("when", en.presence.node, this.presenceMode, en.blockers.node, sw.skip_if_light_on.node),
      sources: this._group("sources", en.phone_alarm.node, en.calendar.node, this.keywordNode),
      after: this._group("after", el("div", { class: "opt" }, el("div", { class: "line2" }, f.auto_off.node), this.autoOffHelp),
        sw.end_state.node, this.endLine),
      snooze: this._group("snooze", el("div", { class: "line2" }, f.snooze.node), ch.after_snooze.node),
      notify: this._group("notify", this.phonesHelp, this.phones),
      test: this._group("test", sw.dry_run.node, this.testState),
    };
    this.groupList = el("div", { class: "grps" }, GROUPS.map((key) => this.groups[key].node));
    // To read only: the line of each group.
    this.readList = el("dl", { class: "ro" });
    this.readNote = el("p", { class: "quiet-line" });
    // Save, what it did, and where the same settings are in Home Assistant.
    this.save = this._chip("save", () => this._save());
    this.save.classList.add("primary");
    this.state = el("p", { class: "sstat", role: "status", "aria-live": "polite" });
    this.running = el("p", { class: "srun" });
    this.foot = el("div", { class: "sfoot" }, this.instant ? null : this.save, this.state);
    this.also = el("p", { class: "also" });
    this.alsoLink = el("a", { href: INTEGRATION_PATH, "data-focus": "set:integration" });
    this.alsoLink.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      this.host.leave?.(INTEGRATION_PATH);
    });
    this.node.append(this.message, this.readList, this.readNote, this.groupList, this.running, this.foot, ...(this.link ? [this.also] : []));
  }

  _commit(name, raw) {
    if (!this.draft) return;
    const { field } = this.fields[name];
    const text = String(raw ?? "").trim().replace(",", ".");
    const value = Number(text);
    const [low, high] = field.limits;
    if (text === "" || !Number.isFinite(value) || value < low || value > high) {
      this.invalid.add(name);
      this.status = null;
      this.render();
      return;
    }
    this.invalid.delete(name);
    const rounded = Math.round(value / field.step) * field.step;
    const current = name in customOf(this.draft) ? customOf(this.draft)[name] : this.draft[name];
    if (rounded === current) {
      this.render();
      return;
    }
    this.draft = applySetting(this.draft, name, rounded);
    this._changed();
  }

  _changed() {
    this.status = null;
    this.render();
    if (this.instant) {
      clearTimeout(this._timer);
      this._timer = setTimeout(() => this._save(), 600);
    }
  }

  /**
   * Sends what changed to configure, and says how it went. With `keys` only those go, as test
   * mode does, and whatever else is being changed stays as it is.
   */
  async _save(keys = null) {
    const hass = this.hass;
    const target = this.host.target();
    if (!this.data || !this.draft || !hass || !target) return;
    if (this._sending) {
      if (keys) this.draft = { ...this.draft, ...Object.fromEntries(keys.map((key) => [key, this.data[key]])) };
      else this._again = this.instant;
      this.render();
      return;
    }
    const before = this.data;
    const sent = this.draft;
    const all = settingsChanges(before, sent);
    const changes = keys ? Object.fromEntries(Object.entries(all).filter(([key]) => keys.includes(key))) : all;
    if (!Object.keys(changes).length || (!keys && (this.invalid.size || !sent.lights.length))) {
      this.render();
      return;
    }
    this._sending = true;
    if (keys) this.nowStatus = null;
    else this.status = { kind: "saving", text: this._t("setSaving") };
    this.render();
    try {
      const result = await hass.callService(DOMAIN, "configure", { ...target, ...changes }, undefined, false, true);
      const fresh = result?.response && !result.response.entries ? readSettings(result.response) : { ...before, ...changes };
      const unsent = Object.fromEntries(Object.entries(all).filter(([key]) => !(key in changes)));
      const later = settingsChanges(sent, this.draft);
      this.data = fresh;
      this.draft = { ...fresh, ...unsent, ...later };
      if (keys) this.nowStatus = { kind: "ok", text: this._t(fresh.dry_run ? "setTestOn" : "setTestOff") };
      else this.status = { kind: "ok", text: this._t("setSaved") };
    } catch (error) {
      const why = typeof error?.message === "string" && error.message ? error.message : String(error?.code ?? error ?? "");
      const said = { kind: "bad", text: this._t("setFailed", { error: why }) };
      if (keys) {
        this.draft = { ...this.draft, ...Object.fromEntries(keys.map((key) => [key, before[key]])) };
        this.nowStatus = said;
      } else this.status = said;
    }
    this._sending = false;
    this.render();
    this.host.changed?.();
    if (this._again) {
      this._again = false;
      if (this.dirty) this._save();
    }
  }

  // ---------------------------------------------------------------- drawing

  render() {
    const hass = this.hass;
    if (!hass) return;
    const t = (key, values) => this._t(key, values);
    const { language } = localeSettings(hass);
    const ready = Boolean(this.draft);
    const reading = this.readOnly;
    const off = this.host.off?.() === true;
    this.message.hidden = ready;
    this.message.textContent = this.failed ? t("setLoadFailed") : t("setLoading");
    this.message.classList.toggle("ferr", this.failed);
    this.groupList.hidden = !ready || reading;
    this.foot.hidden = !ready || reading;
    this.readList.hidden = !ready || !reading;
    this.readNote.hidden = !ready || !reading;
    this.running.hidden = true;
    const words = t("setAlso", { path: "\u0000" }).split("\u0000");
    this.alsoLink.textContent = t("setAlsoPath");
    this.also.replaceChildren(words[0] ?? "", this.alsoLink, words[1] ?? "");
    this.also.hidden = !ready || reading;
    if (!ready) return;
    const draft = this.draft;
    const lines = settingsSummary(reading ? this.data : draft, hass, t);

    if (reading) {
      const drawn = JSON.stringify([lines, language]);
      if (drawn !== this._readDrawn) {
        this._readDrawn = drawn;
        this.readList.replaceChildren(...GROUPS.flatMap((key) => [el("dt", {}, t(GROUP_TITLES[key])), el("dd", {}, lines[key])]));
      }
      this.readNote.textContent = t("setAdminOnly");
      return;
    }

    for (const key of GROUPS) {
      const group = this.groups[key];
      const open = this.opened.has(key);
      group.title.textContent = t(GROUP_TITLES[key]);
      group.line.textContent = lines[key];
      group.line.hidden = open;
      group.head.setAttribute("aria-expanded", String(open));
      group.body.hidden = !open;
    }

    // The lights and the build-up.
    for (const field of Object.values(this.entities)) {
      field.label.textContent = t(field.spec.label);
      if (field.help) field.help.textContent = t(field.spec.help);
      this._drawEntity(field, hass);
    }
    this.lightsError.hidden = draft.lights.length > 0;
    this.lightsError.textContent = t("setLightsNone");
    this.buildTitle.textContent = t("setBuild");
    const preset = this.custom ? "custom" : presetOf(draft);
    if (preset === "custom") this.custom = true;
    const names = { gentle: "setGentle", standard: "setStandard", quick: "setQuick" };
    for (const { name, button } of this.presets) {
      const { minutes } = rampOf(withPreset(draft, name));
      // "15 min" rather than "15m": in Dutch "15 m" reads as metres.
      button.replaceChildren(t(names[name]), el("span", { class: "pt" }, unitFormat(language, "minute", "short").format(minutes)));
      button.setAttribute("aria-pressed", String(preset === name));
      button.setAttribute("aria-label", `${t(names[name])}, ${formatDuration(minutes, language, "long")}`);
    }
    this.customButton.textContent = t("setCustom");
    this.customButton.setAttribute("aria-pressed", String(preset === "custom"));
    this.customBox.hidden = preset !== "custom";
    const curve = draft.ramp_mode === "curve";
    this.modeSteps.textContent = t("setSteps");
    this.modeSteps.setAttribute("aria-pressed", String(!curve));
    this.modeCurve.textContent = t("setCurve");
    this.modeCurve.setAttribute("aria-pressed", String(curve));
    this.fields.count.node.hidden = curve;
    this.fields.between.node.hidden = curve;
    this.fields.duration.node.hidden = !curve;
    this.brightnessTitle.textContent = t("setBrightness");
    this.kelvinTitle.textContent = t("setKelvin");
    const values = { ...customOf(draft), transition: draft.transition, auto_off: draft.auto_off, end_kelvin: draft.end_kelvin,
      end_brightness: draft.end_brightness, snooze: draft.snooze };
    const active = this.host.root?.()?.activeElement;
    for (const item of Object.values(this.fields)) {
      const { name, field, input, label, error } = item;
      label.textContent = t(field.label);
      input.setAttribute("aria-label", t(field.spoken ?? field.label));
      const bad = this.invalid.has(name);
      input.setAttribute("aria-invalid", String(bad));
      error.hidden = !bad;
      error.textContent = t("setRange", { min: field.limits[0], max: field.limits[1] });
      if (bad) input.setAttribute("aria-describedby", error.id);
      else input.removeAttribute("aria-describedby");
      const value = values[name];
      if (!bad && active !== input && value !== undefined && Number(input.value) !== value) input.value = String(value);
    }
    const ramp = rampOf(draft);
    const first = ramp.steps[0];
    const last = ramp.steps[ramp.steps.length - 1];
    const percent = (value) => unitFormat(language, "percent").format(value);
    this.previewHead.textContent = t("setTakes", { duration: formatDuration(ramp.minutes, language, "long") });
    this.previewBar.style.background = rampGradient(ramp.steps, this.host.dark?.() === true);
    this.previewFrom.textContent = `${percent(first.brightness)} · ${first.kelvin} K`;
    this.previewTo.textContent = `${percent(last.brightness)} · ${last.kelvin} K`;

    for (const { key, spec, label, button, help } of Object.values(this.switches)) {
      label.textContent = t(spec.label);
      help.textContent = t(spec.help);
      button.setAttribute("aria-checked", String(spec.inverted ? !draft[key] : draft[key]));
      button.setAttribute("aria-disabled", String(Boolean(spec.now) && (this._sending || off)));
    }
    for (const { key, spec, label, chips, help } of Object.values(this.choices)) {
      label.textContent = t(spec.label);
      if (help) help.textContent = t(spec.help);
      for (const { value, words: chipWords, button } of chips) {
        button.textContent = t(chipWords);
        button.setAttribute("aria-pressed", String(draft[key] === value));
      }
    }
    // Who has to be there only counts with two or more.
    this.presenceMode.hidden = draft.presence.length < 2;
    this.keywordLabel.textContent = t("setKeyword");
    this.keywordHelp.textContent = t("setKeywordHelp");
    if (active !== this.keyword && this.keyword.value !== draft.calendar_keyword) this.keyword.value = draft.calendar_keyword;
    this.keywordNode.hidden = !draft.calendar;
    this.autoOffHelp.textContent = t("setAutoOffHelp");
    this.endLine.hidden = !draft.end_state;
    this.phonesHelp.textContent = t("setNotifyHelp");
    this._drawPhones(hass);
    this.testState.textContent = this.nowStatus?.text ?? "";
    this.testState.className = `sstat${this.nowStatus?.kind === "ok" ? " ok" : this.nowStatus?.kind === "bad" ? " bad" : ""}`;
    this.testState.hidden = !this.nowStatus;

    const changes = this.dirty;
    const blocked = off || this._sending || this.invalid.size > 0 || !draft.lights.length;
    this.save.textContent = t("save");
    this.save.setAttribute("aria-disabled", String(!changes || blocked));
    this.state.textContent = this.status?.text ?? "";
    this.state.className = `sstat${this.status?.kind === "ok" ? " ok" : this.status?.kind === "bad" ? " bad" : ""}`;
    this.state.hidden = !this.status;
    this.foot.hidden = this.instant && !this.status;
    this.running.textContent = t("setRunning");
    this.running.hidden = !(this.host.live?.() === true && (changes || this.instant));
  }
}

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
    this._embedded = false;
    this._returnFocus = "open";
    this._settingsOpen = false;
    this._settingsPanel = null;
    this._sets = null;
  }

  /** Set by the dialog: the full card inside it, without its own head and frame. */
  set embedded(value) {
    this._embedded = Boolean(value);
    this.toggleAttribute("embedded", this._embedded);
  }

  get embedded() {
    return this._embedded;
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
    this._settingsOpen = false;
    this._settingsPanel = null;
    this._sets = null;
    if (this._hass) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._own) this._own.hass = hass;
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
    const display = this._options?.display;
    return display === "full" ? 8 : display === "tile" ? 1 : 2;
  }

  // The height stays automatic: the small card grows with large text, and a tile while the light comes on.
  getGridOptions() {
    if (this._options?.display === "tile") return { columns: 6, rows: "auto", min_columns: 6 };
    return { columns: 12, rows: "auto", min_columns: 6 };
  }

  /** The small card or the tile: everything but the full schedule, which opens in a dialog. */
  get _small() {
    return !this._embedded && this._options?.display !== "full";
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
      hass.themes?.darkMode, hass.user?.is_admin, this._ids, hass.devices, this._schedule, ...entityList(this._ids).map((id) => hass.states?.[id]),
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
    const reach = this._small ? 7 : Math.min(REACH, this._offset + this._options.days);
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
    const small = this._small;
    // The small card always shows this week, whatever the schedule shows.
    const view = small ? { count: 7, offset: 0 } : { count: this._options.days, offset: this._offset };
    const model = readModel(this._hass, this._ids, this._now(), { ...view, schedule: this._schedule });
    this._model = model;
    this._card.classList.toggle("small", Boolean(model) && small);
    if (!model) {
      this._panel = null;
      this._vacationForm = null;
      this._root.className = "root";
      const picked = this._config.device_id || this._config.entity;
      this._root.replaceChildren(...this._empty(this._t(picked ? "missingTitle" : "pickTitle"), this._t(picked ? "missingBody" : "pickBody")));
      this.onRender?.();
      return;
    }
    const held = this.shadowRoot.activeElement?.getAttribute?.("data-focus");
    if (small) {
      this._root.className = this._options.display === "tile" ? "sum tile" : "sum";
      sync(this._root, this._summary(model, localeSettings(this._hass)).filter(Boolean));
    } else {
      this._root.className = "root";
      if (this._open && (!this._editable(model) || !model.rows.some((row) => row.date === this._open))) this._open = null;
      if (!this._editable(model)) this._vacationOpen = false;
      if (this._kid) this._settingsOpen = false;
      this._loadSettings(model);
      sync(this._root, this._build(model));
    }
    if (held && this.shadowRoot.activeElement?.getAttribute?.("data-focus") !== held) {
      [...this.shadowRoot.querySelectorAll("[data-focus]")].find((node) => node.getAttribute("data-focus") === held)?.focus();
    }
    if (!small) {
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => this._fitTicks());
      // In the dialog a panel that opens is scrolled into view, the way a sheet should.
      const shown = this._open ? `day:${this._open}` : this._vacationOpen ? "vacation" : this._settingsOpen ? "settings" : null;
      if (this._embedded && shown && shown !== this._shown) {
        const node = this._open ? this._panel?.node : this._vacationOpen ? this._vacationForm?.node : this._settingsPanel?.node;
        const scroll = () => node?.scrollIntoView?.({ block: "nearest" });
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(scroll);
        else scroll();
      }
      this._shown = shown;
    }
    this.onRender?.();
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
  _confirm(cls, label, ask, key, action, attributes = {}, off = false, said = null) {
    const armed = this._armed === key;
    return this._button(`${cls}${armed ? " armed" : ""}`, armed ? ask : label, key, () => {
      if (this._armed === key) {
        this._disarm();
        action();
        this._render();
      } else this._arm(key, said ?? ask);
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
    return this._t("statusScheduled");
  }

  _ramp(model) {
    const dark = this._hass.themes?.darkMode === true;
    return { ramp: rampGradient(model.ramp.steps, dark), hold: holdGradient(model.ramp.steps, dark) };
  }

  _build(model) {
    const settings = localeSettings(this._hass);
    const editable = this._editable(model);
    // In the dialog the head is the dialog's own: the name, the status and the main switch.
    const nodes = this._embedded ? [] : [this._head(model, settings)];
    if (model.unreachable) nodes.push(this._down());
    else if (model.live) nodes.push(this._live(model, settings));
    else nodes.push(this._hero(model, settings));
    nodes.push(...this._notes(model, settings));
    if (model.timesKnown || !model.unreachable) {
      if (editable) nodes.push(this._nav(model, settings));
      const range = this._t("range", { from: formatDay(model.rows[0].date, settings.language, "long"),
        to: formatDay(model.rows[model.rows.length - 1].date, settings.language, "long") });
      sync(this._list, this._rows(model, settings));
      this._list.classList.toggle("disabled", !model.enabled);
      this._list.setAttribute("aria-label", range);
      nodes.push(this._list, this._key(model, settings));
    }
    if (!this._kid) nodes.push(this._foot(model));
    if (this._vacationOpen) nodes.push(this._vacation(model, settings));
    if (this._settingsOpen) nodes.push(this._settingsNode(model));
    nodes.push(this._said);
    return nodes;
  }

  // ---------------------------------------------------------------- the small card

  /**
   * The small card: the next wake-up with its day, how long until the light, one button and
   * the week. While the light comes on the week makes way for the bar, Snooze and Turn off.
   */
  _summary(model, settings) {
    const { language } = settings;
    const t = (key, values) => this._t(key, values);
    const tile = this._options.display === "tile";
    const action = quickAction(model, { kid: this._kid });
    const name = this._showName ? (this._config.title || model.name || t("title")) : null;
    const quiet = model.dryRun || !model.controlLights;
    const brief = (date) => formatWhen(date, model.today, language, "brief");
    const line = { wide: null, slim: null, cls: null, spoken: null };
    let chip = "";
    let symbol = SUNRISE;
    let dot = false;
    let first;
    let firstSpoken;
    let rest = null;
    const words = (text, cls = "") => {
      firstSpoken = text;
      return el("div", { class: `p words${cls ? ` ${cls}` : ""}` }, text);
    };
    if (model.unreachable) {
      chip = " down";
      symbol = ALERT;
      first = words(t("downShort"), "warnw");
      line.wide = t("downLine");
      rest = el("p", { class: "body" }, t("unreachableBody"));
    } else if (model.live) {
      const { live, status } = model;
      if (status !== "snoozed") chip = " lit";
      first = words(this._statusText(model, settings));
      if (this._armed === "stop") {
        line.wide = t("confirmStop");
        line.cls = "warnt";
      } else if (status === "snoozed") line.wide = t(quiet ? "snoozeBackQuiet" : "snoozeBack");
      else {
        const facts = [];
        if (status === "ramping" && live.step !== null) facts.push(t("stepOf", { n: live.step, total: live.stepCount }));
        if (live.endsAt !== null) facts.push(t("offAt", { time: formatClock(live.endsAt, settings) }));
        line.wide = facts.length ? capitalize(facts.join(", "), language) : null;
      }
      rest = this._run(model);
    } else if (!model.enabled) {
      chip = " idle";
      first = words(t("statusOff"), "quiet");
      line.wide = t("offShort");
    } else if (model.status === "vacation") {
      chip = " vacation";
      symbol = SUITCASE;
      first = words(model.vacation ? t("vacationThrough", { date: formatDay(model.vacation.end, language, "medium") }) : t("vacation"));
      if (model.next !== null) line.wide = t("afterVacation", { when: brief(model.nextDate), time: formatClock(model.next, settings) });
    } else if (model.next === null) {
      chip = " idle";
      first = words(t("noAlarm"));
      line.wide = t("noAlarmBody");
    } else {
      // A wake-up is planned: the time is the largest text of the card.
      const when = brief(model.nextDate);
      const row = model.rows.find((item) => item.date === model.nextDate && item.kind === "on");
      const tag = row ? this._tagOf(row, settings) : null;
      const time = formatClock(model.next, settings);
      first = el("div", { class: "p" }, el("span", { class: "time" }, time), el("span", { class: "when" }, when),
        tag ? el("span", { class: "tag" }, tag.text) : null);
      firstSpoken = [`${time} ${when}`, tag?.spoken].filter(Boolean).join(", ");
      const left = ((model.rampStart ?? model.next) - this._now()) / MIN;
      const todayRow = model.rows.find((item) => item.today);
      const lights = model.unavailableLights.map((light) => light.name);
      const duration = formatDuration(Math.max(1, left), language);
      const durationLong = formatDuration(Math.max(1, left), language, "long");
      const countdown = (key) => ({ text: t(key, { duration }), spoken: t(key, { duration: durationLong }) });
      let said = null;
      if (this._armed === "quick" && action?.kind === "skip") {
        said = { text: capitalize(t("skipAsk", { when: brief(action.date) }), language) };
        line.cls = "warnt";
      } else if (lights.length) {
        said = { text: lights.length === 1 ? t("lightDown", { name: lights[0] }) : t("lightsDown", { names: formatList(lights, language) }) };
        line.cls = "warnt";
        dot = true;
      } else if (model.skippedNext) {
        const { date, wake } = model.skippedNext;
        said = { text: capitalize(wake === null ? t("skippedWhen", { when: brief(date) })
          : t("skippedAt", { when: brief(date), time: formatClock(wake, settings) }), language) };
        line.cls = "strong";
      } else if (!model.presenceOk && left < 720) said = { text: t("nobodyNow") };
      else if (todayRow?.kind === "skipped" && REASONS[todayRow.reason] && left > 720) said = { text: t(REASONS[todayRow.reason].text) };
      if (said) {
        line.wide = said.text;
      } else if (left < 1 && model.controlLights && !model.dryRun) {
        line.wide = t("lightSoon");
        line.slim = line.wide;
      } else {
        // After a name or the test mode chip the short form, "in 7h 35m", is enough.
        const count = name ? countdown("inShort") : model.dryRun
          ? { text: lowerFirst(t("startIn", { duration }), language), spoken: lowerFirst(t("startIn", { duration: durationLong }), language) }
          : countdown(model.controlLights ? "lightIn" : "startIn");
        line.wide = model.dryRun ? [el("b", { class: "dry" }, t("dryRun")), ` · ${count.text}`] : count.text;
        line.spoken = model.dryRun ? `${t("dryRun")}, ${count.spoken}` : count.spoken;
        line.slim = countdown("inShort").text;
      }
    }
    if (!model.live && !model.unreachable) rest = tile ? null : this._days(model, settings);
    if (tile && !model.live) rest = null;

    // The second line: the name first when it says something, and a shorter form for a narrow card.
    const text = line.wide === null ? null : el("span", { class: line.cls }, line.wide);
    const wide = name ? [name, text ? [" · ", text] : null] : text;
    const slim = name ?? line.slim;
    const second = el("div", { class: "s" },
      slim ? [el("span", { class: "wide" }, wide), el("span", { class: "slim" }, slim)] : wide);
    const spoken = [name, firstSpoken, lowerFirst(line.spoken ?? text?.textContent ?? "", language)].filter(Boolean).join(", ");
    const open = el("button", { type: "button", class: "open", "aria-haspopup": "dialog", "data-focus": "open",
      "aria-label": `${spoken}. ${t("openSchedule")}` },
      el("span", { class: `chip${chip}`, "aria-hidden": "true" }, icon(symbol), dot ? el("i", { class: "dot" }) : null),
      el("span", { class: "txt", "aria-hidden": "true" }, first, second));
    open.addEventListener("click", () => this._openDialog());

    // A change of state is said aloud, as the first line says it.
    if (this._spokenStatus !== undefined && this._spokenStatus !== model.status && this._armed === null) {
      this._said.textContent = firstSpoken;
    }
    this._spokenStatus = model.status;
    return [el("div", { class: "top" }, open, this._quick(model, action, settings)), rest, this._said];
  }

  /** The one button: skip the next wake-up, bring it back, or turn the alarm on. */
  _quick(model, action, settings) {
    if (!action) return null;
    const { language } = settings;
    const t = (key, values) => this._t(key, values);
    if (action.kind === "on") {
      return this._button("quick accent", el("span", {}, t("turnOn")), "quick",
        () => this._call("switch", "turn_on", { entity_id: model.ids.main }), { "aria-label": t("turnOnLabel") });
    }
    const when = formatWhen(action.date, model.today, language, "brief");
    if (action.kind === "undo") {
      return this._button("quick accent", el("span", {}, t("restore")), "quick", () => this._wake("unskip_next"),
        { "aria-label": capitalize(t("restoreLabel", { when }), language) });
    }
    return this._confirm("quick", el("span", {}, t("skip")), el("span", {}, t("again")), "quick", () => this._wake("skip_next"),
      { "aria-label": capitalize(t("skipLabel", { when, time: formatClock(action.wake, settings) }), language) }, false,
      capitalize(t("confirmSkip", { when }), language));
  }

  /** The bar, Snooze and Turn off in place of the week, while the light comes on. */
  _run(model) {
    const snoozed = model.status === "snoozed";
    const stop = this._t(snoozed ? "stopToday" : "stop");
    const today = this._t(model.dryRun || !model.controlLights ? "stopNoteQuiet" : "stopNote");
    return el("div", { class: "run" },
      this._bar(model),
      el("div", { class: snoozed ? "acts one" : "acts" },
        snoozed ? null : this._button("act primary", this._t("snooze"), "snooze", () => this._wake("snooze")),
        this._confirm("act", stop, this._t("again"), "stop", () => this._wake("stop"),
          { "aria-label": snoozed ? stop : `${stop}, ${today}` }, false, this._t("confirmStop"))));
  }

  /** The seven days from today, each with its time; a tap opens the schedule on that date. */
  _days(model, settings) {
    const { language } = settings;
    const { rows } = model;
    const next = model.enabled ? model.nextDate : null;
    const cells = rows.map((row, index) => {
      const { words } = this._describe(row, model, settings);
      let value;
      if (row.kind === "vacation") value = icon(SUITCASE);
      else if (row.kind === "off") value = el("i", { class: "dash" });
      else if (row.kind === "skipped") {
        // The time it would have had: what skip_next took out, else the schedule's.
        const was = model.skippedNext?.date === row.date && model.skippedNext.wake !== null
          ? formatClock(model.skippedNext.wake, settings) : row.start === null ? "" : formatMinutes(row.start + model.ramp.lead, settings);
        value = el("b", {}, was);
      } else value = el("b", {}, formatMinutes(row.wake, settings));
      const isNext = row.kind === "on" && row.date === next;
      const moved = row.kind === "on" && !isNext && Boolean(row.shift || row.once || row.phone ||
        (row.exception?.time !== null && row.exception?.time !== undefined));
      const vacation = row.kind === "vacation";
      const cls = ["day", row.kind, row.today && "today", row.past && "past", isNext && "next", moved && "moved",
        vacation && rows[index - 1]?.vacation !== row.vacation && "first",
        vacation && rows[index + 1]?.vacation !== row.vacation && "last"].filter(Boolean).join(" ");
      const children = [el("span", { class: "d" }, formatDay(row.date, language, "wd")), value];
      if (this._kid) return el("div", { class: cls, role: "listitem", "aria-label": words }, children);
      const button = el("button", { type: "button", class: cls, "aria-haspopup": "dialog", "data-focus": `day:${row.date}`,
        "aria-label": `${words}. ${this._t("openDay")}` }, children);
      button.addEventListener("click", () => this._openDialog(row.date, `day:${row.date}`));
      return button;
    });
    return el("div", { class: model.enabled ? "days" : "days disabled", role: this._kid ? "list" : "group",
      "aria-label": this._t("weekLabel") }, cells);
  }

  /** The tag of a date that differs from the schedule, short and in words: "-2h", "2 hours earlier". */
  _tagOf(row, settings) {
    const { language } = settings;
    if (row.phone) return { text: this._t("tagPhone"), spoken: this._t("fromPhone") };
    const preset = row.exception?.time !== null && row.exception?.time !== undefined
      ? this._options.presets.find((item) => item.minutes === row.wake) : null;
    if (preset) return { text: preset.name, spoken: preset.name };
    if (row.shift) {
      return { text: formatShift(row.shift, language),
        spoken: this._t(row.shift < 0 ? "earlier" : "later", { duration: formatDuration(Math.abs(row.shift), language, "long") }) };
    }
    if (row.once) return { text: this._t("once"), spoken: this._t("once") };
    return null;
  }

  /** The name is on the small card when it says something: a title of its own, or more than one alarm. */
  get _showName() {
    return Boolean(this._config.title) || alarmCount(this._hass) > 1;
  }

  // ---------------------------------------------------------------- the dialog

  /**
   * Opens the full schedule in the dialog of Home Assistant: a sheet from below on a phone, a
   * dialog on a desktop, with the back button and the focus taken care of. Without Home
   * Assistant around it, the dialog is the card's own.
   */
  _openDialog(date = null, focus = "open") {
    this._disarm();
    this._returnFocus = focus;
    const params = { config: this._config, date, now: () => this._now(), onClosed: () => this._dialogClosed() };
    if (document.querySelector("home-assistant")) {
      this.dispatchEvent(new CustomEvent("show-dialog", { bubbles: true, composed: true, detail: {
        dialogTag: DIALOG_TAG, dialogImport: () => customElements.whenDefined(DIALOG_TAG), dialogParams: params } }));
      return;
    }
    if (!this._own) this._own = document.body.appendChild(document.createElement(DIALOG_TAG));
    this._own.hass = this._hass;
    this._own.showDialog(params);
  }

  /**
   * Home Assistant gives the focus back; where it could not, such as after a tap on an iPhone,
   * the card does: when the focus is nowhere, or still in the dialog that just closed.
   */
  _dialogClosed() {
    setTimeout(() => {
      const active = deepActive();
      const lost = !active || active === document.body || active === document.documentElement ||
        document.activeElement?.localName === DIALOG_TAG;
      if (!lost) return;
      const find = (key) => [...this.shadowRoot.querySelectorAll("[data-focus]")].find((node) => node.getAttribute("data-focus") === key);
      (find(this._returnFocus) ?? find("open"))?.focus({ preventScroll: true });
    }, 60);
  }

  /** What the dialog puts in its head: the name, the status, the test mode chip and the main switch. */
  headParts() {
    const model = this._model;
    const settings = localeSettings(this._hass);
    return {
      title: this._config.title || model?.name || this._t("title"),
      status: model ? this._statusText(model, settings) : "",
      down: model?.unreachable === true,
      badge: model?.dryRun ? this._t("dryRun") : null,
      main: model?.ids.main && model.mainKnown && !this._kid
        ? { checked: model.enabled, label: this._t(model.live ? "mainSwitchRun" : "mainSwitch"), off: model.unreachable } : null,
      close: this._t("close"),
      dark: this._hass?.themes?.darkMode === true,
    };
  }

  toggleMain(on) {
    const main = this._model?.ids.main;
    if (main) this._call("switch", on ? "turn_on" : "turn_off", { entity_id: main });
  }

  focusDay(date) {
    [...this.shadowRoot.querySelectorAll("[data-focus]")].find((node) => node.getAttribute("data-focus") === `row:${date}`)
      ?.focus({ preventScroll: true });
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

  /** How far the light is: the ramp, the time it stays on, and a mark for now. Null in a snooze. */
  _bar(model) {
    const { live } = model;
    const end = live.endsAt ?? live.rampEnd;
    if (model.status === "snoozed" || live.rampStart === null || end === null || end <= live.rampStart) return null;
    const light = this._ramp(model);
    const span = end - live.rampStart;
    const share = Math.min(1, Math.max(0, (live.rampEnd - live.rampStart) / span));
    const at = Math.min(1, Math.max(0, (this._now() - live.rampStart) / span));
    return el("div", { class: "bar", "aria-hidden": "true" },
      el("div", { class: "bar-in" },
        el("span", { style: { flex: `0 0 ${(share * 100).toFixed(2)}%`, background: light.ramp } }),
        el("span", { class: "hold", style: { background: light.hold } })),
      el("span", { class: "now", style: { left: `${(at * 100).toFixed(2)}%` } }));
  }

  /**
   * While the light comes on: Snooze is the big button and takes one tap. Turn off ends the
   * morning and asks for a second tap, so a sleepy thumb snoozes rather than stops.
   */
  _live(model, settings) {
    const { live, status } = model;
    const snoozed = status === "snoozed";
    const facts = [];
    if (status === "ramping" && live.step !== null) facts.push(this._t("stepOf", { n: live.step, total: live.stepCount }));
    if (live.endsAt !== null) facts.push(this._t(snoozed ? "backAt" : "offAt", { time: formatClock(live.endsAt, settings) }));
    const stop = this._t("stop");
    const today = this._t(model.dryRun || !model.controlLights ? "stopNoteQuiet" : "stopNote");
    return el("div", { class: "live" },
      this._bar(model),
      facts.length ? el("div", { class: "s" }, facts.join(" · ")) : null,
      el("div", { class: "actions" },
        snoozed ? null : this._button("btn primary", this._t("snooze"), "snooze", () => this._wake("snooze")),
        this._confirm("btn", [el("span", {}, stop), el("span", { class: "l2" }, today)], this._t("confirmStop"), "stop",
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
    if (row.kind === "skipped" && REASONS[row.reason]) {
      const why = REASONS[row.reason];
      return { words: this._t(why.row, { date: long }), value: el("span", { class: "tag away" }, this._t(why.tag)) };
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

  _dayPanel(row, model, settings) {
    const { language } = settings;
    if (!this._panel || this._panel.date !== row.date) this._panel = this._makePanel(row.date);
    const panel = this._panel;
    panel.row = row;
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
      if (row.kind === "skipped") now = this._t(REASONS[row.reason]?.text ?? "skipped");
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
    // Escape closes the panel first, and only then the dialog around it.
    node.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close.click();
    });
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
        else this._closeSettings();
        this._render();
      }, { "aria-expanded": String(this._vacationOpen) }, off),
      this._kid ? null : this._button("link", this._t("setTitle"), "settings", () => {
        if (this._settingsOpen) this._closeSettings();
        else {
          this._settingsOpen = true;
          this._vacationOpen = false;
          this._vacationForm = null;
          this._ensureSets().reset();
          this._loadSettings(model, true);
        }
        this._render();
      }, { "aria-expanded": String(this._settingsOpen), "aria-controls": this._settingsOpen ? "settings-panel" : null },
      off && !this._settingsOpen),
      model.live ? null : this._confirm("link", this._t("startNow"), this._t("confirmStart"), "start", () => this._wake("start"), {}, off));
  }

  // ---------------------------------------------------------------- the settings

  /** An administrator can change the settings of the alarm; anyone else can read them. */
  get _admin() {
    return this._hass?.user?.is_admin === true;
  }

  _ensureSets() {
    if (!this._sets) {
      this._sets = new WakeSettings({
        t: (key, values) => this._t(key, values),
        hass: () => this._hass,
        target: () => this._model?.target ?? null,
        dark: () => this._hass?.themes?.darkMode === true,
        live: () => Boolean(this._model?.live),
        off: () => this._model?.unreachable === true,
        admin: () => this._admin,
        root: () => this.shadowRoot,
        changed: () => this._render(),
        leave: (path) => this._leave(path),
      });
    }
    return this._sets;
  }

  /** Asks the integration for the settings when they may have changed: their traces on the next sensor tell. */
  _loadSettings(model, force = false) {
    if (this._kid || model.unreachable || !model.ids.next) return;
    const next = this._hass.states?.[model.ids.next];
    const attributes = next?.attributes ?? {};
    const key = JSON.stringify([next?.state, attributes.ramp_minutes, attributes.ramp_lead_minutes, attributes.hold_minutes,
      attributes.ramp_steps, attributes.sunrise_color, attributes.dry_run, attributes.control_lights]);
    this._ensureSets().load(key, force);
  }

  _closeSettings() {
    this._settingsOpen = false;
    this._sets?.reset();
  }

  _settingsNode(model) {
    const sets = this._ensureSets();
    if (!this._settingsPanel) {
      const shut = () => {
        this._closeSettings();
        this._render();
        [...this.shadowRoot.querySelectorAll("[data-focus]")].find((node) => node.getAttribute("data-focus") === "settings")?.focus();
      };
      const title = el("div", { class: "p-title" });
      const close = this._button("x", icon(CROSS), "settings-close", shut);
      const node = el("div", { class: "panel wide", role: "group", id: "settings-panel" }, el("div", { class: "p-head" }, title, close), sets.node);
      // Escape closes the panel, unless Home Assistant's picker took it to close its list.
      node.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        if (event.composedPath().some((item) => item?.localName === "ha-selector")) return;
        event.preventDefault();
        event.stopPropagation();
        shut();
      });
      this._settingsPanel = { node, title, close };
    }
    const panel = this._settingsPanel;
    panel.title.textContent = this._t("setTitle");
    panel.node.setAttribute("aria-label", this._t("setTitle"));
    panel.close.setAttribute("aria-label", this._t("close"));
    sets.render();
    return panel.node;
  }

  /**
   * Goes to the page of the integration in Home Assistant. From the dialog it closes first, and
   * goes once Home Assistant has taken its dialog off the history.
   */
  _leave(path) {
    const go = () => {
      history.pushState(null, "", path);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    };
    if (!this._embedded || typeof this.requestClose !== "function") {
      go();
      return;
    }
    let done = false;
    const once = () => {
      if (done) return;
      done = true;
      window.removeEventListener("popstate", once);
      setTimeout(go, 0);
    };
    window.addEventListener("popstate", once);
    setTimeout(once, 400);
    this.requestClose();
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
    node.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      shut();
    });
    return { node, list, fresh };
  }
}

// ---------------------------------------------------------------- the dialog

const DIALOG_STYLE = `${TOKENS}
  :host { display: block; }
  [hidden] { display: none !important; }
  .ht { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; overflow-wrap: anywhere; }
  .ht .badge { font-size: 0.6em; }
  .hs.down { color: var(--_warn); font-weight: 600; }
  .ha { display: flex; align-items: center; }
  ha-adaptive-dialog { --dialog-content-padding: 0 24px 24px; }
  @media (max-width: 450px) { ha-adaptive-dialog { --dialog-content-padding: 0 16px 16px; } }

  /* Without the dialog of Home Assistant: a <dialog> of its own that looks and behaves the same. */
  dialog.own { box-sizing: border-box; border: 0; padding: 0; color: var(--_ink); overflow: hidden;
    font-size: var(--ha-font-size-m, 0.875rem); font-family: var(--ha-font-family-body, inherit);
    background: var(--ha-dialog-surface-background, var(--card-background-color, #fff));
    box-shadow: var(--dialog-box-shadow, 0 12px 40px rgba(0, 0, 0, 0.28)); }
  dialog.own[open] { display: flex; flex-direction: column; }
  dialog.own::backdrop { background: rgba(0, 0, 0, 0.32); }
  .grip { flex: none; width: 40px; height: 4px; margin: 8px auto 0; border-radius: 2px;
    background: color-mix(in srgb, var(--_ink) 28%, transparent); }
  .dh { flex: none; display: flex; align-items: center; gap: 4px; padding: 8px 16px 8px 4px; padding-inline: 4px 16px; }
  .dx { flex: none; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer;
    display: grid; place-items: center; }
  .dx svg { width: 24px; height: 24px; }
  .dt { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; padding-inline-start: 4px; }
  .dt .ht { font-size: 1.43em; font-weight: 500; line-height: 1.25; }
  .dt .hs { color: var(--_muted); font-size: 1em; line-height: 1.4; }
  .db { flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 0 24px 24px; }
  @media (min-width: 871px) and (min-height: 501px) {
    dialog.own { width: min(580px, 95vw); max-width: 95vw; max-height: calc(100dvh - 64px); border-radius: 28px; }
    dialog.own[open] { animation: wake-fade 200ms ease-out; }
    .grip { display: none; }
    .dh { padding-top: 12px; }
  }
  @media (max-width: 870px), (max-height: 500px) {
    dialog.own { width: 100%; max-width: 100%; margin: auto 0 0; max-height: 90dvh; border-radius: 24px 24px 0 0; }
    dialog.own[open] { animation: wake-rise 300ms cubic-bezier(0.2, 0, 0, 1); }
  }
  @media (max-width: 450px) { .db { padding: 0 16px 16px; } }
  @keyframes wake-fade { from { opacity: 0; transform: scale(0.96); } }
  @keyframes wake-rise { from { transform: translateY(100%); } }
  @media (prefers-reduced-motion: reduce) { dialog.own[open] { animation: none; } }
  :host([inline]) dialog.own { position: static; margin: 0; width: 100%; max-width: none; max-height: none; animation: none; }
`;

/**
 * The full schedule in a dialog. Home Assistant creates it once through `show-dialog`, gives
 * it `hass`, calls showDialog and closes it on the back button; it lays the card out as a
 * sheet from below on a phone and as a dialog of 580px on a desktop. Inside is the same card
 * with `display: full`, and the head of the dialog has its name, its status and its switch.
 */
class WakeDialog extends Base {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.append(el("style", {}, DIALOG_STYLE));
    this._params = null;
    this._body = null;
    this._frame = null;
    this._mode = null;
  }

  set hass(hass) {
    this._hass = hass;
    this.toggleAttribute("dark", hass?.themes?.darkMode === true);
    if (this._body) this._body.hass = hass;
  }

  get hass() {
    return this._hass;
  }

  showDialog(params) {
    this._params = params;
    this._make(params.inline === true);
    this._body?.remove();
    const body = document.createElement(TAG);
    body.embedded = true;
    // The clock of the card that opened it, which a test can hold still.
    if (typeof params.now === "function") body._now = params.now;
    body.onRender = () => this._head();
    body.requestClose = () => this.closeDialog();
    body.setConfig({ ...params.config, display: "full" });
    if (params.date) body._open = params.date;
    this._content.append(body);
    this._body = body;
    if (this._hass) body.hass = this._hass;
    this._head();
    if (this._mode === "ha") this._frame.open = true;
    else if (!this._frame.open) {
      if (this._mode === "inline") this._frame.show();
      else this._frame.showModal();
    }
    // Opened on a date: that day has the focus, with its panel open under it.
    if (params.date) setTimeout(() => body.focusDay(params.date), 80);
  }

  closeDialog() {
    if (!this._frame) return true;
    if (this._mode === "ha") this._frame.open = false;
    else {
      if (this._frame.open) this._frame.close();
      this._closed();
    }
    return true;
  }

  _closed() {
    const params = this._params;
    // A close that arrives after the dialog was opened again belongs to the time before.
    if (!params || (this._mode !== "ha" && this._frame?.open)) return;
    this._params = null;
    if (this._mode === "ha") this._frame.open = false;
    this._body?.remove();
    this._body = null;
    this.dispatchEvent(new CustomEvent("dialog-closed", { detail: { dialog: this.localName }, bubbles: true, composed: true }));
    params.onClosed?.();
  }

  /** The dialog of Home Assistant when it is there, else a <dialog> of its own with the same head. */
  _make(inline) {
    const mode = inline ? "inline" : customElements.get("ha-adaptive-dialog") ? "ha" : "own";
    if (this._frame && this._mode === mode) return;
    this._frame?.remove();
    this._mode = mode;
    this._name = el("span", {});
    this._badge = el("span", { class: "badge", hidden: true });
    this._title = el("span", { class: "ht", id: "wake-dialog-title" }, this._name, this._badge);
    this._sub = el("span", { class: "hs" });
    this._switch = el("button", { type: "button", class: "sw", role: "switch", "data-focus": "main" }, el("i"));
    this._switch.addEventListener("click", () => {
      if (this._switch.getAttribute("aria-disabled") === "true") return;
      this._body?.toggleMain(this._switch.getAttribute("aria-checked") !== "true");
    });
    this._actions = el("div", { class: "ha" }, this._switch);
    if (mode === "ha") {
      const dialog = document.createElement("ha-adaptive-dialog");
      dialog.setAttribute("width", "medium");
      this._title.slot = "headerTitle";
      this._sub.slot = "headerSubtitle";
      this._actions.slot = "headerActionItems";
      dialog.append(this._title, this._sub, this._actions);
      dialog.addEventListener("closed", (event) => { if (event.target === dialog) this._closed(); });
      this._frame = dialog;
      this._content = dialog;
    } else {
      this._close = el("button", { type: "button", class: "dx" }, icon(CROSS));
      this._close.addEventListener("click", () => this.closeDialog());
      this._content = el("div", { class: "db" });
      const dialog = el("dialog", { class: "own", "aria-labelledby": "wake-dialog-title" },
        el("div", { class: "grip", "aria-hidden": "true" }),
        el("div", { class: "dh" }, this._close, el("div", { class: "dt" }, this._title, this._sub), this._actions),
        this._content);
      dialog.addEventListener("close", () => this._closed());
      // Escape that a panel inside did not take closes the dialog; the panel takes it first.
      dialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        this.closeDialog();
      });
      dialog.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        this.closeDialog();
      });
      dialog.addEventListener("click", (event) => { if (event.target === dialog && mode === "own") this.closeDialog(); });
      this._frame = dialog;
    }
    this.toggleAttribute("inline", mode === "inline");
    this.shadowRoot.append(this._frame);
  }

  /** The head follows the card inside: its name, its status, the test mode chip and the switch. */
  _head() {
    const parts = this._body?.headParts?.();
    if (!parts || !this._frame) return;
    this.toggleAttribute("dark", parts.dark);
    this._name.textContent = parts.title;
    this._badge.textContent = parts.badge ?? "";
    this._badge.hidden = !parts.badge;
    this._sub.textContent = parts.status;
    this._sub.classList.toggle("down", parts.down);
    if (this._mode === "ha") this._frame.accessibleLabel = parts.title;
    else {
      this._close.setAttribute("aria-label", parts.close);
      this._close.setAttribute("title", parts.close);
    }
    const { main } = parts;
    this._switch.hidden = !main;
    if (main) {
      this._switch.setAttribute("aria-checked", String(main.checked));
      this._switch.setAttribute("aria-label", main.label);
      this._switch.setAttribute("title", main.label);
      this._switch.toggleAttribute("aria-disabled", main.off);
      if (main.off) this._switch.setAttribute("aria-disabled", "true");
    }
  }
}

// ---------------------------------------------------------------- editor

const EDITOR_STYLE = `${TOKENS}
  :host { display: block; }
  .wake { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--_hairline); display: grid; gap: 10px; color: var(--_ink); }
  .wake h3 { margin: 0; font-size: 1.07em; font-weight: 500; line-height: 1.3; }
  .wake p.wn { margin: -4px 0 0; color: var(--_muted); font-size: 0.93em; line-height: 1.4; }
${SETTINGS_STYLE}`;

class WakeEditor extends Base {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this.shadowRoot.append(el("style", {}, EDITOR_STYLE));
    this._title = el("h3");
    this._note = el("p", { class: "wn" });
    this._wake = el("section", { class: "wake" }, this._title, this._note);
    this._sets = null;
  }

  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  /**
   * The settings of the alarm under the card's options: the same groups as in the window, for
   * the alarm and not for this card, and saved as soon as they change.
   */
  _renderWake() {
    const hass = this._hass;
    const language = localeSettings(hass).language;
    const t = (key, values) => translate(language, key, values);
    this.toggleAttribute("dark", hass.themes?.darkMode === true);
    if (this._registry !== hass.entities || JSON.stringify(this._picked) !== JSON.stringify([this._config.device_id, this._config.entity])) {
      this._registry = hass.entities;
      this._picked = [this._config.device_id, this._config.entity];
      const ids = resolveEntities(hass, this._config);
      const target = ids?.deviceId ? { device_id: ids.deviceId } : ids?.status ? { entity_id: ids.status } : null;
      if (JSON.stringify(target) !== JSON.stringify(this._target)) {
        this._target = target;
        this._ids = ids;
        this._sets?.node.remove();
        this._sets = null;
      }
    }
    this._title.textContent = t("edWake");
    const admin = hass.user?.is_admin === true;
    this._note.textContent = !this._target ? t("edWakePick") : admin ? t("edWakeNote") : "";
    this._note.hidden = !this._note.textContent;
    if (!this._target) {
      this._sets?.node.remove();
      return;
    }
    if (!this._sets) {
      this._sets = new WakeSettings({
        t,
        hass: () => this._hass,
        target: () => this._target,
        dark: () => this._hass?.themes?.darkMode === true,
        live: () => ["ramping", "holding", "snoozed"].includes(this._hass?.states?.[this._ids?.status]?.state),
        off: () => GONE.includes(this._hass?.states?.[this._ids?.status]?.state),
        admin: () => this._hass?.user?.is_admin === true,
        root: () => this.shadowRoot,
        changed: () => this._sets?.render(),
      }, { instant: true, link: false });
    }
    if (!this._sets.node.isConnected) this._wake.append(this._sets.node);
    const next = hass.states?.[this._ids?.next];
    this._sets.load(JSON.stringify([next?.state, next?.attributes?.ramp_minutes, next?.attributes?.ramp_steps,
      next?.attributes?.dry_run, next?.attributes?.control_lights]));
    this._sets.render();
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
      { name: "display", selector: { select: { mode: "dropdown", options: [
        { value: "summary", label: t("edSummary") }, { value: "tile", label: t("edTile") }, { value: "full", label: t("edFullView") }] } } },
      { name: "days", selector: { select: { mode: "dropdown", options: [
        { value: "7", label: t("edWeek1") }, { value: "14", label: t("edWeek2") }] } } },
      { name: "controls", selector: { select: { mode: "dropdown", options: [
        { value: "full", label: t("edFull") }, { value: "snooze_only", label: t("edSnoozeOnly") }] } } },
      { name: "presets", selector: { object: { multiple: true, label_field: "name", description_field: "time", fields: {
        name: { label: t("edPresetName"), required: true, selector: { text: {} } },
        time: { label: t("edPresetTime"), required: true, selector: { time: {} } },
      } } } },
    ];
  }

  _label(name) {
    const key = { device_id: "edDevice", entity: "edEntity", title: "edTitle", display: "edDisplay", days: "edDays",
      controls: "edControls", presets: "edPresets" }[name];
    return translate(localeSettings(this._hass).language, key ?? name);
  }

  _helper(name) {
    const language = localeSettings(this._hass).language;
    if (name === "display") return translate(language, "edDisplayHelp");
    if (name === "days" && (this._config.display ?? "summary") !== "full") return translate(language, "edDaysHelp");
    return undefined;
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
      this._form.computeHelper = (item) => this._helper(item.name);
      this._form.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        const config = { ...this._config, ...event.detail.value };
        if (config.days !== undefined) config.days = Number(config.days);
        // The option of 0.2.0 that the week of the small card replaced.
        delete config.compact;
        // What is the default stays out of the YAML.
        const defaults = { display: "summary", days: 7, controls: "full" };
        for (const [key, value] of Object.entries(config)) {
          if (value === "" || value === undefined || value === null || defaults[key] === value ||
            (Array.isArray(value) && value.length === 0)) delete config[key];
        }
        this._config = config;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      this.shadowRoot.append(this._form, this._wake);
    }
    const language = localeSettings(this._hass).language;
    this._form.hass = this._hass;
    if (!this._form.schema || this._language !== language) {
      this._language = language;
      this._form.schema = this._schema(language);
    }
    const { compact, ...config } = this._config;
    this._form.data = { ...config, display: config.display ?? "summary", days: String(config.days ?? 7),
      controls: config.controls ?? "full" };
    this._renderWake();
  }
}

if (typeof customElements !== "undefined") {
  if (!customElements.get(TAG)) customElements.define(TAG, WakeCard);
  if (!customElements.get(`${TAG}-editor`)) customElements.define(`${TAG}-editor`, WakeEditor);
  if (!customElements.get(DIALOG_TAG)) customElements.define(DIALOG_TAG, WakeDialog);
}

if (typeof window !== "undefined") {
  window.customCards = window.customCards || [];
  if (!window.customCards.some((card) => card.type === TAG)) {
    window.customCards.push({
      type: TAG,
      name: "Life Dashboard Wake",
      description: "The next wake-up at a glance, with the week and the full schedule one tap away.",
      preview: true,
      documentationURL: "https://github.com/owen282000/life-dashboard-wake",
    });
  }
}
