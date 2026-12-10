import type { HomeAssistant } from "mushroom-cards/src/ha";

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

export function snapPresetTemperature(
  { min, max, step }: { min: number; max: number; step: number },
  value: number,
): number {
  const snapped = min + Math.round((value - min) / step) * step;
  return Math.min(max, Math.max(min, Number(snapped.toPrecision(15))));
}

export function setPresetTemperature(
  hass: HomeAssistant,
  entityId: string,
  value: number,
): void {
  const preset = getPresetTemperature(hass, entityId);
  if (!preset || !Number.isFinite(value)) return;

  hass.callService("number", "set_value", {
    entity_id: entityId,
    value: snapPresetTemperature(preset, value),
  });
}
