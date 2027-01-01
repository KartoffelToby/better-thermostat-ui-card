import { describe, expect, it } from "bun:test";
import {
  computeColorLabel,
  computeColorsSchema,
} from "../src/shared/editor-schema";

const pickerNames = (schema: any): string[] =>
  schema.schema[0].schema.map((field: { name: string }) => field.name);

describe("computeColorsSchema", () => {
  it("offers entity hvac modes (including off), idle, presets and BT status colors", () => {
    const schema = computeColorsSchema("heat,off", "none,eco,away", true);
    expect(pickerNames(schema)).toEqual([
      "heat",
      "off",
      "idle",
      "eco",
      "away",
      "summer",
      "window_open",
      "anomaly",
      "humidity",
    ]);
  });

  it("omits BT-only summer and anomaly pickers when isBt is false", () => {
    const schema = computeColorsSchema("heat,off", "none,eco", false);
    expect(pickerNames(schema)).toEqual([
      "heat",
      "off",
      "idle",
      "eco",
      "window_open",
      "humidity",
    ]);
  });

  it("falls back to all 19 keys when the entity is unknown", () => {
    expect(pickerNames(computeColorsSchema(undefined, undefined))).toEqual([
      "auto",
      "cool",
      "dry",
      "fan_only",
      "heat",
      "heat_cool",
      "off",
      "idle",
      "eco",
      "away",
      "boost",
      "sleep",
      "comfort",
      "activity",
      "home",
      "summer",
      "window_open",
      "anomaly",
      "humidity",
    ]);
  });

  it("empty preset list yields no preset pickers (canonical key order)", () => {
    expect(pickerNames(computeColorsSchema("heat,cool", "", true))).toEqual([
      "cool",
      "heat",
      "idle",
      "summer",
      "window_open",
      "anomaly",
      "humidity",
    ]);
  });

  it("nests values under the colors config key (non-flattened section)", () => {
    const schema = computeColorsSchema("heat", "") as any;
    expect(schema.name).toBe("colors");
    expect(schema.type).toBe("expandable");
    expect(schema.flatten).toBeUndefined();
  });
});

describe("computeColorLabel", () => {
  const hass = {
    formatEntityState: (_s: unknown, k: string) => `state:${k}`,
    formatEntityAttributeValue: (_s: unknown, attr: string, k: string) =>
      `${attr}:${k}`,
    localize: (key: string) => key,
  } as any;
  const t = (key: string) => `t:${key}`;

  it("resolves labels for extended mode/status keys", () => {
    expect(computeColorLabel(hass, {}, "off", t)).toBe("state:off");
    expect(computeColorLabel(hass, {}, "idle", t)).toBe("hvac_action:idle");
    expect(computeColorLabel(hass, {}, "summer", t)).toBe(
      "t:extra_states.summer",
    );
    expect(computeColorLabel(hass, {}, "window_open", t)).toBe(
      "t:extra_states.window_open",
    );
    expect(computeColorLabel(hass, {}, "anomaly", t)).toBe(
      "t:editor.card.climate.color_anomaly",
    );
    expect(computeColorLabel(hass, {}, "humidity", t)).toBe(
      "t:common.current_humidity",
    );
  });
});
