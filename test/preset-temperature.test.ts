import { describe, expect, it } from "bun:test";
import type { HomeAssistant } from "mushroom-cards/src/ha";
import {
  clampPresetToBound,
  getActivePresetTarget,
  presetTemperatureFormatOptions,
  snapPresetTemperature,
  stepPresetTemperature,
} from "../src/shared/preset-temperature";

const climateId = "climate.living_room";
const homeId = "number.wohnzimmer_zuhause";
const ecoId = "number.renamed_eco";
const enabled = { control_active_preset: true };

function hassWithPreset(preset: string | undefined, state = "heat") {
  return {
    states: {
      [climateId]: { state, attributes: { preset_mode: preset } },
    },
    entities: {
      [climateId]: { device_id: "living_room" },
      "number.other_room_eco": {
        device_id: "other_room",
        platform: "better_thermostat",
        translation_key: "preset_eco",
      },
      [homeId]: {
        device_id: "living_room",
        platform: "better_thermostat",
        translation_key: "preset_home",
      },
      [ecoId]: {
        device_id: "living_room",
        platform: "better_thermostat",
        translation_key: "preset_eco_min",
      },
      "number.eco_cooling": {
        device_id: "living_room",
        platform: "better_thermostat",
        translation_key: "preset_eco_max",
      },
    },
  } as unknown as HomeAssistant;
}

describe("active preset temperature target", () => {
  it("follows the active preset on the same device, including renamed entities", () => {
    expect(
      getActivePresetTarget(hassWithPreset("home"), climateId, enabled),
    ).toEqual({
      mode: "home",
      entityId: homeId,
    });
    expect(
      getActivePresetTarget(hassWithPreset("eco"), climateId, enabled),
    ).toEqual({
      mode: "eco",
      entityId: ecoId,
    });
  });

  it("uses the cooling preset number in cool mode", () => {
    expect(
      getActivePresetTarget(hassWithPreset("eco", "cool"), climateId, enabled)
        ?.entityId,
    ).toBe("number.eco_cooling");
  });

  it("resolves both heating and cooling preset numbers in heat_cool mode", () => {
    expect(
      getActivePresetTarget(
        hassWithPreset("eco", "heat_cool"),
        climateId,
        enabled,
      ),
    ).toEqual({
      mode: "eco",
      lowEntityId: ecoId,
      highEntityId: "number.eco_cooling",
    });
    expect(
      getActivePresetTarget(
        hassWithPreset("home", "heat_cool"),
        climateId,
        enabled,
      ),
    ).toEqual({
      mode: "home",
      entityId: homeId,
    });
    const coolOnly = hassWithPreset("solo", "heat_cool");
    coolOnly.entities["number.solo_max"] = {
      device_id: "living_room",
      platform: "better_thermostat",
      translation_key: "preset_solo_max",
    } as HomeAssistant["entities"][string];
    expect(getActivePresetTarget(coolOnly, climateId, enabled)).toEqual({
      mode: "solo",
      entityId: "number.solo_max",
    });
  });

  it("allows direct thermostat control only when there is no active preset or the option is off", () => {
    for (const mode of ["none", undefined]) {
      expect(
        getActivePresetTarget(hassWithPreset(mode), climateId, enabled),
      ).toBeUndefined();
    }
    expect(
      getActivePresetTarget(hassWithPreset("home"), climateId, {}),
    ).toBeUndefined();
    expect(
      getActivePresetTarget(hassWithPreset("away"), climateId, enabled),
    ).toEqual({
      mode: "away",
      entityId: undefined,
    });
  });

  it("migrates the old setting and respects an explicit opt-out", () => {
    const legacy = { preset_temperature_entity: homeId };
    const hass = hassWithPreset("eco");
    expect(getActivePresetTarget(hass, climateId, legacy)?.entityId).toBe(
      ecoId,
    );
    expect(
      getActivePresetTarget(hass, climateId, {
        ...legacy,
        control_active_preset: false,
      }),
    ).toBeUndefined();
  });
});

describe("preset temperature steps", () => {
  it("preserves clamped endpoints when a value is snapped again before writing", () => {
    const range = { min: 44.6, max: 86, step: 1 };
    const preview = snapPresetTemperature(range, 85.6 + range.step);
    expect(preview).toBe(86);
    expect(snapPresetTemperature(range, preview)).toBe(86);
    expect(snapPresetTemperature(range, 44)).toBe(44.6);
  });

  it("keeps consecutive quarter-degree increments and decrements exact", () => {
    const range = { min: 5, max: 30, step: 0.25 };
    for (const [direction, expected] of [
      [1, 21],
      [-1, 19],
    ]) {
      let value = 20;
      for (let count = 0; count < 4; count++) {
        value = snapPresetTemperature(range, value + direction * range.step);
      }
      expect(value).toBe(expected);
    }
  });

  it("steps to the adjacent grid value from an unaligned max and handles edge ranges", () => {
    const unaligned = { min: 44.6, max: 86, step: 1 };
    expect(stepPresetTemperature(unaligned, 85.6, 1)).toBe(86);
    expect(stepPresetTemperature(unaligned, 86, -1)).toBe(85.6);
    expect(stepPresetTemperature(unaligned, 85.6, -1)).toBe(84.6);
    expect(stepPresetTemperature(unaligned, 44.6, -1)).toBe(44.6);
    expect(stepPresetTemperature(unaligned, 86, 1)).toBe(86);

    const aligned = { min: 44.6, max: 86.6, step: 1 };
    expect(stepPresetTemperature(aligned, 86.6, -1)).toBe(85.6);

    const narrow = { min: 44.6, max: 45, step: 1 };
    expect(stepPresetTemperature(narrow, 44.6, 1)).toBe(45);
    expect(stepPresetTemperature(narrow, 45, -1)).toBe(44.6);

    expect(stepPresetTemperature(unaligned, 85.2, 1)).toBe(85.6);
    expect(stepPresetTemperature(unaligned, 85.2, -1)).toBe(84.6);

    const quarter = { min: 5, max: 30, step: 0.25 };
    for (const [direction, expected] of [
      [1, 21],
      [-1, 19],
    ] as const) {
      let value = 20;
      for (let count = 0; count < 4; count++) {
        value = stepPresetTemperature(quarter, value, direction);
      }
      expect(value).toBe(expected);
    }

    const tenth = { min: 5, max: 30, step: 0.1 };
    let val = 20;
    for (let count = 0; count < 3; count++) {
      val = stepPresetTemperature(tenth, val, 1);
    }
    expect(val).toBe(20.3);
    for (let count = 0; count < 3; count++) {
      val = stepPresetTemperature(tenth, val, -1);
    }
    expect(val).toBe(20);
  });

  it("clamps dual preset adjustments against aligned and unaligned bounds", () => {
    const unaligned = { min: 44.6, max: 86, step: 1 };
    expect(clampPresetToBound(unaligned, 85.6, 85, "upper")).toBe(84.6);
    expect(clampPresetToBound(unaligned, 85.6, 86, "upper")).toBe(85.6);
    expect(clampPresetToBound(unaligned, 84.6, 85, "lower")).toBe(85.6);
    expect(clampPresetToBound(unaligned, 45.6, 44, "upper")).toBe(44.6);
    expect(clampPresetToBound(unaligned, 84.6, 87, "lower")).toBe(86);

    const aligned = { min: 5, max: 30, step: 0.5 };
    expect(clampPresetToBound(aligned, 24.5, 24, "upper")).toBe(24);
    expect(clampPresetToBound(aligned, 19.5, 20, "lower")).toBe(20);
  });
});

it("displays a fractional preset value even with a whole degree step", () => {
  const value = 44.6;
  expect(
    new Intl.NumberFormat(
      "en-US",
      presetTemperatureFormatOptions(value, 1),
    ).format(value),
  ).toBe("44.6");
});
