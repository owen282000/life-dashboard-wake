// Sample data for the harness and the node tests: one made-up alarm in a made-up bedroom,
// as the states the integration would give Home Assistant, with a small stand-in for the
// integration that answers the service calls the way the contract of 0.4.0 says. It plans the
// next wake moment on its own, so the tests can hold the card's days against it.

const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const TIME_ZONE = "Etc/GMT-1";
const OFFSET = HOUR;
export const DOMAIN = "life_dashboard_wake";
export const DEVICE = "wake-bedroom";
export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
export const LIGHTS = ["light.bedside_left", "light.ceiling"];

export const IDS = {
  main: "switch.wake",
  status: "sensor.wake_status",
  next: "sensor.wake_next",
  today: "sensor.wake_today",
  skipNext: "switch.wake_skip_next",
  time: (day) => `time.wake_${day}`,
  day: (day) => `switch.wake_${day}`,
};

/** A wall-clock moment in the house, as an instant. */
export function at(year, month, day, hour = 0, minute = 0) {
  return Date.UTC(year, month - 1, day, hour, minute) - OFFSET;
}

function iso(ms) {
  return `${new Date(ms + OFFSET).toISOString().slice(0, 19)}+01:00`;
}

function dateOf(ms) {
  return new Date(ms + OFFSET).toISOString().slice(0, 10);
}

function minutesOf(text) {
  const [hours, minutes] = text.split(":").map(Number);
  return hours * 60 + minutes;
}

function clock(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function nextDate(date, days = 1) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

const WORK_WEEK = {
  monday: "07:15:00", tuesday: "07:15:00", wednesday: "07:15:00", thursday: "07:15:00", friday: "07:15:00",
  saturday: "09:00:00", sunday: "09:30:00",
};
const ALL_ON = Object.fromEntries(DAYS.map((day) => [day, true]));
const STEPS = [
  { brightness: 5, kelvin: 2200 }, { brightness: 15, kelvin: 2200 }, { brightness: 30, kelvin: 2500 },
  { brightness: 50, kelvin: 2800 }, { brightness: 70, kelvin: 3000 },
];

/** The harness and the tests run at this moment: Thursday 3 December 2026, 06:10 at UTC+1. */
export const NOW = at(2026, 12, 3, 6, 10);

const BASE = {
  now: NOW,
  enabled: true,
  times: WORK_WEEK,
  on: { ...ALL_ON, sunday: false },
  exceptions: [{ date: "2026-12-04", shift_minutes: -120 }, { date: "2026-12-05", skip: true }],
  vacations: [{ start: "2026-12-09", end: "2026-12-23" }],
  ramp: { minutes: 8, lead: 0, hold: 40, steps: STEPS },
  presence: true,
  live: null,
  dryRun: false,
  controlLights: true,
  unavailableLights: [],
  // Entities that do not answer: "all", or a list of keys of IDS.
  down: [],
  // Dates the calendar takes out, whether today was skipped because nobody was home, and the
  // alarm of the phone as { date, time }.
  calendar: [],
  awayToday: false,
  phone: null,
  // Why today was skipped at the start besides nobody home: "blocked" or "light_on".
  skippedToday: null,
  // What skip_next took out: { date, previous } with the exception that date had before.
  skipNext: null,
  // What get_settings answers, the lights and the build-up, and the next answer of configure
  // when it should fail, as { code, message }.
  settings: {
    lights: LIGHTS, ramp_mode: "steps", steps: STEPS, step_minutes: 2,
    curve_start_brightness: 5, curve_start_kelvin: 2200, curve_end_brightness: 70, curve_end_kelvin: 3000,
    curve_duration: 8, curve_interval: 30, ramp_timing: "start_at_wake_time", transition: 10, auto_off: 40,
    end_state: true, end_kelvin: 2200, end_brightness: 40, stop_on_light_off: true, sunrise_color: false,
    snooze: 9, after_snooze: "ramp_again", control_lights: true, presence: [], presence_mode: "any", blockers: [],
    skip_if_light_on: false, phone_alarm: null, calendar: null, calendar_keyword: "", notify_services: [], dry_run: false,
  },
  configureError: null,
};

// A sunrise in color: deep red, orange and warm white in the first half, then kelvin.
const SUNRISE_STEPS = [
  { brightness: 1, kelvin: 2000, hs_color: [0, 100] }, { brightness: 3, kelvin: 2000, hs_color: [22, 100] },
  { brightness: 5, kelvin: 2200, hs_color: [30, 85] }, { brightness: 30, kelvin: 2500, hs_color: null },
  { brightness: 50, kelvin: 2800, hs_color: null }, { brightness: 70, kelvin: 3000, hs_color: null },
];

export const SCENARIOS = {
  // A moved Friday, a skipped Saturday, Sunday off and a vacation that starts on Wednesday.
  week: {},
  plain: { exceptions: [], vacations: [], on: ALL_ON },
  // The evening before: Friday two hours earlier is next.
  evening: { now: at(2026, 12, 3, 21, 40) },
  ramping: { now: at(2026, 12, 3, 7, 19), live: { status: "ramping", start: at(2026, 12, 3, 7, 15), step: 3 } },
  holding: { now: at(2026, 12, 3, 7, 41), live: { status: "holding", start: at(2026, 12, 3, 7, 15), step: 5 } },
  snoozed: { now: at(2026, 12, 3, 7, 27), live: { status: "snoozed", start: at(2026, 12, 3, 7, 15), until: at(2026, 12, 3, 7, 36) } },
  vacation: { now: at(2026, 12, 7, 20, 30), exceptions: [] },
  away: { now: at(2026, 12, 10, 9, 0), exceptions: [] },
  off: { enabled: false, exceptions: [{ date: "2026-12-04", shift_minutes: -120 }], vacations: [] },
  nobody: { presence: false, exceptions: [], vacations: [] },
  // A half hour of sunrise that is done at the wake time, and a light that stays on.
  sunrise: {
    exceptions: [{ date: "2026-12-05", time: "08:00" }],
    vacations: [],
    times: { ...WORK_WEEK, saturday: "09:00:00", sunday: "09:00:00" },
    on: { ...ALL_ON, saturday: false },
    ramp: { minutes: 30, lead: 30, hold: 0, steps: [
      { brightness: 1, kelvin: 2000 }, { brightness: 10, kelvin: 2200 }, { brightness: 35, kelvin: 2700 },
      { brightness: 70, kelvin: 3400 }, { brightness: 100, kelvin: 4200 },
    ] },
  },
  // Trying it out: the alarm runs, the lights stay off.
  dryrun: { dryRun: true, now: at(2026, 12, 3, 7, 19), live: { status: "ramping", start: at(2026, 12, 3, 7, 15), step: 3 } },
  dryweek: { dryRun: true },
  // The integration is not loaded: every entity of the device is unavailable.
  unreachable: { down: "all" },
  // Only the status sensor is gone, the rest still tells the week.
  halfway: { down: ["status"] },
  lamp: { unavailableLights: ["light.bedside_left"] },
  lamps: { unavailableLights: LIGHTS },
  // Two weeks of shifts: an early one, a late one, a day the calendar takes out, the phone on
  // Friday, today skipped because nobody was home, and a long weekend away.
  roster: {
    now: at(2026, 12, 3, 8, 30),
    awayToday: true,
    on: ALL_ON,
    exceptions: [
      { date: "2026-12-07", time: "05:45" }, { date: "2026-12-08", time: "05:45" },
      { date: "2026-12-10", time: "13:00" }, { date: "2026-12-11", skip: true },
    ],
    vacations: [{ start: "2026-12-12", end: "2026-12-13" }, { start: "2026-12-24", end: "2026-12-27" }],
    calendar: ["2026-12-09"],
    phone: { date: "2026-12-04", time: "06:50" },
  },
  // Tomorrow taken out by skip_next, which had moved it two hours earlier.
  skipnext: { now: at(2026, 12, 3, 21, 40), skipNext: { date: "2026-12-04", previous: { date: "2026-12-04", shift_minutes: -120 } },
    exceptions: [{ date: "2026-12-04", skip: true }, { date: "2026-12-05", skip: true }] },
  // Today held back by an entity of "Not when", and a light that was on already.
  blocked: { now: at(2026, 12, 3, 8, 30), skippedToday: "blocked" },
  lighton: { now: at(2026, 12, 3, 8, 30), skippedToday: "light_on" },
  // Sunrise colors while the light comes on.
  colors: { now: at(2026, 12, 3, 7, 18), live: { status: "ramping", start: at(2026, 12, 3, 7, 15), step: 2 },
    ramp: { minutes: 12, lead: 0, hold: 40, steps: SUNRISE_STEPS } },
  colorweek: { ramp: { minutes: 12, lead: 0, hold: 40, steps: SUNRISE_STEPS } },
  // Two vacations ahead.
  holidays: { exceptions: [], vacations: [{ start: "2026-12-05", end: "2026-12-06" }, { start: "2026-12-24", end: "2027-01-03" }] },
};

/**
 * A Home Assistant with one alarm in it. `hass()` gives the object a card receives; a service
 * call changes the alarm and tells every listener, the way a state change reaches a card.
 * `registry: false` leaves the entity registry empty, `bare: true` leaves out every
 * attribute the card can do without.
 */
export function makeWorld({ scenario = "week", language = "en-GB", timeFormat = "language", dark = false, registry = true, bare = false,
  admin = true } = {}) {
  const store = structuredClone({ ...BASE, ...SCENARIOS[scenario] });
  const calls = [];
  const reads = [];
  const asks = [];
  const listeners = [];
  const dutch = String(language).startsWith("nl");

  const weekdayOf = (date) => DAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
  /** What the integration plans for a date: { minutes, source }, minutes null when it does not ring. */
  const plan = (date) => {
    const weekday = weekdayOf(date);
    if (store.vacations.some((period) => date >= period.start && date <= period.end)) return { minutes: null, source: "vacation" };
    const exception = store.exceptions.find((item) => item.date === date);
    if (exception?.skip) return { minutes: null, source: "exception" };
    let wake = null;
    let source = "schedule";
    if (exception?.time) {
      wake = minutesOf(exception.time);
      source = store.on[weekday] ? "exception" : "once";
    } else if (store.on[weekday]) {
      wake = Math.min(Math.max(minutesOf(store.times[weekday]) + (exception?.shift_minutes ?? 0), 0), 1439);
      if (exception) source = "shift";
    } else return { minutes: null, source: "off" };
    if (store.calendar.includes(date)) return { minutes: null, source: "calendar" };
    if (store.awayToday && date === dateOf(store.now)) return { minutes: null, source: "away" };
    if (store.skippedToday && date === dateOf(store.now)) return { minutes: null, source: store.skippedToday };
    if (store.phone?.date === date) return { minutes: minutesOf(store.phone.time), source: "phone" };
    return { minutes: wake, source };
  };
  const midnight = (date) => Date.parse(`${date}T00:00:00Z`) - OFFSET;
  const nextWake = () => {
    if (!store.enabled) return null;
    for (let day = 0; day < 60; day += 1) {
      const date = dateOf(store.now + day * DAY);
      const { minutes, source } = plan(date);
      if (minutes === null) continue;
      const wake = midnight(date) + minutes * MIN;
      if (wake - store.ramp.lead * MIN > store.now) return { wake, source };
    }
    return null;
  };
  const effective = (item) => {
    if (item.skip) return null;
    const { minutes } = plan(item.date);
    return minutes === null ? null : clock(minutes);
  };
  const isDown = (key) => store.down === "all" || store.down.includes(key);
  /** The morning skip_next took out, as `skipped_next` says it, while that skip stands and lies ahead. */
  const skippedNext = () => {
    if (!store.skipNext) return null;
    const { date, previous } = store.skipNext;
    if (date < dateOf(store.now) || !store.exceptions.some((item) => item.date === date && item.skip)) return null;
    const kept = store.exceptions;
    store.exceptions = [...kept.filter((item) => item.date !== date), ...(previous ? [previous] : [])];
    const { minutes } = plan(date);
    store.exceptions = kept;
    const wake = minutes === null ? null : midnight(date) + minutes * MIN;
    if (wake !== null && wake <= store.now) return null;
    return { date, wake: wake === null ? null : iso(wake) };
  };

  const states = () => {
    const stamp = new Date(store.now - 5 * MIN).toISOString();
    const state = (id, value, attributes = {}) => ({ entity_id: id, state: String(value), attributes, last_updated: stamp });
    const gone = (id) => state(id, "unavailable", { friendly_name: id });
    const today = dateOf(store.now);
    const coming = nextWake();
    const next = coming?.wake ?? null;
    const todayPlan = plan(today);
    const inVacation = store.vacations.some((period) => today >= period.start && today <= period.end);
    const status = store.live?.status ?? (!store.enabled ? "off" : inVacation ? "vacation" : "scheduled");
    const live = store.live ? {
      ramp_start: iso(store.live.start),
      ramp_end: iso(store.live.start + store.ramp.minutes * MIN),
      ends_at: store.live.status === "snoozed" ? iso(store.live.until)
        : store.ramp.hold > 0 ? iso(store.live.start + (store.ramp.minutes + store.ramp.hold) * MIN) : null,
      step: store.live.step ?? null,
      step_count: store.ramp.steps.length,
    } : {};
    const exceptions = store.exceptions.map((item) => ({ ...item, effective: effective(item) }));
    const out = {
      [IDS.main]: isDown("main") ? gone(IDS.main) : state(IDS.main, store.enabled ? "on" : "off", { friendly_name: "Wake" }),
      [IDS.status]: isDown("status") ? gone(IDS.status) : state(IDS.status, status, bare ? {} : {
        device_class: "enum", options: ["off", "scheduled", "ramping", "snoozed", "holding", "vacation"], ...live,
        dry_run: store.dryRun, unavailable_lights: store.unavailableLights,
      }),
      [IDS.next]: isDown("next") ? gone(IDS.next) : state(IDS.next, next === null ? "unknown" : new Date(next).toISOString(), bare ? { device_class: "timestamp" } : {
        device_class: "timestamp",
        ramp_start: next === null ? null : iso(next - store.ramp.lead * MIN),
        source: coming?.source ?? "off",
        reason: coming?.source ?? "off",
        presence_ok: store.presence,
        ramp_minutes: store.ramp.minutes,
        ramp_lead_minutes: store.ramp.lead,
        hold_minutes: store.ramp.hold,
        ramp_steps: store.ramp.steps,
        exceptions,
        vacations: store.vacations,
        dry_run: store.dryRun,
        control_lights: store.controlLights,
        skipped_next: skippedNext(),
        sunrise_color: store.ramp.steps.some((step) => step.hs_color),
      }),
      [IDS.today]: isDown("today") ? gone(IDS.today) : state(IDS.today,
        !store.enabled || todayPlan.minutes === null ? "unknown" : new Date(midnight(today) + todayPlan.minutes * MIN).toISOString(),
        { device_class: "timestamp", source: store.enabled ? todayPlan.source : "off" }),
    };
    out[IDS.skipNext] = isDown("main") ? gone(IDS.skipNext) : state(IDS.skipNext, skippedNext() ? "on" : "off", { friendly_name: "Wake Skip next" });
    for (const day of DAYS) {
      out[IDS.time(day)] = isDown("days") || store.down === "all" ? gone(IDS.time(day)) : state(IDS.time(day), store.times[day]);
      out[IDS.day(day)] = isDown("days") || store.down === "all" ? gone(IDS.day(day)) : state(IDS.day(day), store.on[day] ? "on" : "off");
    }
    out["light.bedside_left"] = state("light.bedside_left", "unavailable", { friendly_name: dutch ? "Slaapkamerlamp links" : "Bedside lamp left" });
    out["light.ceiling"] = state("light.ceiling", "unavailable", { friendly_name: dutch ? "Plafondlamp" : "Ceiling light" });
    // What the other settings can choose: persons, a switch for a day off, the alarm of a phone, a calendar.
    out["person.owen"] = state("person.owen", "home", { friendly_name: "Owen" });
    out["person.sanne"] = state("person.sanne", "home", { friendly_name: "Sanne" });
    out["binary_sensor.bed"] = state("binary_sensor.bed", "on", { friendly_name: dutch ? "Bedsensor" : "Bed sensor", device_class: "occupancy" });
    out["input_boolean.day_off"] = state("input_boolean.day_off", "off", { friendly_name: dutch ? "Vrij" : "Day off" });
    out["sensor.iphone_next_alarm"] = state("sensor.iphone_next_alarm", "unknown", { friendly_name: dutch ? "iPhone van Owen Volgende wekker" : "Owen's iPhone Next alarm", device_class: "timestamp" });
    out["sensor.bedroom_temperature"] = state("sensor.bedroom_temperature", "19.5", { friendly_name: dutch ? "Temperatuur slaapkamer" : "Bedroom temperature", device_class: "temperature" });
    out["calendar.roster"] = state("calendar.roster", "off", { friendly_name: dutch ? "Rooster" : "Roster" });
    return out;
  };

  const entities = () => {
    if (!registry) return {};
    const entry = (id, key) => [id, { entity_id: id, device_id: DEVICE, platform: DOMAIN, translation_key: key }];
    return Object.fromEntries([
      // The switch of skip_next comes first, as the registry may give it: it must not pass for the main switch.
      entry(IDS.skipNext, "skip_next"),
      entry(IDS.main, "enabled"), entry(IDS.status, "status"), entry(IDS.next, "next"), entry(IDS.today, "today"),
      ...DAYS.flatMap((day) => [entry(IDS.time(day), day), entry(IDS.day(day), day)]),
      // Another device's entity that ends the same way, which the card must leave alone.
      ["sensor.printer_status", { entity_id: "sensor.printer_status", device_id: "printer", platform: "ipp", translation_key: "status" }],
      ["sensor.iphone_next_alarm", { entity_id: "sensor.iphone_next_alarm", device_id: "iphone", platform: "mobile_app" }],
    ]);
  };

  const dates = (data) => {
    const out = [];
    for (let date = data.date; date <= (data.end_date ?? data.date); date = nextDate(date)) out.push(date);
    return out;
  };
  const schedule = (count) => {
    const out = [];
    for (let day = 0; day < count; day += 1) {
      const date = dateOf(store.now + day * DAY);
      const { minutes, source } = store.enabled ? plan(date) : { minutes: null, source: "off" };
      const wake = minutes === null ? null : midnight(date) + minutes * MIN;
      out.push({ date, wake: wake === null ? null : iso(wake), ramp_start: wake === null ? null : iso(wake - store.ramp.lead * MIN),
        source, ...(["away", "calendar", "blocked", "light_on"].includes(source) ? { skipped_reason: source } : {}) });
    }
    return out;
  };

  /** What configure does: the same limits as the integration, and the ramp follows. */
  const LIMITS = { step_minutes: [0.5, 60], auto_off: [0, 240], snooze: [1, 120], end_kelvin: [1000, 10000], end_brightness: [1, 100],
    transition: [0, 300],
    curve_duration: [1, 120], curve_start_brightness: [1, 100], curve_end_brightness: [1, 100], curve_start_kelvin: [1000, 10000],
    curve_end_kelvin: [1000, 10000] };
  const configure = (data) => {
    if (!admin) throw { code: "service_validation_error", message: "Only an administrator can change the settings of a wake-up light." };
    if (store.configureError) {
      const error = store.configureError;
      store.configureError = null;
      throw error;
    }
    const { device_id: device, entity_id: entity, ...changes } = data;
    for (const [key, [low, high]] of Object.entries(LIMITS)) {
      if (key in changes && !(changes[key] >= low && changes[key] <= high)) {
        throw { code: "invalid_format", message: `value must be between ${low} and ${high} for dictionary value @ data['${key}']` };
      }
    }
    if ("lights" in changes && !changes.lights.length) throw { code: "service_validation_error", message: "Choose at least one light." };
    const before = JSON.stringify(store.settings);
    store.settings = { ...store.settings, ...structuredClone(changes) };
    if (JSON.stringify(store.settings) === before) return;
    const settings = store.settings;
    if (settings.ramp_mode === "curve") {
      const count = Math.max(1, Math.round((settings.curve_duration * 60) / settings.curve_interval));
      store.ramp = { ...store.ramp, minutes: (count * settings.curve_interval) / 60, steps: Array.from({ length: count + 1 }, (_, index) => ({
        brightness: Math.round(settings.curve_start_brightness + (settings.curve_end_brightness - settings.curve_start_brightness) * index / count),
        kelvin: Math.round(settings.curve_start_kelvin + (settings.curve_end_kelvin - settings.curve_start_kelvin) * index / count) })) };
    } else store.ramp = { ...store.ramp, minutes: (settings.steps.length - 1) * settings.step_minutes, steps: settings.steps };
    store.ramp.hold = settings.auto_off;
    store.dryRun = settings.dry_run;
    store.controlLights = settings.control_lights;
    // A wake-up that is going ends, as with a change under Configure.
    store.live = null;
  };

  const dayOfSwitch = (id) => DAYS.find((day) => IDS.day(day) === id);
  const apply = (domain, service, data) => {
    if (domain === "switch") {
      const on = service === "turn_on";
      if (data.entity_id === IDS.main) {
        store.enabled = on;
        if (!on) store.live = null;
      } else if (dayOfSwitch(data.entity_id)) store.on[dayOfSwitch(data.entity_id)] = on;
    } else if (domain === "time" && service === "set_value") {
      const day = DAYS.find((name) => IDS.time(name) === data.entity_id);
      if (day) store.times[day] = data.time;
    } else if (domain === DOMAIN) {
      if (service === "set_exception" || service === "clear_exception") {
        const touched = dates(data);
        const others = store.exceptions.filter((item) => !touched.includes(item.date));
        const { skip, time, shift_minutes: shift } = data;
        store.exceptions = service === "clear_exception" ? others
          : [...others, ...touched.map((date) => (skip ? { date, skip: true } : time ? { date, time: time.slice(0, 5) } : { date, shift_minutes: shift }))];
        store.calendar = store.calendar.filter((date) => service === "clear_exception" || !touched.includes(date) || skip);
      } else if (service === "set_vacation") {
        const periods = [...store.vacations, { start: data.start, end: data.end }].sort((a, b) => (a.start < b.start ? -1 : 1));
        store.vacations = periods.reduce((list, period) => {
          const last = list[list.length - 1];
          if (last && period.start <= last.end) last.end = period.end > last.end ? period.end : last.end;
          else list.push({ ...period });
          return list;
        }, []);
      } else if (service === "clear_vacation") {
        store.vacations = data.start ? store.vacations.filter((period) => !(data.start >= period.start && data.start <= period.end)) : [];
      } else if (service === "skip_next") {
        if (!skippedNext()) {
          const coming = nextWake();
          if (coming) {
            const date = dateOf(coming.wake);
            store.skipNext = { date, previous: store.exceptions.find((item) => item.date === date) ?? null };
            store.exceptions = [...store.exceptions.filter((item) => item.date !== date), { date, skip: true }];
          }
        }
      } else if (service === "unskip_next") {
        if (skippedNext()) {
          const { date, previous } = store.skipNext;
          store.exceptions = [...store.exceptions.filter((item) => item.date !== date), ...(previous ? [previous] : [])];
        }
        store.skipNext = null;
      } else if (service === "start") store.live = { status: "ramping", start: store.now, step: 1 };
      else if (service === "stop") store.live = null;
      else if (service === "snooze") store.live = { ...store.live, status: "snoozed", until: store.now + 9 * MIN };
    }
  };

  const world = {
    store,
    calls,
    reads,
    asks,
    get now() { return store.now; },
    listen(listener) { listeners.push(listener); },
    hass() {
      return {
        states: states(),
        entities: entities(),
        devices: {
          [DEVICE]: { id: DEVICE, name: "Wake", name_by_user: dutch ? "Slaapkamer" : "Bedroom" },
          // The phones as the Home Assistant app named them, which names its notify service the same.
          iphone: { id: "iphone", name: dutch ? "iPhone van Owen" : "Owen's iPhone", name_by_user: null },
          pixel: { id: "pixel", name: "Pixel 8", name_by_user: null },
        },
        services: {
          notify: { [dutch ? "mobile_app_iphone_van_owen" : "mobile_app_owen_s_iphone"]: {}, mobile_app_pixel_8: {}, family_group: {} },
          [DOMAIN]: { get_settings: {}, configure: {} },
        },
        language,
        locale: { language, time_format: timeFormat, time_zone: "server" },
        config: { time_zone: TIME_ZONE },
        themes: { darkMode: dark },
        user: { id: admin ? "admin" : "guest", name: admin ? "Admin" : "Guest", is_admin: admin },
        calls,
        async callService(domain, service, data, target, notifyOnError, returnResponse) {
          if (domain === DOMAIN && service === "get_schedule") {
            // A read: it changes nothing, so it is kept apart from the calls the tests look at.
            reads.push({ domain, service, data, returnResponse });
            return { context: {}, response: { days: schedule(Math.min(data?.days ?? 14, 31)) } };
          }
          if (domain === DOMAIN && service === "get_settings") {
            // A read of its own, so the reads of get_schedule stay as they were.
            asks.push({ domain, service, data, returnResponse });
            return { context: {}, response: structuredClone(store.settings) };
          }
          if (domain === DOMAIN && service === "configure") {
            calls.push({ domain, service, data });
            configure(data ?? {});
            for (const listener of listeners) listener();
            return { context: {}, response: structuredClone(store.settings) };
          }
          calls.push({ domain, service, data });
          apply(domain, service, data ?? {});
          for (const listener of listeners) listener();
          return { context: {} };
        },
      };
    },
  };
  return world;
}
