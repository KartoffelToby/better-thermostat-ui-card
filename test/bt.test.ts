import { describe, expect, it } from "bun:test";
import {
  findBtStubEntity,
  formatHumidity,
  isAiringFinished,
  isBtEntity,
  isDevicesReleased,
  isDoorOpen,
  isSummerMode,
  isValveMaintenance,
  isWindowOpen,
} from "../src/shared/bt";

const btEntity = (attrs: Record<string, unknown> = {}) => ({
  entity_id: "climate.bt",
  state: "heat",
  attributes: { call_for_heat: true, ...attrs },
});

const plainEntity = (attrs: Record<string, unknown> = {}) => ({
  entity_id: "climate.plain",
  state: "heat",
  attributes: { ...attrs },
});

const hassWith = (states: Record<string, unknown>, extra: Partial<any> = {}) =>
  ({
    states,
    // Mirrors HA: a provided value overrides the attribute's raw value.
    formatEntityAttributeValue: (
      stateObj: any,
      attr: string,
      value?: unknown,
    ) => `${value ?? stateObj.attributes[attr]} %`,
    formatEntityState: (stateObj: any) => `${stateObj.state} %`,
    ...extra,
  }) as any;

describe("isBtEntity", () => {
  it("detects Better Thermostat via call_for_heat", () => {
    expect(isBtEntity(btEntity())).toBe(true);
    expect(isBtEntity(btEntity({ call_for_heat: false }))).toBe(true);
    expect(isBtEntity(plainEntity())).toBe(false);
    expect(isBtEntity(undefined)).toBe(false);
  });
});

describe("findBtStubEntity", () => {
  it("prefers a BT entity over plain climates", () => {
    const hass = hassWith({
      "climate.plain": plainEntity(),
      "climate.bt": btEntity(),
      "light.x": { attributes: {} },
    });
    expect(findBtStubEntity(hass)).toBe("climate.bt");
  });

  it("falls back to the first climate entity", () => {
    const hass = hassWith({ "climate.plain": plainEntity() });
    expect(findBtStubEntity(hass)).toBe("climate.plain");
  });

  it("returns undefined without climate entities", () => {
    expect(findBtStubEntity(hassWith({ "light.x": {} }))).toBeUndefined();
  });
});

describe("isWindowOpen", () => {
  it("BT entity: only boolean true or explicit open-like strings count", () => {
    expect(isWindowOpen(undefined, btEntity({ window_open: true }))).toBe(true);
    expect(isWindowOpen(undefined, btEntity({ window_open: "on" }))).toBe(true);
    expect(isWindowOpen(undefined, btEntity({ window_open: "TRUE" }))).toBe(
      true,
    );
    expect(isWindowOpen(undefined, btEntity({ window_open: "false" }))).toBe(
      false,
    );
    expect(isWindowOpen(undefined, btEntity({ window_open: false }))).toBe(
      false,
    );
    expect(isWindowOpen(undefined, btEntity({}))).toBe(false);
  });

  it("non-BT entity: reads the configured window sensor", () => {
    const hass = hassWith({ "binary_sensor.window": { state: "on" } });
    expect(
      isWindowOpen(hass, plainEntity(), {
        window_sensor: "binary_sensor.window",
      }),
    ).toBe(true);
    expect(isWindowOpen(hass, plainEntity(), {})).toBe(false);
    expect(
      isWindowOpen(hass, plainEntity(), {
        window_sensor: "binary_sensor.gone",
      }),
    ).toBe(false);
  });
});

describe("isDoorOpen", () => {
  it("BT entity: reads door_open independently of window_open", () => {
    expect(isDoorOpen(btEntity({ door_open: true, window_open: false }))).toBe(
      true,
    );
    expect(isDoorOpen(btEntity({ door_open: "on" }))).toBe(true);
    expect(isDoorOpen(btEntity({ door_open: "false" }))).toBe(false);
    expect(isDoorOpen(btEntity({ door_open: false }))).toBe(false);
    expect(isDoorOpen(btEntity({ door_open: null }))).toBe(false);
    expect(isDoorOpen(btEntity({ window_open: true }))).toBe(false);
    expect(isWindowOpen(undefined, btEntity({ door_open: true }))).toBe(false);
  });

  it("non-BT entity: never open", () => {
    expect(isDoorOpen(plainEntity({ door_open: true }))).toBe(false);
    expect(isDoorOpen(undefined)).toBe(false);
  });
});

describe("formatHumidity", () => {
  it("returns undefined when disabled or without hass", () => {
    expect(formatHumidity(undefined, btEntity())).toBeUndefined();
    expect(
      formatHumidity(hassWith({}), btEntity({ current_humidity: 55 }), {
        disable_humidity: true,
      }),
    ).toBeUndefined();
  });

  it("prefers the entity's own current_humidity", () => {
    const hass = hassWith({});
    expect(formatHumidity(hass, btEntity({ current_humidity: 55 }))).toBe(
      "55 %",
    );
  });

  it("rounds the attribute value to whole percent (no registry precision applies to attributes)", () => {
    const hass = hassWith({});
    expect(formatHumidity(hass, btEntity({ current_humidity: 58.49 }))).toBe(
      "58 %",
    );
    expect(formatHumidity(hass, btEntity({ current_humidity: 53.73 }))).toBe(
      "54 %",
    );
    expect(formatHumidity(hass, btEntity({ current_humidity: "54.14" }))).toBe(
      "54 %",
    );
    // non-numeric attribute values fall back to the raw formatting
    expect(formatHumidity(hass, btEntity({ current_humidity: "high" }))).toBe(
      "high %",
    );
  });

  it("falls back to a configured humidity sensor for non-BT entities", () => {
    const hass = hassWith({ "sensor.hum": { state: "47" } });
    expect(
      formatHumidity(hass, plainEntity(), { humidity_sensor: "sensor.hum" }),
    ).toBe("47 %");
    // non-numeric sensor state is ignored
    const hassBad = hassWith({ "sensor.hum": { state: "unknown" } });
    expect(
      formatHumidity(hassBad, plainEntity(), { humidity_sensor: "sensor.hum" }),
    ).toBeUndefined();
  });
});

describe("BT 2.1 operational helpers", () => {
  it("recognizes window/door fallback from heating_blocked_by", () => {
    expect(
      isWindowOpen(undefined, btEntity({ heating_blocked_by: "window" })),
    ).toBe(true);
    expect(isDoorOpen(btEntity({ heating_blocked_by: "door" }))).toBe(true);
  });

  it("detects airing_finished, valve_maintenance, devices_released, and summer", () => {
    expect(
      isAiringFinished(
        undefined,
        btEntity({ window_open: true, airing: "finished" }),
      ),
    ).toBe(true);
    expect(
      isAiringFinished(
        undefined,
        btEntity({ window_open: false, airing: "finished" }),
      ),
    ).toBe(false);
    expect(
      isValveMaintenance(btEntity({ heating_blocked_by: "valve_maintenance" })),
    ).toBe(true);
    expect(isDevicesReleased(btEntity({ devices_released: true }))).toBe(true);
    expect(
      isDevicesReleased(btEntity({ heating_blocked_by: "devices_released" })),
    ).toBe(true);
    expect(
      isSummerMode(btEntity({ heating_blocked_by: "no_call_for_heat" })),
    ).toBe(true);
    expect(isSummerMode(btEntity({ call_for_heat: false }))).toBe(true);
  });
});
