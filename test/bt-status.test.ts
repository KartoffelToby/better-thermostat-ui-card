import { describe, expect, it } from "bun:test";
import {
  getAnomalies,
  getBtAlerts,
  getErrorEntityId,
  getLowBattery,
  isDegraded,
  parseAnomalies,
  parseErrorEntityId,
  parseLowBattery,
  resolveBtOperationalStatus,
} from "../src/shared/bt-status";
import { BtClimateEntity } from "../src/shared/climate";

const entity = (attributes: Record<string, unknown>): BtClimateEntity =>
  ({ entity_id: "climate.test", state: "heat", attributes }) as any;

describe("parseLowBattery", () => {
  it("returns undefined without a batteries attribute", () => {
    expect(parseLowBattery(undefined, 10)).toBeUndefined();
  });

  it("returns undefined on malformed JSON", () => {
    expect(parseLowBattery("{not json", 10)).toBeUndefined();
  });

  it("finds the first battery below the threshold", () => {
    const raw = JSON.stringify({
      "sensor.a": { battery: "50" },
      "sensor.b": { battery: "5" },
      "sensor.c": { battery: "3" },
    });
    expect(parseLowBattery(raw, 10)).toEqual({ name: "sensor.b", battery: 5 });
  });

  it("returns undefined when all batteries are above the threshold", () => {
    const raw = JSON.stringify({ "sensor.a": { battery: "55" } });
    expect(parseLowBattery(raw, 10)).toBeUndefined();
  });

  it('treats binary "on" as low and "off" as full', () => {
    const on = JSON.stringify({ "binary_sensor.low": { battery: "on" } });
    expect(parseLowBattery(on, 10)).toEqual({
      name: "binary_sensor.low",
      battery: 9,
    });
    const off = JSON.stringify({ "binary_sensor.low": { battery: "off" } });
    expect(parseLowBattery(off, 10)).toBeUndefined();
  });

  it("respects a custom threshold", () => {
    const raw = JSON.stringify({ "sensor.a": { battery: "25" } });
    expect(parseLowBattery(raw, 10)).toBeUndefined();
    expect(parseLowBattery(raw, 30)).toEqual({ name: "sensor.a", battery: 25 });
  });
});

describe("parseErrorEntityId", () => {
  it("returns undefined without an errors attribute", () => {
    expect(parseErrorEntityId(undefined)).toBeUndefined();
  });

  it("returns undefined for malformed JSON, non-arrays and empty arrays", () => {
    expect(parseErrorEntityId("{oops")).toBeUndefined();
    expect(parseErrorEntityId('{"a":1}')).toBeUndefined();
    expect(parseErrorEntityId("[]")).toBeUndefined();
  });

  it("returns the first string entry", () => {
    expect(parseErrorEntityId('["climate.trv1","climate.trv2"]')).toBe(
      "climate.trv1",
    );
  });

  it("reads entity_id, entity or name from object entries", () => {
    expect(parseErrorEntityId('[{"entity_id":"climate.a"}]')).toBe("climate.a");
    expect(parseErrorEntityId('[{"entity":"climate.b"}]')).toBe("climate.b");
    expect(parseErrorEntityId('[{"name":"TRV C"}]')).toBe("TRV C");
  });
});

describe("config-aware wrappers", () => {
  it("debug flags force a warning", () => {
    expect(getLowBattery(entity({}), { debug_battery: true })).toEqual({
      name: "Debug Battery",
      battery: 5,
    });
    expect(getErrorEntityId(entity({}), { debug_connection: true })).toBe(
      "Debug Connection",
    );
    expect(isDegraded(entity({}), { debug_degraded: true })).toBe(true);
  });

  it("disable flags suppress warnings even when the attribute is present", () => {
    const batteries = JSON.stringify({ "sensor.a": { battery: "1" } });
    expect(
      getLowBattery(entity({ batteries }), { disable_battery_warning: true }),
    ).toBeUndefined();
    expect(
      getErrorEntityId(entity({ errors: '["climate.a"]' }), {
        disable_connection_lost_warning: true,
      }),
    ).toBeUndefined();
    expect(
      isDegraded(entity({ degraded_mode: true }), {
        disable_degraded_warning: true,
      }),
    ).toBe(false);
  });

  it("low_battery_threshold defaults to 10", () => {
    const batteries = JSON.stringify({ "sensor.a": { battery: "9" } });
    expect(getLowBattery(entity({ batteries }), {})).toEqual({
      name: "sensor.a",
      battery: 9,
    });
  });

  it("isDegraded requires degraded_mode === true", () => {
    expect(isDegraded(entity({ degraded_mode: true }), {})).toBe(true);
    expect(isDegraded(entity({ degraded_mode: "on" }), {})).toBe(false);
    expect(isDegraded(entity({}), {})).toBe(false);
  });
});

describe("BT 2.1 anomalies, alerts, operational status and caching", () => {
  const hassEn = {
    locale: { language: "en" },
    config: { version: "2026.11.0" },
    states: {
      "climate.trv_1": {
        entity_id: "climate.trv_1",
        state: "heat",
        attributes: { friendly_name: "TRV Left" },
      },
      "climate.trv_2": {
        entity_id: "climate.trv_2",
        state: "heat",
        attributes: { friendly_name: "TRV Right" },
      },
    },
  } as any;

  it("merges room and per-TRV anomalies in priority order and ignores unknown codes", () => {
    const parsed = parseAnomalies(
      ["sustained_parasitic_loss", "unknown_future_code", "no_heat_delivery"],
      {
        "climate.trv_2": ["valve_stuck_open"],
        "climate.trv_1": ["valve_stuck_open", "no_heat_delivery"],
      },
    );
    expect(parsed.map((a) => [a.code, a.severity, a.trvEntityIds])).toEqual([
      ["no_heat_delivery", "error", ["climate.trv_1"]],
      ["valve_stuck_open", "error", ["climate.trv_1", "climate.trv_2"]],
      ["sustained_parasitic_loss", "warning", []],
    ]);
  });

  it("supports debug_anomaly and disable_anomaly_warning", () => {
    expect(getAnomalies(entity({}), { debug_anomaly: true })[0].code).toBe(
      "no_heat_delivery",
    );
    expect(
      getAnomalies(entity({}), { debug_anomaly: "valve_stuck_open" })[0].code,
    ).toBe("valve_stuck_open");
    expect(
      getAnomalies(entity({ anomalies: ["no_heat_delivery"] }), {
        disable_anomaly_warning: true,
      }),
    ).toEqual([]);
  });

  it("orders alerts strictly by priority and targets the failing TRV", () => {
    const e = entity({
      anomalies: ["no_heat_delivery", "unexpected_rapid_loss"],
      trv_anomalies: { "climate.trv_1": ["no_heat_delivery"] },
      errors: '["climate.trv_2"]',
      degraded_mode: true,
      batteries: JSON.stringify({ "sensor.bat": { battery: "4" } }),
    });
    const alerts = getBtAlerts(hassEn, e, {});
    expect(alerts.map((a) => a.id)).toEqual([
      "anomaly:no_heat_delivery",
      "connection_lost",
      "degraded_mode",
      "anomaly:unexpected_rapid_loss",
      "low_battery",
    ]);
    expect(alerts[0].targetEntityId).toBe("climate.trv_1");
    expect(alerts[0].tooltip).toBe("No heat delivery: TRV Left");
  });

  it("resolves operational status precedence accurately", () => {
    expect(
      resolveBtOperationalStatus(
        hassEn,
        entity({
          call_for_heat: false,
          window_open: true,
          airing: "finished",
          anomalies: ["no_heat_delivery"],
        }),
      ).kind,
    ).toBe("fault");
    expect(
      resolveBtOperationalStatus(
        hassEn,
        entity({ call_for_heat: true, window_open: true, airing: "finished" }),
      ).kind,
    ).toBe("airing_finished");
    expect(
      resolveBtOperationalStatus(
        hassEn,
        entity({ call_for_heat: true, window_open: true, door_open: true }),
      ).kind,
    ).toBe("window_open");
    expect(
      resolveBtOperationalStatus(
        hassEn,
        entity({ call_for_heat: true, door_open: true }),
      ).kind,
    ).toBe("door_open");
    expect(
      resolveBtOperationalStatus(
        hassEn,
        entity({
          call_for_heat: true,
          heating_blocked_by: "suspected_window",
        }),
      ).kind,
    ).toBe("suspected_window");
    expect(
      resolveBtOperationalStatus(
        hassEn,
        entity({
          call_for_heat: true,
          heating_blocked_by: "valve_maintenance",
        }),
      ).kind,
    ).toBe("valve_maintenance");
    expect(
      resolveBtOperationalStatus(
        hassEn,
        entity({ call_for_heat: true, devices_released: true }),
      ).kind,
    ).toBe("devices_released");
    expect(
      resolveBtOperationalStatus(hassEn, entity({ call_for_heat: false })).kind,
    ).toBe("summer");
  });

  it("uses centered mdi:radiator-off icon for no_heat_delivery", () => {
    const anomaly = getAnomalies(entity({}), {
      debug_anomaly: "no_heat_delivery",
    })[0];
    expect(anomaly.icon).toBe("mdi:radiator-off");
    expect(anomaly.iconPath).toBeTruthy();
  });

  it("caches multiple entities independently without cross-contamination", () => {
    const a = entity({
      batteries: JSON.stringify({ "sensor.a": { battery: "3" } }),
      errors: '["climate.a"]',
      anomalies: ["no_heat_delivery"],
    });
    const b = entity({
      batteries: JSON.stringify({ "sensor.b": { battery: "8" } }),
      errors: '["climate.b"]',
      anomalies: ["valve_stuck_open"],
    });
    expect(getLowBattery(a, {})?.name).toBe("sensor.a");
    expect(getLowBattery(b, {})?.name).toBe("sensor.b");
    expect(getLowBattery(a, {})?.name).toBe("sensor.a");
    expect(getErrorEntityId(a, {})).toBe("climate.a");
    expect(getErrorEntityId(b, {})).toBe("climate.b");
    expect(getAnomalies(a, {})[0].code).toBe("no_heat_delivery");
    expect(getAnomalies(b, {})[0].code).toBe("valve_stuck_open");
  });
});
