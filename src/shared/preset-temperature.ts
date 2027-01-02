import memoizeOne from "memoize-one";
import type { HomeAssistant } from "mushroom-cards/src/ha";
import type { SharedBtCardConfig } from "./config";

export interface ActivePresetTarget {
  mode: string;
  entityId?: string;
  lowEntityId?: string;
  highEntityId?: string;
}

const findPresetNumbers = memoizeOne(
  (entities: HomeAssistant["entities"], deviceId: string, mode: string) => {
    const key = `preset_${mode}`;
    const minKey = `${key}_min`;
    const maxKey = `${key}_max`;
    const found: { single?: string; min?: string; max?: string } = {};
    for (const [id, entry] of Object.entries(entities)) {
      if (
        !id.startsWith("number.") ||
        entry.device_id !== deviceId ||
        entry.platform !== "better_thermostat"
      ) {
        continue;
      }
      if (entry.translation_key === key) found.single = id;
      else if (entry.translation_key === minKey) found.min = id;
      else if (entry.translation_key === maxKey) found.max = id;
    }
    return found;
  },
);

export function controlsActivePreset(config: SharedBtCardConfig | undefined) {
  return (
    config?.control_active_preset ?? Boolean(config?.preset_temperature_entity)
  );
}

export function getActivePresetTarget(
  hass: HomeAssistant | undefined,
  climateEntityId: string | undefined,
  config: SharedBtCardConfig | undefined,
): ActivePresetTarget | undefined {
  // A previously configured preset entity opts the card into automatic mode.
  if (!hass || !climateEntityId || !controlsActivePreset(config))
    return undefined;

  const climate = hass.states[climateEntityId];
  const mode = climate?.attributes.preset_mode;
  if (typeof mode !== "string" || !mode || mode === "none") return undefined;

  // Translation keys stay stable when entity IDs are localized or renamed.
  const deviceId = hass.entities?.[climateEntityId]?.device_id;
  if (!deviceId) return { mode, entityId: undefined };

  const found = findPresetNumbers(hass.entities, deviceId, mode);
  if (climate.state === "heat_cool" && found.min && found.max) {
    return { mode, lowEntityId: found.min, highEntityId: found.max };
  }
  const channelEntity =
    climate.state === "cool"
      ? found.max
      : climate.state === "heat_cool"
        ? (found.min ?? found.max)
        : found.min;
  return { mode, entityId: found.single ?? channelEntity };
}

export function getPresetTemperature(hass: HomeAssistant, entityId: string) {
  if (!entityId.startsWith("number.")) return undefined;
  const entity = hass.states[entityId];
  if (!entity?.state.trim()) return undefined;
  const value = Number(entity.state);
  const { min, max, step } = entity.attributes;
  if (
    !Number.isFinite(value) ||
    !Number.isFinite(min) ||
    !Number.isFinite(max) ||
    !Number.isFinite(step) ||
    min >= max ||
    step <= 0
  ) {
    return undefined;
  }

  return {
    value,
    min,
    max,
    step,
    name: entity.attributes.friendly_name ?? entityId,
    unit: entity.attributes.unit_of_measurement,
  };
}

function fractionDigits(value: number): number {
  const [coefficient, exponent = "0"] = value.toString().split("e");
  const decimals = coefficient.split(".")[1]?.length ?? 0;
  return Math.max(0, decimals - Number(exponent));
}

export function presetTemperatureFormatOptions(
  value: number,
  step: number,
): Intl.NumberFormatOptions {
  const stepDigits = Math.min(fractionDigits(step), 20);
  return {
    minimumFractionDigits: stepDigits,
    maximumFractionDigits: Math.min(
      Math.max(stepDigits, fractionDigits(value)),
      20,
    ),
  };
}

export function snapPresetTemperature(
  { min, max, step }: { min: number; max: number; step: number },
  value: number,
): number {
  if (value <= min) return min;
  if (value >= max) return max;
  const snapped = min + Math.round((value - min) / step) * step;
  return Math.min(max, Math.max(min, Number(snapped.toPrecision(15))));
}

export function stepPresetTemperature(
  { min, max, step }: { min: number; max: number; step: number },
  current: number,
  direction: 1 | -1,
): number {
  const eps = 1e-9;
  if (direction > 0) {
    if (current >= max) return max;
    if (current < min) return min;
    const nextIndex = Math.floor((current - min) / step + eps) + 1;
    const next = min + nextIndex * step;
    return next >= max ? max : Number(next.toPrecision(15));
  }
  if (current <= min) return min;
  if (current > max) return max;
  const prevIndex = Math.ceil((current - min) / step - eps) - 1;
  const prev = min + prevIndex * step;
  return prev <= min ? min : Number(prev.toPrecision(15));
}

export function clampPresetToBound(
  range: { min: number; max: number; step: number },
  value: number,
  bound: number,
  side: "upper" | "lower",
): number {
  const snapped = snapPresetTemperature(range, value);
  if (side === "upper") {
    if (snapped <= bound) return snapped;
    if (bound <= range.min) return range.min;
    const atBound = snapPresetTemperature(range, bound);
    return atBound <= bound ? atBound : stepPresetTemperature(range, bound, -1);
  }
  if (snapped >= bound) return snapped;
  if (bound >= range.max) return range.max;
  const atBound = snapPresetTemperature(range, bound);
  return atBound >= bound ? atBound : stepPresetTemperature(range, bound, 1);
}

export function setPresetTemperature(
  hass: HomeAssistant,
  entityId: string,
  value: number,
) {
  const preset = getPresetTemperature(hass, entityId);
  if (!preset || !Number.isFinite(value)) return;

  return hass.callService("number", "set_value", {
    entity_id: entityId,
    value: snapPresetTemperature(preset, value),
  });
}
