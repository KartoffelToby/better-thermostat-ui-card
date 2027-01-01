import { HomeAssistant } from "mushroom-cards/src/ha";
import { BtClimateEntity } from "../shared/climate";
import { ExternalSensorsConfig, formatHumidity } from "../shared/bt";
import {
  BtOperationalStatus,
  resolveBtOperationalStatus,
} from "../shared/bt-status";
import { localize } from "../shared/localize";

export function formatMiniStateDisplay(
  hass: HomeAssistant,
  stateObj: BtClimateEntity,
  config?: ExternalSensorsConfig,
  precomputedStatus?: BtOperationalStatus,
): string {
  const opStatus =
    precomputedStatus ?? resolveBtOperationalStatus(hass, stateObj, config);

  let stateDisplay = hass.formatEntityState(stateObj);
  if (
    stateObj.attributes.hvac_action &&
    stateObj.attributes.hvac_action !== "off"
  ) {
    stateDisplay = hass.formatEntityAttributeValue(stateObj, "hvac_action");
  }

  let statusText = opStatus.statusLabel;
  if (!statusText && opStatus.kind === "normal") {
    const parasitic = opStatus.alerts.find(
      (a) => a.anomalyCode === "sustained_parasitic_loss",
    );
    if (parasitic) {
      statusText = localize({
        hass,
        string: "extra_states.anomaly_sustained_parasitic_loss",
      });
    }
  }
  const statusLabel = statusText ? `(${statusText})` : "";

  let temperature = "";
  if (stateObj.attributes.current_temperature != null) {
    temperature =
      hass.formatEntityAttributeValue(stateObj, "current_temperature") ||
      `${stateObj.attributes.current_temperature} ${hass.config.unit_system.temperature}`;
  }

  const lead = [statusLabel, temperature].filter(Boolean).join(" ");
  const humidity = formatHumidity(hass, stateObj, config);
  const extras = [lead, humidity].filter(Boolean);
  if (extras.length) {
    stateDisplay += ` ⸱ ${extras.join(" ⸱ ")}`;
  }

  return stateDisplay;
}
