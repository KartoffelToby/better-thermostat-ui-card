import { HomeAssistant } from "mushroom-cards/src/ha";

export interface ExternalSensorsConfig {
  window_sensor?: string;
  humidity_sensor?: string;
  disable_humidity?: boolean;
}

// Better Thermostat entities always expose `call_for_heat`; anything else is
// treated as a plain climate entity that may rely on user-configured sensors.
export function isBtEntity(stateObj: any): boolean {
  return stateObj?.attributes?.call_for_heat !== undefined;
}

// Stub entity for the card picker preview: prefer a Better Thermostat entity,
// fall back to the first climate entity.
export function findBtStubEntity(hass: HomeAssistant): string | undefined {
  const climates = Object.keys(hass.states).filter(
    (e) => e.split(".")[0] === "climate",
  );
  return climates.find((e) => isBtEntity(hass.states[e])) ?? climates[0];
}

const SENSOR_OPEN_STATES = ["on", "open", "true"];

// Only an actual boolean true or an explicit "true"-like string counts;
// Boolean() would treat strings such as "false" as open.
function isOpenAttribute(value: unknown): boolean {
  return (
    value === true ||
    (typeof value === "string" &&
      SENSOR_OPEN_STATES.includes(value.toLowerCase()))
  );
}

export function isWindowOpen(
  hass: HomeAssistant | undefined,
  stateObj: any,
  config?: ExternalSensorsConfig,
): boolean {
  if (isBtEntity(stateObj)) {
    return (
      isOpenAttribute(stateObj.attributes?.window_open) ||
      stateObj.attributes?.heating_blocked_by === "window"
    );
  }
  const sensorId = config?.window_sensor;
  if (!sensorId) return false;
  const sensor = hass?.states?.[sensorId];
  if (!sensor) return false;
  return SENSOR_OPEN_STATES.includes(String(sensor.state).toLowerCase());
}

export function isDoorOpen(
  stateObj: { attributes?: Record<string, unknown> } | undefined,
): boolean {
  return (
    isBtEntity(stateObj) &&
    (isOpenAttribute(stateObj?.attributes?.door_open) ||
      stateObj?.attributes?.heating_blocked_by === "door")
  );
}

export function isAiringFinished(
  hass: HomeAssistant | undefined,
  stateObj: any,
  config?: ExternalSensorsConfig,
): boolean {
  return (
    isBtEntity(stateObj) &&
    stateObj.attributes?.airing === "finished" &&
    isWindowOpen(hass, stateObj, config)
  );
}

export function isValveMaintenance(
  stateObj: { attributes?: Record<string, unknown> } | undefined,
): boolean {
  return (
    isBtEntity(stateObj) &&
    stateObj?.attributes?.heating_blocked_by === "valve_maintenance"
  );
}

export function isDevicesReleased(
  stateObj: { attributes?: Record<string, unknown> } | undefined,
): boolean {
  return (
    isBtEntity(stateObj) &&
    (stateObj?.attributes?.devices_released === true ||
      stateObj?.attributes?.heating_blocked_by === "devices_released")
  );
}

export function isSummerMode(
  stateObj: { attributes?: Record<string, unknown> } | undefined,
): boolean {
  return (
    stateObj?.attributes?.call_for_heat === false ||
    (isBtEntity(stateObj) &&
      stateObj?.attributes?.heating_blocked_by === "no_call_for_heat")
  );
}

export function formatHumidity(
  hass: HomeAssistant | undefined,
  stateObj: any,
  config?: ExternalSensorsConfig,
): string | undefined {
  if (!hass || config?.disable_humidity) return undefined;
  if (stateObj?.attributes?.current_humidity != null) {
    // Unlike a sensor entity (formatted below with the user's registry
    // display-precision), the climate attribute carries the integration's
    // raw value and has no precision setting — some integrations report
    // "58.49". Whole percent is the sensible display for relative humidity.
    const humidity = Number(stateObj.attributes.current_humidity);
    return hass.formatEntityAttributeValue(
      stateObj,
      "current_humidity",
      Number.isFinite(humidity) ? Math.round(humidity) : undefined,
    );
  }
  if (!isBtEntity(stateObj) && config?.humidity_sensor) {
    const sensor = hass.states?.[config.humidity_sensor];
    if (sensor && !isNaN(Number(sensor.state))) {
      return hass.formatEntityState(sensor);
    }
  }
  return undefined;
}
