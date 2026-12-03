// Sample data for the harness and the node tests: one made-up alarm in a made-up bedroom,
// as the states the integration would give Home Assistant, with a small stand-in for the
// integration that answers the service calls. It plans the next wake moment on its own, so
// the tests can hold the card's week against it.

const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const TIME_ZONE = "Etc/GMT-1";
const OFFSET = HOUR;
export const DOMAIN = "life_dashboard_wake";
export const DEVICE = "wake-bedroom";
export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export const IDS = {
  main: "switch.wake",
  status: "sensor.wake_status",
  next: "sensor.wake_next",
  today: "sensor.wake_today",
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
  vacation: { start: "2026-12-09", end: "2026-12-23" },
  ramp: { minutes: 8, lead: 0, hold: 40, steps: STEPS },
  presence: true,
  live: null,
};

export const SCENARIOS = {
  // A moved Friday, a skipped Saturday, Sunday off and a vacation that starts on Wednesday.
  week: {},
  plain: { exceptions: [], vacation: null, on: ALL_ON },
  ramping: { now: at(2026, 12, 3, 7, 19), live: { status: "ramping", start: at(2026, 12, 3, 7, 15), step: 3 } },
  holding: { now: at(2026, 12, 3, 7, 41), live: { status: "holding", start: at(2026, 12, 3, 7, 15), step: 5 } },
  snoozed: { now: at(2026, 12, 3, 7, 27), live: { status: "snoozed", start: at(2026, 12, 3, 7, 15), until: at(2026, 12, 3, 7, 36) } },
  vacation: { now: at(2026, 12, 7, 20, 30), exceptions: [] },
  away: { now: at(2026, 12, 10, 9, 0), exceptions: [] },
  off: { enabled: false, exceptions: [], vacation: null },
  nobody: { presence: false, exceptions: [], vacation: null },
  // A half hour of sunrise that is done at the wake time, and a light that stays on.
  sunrise: {
    exceptions: [{ date: "2026-12-05", time: "08:00" }],
    vacation: null,
    times: { ...WORK_WEEK, saturday: "09:00:00", sunday: "09:00:00" },
    on: { ...ALL_ON, saturday: false },
    ramp: { minutes: 30, lead: 30, hold: 0, steps: [
      { brightness: 1, kelvin: 2000 }, { brightness: 10, kelvin: 2200 }, { brightness: 35, kelvin: 2700 },
      { brightness: 70, kelvin: 3400 }, { brightness: 100, kelvin: 4200 },
    ] },
  },
};

/**
 * A Home Assistant with one alarm in it. `hass()` gives the object a card receives; a service
 * call changes the alarm and tells every listener, the way a state change reaches a card.
 * `registry: false` leaves the entity registry empty, `bare: true` leaves out every
 * attribute the card can do without.
 */
export function makeWorld({ scenario = "week", language = "en-GB", timeFormat = "language", dark = false, registry = true, bare = false } = {}) {
  const store = structuredClone({ ...BASE, ...SCENARIOS[scenario] });
  const calls = [];
  const listeners = [];

  const wakeOn = (date) => {
    const weekday = DAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
    if (store.vacation && date >= store.vacation.start && date <= store.vacation.end) return null;
    const exception = store.exceptions.find((item) => item.date === date);
    if (exception?.skip) return null;
    if (exception?.time) return minutesOf(exception.time);
    if (!store.on[weekday]) return null;
    return Math.min(Math.max(minutesOf(store.times[weekday]) + (exception?.shift_minutes ?? 0), 0), 1439);
  };
  const midnight = (date) => Date.parse(`${date}T00:00:00Z`) - OFFSET;
  const nextWake = () => {
    if (!store.enabled) return null;
    for (let day = 0; day < 60; day += 1) {
      const date = dateOf(store.now + day * DAY);
      const minutes = wakeOn(date);
      if (minutes === null) continue;
      const wake = midnight(date) + minutes * MIN;
      if (wake - store.ramp.lead * MIN > store.now) return wake;
    }
    return null;
  };

  const states = () => {
    const stamp = new Date(store.now - 5 * MIN).toISOString();
    const state = (id, value, attributes = {}) => ({ entity_id: id, state: String(value), attributes, last_updated: stamp });
    const today = dateOf(store.now);
    const next = nextWake();
    const todayWake = store.enabled ? wakeOn(today) : null;
    const inVacation = store.vacation && today >= store.vacation.start && today <= store.vacation.end;
    const status = store.live?.status ?? (!store.enabled ? "off" : inVacation ? "vacation" : "scheduled");
    const live = store.live ? {
      ramp_start: iso(store.live.start),
      ramp_end: iso(store.live.start + store.ramp.minutes * MIN),
      ends_at: store.live.status === "snoozed" ? iso(store.live.until)
        : store.ramp.hold > 0 ? iso(store.live.start + (store.ramp.minutes + store.ramp.hold) * MIN) : null,
      step: store.live.step ?? null,
      step_count: store.ramp.steps.length,
    } : {};
    const out = {
      [IDS.main]: state(IDS.main, store.enabled ? "on" : "off", { friendly_name: "Wake" }),
      [IDS.status]: state(IDS.status, status, bare ? {} : { device_class: "enum", options: ["off", "scheduled", "ramping", "snoozed", "holding", "vacation"], ...live }),
      [IDS.next]: state(IDS.next, next === null ? "unknown" : new Date(next).toISOString(), bare ? { device_class: "timestamp" } : {
        device_class: "timestamp",
        ramp_start: next === null ? null : iso(next - store.ramp.lead * MIN),
        reason: store.exceptions.some((item) => next !== null && item.date === dateOf(next)) ? "shifted" : "schedule",
        presence_ok: store.presence,
        ramp_minutes: store.ramp.minutes,
        ramp_lead_minutes: store.ramp.lead,
        hold_minutes: store.ramp.hold,
        ramp_steps: store.ramp.steps,
        exceptions: store.exceptions,
        vacation: store.vacation,
      }),
      [IDS.today]: state(IDS.today, todayWake === null ? "unknown" : new Date(midnight(today) + todayWake * MIN).toISOString(), { device_class: "timestamp" }),
    };
    for (const day of DAYS) {
      out[IDS.time(day)] = state(IDS.time(day), store.times[day]);
      out[IDS.day(day)] = state(IDS.day(day), store.on[day] ? "on" : "off");
    }
    return out;
  };

  const entities = () => {
    if (!registry) return {};
    const entry = (id, key) => [id, { entity_id: id, device_id: DEVICE, platform: DOMAIN, translation_key: key }];
    return Object.fromEntries([
      entry(IDS.main, "alarm"), entry(IDS.status, "status"), entry(IDS.next, "next"), entry(IDS.today, "today"),
      ...DAYS.flatMap((day) => [entry(IDS.time(day), day), entry(IDS.day(day), day)]),
      // Another device's entity that ends the same way, which the card must leave alone.
      ["sensor.printer_status", { entity_id: "sensor.printer_status", device_id: "printer", platform: "ipp", translation_key: "status" }],
    ]);
  };

  const dayOfSwitch = (id) => DAYS.find((day) => IDS.day(day) === id);
  const apply = (domain, service, data) => {
    if (domain === "switch") {
      const on = service === "turn_on";
      if (data.entity_id === IDS.main) store.enabled = on;
      else if (dayOfSwitch(data.entity_id)) store.on[dayOfSwitch(data.entity_id)] = on;
    } else if (domain === "time" && service === "set_value") {
      const day = DAYS.find((name) => IDS.time(name) === data.entity_id);
      if (day) store.times[day] = data.time;
    } else if (domain === DOMAIN) {
      const others = store.exceptions.filter((item) => item.date !== data.date);
      if (service === "set_exception") {
        const { date, skip, time, shift_minutes: shift } = data;
        store.exceptions = [...others, skip ? { date, skip: true } : time ? { date, time } : { date, shift_minutes: shift }];
      } else if (service === "clear_exception") store.exceptions = others;
      else if (service === "set_vacation") store.vacation = { start: data.start, end: data.end };
      else if (service === "clear_vacation") store.vacation = null;
      else if (service === "start") store.live = { status: "ramping", start: store.now, step: 1 };
      else if (service === "stop") store.live = null;
      else if (service === "snooze") store.live = { ...store.live, status: "snoozed", until: store.now + 9 * MIN };
    }
  };

  const world = {
    store,
    calls,
    get now() { return store.now; },
    listen(listener) { listeners.push(listener); },
    hass() {
      return {
        states: states(),
        entities: entities(),
        devices: { [DEVICE]: { id: DEVICE, name: "Wake" } },
        language,
        locale: { language, time_format: timeFormat, time_zone: "server" },
        config: { time_zone: TIME_ZONE },
        themes: { darkMode: dark },
        calls,
        async callService(domain, service, data) {
          calls.push({ domain, service, data });
          apply(domain, service, data ?? {});
          for (const listener of listeners) listener();
        },
      };
    },
  };
  return world;
}
