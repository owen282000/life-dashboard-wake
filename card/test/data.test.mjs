import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  DAYS,
  DEFAULT_RAMP,
  DISPLAYS,
  DOMAIN,
  SKIP_REASONS,
  alarmCount,
  capitalize,
  hsRgb,
  quickAction,
  SHIFTS,
  VERSION,
  addDays,
  axisFor,
  axisTicks,
  clockMinutes,
  clockText,
  dateValue,
  dayKey,
  daysBetween,
  entityList,
  exceptionRequest,
  formatClock,
  formatDay,
  formatDuration,
  formatMinutes,
  formatShift,
  formatWhen,
  guessConfig,
  holdGradient,
  kelvinRgb,
  localeSettings,
  missingStrings,
  parseClock,
  rampGradient,
  readExceptions,
  readModel,
  readRamp,
  readVacations,
  readConfig,
  readSchedule,
  timeRequest,
  maxOffset,
  formatList,
  entityName,
  alarmName,
  REACH,
  resolveEntities,
  stepColor,
  toInstant,
  translate,
  weekPlan,
  weekdayIndex,
  DEFAULT_SETTINGS,
  INTEGRATION_PATH,
  LIMITS,
  PRESETS,
  RAMP_PRESETS,
  SETTING_KEYS,
  applySetting,
  customOf,
  evenSteps,
  presetOf,
  rampOf,
  readSettings,
  settingsChanges,
  withPreset,
  ENTITY_FILTERS,
  GROUPS,
  GROUP_TITLES,
  entityChoices,
  entityFits,
  notifyChoices,
  settingsSummary,
  slugOf,
} from "../../custom_components/life_dashboard_wake/www/life-dashboard-wake-card.js";
import { DEVICE, IDS, NOW, TIME_ZONE, at, makeWorld } from "./fixtures.mjs";
import { DOMAIN as FIXTURE_DOMAIN } from "./fixtures.mjs";

const CARD = new URL("../../custom_components/life_dashboard_wake/www/life-dashboard-wake-card.js", import.meta.url);
const MIN = 60000;
const TZ = "Europe/Amsterdam";
const week = (days) => Object.fromEntries(DAYS.map((day) => [day, { time: 7 * 60 + 15, on: true, ...days?.[day] }]));
const model = (options, now, view) => {
  const world = makeWorld(options);
  const hass = world.hass();
  return readModel(hass, resolveEntities(hass, { device_id: DEVICE }), now ?? world.now, view);
};
/** What the stand-in integration answers to get_schedule, read the way the card reads it. */
const scheduleOf = async (options, days = 31) => {
  const world = makeWorld(options);
  const answer = await world.hass().callService(FIXTURE_DOMAIN, "get_schedule", { device_id: DEVICE, days }, undefined, false, true);
  return readSchedule(answer.response, TIME_ZONE);
};

test("toInstant reads ISO strings, epoch seconds and epoch milliseconds", () => {
  assert.equal(toInstant("2026-12-04T07:15:00+01:00"), Date.UTC(2026, 11, 4, 6, 15));
  assert.equal(toInstant(1796364900), 1796364900000);
  assert.equal(toInstant(1796364900000), 1796364900000);
  assert.equal(toInstant("unknown"), null);
  assert.equal(toInstant(""), null);
  assert.equal(toInstant(undefined), null);
  assert.equal(toInstant(Number.NaN), null);
});

test("the clock and the date follow the time zone of the house", () => {
  assert.equal(clockMinutes(Date.UTC(2026, 11, 3, 5, 10), TZ), 6 * 60 + 10);
  assert.equal(dayKey(Date.UTC(2026, 11, 3, 23, 30), TZ), "2026-12-04");
  assert.equal(dayKey(Date.UTC(2026, 11, 3, 22, 30), TZ), "2026-12-03");
  assert.equal(dayKey(Date.UTC(2026, 11, 3, 23, 30), "America/New_York"), "2026-12-03");
});

test("date keys add up across months, years and leap days", () => {
  assert.equal(addDays("2026-12-03", 1), "2026-12-04");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(daysBetween("2026-12-03", "2026-12-24"), 21);
  assert.equal(daysBetween("2026-12-03", "2026-12-03"), 0);
  assert.equal(weekdayIndex("2026-12-03"), 3);
  assert.equal(weekdayIndex("2026-12-06"), 6);
  assert.equal(weekdayIndex("2026-12-07"), 0);
  assert.equal(dateValue("2026-02-30"), null);
  assert.equal(dateValue("tomorrow"), null);
  assert.equal(dateValue(20261203), null);
});

test("clock texts go to minutes and back", () => {
  assert.equal(parseClock("07:15:00"), 435);
  assert.equal(parseClock("07:15"), 435);
  assert.equal(parseClock("7:05"), 425);
  assert.equal(parseClock("00:00:00"), 0);
  assert.equal(parseClock("23:59:59.5"), 1439);
  assert.equal(parseClock("24:00"), null);
  assert.equal(parseClock("07:60"), null);
  assert.equal(parseClock("unknown"), null);
  assert.equal(parseClock(null), null);
  assert.equal(clockText(435), "07:15:00");
  assert.equal(clockText(435, false), "07:15");
  assert.equal(clockText(0), "00:00:00");
  assert.equal(clockText(-60), "23:00:00");
  assert.equal(clockText(1500), "01:00:00");
});

test("exceptions are read by date, and what is not one is left out", () => {
  const map = readExceptions([
    { date: "2026-12-04", shift_minutes: -120 },
    { date: "2026-12-05", skip: true },
    { date: "2026-12-06", time: "05:15" },
    { date: "2026-12-07", time: "06:00:00", shift_minutes: 30, skip: false },
    { date: "2026-12-08", skip: true, shift_minutes: 30 },
    { date: "2026-12-09" },
    { date: "soon", skip: true },
    { date: "2026-12-10", shift_minutes: "x" },
    null,
    "2026-12-11",
  ]);
  assert.deepEqual([...map.keys()], ["2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08"]);
  assert.deepEqual(map.get("2026-12-04"), { skip: false, time: null, shift: -120, effective: null });
  assert.deepEqual(map.get("2026-12-05"), { skip: true, time: null, shift: null, effective: null });
  assert.deepEqual(map.get("2026-12-06"), { skip: false, time: 315, shift: null, effective: null });
  assert.deepEqual(map.get("2026-12-07"), { skip: false, time: 360, shift: null, effective: null });
  assert.equal(map.get("2026-12-08").skip, true);
  assert.equal(readExceptions(undefined).size, 0);
  assert.equal(readExceptions({ date: "2026-12-04" }).size, 0);
});

test("vacations are a list of periods with two dates in order", () => {
  assert.deepEqual(readVacations([{ start: "2026-12-24", end: "2027-01-03" }, { start: "2026-12-09", end: "2026-12-09" }]),
    [{ start: "2026-12-09", end: "2026-12-09" }, { start: "2026-12-24", end: "2027-01-03" }]);
  assert.deepEqual(readVacations([{ start: "2026-12-23", end: "2026-12-09" }, { start: "2026-12-09" }, null, "x"]), []);
  assert.deepEqual(readVacations(null), []);
  assert.deepEqual(readVacations({ start: "2026-12-09", end: "2026-12-23" }), [], "the single vacation of 0.1.0 is gone");
});

test("overlapping vacations become one, touching ones stay apart so each can go", () => {
  assert.deepEqual(readVacations([{ start: "2026-12-09", end: "2026-12-15" }, { start: "2026-12-12", end: "2026-12-20" }]),
    [{ start: "2026-12-09", end: "2026-12-20" }]);
  assert.deepEqual(readVacations([{ start: "2026-12-09", end: "2026-12-11" }, { start: "2026-12-12", end: "2026-12-13" }]).length, 2);
});

test("the ramp falls back to the eight minutes of the package when nothing is told", () => {
  assert.deepEqual(readRamp({}), { minutes: 8, lead: 0, hold: 40, steps: DEFAULT_RAMP.steps.map((step) => ({ ...step })) });
  assert.equal(readRamp(undefined).steps.length, 5);
});

test("the ramp reads its length, its steps, the hold and when it begins", () => {
  const ramp = readRamp({
    ramp_minutes: 30, hold_minutes: 0, ramp_lead_minutes: 30,
    ramp_steps: [{ brightness: 1, kelvin: 2000 }, { brightness: 250, kelvin: 4000 }, { kelvin: 3000 }, { brightness: 40 }, "x"],
  });
  assert.equal(ramp.minutes, 30);
  assert.equal(ramp.lead, 30);
  assert.equal(ramp.hold, 0);
  assert.deepEqual(ramp.steps, [{ brightness: 1, kelvin: 2000 }, { brightness: 100, kelvin: 4000 }, { brightness: 40, kelvin: null }]);
});

test("without a lead the ramp start against the next wake moment tells it", () => {
  const next = at(2026, 12, 4, 7, 15);
  assert.equal(readRamp({ ramp_minutes: 20, ramp_start: new Date(next - 20 * MIN).toISOString() }, next).lead, 20);
  assert.equal(readRamp({ ramp_minutes: 20, ramp_start: new Date(next).toISOString() }, next).lead, 0);
  assert.equal(readRamp({ ramp_minutes: 20, ramp_start: new Date(next - 90 * MIN).toISOString() }, next).lead, 20);
  assert.equal(readRamp({ ramp_minutes: 20, ramp_lead_minutes: 5, ramp_start: new Date(next - 20 * MIN).toISOString() }, next).lead, 5);
  assert.equal(readRamp({ ramp_minutes: 20 }, null).lead, 0);
});

test("kelvin becomes a color that warms as it drops", () => {
  const warm = kelvinRgb(2200);
  const neutral = kelvinRgb(4000);
  const day = kelvinRgb(6600);
  assert.equal(warm[0], 255);
  assert.ok(warm[1] > 130 && warm[1] < 160, String(warm));
  assert.ok(warm[2] < 60, String(warm));
  assert.ok(neutral[2] > warm[2] + 80 && neutral[1] > warm[1], String(neutral));
  assert.ok(day.every((channel) => channel > 240), String(day));
  assert.deepEqual(kelvinRgb("x"), kelvinRgb(2700));
  assert.deepEqual(kelvinRgb(100), kelvinRgb(1000));
  for (const kelvin of [1000, 1900, 2200, 3000, 6600, 6700, 12000, 40000]) {
    assert.ok(kelvinRgb(kelvin).every((channel) => Number.isInteger(channel) && channel >= 0 && channel <= 255), String(kelvin));
  }
});

test("a brighter step is lighter and less see-through", () => {
  const parse = (text) => /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(text).slice(1).map(Number);
  const dim = parse(stepColor({ brightness: 5, kelvin: 2200 }));
  const bright = parse(stepColor({ brightness: 70, kelvin: 3000 }));
  assert.ok(bright[1] > dim[1] && bright[2] > dim[2], `${dim} ${bright}`);
  assert.ok(bright[3] > dim[3] && dim[3] >= 0.4 && bright[3] <= 1, `${dim[3]} ${bright[3]}`);
  assert.equal(parse(stepColor({ brightness: 100, kelvin: 3000 }))[3], 1);
  assert.ok(parse(stepColor({ brightness: 70, kelvin: 3000 }, 0.5))[3] < bright[3]);
  assert.match(stepColor({}), /^rgb\(/);
});

test("on a light card a dim step is deeper instead of see-through", () => {
  const parse = (text) => /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(text).slice(1).map(Number);
  const dim = parse(stepColor({ brightness: 5, kelvin: 2200 }, 1, false));
  const bright = parse(stepColor({ brightness: 70, kelvin: 3000 }, 1, false));
  const full = parse(stepColor({ brightness: 100, kelvin: 3000 }, 1, false));
  assert.equal(dim[3], 1);
  assert.equal(bright[3], 1);
  assert.ok(dim[0] < bright[0] && dim[1] < bright[1] && dim[2] < bright[2], `${dim} ${bright}`);
  assert.deepEqual(full.slice(0, 3), parse(stepColor({ brightness: 100, kelvin: 3000 })).slice(0, 3));
  assert.notEqual(rampGradient(DEFAULT_RAMP.steps, false), rampGradient(DEFAULT_RAMP.steps, true));
  assert.match(holdGradient(DEFAULT_RAMP.steps, false), /\/ 0\.22\)\)$/);
});

test("the gradient has a stop for every step, from the first to the last", () => {
  const gradient = rampGradient(DEFAULT_RAMP.steps);
  assert.match(gradient, /^linear-gradient\(90deg, rgb\(/);
  assert.equal(gradient.match(/rgb\(/g).length, 5);
  assert.match(gradient, / 0%, /);
  assert.match(gradient, / 25%, /);
  assert.match(gradient, / 100%\)$/);
  assert.equal(rampGradient([{ brightness: 50, kelvin: 2700 }]), stepColor({ brightness: 50, kelvin: 2700 }));
  assert.equal(rampGradient([]), gradient);
  assert.match(holdGradient(DEFAULT_RAMP.steps), /^linear-gradient\(90deg, rgb\(.+\), rgb\(.+\) 45%, rgb\(.+\)\)$/);
});

test("the week starts today and gives every date its weekday", () => {
  const rows = weekPlan({ today: "2026-12-03", days: week() });
  assert.equal(rows.length, 7);
  assert.deepEqual(rows.map((row) => row.date), ["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"]);
  assert.deepEqual(rows.map((row) => row.weekday), ["thursday", "friday", "saturday", "sunday", "monday", "tuesday", "wednesday"]);
  assert.deepEqual(rows.map((row) => row.today), [true, false, false, false, false, false, false]);
  assert.ok(rows.every((row) => row.kind === "on" && row.wake === 435 && row.shift === null));
});

test("a day that is off, or has no time, has no alarm", () => {
  const rows = weekPlan({ today: "2026-12-03", days: week({ saturday: { on: false }, sunday: { time: null } }) });
  assert.equal(rows[2].kind, "off");
  assert.equal(rows[2].base, 435);
  assert.equal(rows[2].dayOn, false);
  assert.equal(rows[3].kind, "off");
  assert.equal(rows[3].start, null);
  assert.equal(weekPlan({ today: "2026-12-03" }).every((row) => row.kind === "off"), true);
});

test("midnight is a time like any other", () => {
  const rows = weekPlan({ today: "2026-12-03", days: week({ thursday: { time: 0 } }) });
  assert.equal(rows[0].kind, "on");
  assert.equal(rows[0].wake, 0);
});

test("an exception moves, replaces or skips one date and leaves the next week alone", () => {
  const exceptions = readExceptions([
    { date: "2026-12-04", shift_minutes: -120 },
    { date: "2026-12-05", skip: true },
    { date: "2026-12-07", time: "06:00" },
    { date: "2026-12-08", time: "07:15" },
  ]);
  const rows = weekPlan({ today: "2026-12-03", days: week(), exceptions });
  assert.deepEqual([rows[1].kind, rows[1].wake, rows[1].shift, rows[1].base], ["on", 315, -120, 435]);
  assert.deepEqual([rows[2].kind, rows[2].wake, rows[2].shift], ["skipped", null, null]);
  assert.deepEqual([rows[4].kind, rows[4].wake, rows[4].shift, rows[4].once], ["on", 360, -75, false]);
  assert.deepEqual([rows[5].kind, rows[5].wake, rows[5].shift], ["on", 435, null]);
  const later = weekPlan({ today: "2026-12-10", days: week(), exceptions });
  assert.ok(later.every((row) => row.kind === "on" && row.shift === null));
});

test("on a day that is off a one-off time rings, a shift and a skip do not", () => {
  const days = week({ friday: { on: false }, saturday: { on: false }, sunday: { on: false } });
  const exceptions = readExceptions([
    { date: "2026-12-04", time: "08:00" },
    { date: "2026-12-05", shift_minutes: 30 },
    { date: "2026-12-06", skip: true },
  ]);
  const rows = weekPlan({ today: "2026-12-03", days, exceptions });
  assert.deepEqual([rows[1].kind, rows[1].wake, rows[1].shift, rows[1].once], ["on", 480, null, true]);
  assert.equal(rows[2].kind, "off");
  assert.equal(rows[3].kind, "off");
});

test("a vacation covers its dates, both ends included, whatever else is set", () => {
  const exceptions = readExceptions([{ date: "2026-12-05", time: "06:00" }]);
  const rows = weekPlan({ today: "2026-12-03", days: week(), exceptions, vacations: [{ start: "2026-12-05", end: "2026-12-07" }] });
  assert.deepEqual(rows.map((row) => row.kind), ["on", "on", "vacation", "vacation", "vacation", "on", "on"]);
  assert.equal(rows[2].wake, null);
  assert.equal(rows[2].start, null);
});

test("the light sits at the wake time, or ends there when the ramp leads", () => {
  const [row] = weekPlan({ today: "2026-12-03", days: week() });
  assert.deepEqual([row.start, row.rampEnd, row.end], [435, 443, 483]);
  const [early] = weekPlan({ today: "2026-12-03", days: week(), ramp: { minutes: 30, lead: 30, hold: 0, steps: [] } });
  assert.deepEqual([early.start, early.rampEnd], [405, 435]);
  assert.ok(early.end > early.rampEnd, "a light that stays on still has a tail to draw");
  const skipped = weekPlan({ today: "2026-12-03", days: week(), exceptions: readExceptions([{ date: "2026-12-03", skip: true }]) })[0];
  assert.deepEqual([skipped.start, skipped.end], [435, 483], "a skipped day keeps the place it would have had");
});

test("today is past once its light has gone off, and no other day is", () => {
  const past = (nowMinutes) => weekPlan({ today: "2026-12-03", nowMinutes, days: week() }).map((row) => row.past);
  assert.deepEqual(past(370), [false, false, false, false, false, false, false]);
  assert.equal(past(440)[0], false);
  assert.equal(past(483)[0], true);
  assert.equal(past(1300)[0], true);
  assert.equal(past(1300)[1], false);
});

test("the axis fits the mornings it shows, on half hours, and never less than three hours", () => {
  const rows = weekPlan({ today: "2026-12-03", days: week({ saturday: { time: 540 }, sunday: { time: 570 } }) });
  assert.deepEqual(axisFor(rows), { from: 420, to: 660 });
  assert.deepEqual(axisFor(weekPlan({ today: "2026-12-03", days: week() })), { from: 420, to: 600 });
  assert.deepEqual(axisFor(weekPlan({ today: "2026-12-03" })), { from: 360, to: 600 });
  const early = axisFor(weekPlan({ today: "2026-12-03", days: week({ thursday: { time: 5 } }) }));
  assert.equal(early.from, 0);
  const late = axisFor(weekPlan({ today: "2026-12-03", days: Object.fromEntries(DAYS.map((day) => [day, { time: 1430, on: true }])) }));
  assert.deepEqual(late, { from: 1260, to: 1440 });
});

test("ticks land on whole hours inside the axis", () => {
  assert.deepEqual(axisTicks({ from: 420, to: 630 }), [420, 480, 540, 600]);
  assert.deepEqual(axisTicks({ from: 300, to: 630 }), [360, 480, 600]);
  assert.deepEqual(axisTicks({ from: 0, to: 1440 }), [0, 240, 480, 720, 960, 1200, 1440]);
});

test("a shift adds to what the date already has, and zero clears it", () => {
  const plan = (exceptions) => weekPlan({ today: "2026-12-03", days: week(), exceptions: readExceptions(exceptions) })[1];
  const plain = plan([]);
  assert.deepEqual(exceptionRequest(plain, { shift: -60 }), { service: "set_exception", data: { date: "2026-12-04", shift_minutes: -60 } });
  const moved = plan([{ date: "2026-12-04", shift_minutes: -60 }]);
  assert.deepEqual(exceptionRequest(moved, { shift: -60 }).data, { date: "2026-12-04", shift_minutes: -120 });
  assert.deepEqual(exceptionRequest(moved, { shift: 60 }), { service: "clear_exception", data: { date: "2026-12-04" } });
  const timed = plan([{ date: "2026-12-04", time: "06:00" }]);
  assert.deepEqual(exceptionRequest(timed, { shift: 30 }).data, { date: "2026-12-04", shift_minutes: -45 });
  const skipped = plan([{ date: "2026-12-04", skip: true }]);
  assert.deepEqual(exceptionRequest(skipped, { shift: 30 }).data, { date: "2026-12-04", shift_minutes: 30 });
});

test("a shift never leaves the day", () => {
  const early = weekPlan({ today: "2026-12-03", days: week({ friday: { time: 20 } }) })[1];
  assert.deepEqual(exceptionRequest(early, { shift: -60 }).data, { date: "2026-12-04", shift_minutes: -20 });
  const late = weekPlan({ today: "2026-12-03", days: week({ friday: { time: 1420 } }) })[1];
  assert.deepEqual(exceptionRequest(late, { shift: 60 }).data, { date: "2026-12-04", shift_minutes: 19 });
});

test("skip turns on and off, and reset always clears", () => {
  const plan = (exceptions) => weekPlan({ today: "2026-12-03", days: week(), exceptions: readExceptions(exceptions) })[1];
  assert.deepEqual(exceptionRequest(plan([]), { skip: true }), { service: "set_exception", data: { date: "2026-12-04", skip: true } });
  assert.deepEqual(exceptionRequest(plan([{ date: "2026-12-04", skip: true }]), { skip: true }), { service: "clear_exception", data: { date: "2026-12-04" } });
  assert.deepEqual(exceptionRequest(plan([{ date: "2026-12-04", shift_minutes: 30 }]), { reset: true }), { service: "clear_exception", data: { date: "2026-12-04" } });
});

test("a one-off time on a day that is off moves as a time", () => {
  const days = week({ friday: { on: false } });
  const row = weekPlan({ today: "2026-12-03", days, exceptions: readExceptions([{ date: "2026-12-04", time: "08:00" }]) })[1];
  assert.deepEqual(exceptionRequest(row, { shift: -30 }), { service: "set_exception", data: { date: "2026-12-04", time: "07:30:00" } });
  const off = weekPlan({ today: "2026-12-03", days })[1];
  assert.equal(exceptionRequest(off, { shift: -30 }), null);
});

test("the shifts on offer are whole and come in pairs", () => {
  assert.deepEqual(SHIFTS, [-60, -30, 30, 60]);
});

test("the entities of an alarm are found through its device and their translation keys", () => {
  const hass = makeWorld().hass();
  const ids = resolveEntities(hass, { device_id: DEVICE });
  assert.equal(ids.deviceId, DEVICE);
  assert.equal(ids.main, IDS.main);
  assert.equal(ids.status, IDS.status);
  assert.equal(ids.next, IDS.next);
  assert.equal(ids.today, IDS.today);
  for (const day of DAYS) assert.deepEqual(ids.days[day], { time: IDS.time(day), switch: IDS.day(day) });
  assert.equal(entityList(ids).length, 18);
  assert.ok(!entityList(ids).includes("sensor.printer_status"));
});

test("entity ids in another language are found by translation key", () => {
  const dutch = ["maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"];
  const entry = (id, key) => [id, { entity_id: id, device_id: "d1", platform: DOMAIN, translation_key: key }];
  const hass = { entities: Object.fromEntries([
    entry("switch.wekker", "alarm"), entry("sensor.wekker_toestand", "status"), entry("sensor.wekker_volgende", "next"),
    entry("sensor.wekker_vandaag", "today"),
    ...DAYS.flatMap((day, index) => [entry(`time.wekker_${dutch[index]}`, day), entry(`switch.wekker_${dutch[index]}`, day)]),
  ]) };
  const ids = resolveEntities(hass, { device_id: "d1" });
  assert.equal(ids.main, "switch.wekker");
  assert.equal(ids.status, "sensor.wekker_toestand");
  assert.equal(ids.next, "sensor.wekker_volgende");
  assert.deepEqual(ids.days.friday, { time: "time.wekker_vrijdag", switch: "switch.wekker_vrijdag" });
});

test("the status sensor leads to the same alarm, with and without the registry", () => {
  const hass = makeWorld().hass();
  assert.deepEqual(resolveEntities(hass, { entity: IDS.status }), resolveEntities(hass, { device_id: DEVICE }));
  const bare = resolveEntities(makeWorld({ registry: false }).hass(), { entity: "sensor.wake_status" });
  assert.equal(bare.deviceId, null);
  assert.equal(bare.main, "switch.wake");
  assert.equal(bare.next, "sensor.wake_next");
  assert.deepEqual(bare.days.sunday, { time: "time.wake_sunday", switch: "switch.wake_sunday" });
  assert.equal(resolveEntities(hass, {}), null);
  assert.equal(resolveEntities(hass, { entity: "sensor.something_else" }), null);
  assert.equal(readModel(hass, resolveEntities(hass, { device_id: "gone" })), null);
});

test("the first guess is the first alarm in Home Assistant", () => {
  assert.deepEqual(guessConfig(makeWorld().hass()), { device_id: DEVICE });
  assert.deepEqual(guessConfig(makeWorld({ registry: false }).hass()), { entity: IDS.status });
  assert.deepEqual(guessConfig({ states: { "sensor.printer_status": { state: "idle" } } }), {});
  assert.deepEqual(guessConfig(undefined), {});
});

test("the model of the sample week says what every day does", () => {
  const read = model();
  assert.equal(read.enabled, true);
  assert.equal(read.status, "scheduled");
  assert.equal(read.today, "2026-12-03");
  assert.equal(read.nowMinutes, 370);
  assert.deepEqual(read.target, { device_id: DEVICE });
  assert.deepEqual(read.rows.map((row) => row.kind), ["on", "on", "skipped", "off", "on", "on", "vacation"]);
  assert.deepEqual(read.rows.map((row) => row.wake), [435, 315, null, null, 435, 435, null]);
  assert.equal(read.rows[1].shift, -120);
  assert.deepEqual(read.vacations, [{ start: "2026-12-09", end: "2026-12-23" }]);
  assert.equal(read.vacation, null, "no vacation today");
  assert.equal(read.name, "Bedroom");
  assert.equal(read.dryRun, false);
  assert.equal(read.controlLights, true);
  assert.equal(read.unreachable, false);
  assert.deepEqual(read.unavailableLights, []);
  assert.equal(read.rows[1].exception.effective, 315, "the integration says where the moved Friday lands");
  assert.deepEqual(read.ramp, { minutes: 8, lead: 0, hold: 40, steps: DEFAULT_RAMP.steps.map((step) => ({ ...step })) });
  assert.equal(read.live, null);
  assert.equal(read.presenceOk, true);
});

test("the card's week agrees with the next wake moment the integration plans", () => {
  for (const scenario of ["week", "plain", "vacation", "away", "sunrise", "nobody"]) {
    const read = model({ scenario });
    const upcoming = read.rows.find((row) => row.kind === "on" && !(row.today && read.nowMinutes >= row.start));
    if (read.next === null || daysBetween(read.today, dayKey(read.next, TIME_ZONE)) > 6) {
      assert.equal(upcoming, undefined, scenario);
      continue;
    }
    assert.equal(upcoming.date, dayKey(read.next, TIME_ZONE), scenario);
    assert.equal(upcoming.wake, clockMinutes(read.next, TIME_ZONE), scenario);
    assert.equal(read.rampStart, read.next - read.ramp.lead * MIN, scenario);
  }
});

test("a running alarm tells its ramp, its step and when it ends", () => {
  const ramping = model({ scenario: "ramping" });
  assert.equal(ramping.status, "ramping");
  assert.deepEqual(ramping.live, {
    rampStart: at(2026, 12, 3, 7, 15), rampEnd: at(2026, 12, 3, 7, 23), endsAt: at(2026, 12, 3, 8, 3), step: 3, stepCount: 5,
  });
  const snoozed = model({ scenario: "snoozed" });
  assert.equal(snoozed.status, "snoozed");
  assert.equal(snoozed.live.endsAt, at(2026, 12, 3, 7, 36));
  assert.equal(model({ scenario: "holding" }).status, "holding");
});

test("without the attributes the card still has a week and a running alarm", () => {
  const read = model({ bare: true });
  assert.equal(read.rows.length, 7);
  assert.deepEqual(read.rows.map((row) => row.kind), ["on", "on", "on", "off", "on", "on", "on"]);
  assert.deepEqual(read.vacations, []);
  assert.equal(read.ramp.minutes, 8);
  assert.equal(read.rampStart, read.next);
  const live = model({ bare: true, scenario: "ramping" }).live;
  assert.deepEqual(live, { rampStart: null, rampEnd: null, endsAt: null, step: null, stepCount: 5 });
});

test("without the registry the services aim at the status sensor", () => {
  const hass = makeWorld({ registry: false }).hass();
  const read = readModel(hass, resolveEntities(hass, { entity: IDS.status }), NOW);
  assert.deepEqual(read.target, { entity_id: IDS.status });
  assert.equal(read.rows[0].wake, 435);
});

test("the main switch off leaves the week readable and the status off", () => {
  const read = model({ scenario: "off" });
  assert.equal(read.enabled, false);
  assert.equal(read.status, "off");
  assert.equal(read.next, null);
  assert.equal(read.rows[0].kind, "on");
});

test("a status the card does not know falls back on the main switch", () => {
  const world = makeWorld();
  const hass = world.hass();
  hass.states[IDS.status] = { ...hass.states[IDS.status], state: "starting" };
  assert.equal(readModel(hass, resolveEntities(hass, { device_id: DEVICE }), NOW).status, "scheduled");
  hass.states[IDS.main] = { ...hass.states[IDS.main], state: "off" };
  assert.equal(readModel(hass, resolveEntities(hass, { device_id: DEVICE }), NOW).status, "off");
});

test("an alarm that does not answer is unreachable, not off", () => {
  const read = (change) => {
    const hass = makeWorld().hass();
    change(hass.states);
    return readModel(hass, resolveEntities(hass, { device_id: DEVICE }), NOW);
  };
  for (const id of [IDS.main, IDS.status]) {
    for (const state of ["unavailable", "unknown"]) {
      const result = read((states) => { states[id] = { ...states[id], state, attributes: {} }; });
      assert.equal(result.unreachable, true, `${id} ${state}`);
      assert.equal(result.live, null);
    }
  }
  assert.equal(read((states) => { states[IDS.next] = { ...states[IDS.next], state: "unavailable", attributes: {} }; }).unreachable, true);
  // An unknown next alarm is only no alarm planned.
  assert.equal(read((states) => { states[IDS.next] = { ...states[IDS.next], state: "unknown" }; }).unreachable, false);
  const gone = read((states) => { states[IDS.main] = { ...states[IDS.main], state: "unavailable" }; });
  assert.equal(gone.mainKnown, false);
  assert.equal(model({ scenario: "unreachable" }).unreachable, true);
  assert.equal(model({ scenario: "unreachable" }).timesKnown, false, "the week is not there to show");
  assert.equal(model({ scenario: "halfway" }).timesKnown, true);
});

test("the week turns over at midnight in the house, not in the browser", () => {
  const before = model({ scenario: "plain" }, at(2026, 12, 3, 23, 59));
  const after = model({ scenario: "plain" }, at(2026, 12, 4, 0, 0));
  assert.equal(before.today, "2026-12-03");
  assert.equal(after.today, "2026-12-04");
  assert.equal(after.rows[0].weekday, "friday");
  assert.equal(after.nowMinutes, 0);
});

test("durations are short, and count days from a day on", () => {
  assert.equal(formatDuration(580, "en"), "9h 40m");
  assert.equal(formatDuration(60, "en"), "1h");
  assert.equal(formatDuration(8, "en"), "8m");
  assert.equal(formatDuration(0, "en"), "0m");
  assert.equal(formatDuration(1440 * 2 + 5 * 60 + 12, "en"), "2d 5h");
  assert.equal(formatDuration(1440, "en"), "1d");
  assert.equal(formatDuration(580, "nl"), "9 u 40 m");
  assert.equal(formatDuration(-1, "en"), "");
  assert.equal(formatDuration(65, "en", "long"), "1 hour, 5 minutes");
  assert.equal(formatDuration(30, "nl", "long"), "30 minuten");
  assert.equal(formatDuration(1440 * 2 + 300, "nl", "long"), "2 dagen en 5 uur");
  assert.equal(formatDuration(Number.NaN, "en"), "");
});

test("a shift carries its sign as a plain hyphen or plus", () => {
  assert.equal(formatShift(-120, "nl"), "-2 u");
  assert.equal(formatShift(30, "nl"), "+30 m");
  assert.equal(formatShift(-90, "en"), "-1h 30m");
  assert.equal(formatShift(60, "en"), "+1h");
});

test("the locale gives the language, the house clock and the hour cycle", () => {
  const hass = makeWorld({ language: "nl", timeFormat: "12" }).hass();
  assert.deepEqual(localeSettings(hass), { language: "nl", timeZone: TIME_ZONE, hour12: true });
  assert.equal(localeSettings(makeWorld({ language: "nl" }).hass()).hour12, false);
  assert.equal(localeSettings(makeWorld({ language: "en-US" }).hass()).hour12, true);
  assert.equal(localeSettings({ locale: { language: "en-US", time_format: "24", time_zone: "local" }, config: { time_zone: TZ } }).timeZone, TZ);
  assert.equal(localeSettings(undefined).language, "en");
});

test("times follow the hour cycle", () => {
  const twentyFour = { language: "en-GB", timeZone: TIME_ZONE, hour12: false };
  const twelve = { language: "en-US", timeZone: TIME_ZONE, hour12: true };
  assert.equal(formatMinutes(435, twentyFour), "07:15");
  assert.equal(formatMinutes(435, twelve).replace(/\s/g, " "), "7:15 AM");
  assert.equal(formatMinutes(480, twelve, true).replace(/\s/g, " "), "8 AM");
  assert.equal(formatMinutes(480, twentyFour, true), "08:00");
  assert.equal(formatMinutes(-60, twentyFour), "23:00");
  assert.equal(formatMinutes(0, twentyFour), "00:00");
  assert.equal(formatClock(at(2026, 12, 4, 7, 15), twentyFour), "07:15");
});

test("dates are written by the language", () => {
  assert.equal(formatDay("2026-12-04", "nl", "short"), "vr 4");
  assert.equal(formatDay("2026-12-04", "nl", "long"), "vrijdag 4 december");
  assert.equal(formatDay("2026-12-23", "nl", "date"), "23 december");
  assert.equal(formatDay("2026-12-23", "nl", "medium"), "23 dec");
  assert.equal(formatDay("2026-12-04", "nl", "weekday"), "vrijdag");
  assert.equal(formatDay("2026-12-04", "en-GB", "long"), "Friday 4 December");
  assert.equal(formatDay("nope", "en"), "");
});

test("the next alarm is today, tomorrow or a date", () => {
  assert.equal(formatWhen("2026-12-03", "2026-12-03", "nl"), "vandaag");
  assert.equal(formatWhen("2026-12-04", "2026-12-03", "nl"), "morgen, vrijdag 4 december");
  assert.equal(formatWhen("2026-12-07", "2026-12-03", "nl"), "maandag 7 december");
  assert.equal(formatWhen("2026-12-04", "2026-12-03", "en-GB"), "tomorrow, Friday 4 December");
});

test("every language has every string, with the same placeholders", () => {
  assert.deepEqual(missingStrings(), []);
  const source = readFileSync(CARD, "utf8");
  const languages = ["en", "nl", "de", "es", "fr", "it", "pt", "ja", "zh", "hi", "ar"];
  for (const language of languages) assert.match(source, new RegExp(`\\n  ${language}: \\{`), language);
  const keys = [...source.matchAll(/^    (\w+): "/gm)].map((match) => match[1]);
  const english = [...new Set(keys)];
  assert.equal(keys.length, english.length * languages.length);
  const holders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join();
  for (const language of languages) {
    for (const key of english) {
      assert.equal(holders(translate(language, key)), holders(translate("en", key)), `${language}.${key}`);
    }
  }
});

test("translate fills placeholders and falls back to English", () => {
  assert.equal(translate("nl", "stepOf", { n: 3, total: 5 }), "Stap 3 van 5");
  assert.equal(translate("nl-BE", "skipped"), "Overgeslagen");
  assert.equal(translate("sv", "skipped"), "Skipped");
  assert.equal(translate(undefined, "skipped"), "Skipped");
  assert.equal(translate("en", "nothing_like_this"), "nothing_like_this");
  assert.equal(translate("en", "statusSnoozed", {}), "Snoozed until ");
});

test("no title or label ends in a full stop, and sentences do", () => {
  for (const key of ["title", "statusOff", "statusRamping", "noAlarm", "pickTitle", "missingTitle", "edDevice", "vacationSet", "legendNow",
    "dryRun", "statusDry", "unreachable", "lightDown", "stop", "stopNote", "confirmStart", "nextAlarm", "skipAway", "prevWeek",
    "vacationNew", "edDays", "edSnoozeOnly", "edDisplay", "edSummary", "edTile", "edFullView", "edDisplayHelp", "again",
    "restore", "turnOn", "downShort", "downLine", "openSchedule", "lightIn", "offShort", "stopToday", "confirmStop",
    "skipBlocked", "skipLightOn", "tagBlocked", "setTitle", "setLights", "setLightsNone", "setBuild", "setGentle", "setCustom",
    "setTakes", "setEndState", "setSnooze", "setSaved", "setFailed", "setLoading", "edWake", "setGroupBuild", "setGroupWhen",
    "setGroupSources", "setGroupAfter", "setGroupSnooze", "setGroupNotify", "setTiming", "setTimingStart", "setTimingFinish",
    "setTransition", "setStopOnOff", "setSunrise", "setSelf", "setPresence", "setPresenceMode", "setPresenceAny", "setBlockers",
    "setLightOn", "setPhone", "setCalendar", "setKeyword", "setNone", "setAfterSnooze", "setSnoozeRamp", "setSnoozeRestore",
    "setNoPhones", "setTestSwitch", "setTestOn", "setTestOff", "setAlso", "setAlsoPath", "sumAlways", "sumPresentOne", "sumOffAfter"]) {
    assert.doesNotMatch(translate("en", key), /\.$/, key);
    assert.doesNotMatch(translate("nl", key), /\.$/, key);
  }
  for (const key of ["noAlarmBody", "offBody", "offWould", "away", "pickBody", "missingBody", "vacationNote", "unreachableBody", "mainDuringRun",
    "setAutoOffHelp", "setEndHelp", "setRunning", "setLoadFailed", "setAdminOnly", "edWakeNote", "edWakePick", "setTimingHelp",
    "setStopOnOffHelp", "setSunriseHelp", "setSelfHelp", "setPresenceHelp", "setBlockersHelp", "setLightOnHelp", "setPhoneHelp",
    "setCalendarHelp", "setKeywordHelp", "setNotifyHelp", "setTestHelp"]) {
    assert.match(translate("en", key), /\.$/, key);
    assert.match(translate("nl", key), /\.$/, key);
  }
});

test("the card holds no dash other than the hyphen", () => {
  // Figure dash, en dash, em dash, horizontal bar and the minus sign, by number so this file passes too.
  const dashes = [0x2012, 0x2013, 0x2014, 0x2015, 0x2212].map((code) => String.fromCodePoint(code));
  for (const file of [CARD, new URL("./fixtures.mjs", import.meta.url), new URL("./harness.html", import.meta.url),
    new URL("./render.mjs", import.meta.url), new URL(import.meta.url)]) {
    const text = readFileSync(file, "utf8");
    assert.deepEqual(dashes.filter((dash) => text.includes(dash)), [], String(file));
  }
});

test("the version in the card matches package.json", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(VERSION, pkg.version);
});

test("a one-off time moves within its own date, as the integration keeps it", () => {
  const days = week({ saturday: { on: false } });
  const early = weekPlan({ today: "2026-12-03", days, exceptions: readExceptions([{ date: "2026-12-05", time: "00:15" }]) })[2];
  assert.deepEqual(exceptionRequest(early, { shift: -30 }), { service: "set_exception", data: { date: "2026-12-05", time: "00:00:00" } });
  const late = weekPlan({ today: "2026-12-03", days, exceptions: readExceptions([{ date: "2026-12-05", time: "23:45" }]) })[2];
  assert.deepEqual(exceptionRequest(late, { shift: 30 }), { service: "set_exception", data: { date: "2026-12-05", time: "23:59:00" } });
});

test("a shift from the store that would leave the day stops at its edge, as the integration does", () => {
  const exceptions = readExceptions([
    { date: "2026-12-04", shift_minutes: -500 },
    { date: "2026-12-07", shift_minutes: 1439 },
  ]);
  const rows = weekPlan({ today: "2026-12-03", days: week({ friday: { time: 420 }, monday: { time: 420 } }), exceptions });
  assert.deepEqual([rows[1].kind, rows[1].wake, rows[1].shift], ["on", 0, -420]);
  assert.deepEqual([rows[4].kind, rows[4].wake, rows[4].shift], ["on", 1439, 1019]);
  // An hour later counts from where the alarm really is.
  assert.deepEqual(exceptionRequest(rows[1], { shift: 60 }).data, { date: "2026-12-04", shift_minutes: -360 });
});

test("the words the reviewers asked for", () => {
  assert.equal(translate("nl", "stop"), "Uitzetten");
  assert.equal(translate("de", "stop"), "Ausschalten");
  assert.equal(translate("nl", "stopNote"), "Licht uit voor vandaag");
  assert.equal(translate("nl", "dryRun"), "Proefstand");
  assert.equal(translate("nl", "statusDry"), "In de proefstand blijven de lampen uit");
  assert.equal(translate("nl", "unreachable"), "Wekker niet bereikbaar");
  assert.equal(translate("nl", "lightDown", { name: "Slaapkamerlamp links" }), "Slaapkamerlamp links reageert niet");
  assert.equal(translate("nl", "confirmStart"), "Tik nogmaals om te starten");
  assert.equal(translate("nl", "offBody"), "Er gaat niets af tot je hem aanzet.");
  assert.equal(translate("nl", "every", { weekday: "vrijdag" }), "Elke vrijdag");
  assert.equal(translate("nl", "nextAlarm"), "Volgende wekker");
  assert.equal(translate("nl", "skipAway"), "Overgeslagen, je was niet thuis");
  const source = readFileSync(CARD, "utf8");
  for (const word of ["naadloos", "seamless", "effortless", "moeiteloos"]) assert.ok(!source.toLowerCase().includes(word), word);
});

test("the configuration has defaults and says what is wrong", () => {
  const read = readConfig({ device_id: DEVICE });
  assert.equal(read.days, 7);
  assert.equal(read.controls, "full");
  assert.equal(read.display, "summary");
  assert.deepEqual(read.presets, []);
  assert.deepEqual(DISPLAYS, ["summary", "tile", "full"]);
  for (const display of DISPLAYS) assert.equal(readConfig({ display }).display, display);
  assert.equal(readConfig({ display: "" }).display, "summary");
  assert.throws(() => readConfig({ display: "big" }), /`display` must be summary, tile or full/);
  assert.equal(readConfig({ days: 14 }).days, 14);
  assert.equal(readConfig({ days: "14" }).days, 14, "the editor's select gives text");
  assert.throws(() => readConfig({ days: 10 }), /days/);
  assert.throws(() => readConfig({ controls: "none" }), /controls/);
  assert.doesNotThrow(() => readConfig({ compact: "yes" }), "compact of 0.2.0 is ignored, not an error");
  assert.equal("compact" in readConfig({ compact: true }), false);
  assert.throws(() => readConfig({ presets: "Early 05:45" }), /presets/);
  assert.throws(() => readConfig({ device_id: 5 }), /device_id/);
  assert.throws(() => readConfig(null));
  assert.equal(readConfig({ controls: "snooze_only", compact: true }).controls, "snooze_only");
});

test("presets need a name and a time, and half a preset is left out", () => {
  const read = readConfig({ presets: [
    { name: "Vroeg", time: "05:45" }, { name: " Laat ", time: "13:00:00" }, { name: "Nacht" }, { time: "21:15" },
    { name: "Fout", time: "25:00" }, null,
  ] });
  assert.deepEqual(read.presets, [{ name: "Vroeg", minutes: 345 }, { name: "Laat", minutes: 780 }]);
  const many = readConfig({ presets: Array.from({ length: 9 }, (_, index) => ({ name: `P${index}`, time: "06:00" })) });
  assert.equal(many.presets.length, 6);
});

test("paging goes per week, as far as get_schedule looks", () => {
  assert.equal(REACH, 31);
  assert.equal(maxOffset(7), 21);
  assert.equal(maxOffset(14), 14);
  const second = model({}, undefined, { count: 7, offset: 7 });
  assert.equal(second.rows[0].date, "2026-12-10");
  assert.equal(second.rows.every((row) => !row.today), true);
  assert.equal(second.offset, 7);
  assert.equal(model({}, undefined, { count: 7, offset: 100 }).offset, 21);
  assert.equal(model({}, undefined, { count: 7, offset: -7 }).offset, 0);
  assert.equal(model({}, undefined, { count: 7, offset: 9 }).offset, 7, "a page is a whole week");
  const fortnight = model({}, undefined, { count: 14 });
  assert.equal(fortnight.rows.length, 14);
  assert.equal(fortnight.rows[13].date, "2026-12-16");
  assert.equal(model({}, undefined, { count: 10 }).rows.length, 7);
});

test("get_schedule is read into a map of dates", () => {
  const map = readSchedule({ days: [
    { date: "2026-12-04", wake: "2026-12-04T06:50:00+01:00", source: "phone" },
    { date: "2026-12-09", wake: null, source: "calendar", skipped_reason: "calendar" },
    { date: "nope", wake: null },
    null,
  ] }, TIME_ZONE);
  assert.deepEqual([...map.keys()], ["2026-12-04", "2026-12-09"]);
  assert.deepEqual(map.get("2026-12-04"), { source: "phone", reason: null, wake: 410 });
  assert.deepEqual(map.get("2026-12-09"), { source: "calendar", reason: "calendar", wake: null });
  assert.equal(readSchedule(undefined, TIME_ZONE).size, 0);
});

test("the calendar and an empty house take a day out, the phone sets one", () => {
  const schedule = new Map([
    ["2026-12-03", { source: "away", reason: "away", wake: null }],
    ["2026-12-04", { source: "phone", reason: null, wake: 410 }],
    ["2026-12-05", { source: "schedule", reason: "calendar", wake: null }],
    ["2026-12-06", { source: "phone", reason: null, wake: 500 }],
    ["2026-12-07", { source: "calendar", reason: null, wake: null }],
  ]);
  const rows = weekPlan({ today: "2026-12-03", days: week({ sunday: { on: false } }), schedule,
    vacations: [{ start: "2026-12-08", end: "2026-12-08" }] });
  assert.deepEqual([rows[0].kind, rows[0].reason, rows[0].wake, rows[0].start], ["skipped", "away", null, 435]);
  assert.deepEqual([rows[1].kind, rows[1].wake, rows[1].phone, rows[1].shift], ["on", 410, true, null]);
  assert.deepEqual([rows[2].kind, rows[2].reason], ["skipped", "calendar"]);
  assert.deepEqual([rows[3].kind, rows[3].wake, rows[3].phone], ["on", 500, true], "the phone rings on a day that is off too");
  assert.deepEqual([rows[4].kind, rows[4].reason], ["skipped", "calendar"]);
  assert.equal(rows[5].kind, "vacation");
  assert.equal(exceptionRequest(rows[0], { skip: true }).service, "set_exception", "skip is the user's own, not the integration's");
});

test("the card's days agree with get_schedule of the stand-in integration", async () => {
  for (const scenario of ["week", "roster", "holidays", "sunrise"]) {
    const schedule = await scheduleOf({ scenario });
    const read = model({ scenario }, undefined, { count: 14, schedule });
    for (const row of read.rows) {
      const told = schedule.get(row.date);
      const rings = row.kind === "on";
      assert.equal(rings, told.wake !== null, `${scenario} ${row.date} ${row.kind} ${told.source}`);
      if (rings) assert.equal(row.wake, told.wake, `${scenario} ${row.date}`);
    }
  }
});

test("without get_schedule the sensors still tell today and the phone", () => {
  const read = model({ scenario: "roster" });
  assert.deepEqual([read.rows[0].kind, read.rows[0].reason], ["skipped", "away"]);
  assert.deepEqual([read.rows[1].kind, read.rows[1].wake, read.rows[1].phone], ["on", 410, true]);
  assert.equal(read.source, "phone");
  assert.equal(read.rows[6].kind, "on", "the calendar needs get_schedule");
});

test("a time for one date sets it, or takes it back to the schedule", () => {
  const plan = (exceptions, days = week()) => weekPlan({ today: "2026-12-03", days, exceptions: readExceptions(exceptions) })[1];
  assert.deepEqual(timeRequest(plan([]), 345), { service: "set_exception", data: { date: "2026-12-04", time: "05:45:00" } });
  assert.equal(timeRequest(plan([]), 435), null, "the time it already has");
  assert.deepEqual(timeRequest(plan([{ date: "2026-12-04", time: "05:45" }]), 435), { service: "clear_exception", data: { date: "2026-12-04" } });
  assert.deepEqual(timeRequest(plan([{ date: "2026-12-04", skip: true }]), 435), { service: "clear_exception", data: { date: "2026-12-04" } });
  assert.equal(timeRequest(plan([{ date: "2026-12-04", time: "05:45" }]), 345), null);
  const off = plan([], week({ friday: { on: false } }));
  assert.deepEqual(timeRequest(off, 435), { service: "set_exception", data: { date: "2026-12-04", time: "07:15:00" } }, "a one-off alarm on a day that is off");
  const calendar = weekPlan({ today: "2026-12-03", days: week(), schedule: new Map([["2026-12-04", { source: "calendar", reason: "calendar", wake: null }]]) })[1];
  assert.equal(timeRequest(calendar, 435).service, "set_exception", "an own time on a day the calendar took out");
  assert.equal(timeRequest(off, null), null);
  const vacation = weekPlan({ today: "2026-12-03", days: week(), vacations: [{ start: "2026-12-04", end: "2026-12-04" }] })[1];
  assert.equal(timeRequest(vacation, 300), null);
});

test("where the integration says a changed date lands goes first", () => {
  const exceptions = readExceptions([{ date: "2026-12-04", shift_minutes: -60, effective: "06:20" }]);
  const row = weekPlan({ today: "2026-12-03", days: week(), exceptions })[1];
  assert.deepEqual([row.wake, row.shift], [380, -55]);
});

test("test mode, lights of its own and lamps that do not answer are read", () => {
  assert.equal(model({ scenario: "dryrun" }).dryRun, true);
  const world = makeWorld();
  world.store.controlLights = false;
  const hass = world.hass();
  assert.equal(readModel(hass, resolveEntities(hass, { device_id: DEVICE }), NOW).controlLights, false);
  assert.deepEqual(model({ scenario: "lamps" }).unavailableLights, [
    { id: "light.bedside_left", name: "Bedside lamp left" }, { id: "light.ceiling", name: "Ceiling light" }]);
  assert.deepEqual(model({ scenario: "lamps", language: "nl" }).unavailableLights.map((light) => light.name), ["Slaapkamerlamp links", "Plafondlamp"]);
  assert.equal(entityName({ states: {} }, "light.bed_side"), "bed side");
  assert.equal(formatList(["A", "B", "C"], "nl"), "A, B en C");
});

test("the main switch is never the switch of skip_next, whatever the registry gives first", () => {
  const hass = makeWorld().hass();
  const ids = resolveEntities(hass, { device_id: DEVICE });
  assert.equal(ids.main, IDS.main);
  const entry = (id, key) => [id, { entity_id: id, device_id: "d1", platform: DOMAIN, translation_key: key }];
  const dutch = { entities: Object.fromEntries([entry("switch.wekker_volgende_overslaan", "skip_next"), entry("switch.wekker", "enabled"),
    entry("sensor.wekker_toestand", "status")]) };
  assert.equal(resolveEntities(dutch, { device_id: "d1" }).main, "switch.wekker");
  assert.equal(alarmCount(hass), 1);
  hass.entities["sensor.other_next"] = { entity_id: "sensor.other_next", device_id: "other", platform: DOMAIN, translation_key: "next" };
  assert.equal(alarmCount(hass), 2);
});

test("skipped_next is read while it lies ahead", () => {
  const read = model({ scenario: "skipnext" });
  assert.deepEqual(read.skippedNext, { date: "2026-12-04", wake: at(2026, 12, 4, 5, 15) });
  assert.equal(read.rows[1].kind, "skipped", "the week crosses the date out");
  assert.equal(read.nextDate, "2026-12-07", "the next wake-up is the one after");
  assert.equal(model().skippedNext, null);
  const world = makeWorld({ scenario: "skipnext" });
  const hass = world.hass();
  hass.states[IDS.next].attributes.skipped_next = { date: "2026-12-01", wake: null };
  assert.equal(readModel(hass, resolveEntities(hass, { device_id: DEVICE }), NOW).skippedNext, null, "a date gone by is not shown");
  hass.states[IDS.next].attributes.skipped_next = { date: "<b>", wake: "x" };
  assert.equal(readModel(hass, resolveEntities(hass, { device_id: DEVICE }), NOW).skippedNext, null);
});

test("the one button skips, brings back or turns on, and is not there when it should not be", () => {
  assert.deepEqual(quickAction(model()), { kind: "skip", date: "2026-12-03", wake: at(2026, 12, 3, 7, 15) });
  assert.deepEqual(quickAction(model({ scenario: "skipnext" })), { kind: "undo", date: "2026-12-04", wake: at(2026, 12, 4, 5, 15) });
  assert.deepEqual(quickAction(model({ scenario: "off" })), { kind: "on" });
  assert.equal(quickAction(model({ scenario: "away" })), null, "in a vacation");
  assert.equal(quickAction(model({ scenario: "ramping" })), null, "while the light comes on");
  assert.equal(quickAction(model({ scenario: "snoozed" })), null);
  assert.equal(quickAction(model(), { kid: true }), null, "in the child's card");
  assert.equal(quickAction(model({ scenario: "unreachable" })), null);
  // Today is past: the button is about tomorrow.
  const later = makeWorld();
  later.store.now = at(2026, 12, 3, 9, 0);
  const laterHass = later.hass();
  assert.deepEqual(quickAction(readModel(laterHass, resolveEntities(laterHass, { device_id: DEVICE }), later.now)),
    { kind: "skip", date: "2026-12-04", wake: at(2026, 12, 4, 5, 15) });
  // The calendar takes Monday out: the next wake-up the integration plans is what gets skipped.
  const roster = model({ scenario: "roster" });
  assert.deepEqual(quickAction(roster), { kind: "skip", date: "2026-12-04", wake: roster.next });
  const none = makeWorld({ scenario: "plain" });
  none.store.on = Object.fromEntries(DAYS.map((day) => [day, false]));
  const hass = none.hass();
  assert.equal(quickAction(readModel(hass, resolveEntities(hass, { device_id: DEVICE }), NOW)), null, "nothing to skip");
});

test("skip_next and unskip_next of the stand-in give the date back what it had", async () => {
  const world = makeWorld();
  const hass = world.hass();
  await hass.callService(FIXTURE_DOMAIN, "skip_next", { device_id: DEVICE });
  let read = readModel(world.hass(), resolveEntities(world.hass(), { device_id: DEVICE }), NOW);
  assert.equal(read.skippedNext.date, "2026-12-03");
  assert.equal(world.hass().states[IDS.skipNext].state, "on");
  await hass.callService(FIXTURE_DOMAIN, "skip_next", { device_id: DEVICE });
  read = readModel(world.hass(), resolveEntities(world.hass(), { device_id: DEVICE }), NOW);
  assert.equal(read.skippedNext.date, "2026-12-03", "asked again it skips the same morning");
  await hass.callService(FIXTURE_DOMAIN, "unskip_next", { device_id: DEVICE });
  read = readModel(world.hass(), resolveEntities(world.hass(), { device_id: DEVICE }), NOW);
  assert.equal(read.skippedNext, null);
  assert.equal(read.rows[0].kind, "on");
  const moved = makeWorld({ scenario: "skipnext" });
  await moved.hass().callService(FIXTURE_DOMAIN, "unskip_next", { device_id: DEVICE });
  const back = readModel(moved.hass(), resolveEntities(moved.hass(), { device_id: DEVICE }), NOW);
  assert.deepEqual([back.rows[1].kind, back.rows[1].shift], ["on", -120], "the shift it had comes back");
});

test("a day held back by Not when or a light that was on is skipped, not an alarm", async () => {
  assert.deepEqual(SKIP_REASONS, ["away", "calendar", "blocked", "light_on"]);
  for (const [scenario, reason] of [["blocked", "blocked"], ["lighton", "light_on"]]) {
    const read = model({ scenario });
    assert.deepEqual([read.rows[0].kind, read.rows[0].reason], ["skipped", reason], scenario);
    const schedule = await scheduleOf({ scenario });
    assert.equal(schedule.get("2026-12-03").reason, reason);
    const fromSchedule = weekPlan({ today: "2026-12-03", days: week(), schedule });
    assert.deepEqual([fromSchedule[0].kind, fromSchedule[0].reason, fromSchedule[0].start], ["skipped", reason, 435]);
  }
  assert.equal(translate("nl", "tagBlocked"), "Tegengehouden");
  assert.equal(translate("en", "skipLightOn"), "Skipped, a light was already on");
});

test("a sunrise in color goes from deep red by way of orange to warm white", () => {
  assert.deepEqual(hsRgb([0, 100]), [255, 0, 0]);
  assert.deepEqual(hsRgb([30, 85]), [255, 147, 38]);
  assert.deepEqual(hsRgb([0, 0]), [255, 255, 255]);
  const ramp = readRamp({ ramp_steps: [{ brightness: 1, kelvin: 2000, hs_color: [0, 100] }, { brightness: 30, kelvin: 2500, hs_color: null },
    { brightness: 40, kelvin: 2500, hs_color: ["red", 1] }] });
  assert.deepEqual(ramp.steps.map((step) => step.hs ?? null), [[0, 100], null, null]);
  const channels = (color) => color.match(/\d+/g).slice(0, 3).map(Number);
  const [r, g, b] = channels(stepColor(ramp.steps[0], 1, false));
  assert.ok(r > 120 && g < 20 && b < 20, `deep red, not ${r} ${g} ${b}`);
  const [first] = /rgb\([^)]*\)/.exec(rampGradient(model({ scenario: "colors" }).ramp.steps, true));
  assert.ok(channels(first)[0] > 5 * channels(first)[1], first);
  assert.equal(model({ scenario: "colorweek" }).sunriseColor, true);
  assert.equal(model().sunriseColor, false);
});

test("words that start a line get a capital", () => {
  assert.equal(capitalize("tomorrow"), "Tomorrow");
  assert.equal(capitalize(translate("nl", "skipAsk", { when: "morgen" }), "nl"), "Morgen overslaan?");
  assert.equal(capitalize(""), "");
  assert.equal(formatWhen("2026-12-07", "2026-12-03", "nl", "brief"), "ma 7 dec");
  assert.equal(formatWhen("2026-12-04", "2026-12-03", "nl", "brief"), "morgen");
  assert.equal(formatDay("2026-12-03", "nl", "wd"), "do");
});

test("the name of the alarm is the device as the user named it", () => {
  const hass = makeWorld({ language: "nl" }).hass();
  assert.equal(alarmName(hass, resolveEntities(hass, { device_id: DEVICE })), "Slaapkamer");
  delete hass.devices[DEVICE].name_by_user;
  assert.equal(alarmName(hass, resolveEntities(hass, { device_id: DEVICE })), "Wake");
  const bare = makeWorld({ registry: false }).hass();
  assert.equal(alarmName(bare, resolveEntities(bare, { entity: IDS.status })), "Wake", "the main switch, without a device");
});

test("an alarm that is off tells the next day it would ring", () => {
  const read = model({ scenario: "off" });
  assert.equal(read.next, null);
  assert.deepEqual(read.would, { date: "2026-12-03", wake: 435 });
  assert.deepEqual(model({ scenario: "off" }, at(2026, 12, 3, 9, 0)).would, { date: "2026-12-04", wake: 315 });
  assert.equal(model().would, null);
});

// ---------------------------------------------------------------- the settings of the alarm

const STANDARD = DEFAULT_RAMP.steps.map((step) => ({ ...step }));

test("get_settings is read with a default for what is missing or wrong", () => {
  const empty = readSettings(null);
  assert.deepEqual(Object.keys(empty), SETTING_KEYS);
  assert.deepEqual(empty.steps, STANDARD);
  assert.equal(empty.step_minutes, 2);
  assert.deepEqual(empty.lights, []);
  const read = readSettings({ lights: ["light.a", "light.a", 5, ""], ramp_mode: "curve", step_minutes: 0.1, auto_off: 0, snooze: "12",
    end_state: "yes", steps: [{ brightness: 50.4, kelvin: 2700 }, { brightness: 0, kelvin: 2700 }, null], after_snooze: "restore" });
  assert.deepEqual(read.lights, ["light.a"]);
  assert.equal(read.ramp_mode, "curve");
  assert.equal(read.step_minutes, 2, "below the limit is the default");
  assert.equal(read.auto_off, 0, "0 is a value, it leaves the lights on");
  assert.equal(read.snooze, 12);
  assert.equal(read.end_state, true);
  assert.deepEqual(read.steps, [{ brightness: 50, kelvin: 2700 }]);
  assert.equal(read.after_snooze, "restore");
});

test("the three ways to come on take fifteen, eight and four minutes", () => {
  assert.deepEqual(PRESETS, ["gentle", "standard", "quick"]);
  const base = readSettings({});
  assert.equal(presetOf(base), "standard");
  assert.deepEqual(PRESETS.map((name) => rampOf(withPreset(base, name)).minutes), [15, 8, 4]);
  for (const name of PRESETS) assert.equal(presetOf(withPreset(base, name)), name);
  // Standard is the default of the integration: five steps two minutes apart.
  assert.deepEqual(RAMP_PRESETS.standard.steps, STANDARD);
  assert.equal(RAMP_PRESETS.standard.step_minutes, DEFAULT_SETTINGS.step_minutes);
  assert.equal(presetOf({ ...base, step_minutes: 2.5 }), "custom");
  assert.equal(presetOf({ ...base, ramp_mode: "curve" }), "custom");
  assert.equal(presetOf({ ...base, steps: STANDARD.slice(0, 4) }), "custom");
  // A preset leaves the curve and the rest as they are.
  const gentle = withPreset({ ...base, ramp_mode: "curve", curve_duration: 20, auto_off: 5 }, "gentle");
  assert.deepEqual([gentle.ramp_mode, gentle.curve_duration, gentle.auto_off, gentle.steps.length], ["steps", 20, 5, 6]);
});

test("steps drawn from end to end start slowly and keep both ends", () => {
  assert.deepEqual(evenSteps(5, { brightness: 5, kelvin: 2200 }, { brightness: 70, kelvin: 3000 }), [
    { brightness: 5, kelvin: 2200 }, { brightness: 16, kelvin: 2400 }, { brightness: 31, kelvin: 2600 },
    { brightness: 50, kelvin: 2800 }, { brightness: 70, kelvin: 3000 }]);
  assert.deepEqual(evenSteps(1, { brightness: 5, kelvin: 2200 }, { brightness: 60, kelvin: 2725 }), [{ brightness: 60, kelvin: 2725 }]);
  const odd = evenSteps(3, { brightness: 3, kelvin: 2725 }, { brightness: 90, kelvin: 4010 });
  assert.deepEqual([odd[0], odd[2]], [{ brightness: 3, kelvin: 2725 }, { brightness: 90, kelvin: 4010 }]);
  assert.equal(odd[1].kelvin % 50, 0);
  assert.equal(evenSteps(99, { brightness: 1, kelvin: 2200 }, { brightness: 100, kelvin: 2200 }).length, LIMITS.count[1]);
  // Down is fine too: a ramp that dims.
  assert.deepEqual(evenSteps(2, { brightness: 80, kelvin: 3000 }, { brightness: 10, kelvin: 2200 }).map((step) => step.brightness), [80, 10]);
});

test("a curve is worked out as the integration does, from its length and its interval", () => {
  const curve = rampOf(readSettings({ ramp_mode: "curve" }));
  assert.equal(curve.minutes, 8);
  assert.equal(curve.steps.length, 17);
  assert.deepEqual([curve.steps[0], curve.steps[16]], [{ brightness: 5, kelvin: 2200 }, { brightness: 70, kelvin: 3000 }]);
  assert.deepEqual(rampOf(readSettings({ ramp_mode: "curve", curve_duration: 1, curve_interval: 600 })).steps.length, 2);
});

test("Custom changes the steps from their ends, and the minutes between them leave them be", () => {
  const base = readSettings({});
  assert.deepEqual(customOf(base), { count: 5, between: 2, bFrom: 5, bTo: 70, kFrom: 2200, kTo: 3000 });
  const slower = applySetting(base, "between", 3);
  assert.deepEqual([slower.steps, slower.step_minutes], [STANDARD, 3]);
  const more = applySetting(base, "count", 7);
  assert.equal(more.steps.length, 7);
  assert.deepEqual([more.steps[0], more.steps[6]], [{ brightness: 5, kelvin: 2200 }, { brightness: 70, kelvin: 3000 }]);
  const brighter = applySetting(base, "bTo", 100);
  assert.deepEqual([brighter.steps.length, brighter.steps[4].brightness, brighter.steps[0].brightness], [5, 100, 5]);
  const curve = { ...base, ramp_mode: "curve" };
  assert.deepEqual(customOf(curve), { duration: 8, bFrom: 5, bTo: 70, kFrom: 2200, kTo: 3000 });
  const longer = applySetting(curve, "duration", 20);
  assert.deepEqual([longer.curve_duration, longer.steps], [20, base.steps]);
  assert.equal(applySetting(curve, "kTo", 3500).curve_end_kelvin, 3500);
  assert.equal(applySetting(base, "snooze", 12).snooze, 12);
});

test("only what changed goes to configure", () => {
  const base = readSettings({ lights: ["light.a"] });
  assert.deepEqual(settingsChanges(base, base), {});
  assert.deepEqual(settingsChanges(base, { ...base, auto_off: 20, lights: ["light.a", "light.b"] }), { lights: ["light.a", "light.b"], auto_off: 20 });
  assert.deepEqual(settingsChanges(base, withPreset(base, "quick")), { step_minutes: 1 });
  assert.deepEqual(Object.keys(settingsChanges(base, withPreset(base, "gentle"))), ["steps", "step_minutes"]);
});

test("the limits of the card are those of Configure", () => {
  const flow = readFileSync(new URL("../../custom_components/life_dashboard_wake/config_flow.py", import.meta.url), "utf8");
  const range = (name) => {
    const match = new RegExp(`^${name} = _number\\(([\\d.]+), ([\\d.]+)`, "m").exec(flow);
    return match ? [Number(match[1]), Number(match[2])] : null;
  };
  assert.deepEqual(range("_BRIGHTNESS"), LIMITS.brightness);
  assert.deepEqual(range("_STEP_MINUTES"), LIMITS.step_minutes);
  assert.deepEqual(range("_CURVE_DURATION"), LIMITS.curve_duration);
  assert.deepEqual(range("_CURVE_INTERVAL"), LIMITS.curve_interval);
  assert.deepEqual(range("_TRANSITION"), LIMITS.transition);
  assert.deepEqual(range("_AUTO_OFF"), LIMITS.auto_off);
  assert.deepEqual(range("_SNOOZE"), LIMITS.snooze);
  assert.match(flow, /^MIN_KELVIN = 1000$/m);
  assert.match(flow, /^MAX_KELVIN = 10000$/m);
  assert.deepEqual(LIMITS.kelvin, [1000, 10000]);
  assert.equal(INTEGRATION_PATH, "/config/integrations/integration/life_dashboard_wake");
});

test("the defaults of the card are those of the integration", () => {
  const constants = readFileSync(new URL("../../custom_components/life_dashboard_wake/const.py", import.meta.url), "utf8");
  const value = (name) => Number(new RegExp(`CONF_${name}: (\\d+),`).exec(constants)?.[1]);
  for (const key of ["auto_off", "snooze", "end_kelvin", "end_brightness", "transition", "curve_duration", "curve_interval",
    "curve_start_brightness", "curve_start_kelvin", "curve_end_brightness", "curve_end_kelvin"]) {
    assert.equal(DEFAULT_SETTINGS[key], value(key.toUpperCase()), key);
  }
  assert.equal(DEFAULT_SETTINGS.step_minutes * 60, value("STEP_INTERVAL"));
});

test("configure of the stand-in changes the ramp the card draws", async () => {
  const world = makeWorld();
  const hass = world.hass();
  const answer = await hass.callService(FIXTURE_DOMAIN, "configure", { device_id: DEVICE, step_minutes: 3, auto_off: 20 }, undefined, false, true);
  assert.equal(answer.response.step_minutes, 3);
  const after = readModel(world.hass(), resolveEntities(world.hass(), { device_id: DEVICE }), world.now);
  assert.deepEqual([after.ramp.minutes, after.ramp.hold], [12, 20]);
  const guest = makeWorld({ admin: false });
  await assert.rejects(guest.hass().callService(FIXTURE_DOMAIN, "configure", { device_id: DEVICE, auto_off: 5 }),
    (error) => /administrator/.test(error.message));
});

test("every setting of Configure is read, with a default for what is missing or wrong", () => {
  const empty = readSettings({});
  assert.deepEqual([empty.presence, empty.blockers, empty.notify_services], [[], [], []]);
  assert.deepEqual([empty.phone_alarm, empty.calendar, empty.calendar_keyword], [null, null, ""]);
  assert.deepEqual([empty.control_lights, empty.skip_if_light_on, empty.dry_run, empty.presence_mode], [true, false, false, "any"]);
  const read = readSettings({ presence: ["person.owen", "person.owen", 3], presence_mode: "all", blockers: "input_boolean.day_off",
    phone_alarm: "", calendar: "calendar.roster", calendar_keyword: "  Off ", notify_services: ["notify.mobile_app_pixel_8"],
    dry_run: "yes", control_lights: false });
  assert.deepEqual(read.presence, ["person.owen"]);
  assert.equal(read.presence_mode, "all");
  assert.deepEqual(read.blockers, [], "one entity that is no list is not a list");
  assert.equal(read.phone_alarm, null);
  assert.equal(read.calendar, "calendar.roster");
  assert.equal(read.calendar_keyword, "Off");
  assert.equal(read.dry_run, false, "only a real true switches it on");
  assert.equal(read.control_lights, false);
  assert.equal(readSettings({ presence_mode: "most" }).presence_mode, "any");
});

test("the card knows every setting that get_settings answers with", () => {
  const constants = readFileSync(new URL("../../custom_components/life_dashboard_wake/const.py", import.meta.url), "utf8");
  const block = constants.slice(constants.indexOf("DEFAULT_OPTIONS"), constants.indexOf("}", constants.indexOf("DEFAULT_OPTIONS")));
  const names = Object.fromEntries([...constants.matchAll(/^(CONF_\w+): Final = "(\w+)"/gm)].map((match) => [match[1], match[2]]));
  const options = [...block.matchAll(/(CONF_\w+):/g)].map((match) => names[match[1]])
    .map((key) => (key === "step_interval" ? "step_minutes" : key));
  // The lights are set when adding; the rest are the options.
  assert.deepEqual(new Set(SETTING_KEYS), new Set(["lights", ...options]));
  for (const key of ["control_lights", "skip_if_light_on", "dry_run", "sunrise_color"]) {
    assert.equal(DEFAULT_SETTINGS[key], new RegExp(`CONF_${key.toUpperCase()}: (True|False),`).exec(constants)[1] === "True", key);
  }
});

test("the entities to choose from are those of the pickers of Configure", () => {
  const flow = readFileSync(new URL("../../custom_components/life_dashboard_wake/config_flow.py", import.meta.url), "utf8");
  const domains = (name) => {
    const start = flow.indexOf(`\n${name} = EntitySelector(`);
    const body = flow.slice(start + 1, flow.indexOf("\n_", start + 1));
    return [...body.matchAll(/"([a-z_]+)"/g)].map((match) => match[1]).filter((word) => !["timestamp"].includes(word));
  };
  assert.deepEqual(ENTITY_FILTERS.lights.domain, domains("_LIGHTS"));
  assert.deepEqual(ENTITY_FILTERS.presence.domain, domains("_PRESENCE"));
  assert.deepEqual(ENTITY_FILTERS.blockers.domain, domains("_BLOCKERS"));
  assert.deepEqual(ENTITY_FILTERS.calendar.domain, domains("_CALENDAR"));
  assert.deepEqual(ENTITY_FILTERS.phone_alarm.domain, domains("_PHONE_ALARM"));
  assert.match(flow, /_PHONE_ALARM = EntitySelector\(EntitySelectorConfig\(domain="sensor", device_class="timestamp"\)\)/);
  assert.equal(ENTITY_FILTERS.phone_alarm.device_class, "timestamp");

  const hass = makeWorld().hass();
  assert.deepEqual(entityChoices(hass, "presence").map((item) => item.id), ["binary_sensor.bed", "person.owen", "person.sanne"]);
  assert.deepEqual(entityChoices(hass, "phone_alarm").map((item) => item.id), ["sensor.iphone_next_alarm"], "only a timestamp");
  assert.deepEqual(entityChoices(hass, "calendar").map((item) => item.name), ["Roster"]);
  assert.ok(entityChoices(hass, "blockers", ["switch.gone"]).some((item) => item.id === "switch.gone"), "what is chosen stays");
  assert.equal(entityFits(hass, "sensor.bedroom_temperature", ENTITY_FILTERS.phone_alarm), false);
  assert.equal(entityFits(hass, "light.ceiling", ENTITY_FILTERS.presence), false);
});

test("the phones are named after the device the Home Assistant app made", () => {
  assert.equal(slugOf("iPhone van Owen"), "iphone_van_owen");
  assert.equal(slugOf("Owen's iPhone"), "owen_s_iphone");
  assert.equal(slugOf("Téléphone d'Élise"), "telephone_d_elise");
  const hass = makeWorld({ language: "nl" }).hass();
  assert.deepEqual(notifyChoices(hass), [
    { service: "notify.mobile_app_iphone_van_owen", name: "iPhone van Owen" },
    { service: "notify.mobile_app_pixel_8", name: "Pixel 8" },
  ], "only the app, not another notify service");
  // A service that is chosen but gone, or that the app named before a rename, still shows.
  assert.deepEqual(notifyChoices(hass, ["notify.mobile_app_old_tablet"]).map((item) => item.name), ["iPhone van Owen", "Old tablet", "Pixel 8"]);
});

test("a folded group says in a line what it is set to", () => {
  assert.deepEqual(GROUPS, ["build", "when", "sources", "after", "snooze", "notify", "test"]);
  assert.deepEqual(Object.keys(GROUP_TITLES), GROUPS);
  const hass = makeWorld({ language: "nl" }).hass();
  const t = (key, values) => translate("nl", key, values);
  const base = readSettings({ lights: ["light.bedside_left", "light.ceiling"] });
  const plain = settingsSummary(base, hass, t);
  assert.equal(plain.build, "Slaapkamerlamp links en Plafondlamp · Standaard · 8 min");
  assert.equal(plain.when, "Elke dag van het schema");
  assert.equal(plain.sources, "Uit");
  assert.equal(plain.after, "Uit na 40 min · 2200 K, 40%");
  assert.equal(plain.snooze, "9 min · Opnieuw opbouwen");
  assert.equal(plain.notify, "Uit");
  assert.equal(plain.test, "Uit");
  const set = settingsSummary({ ...base, presence: ["person.owen"], phone_alarm: "sensor.iphone_next_alarm",
    calendar: "calendar.roster", notify_services: ["notify.mobile_app_iphone_van_owen"], auto_off: 0, dry_run: true,
    after_snooze: "restore", skip_if_light_on: true }, hass, t);
  assert.equal(set.when, "Alleen als Owen thuis is · Niet als er een lamp aan is");
  assert.equal(set.sources, "Volgt iPhone van Owen · Agenda Rooster");
  assert.equal(set.after, "Lampen blijven aan · 2200 K, 40%");
  assert.equal(set.snooze, "9 min · Meteen terug");
  assert.equal(set.notify, "iPhone van Owen");
  assert.equal(set.test, "Aan");
  const two = (mode) => settingsSummary({ ...base, presence: ["person.owen", "person.sanne"], presence_mode: mode,
    blockers: ["input_boolean.day_off"] }, hass, t).when;
  assert.equal(two("any"), "Alleen als Owen of Sanne thuis is · Niet als Vrij");
  assert.equal(two("all"), "Alleen als Owen en Sanne thuis zijn · Niet als Vrij");
  const english = settingsSummary({ ...base, lights: ["light.a", "light.b", "light.c"] }, makeWorld().hass(), (key, values) => translate("en", key, values));
  assert.match(english.build, /^3 lights · Standard · 8 mins?$/);
});
