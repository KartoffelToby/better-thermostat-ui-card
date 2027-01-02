import { css } from "lit";
import { HvacAction, HvacMode } from "mushroom-cards/src/ha";
import { BtClimateEntity, isEcoModeActive } from "./climate";
import { computeCssColor } from "./color";

// Modes the card colors/icons: hvac modes plus BT preset modes.
export type ClimateMode =
  | HvacMode
  | "none"
  | "eco"
  | "away"
  | "boost"
  | "sleep"
  | "comfort"
  | "activity"
  | "home";

// Keyed by string: HA reports actions beyond mushroom's HvacAction union
// (preheating, defrosting, fan).
export const CLIMATE_HVAC_ACTION_TO_MODE: Record<string, HvacMode> = {
  cooling: "cool",
  defrosting: "heat",
  drying: "dry",
  fan: "fan_only",
  heating: "heat",
  idle: "off",
  off: "off",
  preheating: "heat",
};

// Every color the cards render — 7 hvac modes + 7 BT presets. Each key has a
// --bt-color-<key> CSS variable (underscores become dashes) that themes and
// the `colors:` card config can override.
export const CLIMATE_HVAC_COLOR_KEYS = [
  "auto",
  "cool",
  "dry",
  "fan_only",
  "heat",
  "heat_cool",
  "off",
] as const;

export const CLIMATE_PRESET_COLOR_KEYS = [
  "eco",
  "away",
  "boost",
  "sleep",
  "comfort",
  "activity",
  "home",
] as const;

export const CLIMATE_EXTRA_COLOR_KEYS = [
  "idle",
  "summer",
  "window_open",
  "anomaly",
  "humidity",
] as const;

export const CLIMATE_COLOR_KEYS = [
  ...CLIMATE_HVAC_COLOR_KEYS,
  ...CLIMATE_PRESET_COLOR_KEYS,
  ...CLIMATE_EXTRA_COLOR_KEYS,
] as const;

export type ClimateColorKey = (typeof CLIMATE_COLOR_KEYS)[number];

export type ClimateColorValue = string | number[];

export type ClimateColorsConfig = Partial<
  Record<ClimateColorKey, ClimateColorValue>
>;

const CLIMATE_COLOR_KEY_SET = new Set<string>(CLIMATE_COLOR_KEYS);

const COLOR_VAR_MAP = new Map<string, string>(
  CLIMATE_COLOR_KEYS.map((key) => [
    key,
    `var(--bt-color-${key.replace(/_/g, "-")})`,
  ]),
);

export function climateColor(mode: ClimateMode | string): string {
  return COLOR_VAR_MAP.get(mode) ?? "var(--bt-color-off)";
}

export function climateActionColor(action: HvacAction | string): string {
  if (action === "idle") return COLOR_VAR_MAP.get("idle")!;
  return climateColor(CLIMATE_HVAC_ACTION_TO_MODE[action] ?? "off");
}

export function climateStateColor(stateObj: { state: string }): string {
  if (stateObj.state === "unavailable") {
    return "var(--state-unavailable-color)";
  }
  return climateColor(stateObj.state);
}

export function climateColorOverrides(
  colors?: ClimateColorsConfig,
): Record<string, string> {
  const styles: Record<string, string> = {};
  if (!colors) return styles;
  for (const [key, value] of Object.entries(colors)) {
    if (!CLIMATE_COLOR_KEY_SET.has(key)) {
      continue;
    }
    const isValidString = typeof value === "string" && value.length > 0;
    const isValidTuple =
      Array.isArray(value) &&
      value.length === 3 &&
      value.every((v) => typeof v === "number" && Number.isFinite(v));
    if (!isValidString && !isValidTuple) {
      continue;
    }
    styles[`--bt-color-${key.replace(/_/g, "-")}`] = computeCssColor(value);
  }
  return styles;
}

export interface AccentColors {
  stateColor: string;
  actionColor: string;
}

export function resolveActiveAccentColors(
  stateObj: BtClimateEntity,
  opStatus: { kind: string },
): AccentColors {
  if (opStatus.kind === "fault") {
    return {
      stateColor: "var(--bt-color-anomaly)",
      actionColor: "var(--bt-color-anomaly)",
    };
  }
  if (
    opStatus.kind === "airing_finished" ||
    opStatus.kind === "suspected_window" ||
    opStatus.kind === "devices_released"
  ) {
    return {
      stateColor: "var(--warning-color, #ffa600)",
      actionColor: "var(--warning-color, #ffa600)",
    };
  }
  if (opStatus.kind === "window_open" || opStatus.kind === "door_open") {
    return {
      stateColor: "var(--bt-color-window-open)",
      actionColor: "var(--bt-color-window-open)",
    };
  }
  if (opStatus.kind === "valve_maintenance") {
    return {
      stateColor: "var(--info-color)",
      actionColor: "var(--info-color)",
    };
  }
  if (opStatus.kind === "summer") {
    return {
      stateColor: "var(--bt-color-summer)",
      actionColor: "var(--bt-color-summer)",
    };
  }
  if (stateObj.state === "off") {
    const offColor = climateColor("off");
    return { stateColor: offColor, actionColor: offColor };
  }
  const preset = stateObj.attributes.preset_mode;
  if (preset != null && preset !== "none") {
    const presetColor = climateColor(preset);
    return { stateColor: presetColor, actionColor: presetColor };
  }
  if (isEcoModeActive(stateObj)) {
    const ecoColor = climateColor("eco");
    return { stateColor: ecoColor, actionColor: ecoColor };
  }
  const hvacAction = stateObj.attributes.hvac_action;
  if (hvacAction && hvacAction !== "off") {
    return {
      stateColor:
        hvacAction === "idle"
          ? climateStateColor(stateObj)
          : climateActionColor(hvacAction),
      actionColor: climateActionColor(hvacAction),
    };
  }
  const stateColor = climateStateColor(stateObj);
  return { stateColor, actionColor: stateColor };
}

// Defaults defined in terms of the legacy RGB-triplet chain
// (--rgb-state-climate-* from mushroom/HA themes, --bt-state-* from
// btStateColorsStyle) so default rendering stays pixel-identical and existing
// theme overrides keep working. Added to the two cards' static styles only —
// inner controls consume the inherited variables.
export const climateColorDefaultStyles = css`
  :host {
    --bt-color-auto: rgb(var(--rgb-state-climate-auto));
    --bt-color-cool: rgb(var(--rgb-state-climate-cool));
    --bt-color-dry: rgb(var(--rgb-state-climate-dry));
    --bt-color-fan-only: rgb(var(--rgb-state-climate-fan-only));
    --bt-color-heat: rgb(var(--rgb-state-climate-heat));
    --bt-color-heat-cool: rgb(var(--rgb-state-climate-heat-cool));
    --bt-color-off: rgb(var(--rgb-state-climate-off));
    --bt-color-idle: rgb(var(--rgb-state-climate-idle));
    --bt-color-eco: rgb(var(--bt-state-eco));
    --bt-color-away: rgb(var(--bt-state-away));
    --bt-color-boost: rgb(var(--bt-state-boost));
    --bt-color-sleep: rgb(var(--bt-state-sleep));
    --bt-color-comfort: rgb(var(--bt-state-comfort));
    --bt-color-activity: rgb(var(--bt-state-activity));
    --bt-color-home: rgb(var(--bt-state-home));
    --bt-color-grey: rgb(var(--rgb-grey));
    --bt-color-summer: #ffb300;
    --bt-color-window-open: var(--info-color);
    --bt-color-anomaly: var(--error-color, #f44336);
    --bt-color-humidity: #6fa3d6;
    --bt-badge-background: #202020;
  }
`;

export const CLIMATE_HVAC_MODE_ICONS: Partial<Record<ClimateMode, string>> = {
  none: "mdi:auto-mode",
  auto: "mdi:thermostat-auto",
  cool: "mdi:snowflake",
  dry: "mdi:water-percent",
  fan_only: "mdi:fan",
  heat: "mdi:fire",
  heat_cool: "mdi:sun-snowflake-variant",
  off: "mdi:power",
  eco: "mdi:leaf",
  away: "mdi:account-arrow-right",
  boost: "mdi:rocket-launch",
  sleep: "mdi:bed",
  comfort: "mdi:sofa",
  activity: "mdi:motion-sensor",
  home: "mdi:home",
};

export const CLIMATE_HVAC_ACTION_ICONS: Record<HvacAction, string> = {
  cooling: "mdi:snowflake",
  drying: "mdi:water-percent",
  heating: "mdi:fire",
  idle: "mdi:clock-outline",
  off: "mdi:power",
};

export function getHvacModeIcon(hvacMode: ClimateMode | string): string {
  return CLIMATE_HVAC_MODE_ICONS[hvacMode as ClimateMode] ?? "mdi:thermostat";
}

export function getHvacActionIcon(hvacAction: HvacAction | string): string {
  const icon = CLIMATE_HVAC_ACTION_ICONS[hvacAction as HvacAction];
  if (icon) return icon;
  // Actions beyond mushroom's union (fan, preheating, defrosting) use the
  // icon of the mode they imply.
  const mode = CLIMATE_HVAC_ACTION_TO_MODE[hvacAction];
  return mode ? getHvacModeIcon(mode) : "";
}
