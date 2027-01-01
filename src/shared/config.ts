import {
  any,
  array,
  boolean,
  number,
  object,
  optional,
  record,
  string,
  union,
} from "superstruct";
import { ClimateColorsConfig } from "./climate-colors";

export type SharedBtCardConfig = {
  features?: any[];
  hvac_modes?: string[];
  colors?: ClimateColorsConfig;
  collapsible_controls?: boolean;
  show_current_as_primary?: boolean;
  show_secondary?: boolean;
  disable_buttons?: boolean;
  disable_slider?: boolean;
  control_active_preset?: boolean;
  preset_temperature_entity?: string;
  disable_all_buttons?: boolean;
  disable_menu?: boolean;
  prevent_interaction_on_scroll?: boolean;
  disable_eco?: boolean;
  disable_humidity?: boolean;
  disable_presets?: boolean;
  disable_battery_warning?: boolean;
  disable_connection_lost_warning?: boolean;
  disable_degraded_warning?: boolean;
  disable_anomaly_warning?: boolean;
  low_battery_threshold?: number;
  debug_battery?: boolean;
  debug_connection?: boolean;
  debug_degraded?: boolean;
  debug_anomaly?: boolean | string;
  window_sensor?: string;
  humidity_sensor?: string;
};

export const sharedBtConfigStruct = object({
  features: optional(array(any())),
  hvac_modes: optional(array(string())),
  colors: optional(record(string(), union([string(), array(number())]))),
  collapsible_controls: optional(boolean()),
  show_current_as_primary: optional(boolean()),
  show_secondary: optional(boolean()),
  disable_buttons: optional(boolean()),
  disable_slider: optional(boolean()),
  control_active_preset: optional(boolean()),
  preset_temperature_entity: optional(string()),
  disable_all_buttons: optional(boolean()),
  disable_menu: optional(boolean()),
  prevent_interaction_on_scroll: optional(boolean()),
  disable_eco: optional(boolean()),
  disable_humidity: optional(boolean()),
  disable_presets: optional(boolean()),
  disable_battery_warning: optional(boolean()),
  disable_connection_lost_warning: optional(boolean()),
  disable_degraded_warning: optional(boolean()),
  disable_anomaly_warning: optional(boolean()),
  low_battery_threshold: optional(number()),
  debug_battery: optional(boolean()),
  debug_connection: optional(boolean()),
  debug_degraded: optional(boolean()),
  debug_anomaly: optional(union([boolean(), string()])),
  window_sensor: optional(string()),
  humidity_sensor: optional(string()),
});
