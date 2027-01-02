import { mdiAlert, mdiWhiteBalanceSunny, mdiWindowOpenVariant } from "@mdi/js";
import { getActivePresetTarget } from "../shared/preset-temperature";
import {
  css,
  CSSResultGroup,
  html,
  nothing,
  PropertyValues,
  TemplateResult,
} from "lit";
import { customElement, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { keyed } from "lit/directives/keyed.js";
import { styleMap } from "lit/directives/style-map.js";
import type { StyleInfo } from "lit/directives/style-map.js";
import {
  actionHandler,
  ActionHandlerEvent,
  computeRTL,
  fireEvent,
  handleAction,
  hasAction,
  HomeAssistant,
  HvacMode,
  isActive,
  isAvailable,
  LovelaceCard,
  LovelaceCardEditor,
} from "mushroom-cards/src/ha";
import { ensureElementLoaded } from "../shared/ensure-element-loaded";
import { computeAppearance } from "mushroom-cards/src/utils/appearance";
import { MushroomBaseCard } from "mushroom-cards/src/utils/base-card";
import { cardStyle } from "mushroom-cards/src/utils/card-styles";
import { registerCustomCard } from "mushroom-cards/src/utils/custom-cards";
import { computeEntityPicture } from "mushroom-cards/src/utils/info";
import { BetterThermostatUISmallCardConfig } from "./climate-card-config";
import { CLIMATE_CARD_EDITOR_NAME, CLIMATE_CARD_NAME } from "./const";
import "./controls/climate-hvac-modes-control";
import { isHvacModesVisible } from "./controls/climate-hvac-modes-control";
import "./controls/climate-temperature-control";
import { isTemperatureControlVisible } from "./controls/climate-temperature-control";
import {
  BtClimateEntity,
  orderHvacModes,
  setClimateMode,
} from "../shared/climate";
import {
  climateActionColor,
  climateColor,
  climateColorDefaultStyles,
  climateColorOverrides,
  getHvacActionIcon,
  getHvacModeIcon,
  resolveActiveAccentColors,
} from "../shared/climate-colors";
import { alphaColor } from "../shared/color";
import { findBtStubEntity } from "../shared/bt";
import {
  BtAlertItem,
  BtOperationalStatus,
  resolveBtOperationalStatus,
} from "../shared/bt-status";
import { shouldUpdateForHass } from "../shared/has-changed";
import {
  PresetOverlayController,
  presetOverlayStyle,
} from "../shared/preset-overlay";
import { computeEntityName } from "../shared/entity-name";
import { formatMiniStateDisplay } from "./state-display";
import {
  btAlertsStyle,
  btAnimationsStyle,
  btStateColorsStyle,
} from "../shared/styles";
import { filterModes } from "../normal/features/types";

type ClimateCardControl = "temperature_control" | "hvac_mode_control";

const CONTROLS_ICONS: Record<ClimateCardControl, string> = {
  temperature_control: "mdi:thermometer",
  hvac_mode_control: "mdi:thermostat",
};

registerCustomCard({
  type: CLIMATE_CARD_NAME,
  name: "Better Thermostat Mini Climate Card",
  description: "Card for climate entity",
});

@customElement(CLIMATE_CARD_NAME)
export class BetterThermostatUISmallCard
  extends MushroomBaseCard<BetterThermostatUISmallCardConfig, BtClimateEntity>
  implements LovelaceCard
{
  public static async getConfigElement(): Promise<LovelaceCardEditor> {
    await import("./climate-card-editor");
    return document.createElement(
      CLIMATE_CARD_EDITOR_NAME,
    ) as LovelaceCardEditor;
  }

  public static async getStubConfig(
    hass: HomeAssistant,
  ): Promise<BetterThermostatUISmallCardConfig> {
    return {
      type: `custom:${CLIMATE_CARD_NAME}`,
      entity: findBtStubEntity(hass),
    };
  }

  @state() private _activeControl?: ClimateCardControl;
  private _colorOverrides: Record<string, string> = {};
  private _presetOverlay = new PresetOverlayController(this);

  private get _hvacModes(): HvacMode[] {
    if (!this._stateObj) return [];
    const ordered = orderHvacModes(
      filterModes(
        this._stateObj.attributes.hvac_modes,
        this._config?.hvac_modes,
      ),
    );
    return ordered as HvacMode[];
  }

  private get _controls(): ClimateCardControl[] {
    if (!this._config || !this._stateObj) return [];

    const stateObj = this._stateObj;
    const controls: ClimateCardControl[] = [];
    if (
      !this._config.disable_buttons &&
      (this._activePresetTarget || isTemperatureControlVisible(stateObj)) &&
      this._config.show_temperature_control
    ) {
      controls.push("temperature_control");
    }
    if (isHvacModesVisible(stateObj, this._hvacModes)) {
      controls.push("hvac_mode_control");
    }
    return controls;
  }

  protected get hasControls(): boolean {
    return this._controls.length > 0;
  }

  private _onControlTap(ctrl: ClimateCardControl, e: Event): void {
    e.stopPropagation();
    this._activeControl = ctrl;
  }

  private _onAlertClick = (ev: Event) => {
    ev.stopPropagation();
    ev.preventDefault();
    const entityId = (ev.currentTarget as HTMLElement & { entityId?: string })
      .entityId;
    if (!entityId) return;
    fireEvent(this, "hass-more-info", { entityId });
  };

  private _onPresetAction = (e: ActionHandlerEvent) => {
    e.stopPropagation();
    const mode = (e.currentTarget as HTMLElement & { mode?: string }).mode;
    if (e.detail.action === "hold") {
      this._presetOverlay.setOpen(true);
    } else if (e.detail.action === "tap" && mode) {
      this.triggerModeChange(mode);
    }
  };

  private _onOpenPresetOverlayAction = (e: ActionHandlerEvent) => {
    e.stopPropagation();
    this._presetOverlay.setOpen(true);
  };

  setConfig(config: BetterThermostatUISmallCardConfig): void {
    super.setConfig({
      tap_action: {
        action: "toggle",
      },
      hold_action: {
        action: "more-info",
      },
      ...config,
    });
    this._colorOverrides = climateColorOverrides(this._config?.colors);
    this.updateActiveControl();
  }

  protected willUpdate(changedProperties: PropertyValues) {
    super.willUpdate(changedProperties);
    if (
      this.hass &&
      (changedProperties.has("hass") || changedProperties.has("_config"))
    ) {
      this.updateActiveControl();
    }
  }

  private get _activePresetTarget() {
    return getActivePresetTarget(this.hass, this._config?.entity, this._config);
  }

  protected shouldUpdate(changed: PropertyValues): boolean {
    if (changed.size === 1 && changed.has("hass")) {
      const oldHass = changed.get("hass") as HomeAssistant | undefined;
      const preset = this._activePresetTarget;
      return shouldUpdateForHass(oldHass, this.hass!, [
        this._config?.entity,
        this._config?.window_sensor,
        this._config?.humidity_sensor,
        preset?.entityId,
        preset?.lowEntityId,
        preset?.highEntityId,
      ]);
    }
    return true;
  }

  updateActiveControl() {
    const isActiveControlSupported = this._activeControl
      ? this._controls.includes(this._activeControl)
      : false;
    this._activeControl = isActiveControlSupported
      ? this._activeControl
      : this._controls[0];
  }

  private _handleAction(ev: ActionHandlerEvent) {
    handleAction(this, this.hass!, this._config!, ev.detail.action!);
  }

  protected render() {
    if (!this.hass || !this._config || !this._config.entity) {
      return nothing;
    }

    const stateObj = this._stateObj;

    if (!stateObj) {
      return this.renderNotFound(this._config);
    }

    const opStatus = resolveBtOperationalStatus(
      this.hass,
      stateObj,
      this._config,
    );
    const name = computeEntityName(this.hass, stateObj, this._config.name);
    const icon = this._config.icon;
    const baseAppearance = computeAppearance(this._config);
    const appearance =
      this._config.show_secondary === false
        ? { ...baseAppearance, secondary_info: "none" as const }
        : baseAppearance;
    const picture = computeEntityPicture(stateObj, appearance.icon_type);
    const stateDisplay = formatMiniStateDisplay(
      this.hass,
      stateObj,
      this._config,
      opStatus,
    );
    const rtl = computeRTL(this.hass);

    const isControlVisible =
      !this._config.disable_all_buttons &&
      (!this._config.collapsible_controls || isActive(stateObj)) &&
      this._controls.length;

    const presetModes = (stateObj.attributes.preset_modes ?? []).filter(
      (p: string) => p !== "none",
    );
    const activePreset = stateObj.attributes.preset_mode;
    const hasPresets = presetModes.length > 0;
    const isPresetOnlyVisible =
      !isControlVisible &&
      !this._config.disable_presets &&
      hasPresets &&
      (!this._config.collapsible_controls || isActive(stateObj));

    const { stateColor, actionColor } = resolveActiveAccentColors(
      stateObj,
      opStatus,
    );
    const hasCustomOffColor = Boolean(this._config.colors?.off);
    const isPlainOff =
      opStatus.kind === "normal" &&
      stateObj.state === "off" &&
      !hasCustomOffColor;

    const actionStyle: StyleInfo = {
      "--action-color": isPlainOff
        ? "rgba(0, 0, 0, 0)"
        : alphaColor(actionColor, 0.55),
    };
    if (
      opStatus.kind === "normal" &&
      activePreset !== undefined &&
      activePreset !== "none"
    ) {
      actionStyle["--bt-color-heat"] = climateColor(activePreset);
    } else if (opStatus.kind === "fault") {
      actionStyle["--bt-color-heat"] = "var(--bt-color-anomaly)";
    }

    const secondaryAlerts = isAvailable(stateObj)
      ? opStatus.alerts.slice(1)
      : [];

    return html`
      <ha-card
        class=${classMap({
          "fill-container": appearance.fill_container,
          "has-fault": opStatus.hasCriticalFault,
        })}
        style=${styleMap({
          ...this._colorOverrides,
          ...actionStyle,
        })}
      >
        <mushroom-card .appearance=${appearance} ?rtl=${rtl}>
          <div class="bt-mini-header" ?rtl=${rtl}>
            <mushroom-state-item
              ?rtl=${rtl}
              .appearance=${appearance}
              @action=${this._handleAction}
              .actionHandler=${actionHandler({
                hasHold: hasAction(this._config.hold_action),
                hasDoubleClick: hasAction(this._config.double_tap_action),
              })}
            >
              ${
                picture
                  ? this.renderPicture(picture)
                  : this.renderIcon(stateObj, stateColor, icon)
              }
              ${this.renderBadge(stateObj, opStatus)}
              ${this.renderStateInfo(stateObj, appearance, name, stateDisplay)}
            </mushroom-state-item>
            ${
              secondaryAlerts.length > 0
                ? this._renderSecondaryAlerts(secondaryAlerts)
                : nothing
            }
          </div>
          ${
            isControlVisible
              ? html`
                  <div class="actions" ?rtl=${rtl}>
                    ${this.renderActiveControl(stateObj)}
                    ${this.renderOtherControls()}
                  </div>
                `
              : isPresetOnlyVisible
                ? html`
                    <div class="actions" ?rtl=${rtl}>
                      ${this.renderPresetFeature(stateObj)}
                    </div>
                  `
                : nothing
          }

          <div
            class=${classMap({
              "preset-select": true,
              open: this._presetOverlay.open,
            })}
          >
            ${presetModes.map((mode: string, index: number) => {
              const isSelected = activePreset === mode;
              const color = isSelected
                ? climateColor(mode)
                : "var(--bt-color-grey)";
              const presetLabel =
                this.hass.formatEntityAttributeValue(
                  stateObj,
                  "preset_mode",
                  mode,
                ) || mode;
              return html`
                <mushroom-button
                  style=${styleMap({
                    "--bt-i": String(index),
                    "--icon-color": color,
                    "--bg-color": alphaColor(color, 0.2),
                  })}
                  title=${presetLabel}
                  aria-label=${presetLabel}
                  .mode=${mode}
                  .disabled=${!isAvailable(stateObj)}
                  .actionHandler=${actionHandler({ hasHold: true })}
                  @action=${this._onPresetAction}
                >
                  <ha-icon .icon=${getHvacModeIcon(mode)}></ha-icon>
                </mushroom-button>
              `;
            })}
          </div>
        </mushroom-card>
      </ha-card>
    `;
  }

  private _renderSecondaryAlerts(alerts: BtAlertItem[]) {
    return html`<div class="bt-mini-alerts">
      ${alerts.map(
        (alert) => html`
          <button
            type="button"
            class=${classMap({
              "bt-alert-chip": true,
              "bt-alert-chip--error": alert.severity === "error",
              "bt-alert-chip--warning": alert.severity === "warning",
              "bt-alert-chip--fault":
                alert.kind === "anomaly" && alert.severity === "error",
            })}
            title=${alert.tooltip}
            aria-label=${alert.tooltip}
            .entityId=${alert.targetEntityId}
            @click=${this._onAlertClick}
          >
            <ha-svg-icon .path=${alert.iconPath}></ha-svg-icon>
          </button>
        `,
      )}
    </div>`;
  }

  protected async firstUpdated(changedProperties: PropertyValues) {
    super.firstUpdated(changedProperties);

    await Promise.all([
      ensureElementLoaded(
        "mushroom-badge-icon",
        () => import("mushroom-cards/src/shared/badge-icon"),
      ),
      ensureElementLoaded(
        "mushroom-card",
        () => import("mushroom-cards/src/shared/card"),
      ),
      ensureElementLoaded(
        "mushroom-shape-avatar",
        () => import("mushroom-cards/src/shared/shape-avatar"),
      ),
      ensureElementLoaded(
        "mushroom-shape-icon",
        () => import("mushroom-cards/src/shared/shape-icon"),
      ),
      ensureElementLoaded(
        "mushroom-state-info",
        () => import("mushroom-cards/src/shared/state-info"),
      ),
      ensureElementLoaded(
        "mushroom-state-item",
        () => import("mushroom-cards/src/shared/state-item"),
      ),
      ensureElementLoaded(
        "mushroom-button",
        () => import("mushroom-cards/src/shared/button"),
      ),
    ]);
  }

  protected renderIcon(
    stateObj: BtClimateEntity,
    stateColor: string,
    icon?: string,
  ): TemplateResult {
    const available = isAvailable(stateObj);
    const iconStyle: StyleInfo = {
      "--icon-color": stateColor,
      "--shape-color": alphaColor(stateColor, 0.2),
    };

    return html`
      <mushroom-shape-icon
        slot="icon"
        .disabled=${!available}
        style=${styleMap(iconStyle)}
      >
        <ha-state-icon
          .hass=${this.hass}
          .stateObj=${stateObj}
          .icon=${icon}
        ></ha-state-icon>
      </mushroom-shape-icon>
    `;
  }

  protected renderBadge(
    entity: BtClimateEntity,
    opStatus?: BtOperationalStatus,
  ) {
    const unavailable = !isAvailable(entity);
    if (unavailable) {
      return super.renderBadge(entity);
    }

    const status =
      opStatus ?? resolveBtOperationalStatus(this.hass, entity, this._config);
    const primaryAlert = status.alerts[0];

    if (primaryAlert) {
      return html`
        <button
          type="button"
          slot="badge"
          class=${classMap({
            "bt-badge": true,
            "bt-badge--interactive": true,
            "bt-badge--error": primaryAlert.severity === "error",
            "bt-badge--warning": primaryAlert.severity === "warning",
            "bt-badge--fault":
              primaryAlert.kind === "anomaly" &&
              primaryAlert.severity === "error",
          })}
          title=${primaryAlert.tooltip}
          aria-label=${primaryAlert.tooltip}
          .entityId=${primaryAlert.targetEntityId}
          @click=${this._onAlertClick}
        >
          <ha-svg-icon .path=${primaryAlert.iconPath}></ha-svg-icon>
        </button>
      `;
    }

    return this.renderActionBadge(entity, status);
  }

  renderActionBadge(entity: BtClimateEntity, opStatus?: BtOperationalStatus) {
    const status =
      opStatus ?? resolveBtOperationalStatus(this.hass, entity, this._config);

    if (
      status.kind === "airing_finished" ||
      status.kind === "suspected_window" ||
      status.kind === "devices_released"
    ) {
      return html`
        <span
          slot="badge"
          class="bt-badge bt-badge--warning"
          title=${status.statusLabel ?? ""}
        >
          <ha-svg-icon .path=${status.statusIconPath ?? mdiAlert}></ha-svg-icon>
        </span>
      `;
    }
    if (
      status.kind === "window_open" ||
      status.kind === "door_open" ||
      status.kind === "valve_maintenance"
    ) {
      return html`
        <span
          slot="badge"
          class="bt-badge bt-badge--info"
          title=${status.statusLabel ?? ""}
        >
          <ha-svg-icon
            .path=${status.statusIconPath ?? mdiWindowOpenVariant}
          ></ha-svg-icon>
        </span>
      `;
    }
    if (status.kind === "summer") {
      return html`
        <span
          slot="badge"
          class="bt-badge bt-badge--summer"
          title=${status.statusLabel ?? ""}
        >
          <ha-svg-icon
            .path=${status.statusIconPath ?? mdiWhiteBalanceSunny}
          ></ha-svg-icon>
        </span>
      `;
    }

    const hvacAction = entity.attributes.hvac_action;
    if (!hvacAction || hvacAction === "off") return nothing;
    const icon = getHvacActionIcon(hvacAction);
    if (!icon) return nothing;
    const color = climateActionColor(hvacAction);

    return html`
      <span
        slot="badge"
        class="bt-badge bt-badge--action"
        style=${styleMap({ "--badge-accent": color })}
      >
        <ha-icon .icon=${icon}></ha-icon>
      </span>
    `;
  }

  private renderOtherControls(): TemplateResult | null {
    const otherControls = this._controls.filter(
      (control) => control != this._activeControl,
    );

    return html`
      ${otherControls.map(
        (ctrl) => html`
          <mushroom-button @click=${(e: Event) => this._onControlTap(ctrl, e)}>
            <ha-icon .icon=${CONTROLS_ICONS[ctrl]}></ha-icon>
          </mushroom-button>
        `,
      )}
    `;
  }

  private renderPresetFeature(entity: BtClimateEntity) {
    if (this._config?.disable_presets) return nothing;
    const presetMode = entity.attributes.preset_mode;
    const mode =
      presetMode != null && presetMode !== "none" ? presetMode : "none";
    const iconStyle: StyleInfo = {};
    const color = climateColor(mode);
    if (presetMode != null && presetMode !== "none") {
      iconStyle["--icon-color"] = color;
      iconStyle["--bg-color"] = alphaColor(color, 0.2);
    }
    const icon = getHvacModeIcon(mode as HvacMode);

    const presets =
      entity.attributes.preset_modes?.filter((p) => p != "none") ||
      ([] as HvacMode[]);
    if (presets.length === 1) {
      const label =
        this.hass.formatEntityAttributeValue(
          entity,
          "preset_mode",
          presets[0],
        ) || presets[0];
      return html`
        <mushroom-button
          style=${styleMap(iconStyle)}
          title=${label}
          aria-label=${label}
          .mode=${presets[0]}
          .actionHandler=${actionHandler({ hasHold: true })}
          @action=${this._onPresetAction}
        >
          <ha-icon .icon=${getHvacModeIcon(presets[0] as HvacMode)}></ha-icon>
        </mushroom-button>
      `;
    } else if (presets.length > 1) {
      const label =
        this.hass.localize("ui.card.climate.preset_mode") || "Presets";
      return html`
        <mushroom-button
          style=${styleMap(iconStyle)}
          title=${label}
          aria-label=${label}
          .mode=${mode}
          .actionHandler=${actionHandler({ hasHold: true })}
          @action=${this._onOpenPresetOverlayAction}
        >
          <ha-icon .icon=${icon}></ha-icon>
        </mushroom-button>
      `;
    } else {
      return nothing;
    }
  }

  private triggerModeChange(mode: string) {
    const stateObj = this._stateObj;
    if (!stateObj) return;
    if (setClimateMode(this.hass, stateObj, mode)) {
      this._presetOverlay.setOpen(false);
    }
  }

  private renderActiveControl(entity: BtClimateEntity) {
    const appearance = computeAppearance(this._config!);

    switch (this._activeControl) {
      case "temperature_control": {
        const preset = this._activePresetTarget;
        const presetEntity = preset ? (preset.entityId ?? null) : undefined;
        const presetLowEntity = preset?.lowEntityId;
        const presetHighEntity = preset?.highEntityId;
        return html`
          ${keyed(
            JSON.stringify([
              entity.entity_id,
              preset?.mode,
              presetEntity,
              presetLowEntity,
              presetHighEntity,
            ]),
            html`
              <better-thermostat-mini-temperature-control
                .hass=${this.hass}
                .entity=${entity}
                .presetTemperatureEntity=${presetEntity}
                .presetLowTemperatureEntity=${presetLowEntity}
                .presetHighTemperatureEntity=${presetHighEntity}
                .disablePresetControl=${this._config?.disable_slider ?? false}
                .fill=${appearance.layout !== "horizontal"}
              ></better-thermostat-mini-temperature-control>
            `,
          )}
          ${this.renderPresetFeature(entity)}
        `;
      }
      case "hvac_mode_control":
        return html`
          <mushroom-climate-hvac-modes-control
            .hass=${this.hass}
            .entity=${entity}
            .modes=${this._hvacModes}
            .fill=${appearance.layout !== "horizontal"}
            .disableEco=${this._config?.disable_eco}
            .feature=${this.renderPresetFeature(entity)}
          ></mushroom-climate-hvac-modes-control>
        `;
      default:
        return nothing;
    }
  }

  static get styles(): CSSResultGroup {
    return [
      super.styles,
      cardStyle,
      btStateColorsStyle,
      climateColorDefaultStyles,
      presetOverlayStyle,
      btAnimationsStyle,
      btAlertsStyle,
      css`
        :host {
          --rgb-state-climate-heat: 244, 99, 108;
          --bt-state-window: var(--info-color);
        }
        :host > * {
          overflow: hidden;
        }
        :host > *::before {
          display: block;
          content: "";
          position: absolute;
          inset: 0;
          background: radial-gradient(
            90% 100% at 50% 100%,
            var(--action-color, transparent) 0%,
            transparent 100%
          );
          opacity: 0.28;
          pointer-events: none;
          z-index: 0;
        }
        .bt-mini-header {
          display: flex;
          flex-direction: row;
          align-items: center;
          width: 100%;
          min-width: 0;
          gap: 4px;
        }
        mushroom-state-item {
          cursor: pointer;
          flex: 1;
          min-width: 0;
        }
        .bt-mini-alerts {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 4px;
          padding-inline-end: 10px;
          flex: none;
          --bt-alert-size: 24px;
          --bt-alert-icon-size: 14px;
        }
        .bt-badge {
          appearance: none;
          border: 0;
          padding: 0;
          margin: 0;
          font: inherit;
          --badge-size: 20px;
          --badge-icon-size: 12px;
          --badge-border-radius: 50%;
          --mdc-icon-size: var(--badge-icon-size);
          display: flex;
          align-items: center;
          justify-content: center;
          box-sizing: border-box;
          width: var(--badge-size);
          height: var(--badge-size);
          border-radius: 50%;
          background-color: var(--main-color);
          color: var(--icon-color);
          box-shadow: 0 0 0 2px
            var(--ha-card-background, var(--card-background-color, #1c1c1c));
          line-height: 0;
        }
        .bt-badge ha-svg-icon,
        .bt-badge ha-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: var(--badge-icon-size);
          height: var(--badge-icon-size);
          line-height: 0;
          flex: none;
        }
        .bt-badge:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        .bt-badge--interactive {
          cursor: pointer;
        }
        .bt-badge--error {
          --main-color: var(--bt-color-anomaly);
          --icon-color: #ffffff;
        }
        .bt-badge--warning {
          --main-color: var(--warning-color, #ffa600);
          --icon-color: #1c1c1c;
        }
        .bt-badge--info {
          --main-color: var(--bt-color-window-open);
          --icon-color: #ffffff;
        }
        .bt-badge--summer {
          --main-color: var(--bt-color-summer);
          --icon-color: #1c1c1c;
        }
        .bt-badge--action {
          --main-color: var(--badge-accent, var(--bt-color-grey));
          --icon-color: #ffffff;
        }
        better-thermostat-mini-temperature-control,
        mushroom-climate-hvac-modes-control {
          flex: 1;
        }
        .preset-select {
          justify-content: space-evenly;
          gap: 10px;
          padding: 0 12px;
          background-color: color-mix(
            in srgb,
            var(--card-background-color) 45%,
            transparent
          );
        }
      `,
    ];
  }
}
