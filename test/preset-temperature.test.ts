import { describe, expect, it } from "bun:test";
import type { HomeAssistant } from "mushroom-cards/src/ha";
import {
  getActivePresetTarget,
  presetTemperatureFormatOptions,
  snapPresetTemperature,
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
});

it("displays a fractional preset value even with a whole degree step", () => {
  const value = 44.6;
  expect(
    new Intl.NumberFormat("en-US", presetTemperatureFormatOptions(value, 1))
      .format(value),
  ).toBe("44.6");
});
