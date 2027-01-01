import {
  mdiAlert,
  mdiBatteryAlert,
  mdiDoorOpen,
  mdiHandBackRight,
  mdiPipeLeak,
  mdiRadiatorOff,
  mdiValve,
  mdiWeatherWindy,
  mdiWhiteBalanceSunny,
  mdiWifiStrengthOffOutline,
  mdiWindowOpenVariant,
  mdiWindowShutterAlert,
} from "@mdi/js";
import type { HomeAssistant } from "mushroom-cards/src/ha";
import {
  isAiringFinished,
  isDevicesReleased,
  isDoorOpen,
  isSummerMode,
  isValveMaintenance,
  isWindowOpen,
} from "./bt";
import type { BtClimateEntity } from "./climate";
import type { SharedBtCardConfig } from "./config";
import { computeEntityName } from "./entity-name";
import { localize } from "./localize";

interface BatteryState {
  battery: string;
}

export interface LowBatteryEntity {
  name: string;
  battery: number;
}

export type BtAnomalyCode =
  | "no_heat_delivery"
  | "valve_stuck_open"
  | "unexpected_rapid_loss"
  | "sustained_parasitic_loss";

export type BtAlertSeverity = "error" | "warning";

export interface BtAnomalyInfo {
  code: BtAnomalyCode;
  severity: BtAlertSeverity;
  icon: string;
  iconPath: string;
  trvEntityIds: string[];
}

export type BtAlertKind =
  "anomaly" | "connection_lost" | "degraded_mode" | "low_battery";

export interface BtAlertItem {
  id: string;
  kind: BtAlertKind;
  severity: BtAlertSeverity;
  icon: string;
  iconPath: string;
  tooltip: string;
  targetEntityId: string;
  anomalyCode?: BtAnomalyCode;
}

export type BtOperationalKind =
  | "fault"
  | "airing_finished"
  | "window_open"
  | "door_open"
  | "suspected_window"
  | "valve_maintenance"
  | "devices_released"
  | "summer"
  | "normal";

export interface BtOperationalStatus {
  kind: BtOperationalKind;
  alerts: BtAlertItem[];
  primaryFault?: BtAnomalyInfo;
  hasCriticalFault: boolean;
  statusIcon?: string;
  statusIconPath?: string;
  statusLabel?: string;
  statusColor?: string;
}

const ANOMALY_META: Record<
  BtAnomalyCode,
  {
    priority: number;
    severity: BtAlertSeverity;
    icon: string;
    iconPath: string;
  }
> = {
  no_heat_delivery: {
    priority: 0,
    severity: "error",
    icon: "mdi:radiator-off",
    iconPath: mdiRadiatorOff,
  },
  valve_stuck_open: {
    priority: 1,
    severity: "error",
    icon: "mdi:pipe-leak",
    iconPath: mdiPipeLeak,
  },
  unexpected_rapid_loss: {
    priority: 2,
    severity: "warning",
    icon: "mdi:window-open-variant",
    iconPath: mdiWindowOpenVariant,
  },
  sustained_parasitic_loss: {
    priority: 3,
    severity: "warning",
    icon: "mdi:weather-windy",
    iconPath: mdiWeatherWindy,
  },
};

const MAX_CACHE_ENTRIES = 64;

function setBoundedCache<V>(cache: Map<string, V>, key: string, value: V): V {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
  return value;
}

const batteryStringCache = new Map<
  string,
  Array<{ name: string; rawBattery: string }> | undefined
>();
const errorStringCache = new Map<string, string | undefined>();
const attrsBatteryCache = new WeakMap<
  object,
  Array<{ name: string; rawBattery: string }> | undefined
>();
const attrsErrorCache = new WeakMap<object, string | undefined>();
const attrsAnomalyCache = new WeakMap<object, BtAnomalyInfo[]>();

function isAnomalyCode(value: unknown): value is BtAnomalyCode {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(ANOMALY_META, value)
  );
}

function parseBatteryEntries(
  batteriesRaw: string | undefined,
): Array<{ name: string; rawBattery: string }> | undefined {
  if (typeof batteriesRaw !== "string") return undefined;
  if (batteryStringCache.has(batteriesRaw)) {
    return batteryStringCache.get(batteriesRaw);
  }
  try {
    const parsed = JSON.parse(batteriesRaw) as Record<string, BatteryState>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return setBoundedCache(batteryStringCache, batteriesRaw, undefined);
    }
    const entries = Object.entries(parsed).map(([name, data]) => ({
      name,
      rawBattery: data?.battery,
    }));
    return setBoundedCache(batteryStringCache, batteriesRaw, entries);
  } catch (_e) {
    return setBoundedCache(batteryStringCache, batteriesRaw, undefined);
  }
}

function findLowBattery(
  entries: Array<{ name: string; rawBattery: string }> | undefined,
  threshold: number,
): LowBatteryEntity | undefined {
  if (!entries) return undefined;
  for (const { name, rawBattery } of entries) {
    const battery =
      rawBattery === "on"
        ? threshold - 1
        : rawBattery === "off"
          ? 100
          : parseFloat(rawBattery);
    if (battery < threshold) {
      return { name, battery };
    }
  }
  return undefined;
}

export function parseLowBattery(
  batteriesRaw: string | undefined,
  threshold: number,
): LowBatteryEntity | undefined {
  return findLowBattery(parseBatteryEntries(batteriesRaw), threshold);
}

export function parseErrorEntityId(
  errorsRaw: string | undefined,
): string | undefined {
  if (typeof errorsRaw !== "string") return undefined;
  if (errorStringCache.has(errorsRaw)) {
    return errorStringCache.get(errorsRaw);
  }
  try {
    const errors = JSON.parse(errorsRaw);
    if (!Array.isArray(errors) || errors.length === 0) {
      return setBoundedCache(errorStringCache, errorsRaw, undefined);
    }
    const first = errors[0];
    let result: string | undefined;
    if (typeof first === "string") {
      result = first;
    } else if (typeof first === "object" && first !== null) {
      result = first.entity_id || first.entity || first.name;
    }
    return setBoundedCache(errorStringCache, errorsRaw, result);
  } catch (_e) {
    return setBoundedCache(errorStringCache, errorsRaw, undefined);
  }
}

export function parseAnomalies(
  anomaliesRaw: unknown,
  trvAnomaliesRaw?: unknown,
): BtAnomalyInfo[] {
  const trvsByCode = new Map<BtAnomalyCode, Set<string>>();

  const registerCode = (code: unknown, trvId?: string) => {
    if (!isAnomalyCode(code)) return;
    let set = trvsByCode.get(code);
    if (!set) {
      set = new Set<string>();
      trvsByCode.set(code, set);
    }
    if (trvId) set.add(trvId);
  };

  if (Array.isArray(anomaliesRaw)) {
    for (const item of anomaliesRaw) {
      registerCode(item);
    }
  }

  if (
    trvAnomaliesRaw &&
    typeof trvAnomaliesRaw === "object" &&
    !Array.isArray(trvAnomaliesRaw)
  ) {
    for (const [trvId, codes] of Object.entries(
      trvAnomaliesRaw as Record<string, unknown>,
    )) {
      if (!Array.isArray(codes)) continue;
      for (const code of codes) {
        registerCode(code, trvId);
      }
    }
  }

  return [...trvsByCode.entries()]
    .map(([code, trvs]) => {
      const meta = ANOMALY_META[code];
      return {
        code,
        severity: meta.severity,
        icon: meta.icon,
        iconPath: meta.iconPath,
        trvEntityIds: [...trvs].sort(),
      };
    })
    .sort(
      (a, b) => ANOMALY_META[a.code].priority - ANOMALY_META[b.code].priority,
    );
}

export function getLowBattery(
  entity: BtClimateEntity,
  config?: SharedBtCardConfig,
): LowBatteryEntity | undefined {
  if (config?.debug_battery) return { name: "Debug Battery", battery: 5 };
  if (config?.disable_battery_warning) return undefined;
  const attrs = entity.attributes;
  if (!attrs) return undefined;
  let entries: Array<{ name: string; rawBattery: string }> | undefined;
  if (attrsBatteryCache.has(attrs)) {
    entries = attrsBatteryCache.get(attrs);
  } else {
    entries = parseBatteryEntries(attrs.batteries);
    attrsBatteryCache.set(attrs, entries);
  }
  return findLowBattery(entries, config?.low_battery_threshold ?? 10);
}

export function getErrorEntityId(
  entity: BtClimateEntity,
  config?: SharedBtCardConfig,
): string | undefined {
  if (config?.debug_connection) return "Debug Connection";
  if (config?.disable_connection_lost_warning) return undefined;
  const attrs = entity.attributes;
  if (!attrs) return undefined;
  if (attrsErrorCache.has(attrs)) {
    return attrsErrorCache.get(attrs);
  }
  const result = parseErrorEntityId(attrs.errors);
  attrsErrorCache.set(attrs, result);
  return result;
}

export function isDegraded(
  entity: BtClimateEntity,
  config?: SharedBtCardConfig,
): boolean {
  return (
    !!config?.debug_degraded ||
    (!config?.disable_degraded_warning &&
      entity.attributes?.degraded_mode === true)
  );
}

export function getAnomalies(
  entity: BtClimateEntity,
  config?: SharedBtCardConfig,
): BtAnomalyInfo[] {
  if (config?.debug_anomaly) {
    const code: BtAnomalyCode = isAnomalyCode(config.debug_anomaly)
      ? config.debug_anomaly
      : "no_heat_delivery";
    const meta = ANOMALY_META[code];
    return [
      {
        code,
        severity: meta.severity,
        icon: meta.icon,
        iconPath: meta.iconPath,
        trvEntityIds: [],
      },
    ];
  }
  if (config?.disable_anomaly_warning) return [];
  const attrs = entity.attributes;
  if (!attrs) return [];
  const cached = attrsAnomalyCache.get(attrs);
  if (cached) return cached;
  const parsed = parseAnomalies(attrs.anomalies, attrs.trv_anomalies);
  attrsAnomalyCache.set(attrs, parsed);
  return parsed;
}

function formatEntityLabel(
  hass: HomeAssistant | undefined,
  entityId: string,
): string {
  return (
    computeEntityName(hass, hass?.states?.[entityId], undefined) || entityId
  );
}

function formatAnomalyTooltip(
  hass: HomeAssistant | undefined,
  anomaly: BtAnomalyInfo,
): string {
  if (anomaly.trvEntityIds.length > 0) {
    const key = `extra_states.anomaly_${anomaly.code}_trv`;
    const names = anomaly.trvEntityIds
      .map((id) => formatEntityLabel(hass, id))
      .join(", ");
    const localized = localize({
      hass,
      string: key,
      search: "{name}",
      replace: names,
    });
    if (localized !== key) return localized;
  }
  return localize({ hass, string: `extra_states.anomaly_${anomaly.code}` });
}

function anomalyToAlert(
  hass: HomeAssistant | undefined,
  entity: BtClimateEntity,
  anomaly: BtAnomalyInfo,
): BtAlertItem {
  return {
    id: `anomaly:${anomaly.code}`,
    kind: "anomaly",
    severity: anomaly.severity,
    icon: anomaly.icon,
    iconPath: anomaly.iconPath,
    tooltip: formatAnomalyTooltip(hass, anomaly),
    targetEntityId:
      anomaly.trvEntityIds.length === 1
        ? anomaly.trvEntityIds[0]
        : entity.entity_id,
    anomalyCode: anomaly.code,
  };
}

export function getBtAlerts(
  hass: HomeAssistant | undefined,
  entity: BtClimateEntity,
  config?: SharedBtCardConfig,
  precomputedAnomalies?: BtAnomalyInfo[],
): BtAlertItem[] {
  const anomalies = precomputedAnomalies ?? getAnomalies(entity, config);
  const alerts: BtAlertItem[] = [];

  for (const anomaly of anomalies) {
    if (anomaly.severity === "error") {
      alerts.push(anomalyToAlert(hass, entity, anomaly));
    }
  }

  const errorEntityId = getErrorEntityId(entity, config);
  if (errorEntityId) {
    alerts.push({
      id: "connection_lost",
      kind: "connection_lost",
      severity: "error",
      icon: "mdi:wifi-strength-off-outline",
      iconPath: mdiWifiStrengthOffOutline,
      tooltip: localize({
        hass,
        string: "extra_states.connection_lost",
        search: "{name}",
        replace: formatEntityLabel(hass, errorEntityId),
      }),
      targetEntityId: errorEntityId,
    });
  }

  if (isDegraded(entity, config)) {
    alerts.push({
      id: "degraded_mode",
      kind: "degraded_mode",
      severity: "warning",
      icon: "mdi:alert",
      iconPath: mdiAlert,
      tooltip: localize({ hass, string: "extra_states.degraded_mode" }),
      targetEntityId: entity.entity_id,
    });
  }

  for (const anomaly of anomalies) {
    if (anomaly.severity === "warning") {
      alerts.push(anomalyToAlert(hass, entity, anomaly));
    }
  }

  const lowBattery = getLowBattery(entity, config);
  if (lowBattery) {
    alerts.push({
      id: "low_battery",
      kind: "low_battery",
      severity: "error",
      icon: "mdi:battery-alert",
      iconPath: mdiBatteryAlert,
      tooltip: localize({
        hass,
        string: "extra_states.low_battery",
        search: "{name}",
        replace: lowBattery.name,
      }),
      targetEntityId: lowBattery.name,
    });
  }

  return alerts;
}

export function resolveBtOperationalStatus(
  hass: HomeAssistant | undefined,
  entity: BtClimateEntity,
  config?: SharedBtCardConfig,
): BtOperationalStatus {
  const anomalies = getAnomalies(entity, config);
  const alerts = getBtAlerts(hass, entity, config, anomalies);
  const primaryFault = anomalies.find((a) => a.severity === "error");

  if (primaryFault) {
    return {
      kind: "fault",
      alerts,
      primaryFault,
      hasCriticalFault: true,
      statusIcon: primaryFault.icon,
      statusIconPath: primaryFault.iconPath,
      statusLabel: localize({
        hass,
        string: `extra_states.anomaly_${primaryFault.code}`,
      }),
      statusColor: "var(--bt-color-anomaly)",
    };
  }

  if (isAiringFinished(hass, entity, config)) {
    return {
      kind: "airing_finished",
      alerts,
      hasCriticalFault: false,
      statusIcon: "mdi:window-shutter-alert",
      statusIconPath: mdiWindowShutterAlert,
      statusLabel: localize({ hass, string: "extra_states.airing_finished" }),
      statusColor: "var(--warning-color, #ffa600)",
    };
  }

  if (isWindowOpen(hass, entity, config)) {
    return {
      kind: "window_open",
      alerts,
      hasCriticalFault: false,
      statusIcon: "mdi:window-open-variant",
      statusIconPath: mdiWindowOpenVariant,
      statusLabel: localize({ hass, string: "extra_states.window_open" }),
      statusColor: "var(--bt-color-window-open)",
    };
  }

  if (isDoorOpen(entity)) {
    return {
      kind: "door_open",
      alerts,
      hasCriticalFault: false,
      statusIcon: "mdi:door-open",
      statusIconPath: mdiDoorOpen,
      statusLabel: localize({ hass, string: "extra_states.door_open" }),
      statusColor: "var(--bt-color-window-open)",
    };
  }

  const hasSuspectedWindow =
    !config?.disable_anomaly_warning &&
    (entity.attributes?.heating_blocked_by === "suspected_window" ||
      anomalies.some((a) => a.code === "unexpected_rapid_loss"));

  if (hasSuspectedWindow) {
    return {
      kind: "suspected_window",
      alerts,
      hasCriticalFault: false,
      statusIcon: "mdi:window-open-variant",
      statusIconPath: mdiWindowOpenVariant,
      statusLabel: localize({
        hass,
        string: "extra_states.anomaly_unexpected_rapid_loss",
      }),
      statusColor: "var(--warning-color, #ffa600)",
    };
  }

  if (isValveMaintenance(entity)) {
    return {
      kind: "valve_maintenance",
      alerts,
      hasCriticalFault: false,
      statusIcon: "mdi:valve",
      statusIconPath: mdiValve,
      statusLabel: localize({ hass, string: "extra_states.valve_maintenance" }),
      statusColor: "var(--info-color)",
    };
  }

  if (isDevicesReleased(entity)) {
    return {
      kind: "devices_released",
      alerts,
      hasCriticalFault: false,
      statusIcon: "mdi:hand-back-right",
      statusIconPath: mdiHandBackRight,
      statusLabel: localize({ hass, string: "extra_states.devices_released" }),
      statusColor: "var(--warning-color, #ffa600)",
    };
  }

  if (isSummerMode(entity)) {
    return {
      kind: "summer",
      alerts,
      hasCriticalFault: false,
      statusIcon: "mdi:white-balance-sunny",
      statusIconPath: mdiWhiteBalanceSunny,
      statusLabel: localize({ hass, string: "extra_states.summer" }),
      statusColor: "var(--bt-color-summer)",
    };
  }

  return {
    kind: "normal",
    alerts,
    hasCriticalFault: false,
  };
}
