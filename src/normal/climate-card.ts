import {
  clampPresetToBound,
  getActivePresetTarget,
  getPresetTemperature,
  presetTemperatureFormatOptions,
  setPresetTemperature,
  snapPresetTemperature,
  stepPresetTemperature,
} from "../shared/preset-temperature";
import { CSSResultGroup, html, nothing, PropertyValues } from "lit";
import { ResizeController } from "@lit-labs/observers/resize-controller.js";
import {
  HvacMode,
  HomeAssistant,
  LovelaceCard,
  LovelaceCardEditor,
  isAvailable,
  formatNumber,
  fireEvent,
  LovelaceGridOptions,
} from "mushroom-cards/src/ha";
import { MushroomBaseElement } from "mushroom-cards/src/utils/base-element";
import { registerCustomCard } from "mushroom-cards/src/utils/custom-cards";
import { CLIMATE_CARD_EDITOR_NAME, CLIMATE_CARD_NAME } from "./const";
import { customElement, property, state } from "lit/decorators.js";
import { styleMap } from "lit/directives/style-map.js";
import type { StyleInfo } from "lit/directives/style-map.js";
import { keyed } from "lit/directives/keyed.js";
import { classMap } from "lit/directives/class-map.js";
import { BetterThermostatUINormalCardConfig } from "./climate-card-config";
import {
  mdiMinus,
  mdiPlus,
  mdiThermometer,
  mdiThermostat,
  mdiWindowOpenVariant,
  mdiDoorOpen,
  mdiDotsVertical,
  mdiWaterPercent,
  mdiWhiteBalanceSunny,
  mdiWindowShutterAlert,
  mdiValve,
  mdiHandBackRight,
} from "@mdi/js";
import { ShadowStyles } from "./style";
import {
  BtClimateEntity,
  ClimateEntityFeature,
  UNAVAILABLE,
  orderHvacModes,
  setClimateMode,
  supportsFeature,
} from "../shared/climate";
import { stateActive } from "../shared/state-color";
import {
  climateColor,
  climateColorDefaultStyles,
  climateColorOverrides,
  climateStateColor,
  getHvacModeIcon,
  resolveActiveAccentColors,
} from "../shared/climate-colors";
import { alphaColor } from "../shared/color";
import { findBtStubEntity, formatHumidity } from "../shared/bt";
import {
  BtAlertItem,
  BtOperationalStatus,
  resolveBtOperationalStatus,
} from "../shared/bt-status";
import { shouldUpdateForHass } from "../shared/has-changed";
import { createChainedLocalize } from "../shared/localize";
import { computeEntityName } from "../shared/entity-name";
import {
  PresetOverlayController,
  presetOverlayStyle,
} from "../shared/preset-overlay";
import {
  btAlertsStyle,
  btAnimationsStyle,
  btStateColorsStyle,
} from "../shared/styles";
import "./features/hui-card-features";
import { filterModes } from "./features/types";
import type { LovelaceCardFeatureContext } from "./features/types";

const SLIDER_MODES: Record<HvacMode, string> = {
  auto: "full",
  cool: "end",
  dry: "full",
  fan_only: "full",
  heat: "start",
  heat_cool: "full",
  off: "full",
};

const INTERACTION_HOLDOFF_MS = 3000;

function simpleDebounce<T extends (...args: any[]) => void>(
  fn: T,
  timeout = 300,
) {
  let handle: number | undefined;
  return (...args: Parameters<T>) => {
    if (handle) clearTimeout(handle);
    handle = window.setTimeout(() => fn(...args), timeout);
  };
}

registerCustomCard({
  type: CLIMATE_CARD_NAME,
  name: "Better Thermostat Climate Card",
  description: "Large climate control card.",
});

@customElement(CLIMATE_CARD_NAME)
export class BetterThermostatUINormalCard
  extends MushroomBaseElement
  implements LovelaceCard
{
  @property({ type: Boolean }) public preview = false;
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ type: Boolean, attribute: "prevent-interaction-on-scroll" })
  public preventInteractionOnScroll = false;
  @state() private _config?: BetterThermostatUINormalCardConfig;
  @state() private _stateObj?: BtClimateEntity;
  @state() private _featureContext?: LovelaceCardFeatureContext;
  @state() private _targetTemperature: Partial<
    Record<"value" | "low" | "high", number>
  > = {};
  private _colorOverrides: Record<string, string> = {};
  private _isDragging = false;
  private _targetKey = "";
  private _targetVersion = 0;
  private _pendingPresetTargets = new Set<"low" | "high">();
  private _lastInteraction = 0;
  private _holdoffResyncTimer?: number;
  @state() private _selectTarget: "value" | "low" | "high" = "low";
  private _presetOverlay = new PresetOverlayController(this);

  public static async getConfigElement(): Promise<LovelaceCardEditor> {
    await import("./climate-card-editor");
    return document.createElement(
      CLIMATE_CARD_EDITOR_NAME,
    ) as LovelaceCardEditor;
  }

  public static async getStubConfig(
    hass: HomeAssistant,
  ): Promise<BetterThermostatUINormalCardConfig> {
    return {
      type: `custom:${CLIMATE_CARD_NAME}`,
      entity: findBtStubEntity(hass),
    };
  }

  private _resizeController = new ResizeController(this, {
    callback: (entries) => {
      const height = entries[0]?.contentRect.height;
      return height ? Math.round(Math.min(height, 320)) : undefined;
    },
  });

  private _sizeController = new ResizeController(this, {
    callback: (entries) => {
      const width = entries[0]?.contentRect.width;
      if (!width) return "lg";
      return width < 130
        ? "xs"
        : width < 190
          ? "sm"
          : width < 250
            ? "md"
            : "lg";
    },
  });

  private _observedWrapper?: Element;
  private _observedContainer?: Element;

  protected updated(changedProperties: PropertyValues) {
    super.updated(changedProperties);
    const wrapper = this.shadowRoot?.querySelector(".bt-wrapper");
    if (wrapper && wrapper !== this._observedWrapper) {
      this._sizeController.unobserve(this._observedWrapper ?? this);
      this._sizeController.observe(wrapper);
      this._observedWrapper = wrapper;
    }
    const container = this.shadowRoot?.querySelector("ha-card > .container");
    if (container && container !== this._observedContainer) {
      this._resizeController.unobserve(this._observedContainer ?? this);
      this._resizeController.observe(container);
      this._observedContainer = container;
    }
  }

  private get _activePresetTarget() {
    return getActivePresetTarget(this.hass, this._config?.entity, this._config);
  }

  protected shouldUpdate(changed: PropertyValues): boolean {
    if (changed.size === 1 && changed.has("hass")) {
      const oldHass = changed.get("hass") as HomeAssistant | undefined;
      const preset = this._activePresetTarget;
      return shouldUpdateForHass(oldHass, this.hass, [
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

  public getCardSize(): number {
    return 5;
  }

  public getGridOptions(): LovelaceGridOptions {
    const columns = 12;
    let rows = 5;
    let min_rows = 4;
    const min_columns = 6;
    if (this._config?.features?.length) {
      const featureHeight = Math.ceil((this._config.features.length * 2) / 3);
      rows += featureHeight;
      min_rows += featureHeight;
    }
    return {
      rows,
      columns,
      min_rows,
      min_columns,
    };
  }

  public setConfig(config: BetterThermostatUINormalCardConfig): void {
    if (!config.entity || !["climate"].includes(config.entity.split(".")[0])) {
      throw new Error("Specify an entity from within the climate domain");
    }

    this._resetTargetInteraction();
    this._config = {
      disable_buttons: true,
      disable_slider: false,
      ...config,
    };
    this._colorOverrides = climateColorOverrides(this._config.colors);
    this.preventInteractionOnScroll = Boolean(
      this._config.prevent_interaction_on_scroll,
    );
  }

  private _resetTargetInteraction() {
    this._targetVersion++;
    this._isDragging = false;
    this._pendingPresetTargets.clear();
    this._lastInteraction = 0;
    window.clearTimeout(this._holdoffResyncTimer);
  }

  private _handleMoreInfo() {
    fireEvent(this, "hass-more-info", {
      entityId: this._config?.entity ?? null,
    });
  }

  private _onMoreInfoClick = (e: Event) => {
    e.stopPropagation();
    this._handleMoreInfo();
  };

  private _onModeButtonClick = (ev: Event) => {
    const mode = (ev.currentTarget as HTMLElement & { mode?: string }).mode;
    if (mode) this.triggerModeChange(mode);
  };

  private _onPresetOverlayOpen = (ev: Event) => {
    ev.stopPropagation();
    this._presetOverlay.setOpen(true);
  };

  private _onAlertChipClick = (ev: Event) => {
    ev.stopPropagation();
    ev.preventDefault();
    const entityId = (ev.currentTarget as HTMLElement & { entityId?: string })
      .entityId;
    if (!entityId) return;
    fireEvent(this, "hass-more-info", { entityId });
  };

  protected willUpdate(changed: PropertyValues) {
    if (changed.has("hass") || changed.has("_config")) {
      const stateObj = this._config?.entity
        ? (this.hass.states[this._config.entity] as BtClimateEntity | undefined)
        : undefined;
      const preset = this._activePresetTarget;
      const targetMode = preset
        ? this._presetRange
          ? "preset_range"
          : this._presetTemperature != null
            ? "preset"
            : "readonly"
        : !stateObj
          ? "readonly"
          : supportsFeature(
                stateObj,
                ClimateEntityFeature.TARGET_TEMPERATURE_RANGE,
              ) &&
              stateObj.attributes.target_temp_low != null &&
              stateObj.attributes.target_temp_high != null
            ? "range"
            : supportsFeature(
                  stateObj,
                  ClimateEntityFeature.TARGET_TEMPERATURE,
                ) && stateObj.attributes.temperature != null
              ? "value"
              : "readonly";
      const key = JSON.stringify([
        this._config?.entity,
        preset?.mode,
        preset?.entityId,
        preset?.lowEntityId,
        preset?.highEntityId,
        targetMode,
      ]);
      if (key !== this._targetKey) {
        this._targetKey = key;
        this._resetTargetInteraction();
      }
      if (this._config?.entity) {
        this._stateObj = stateObj;
        if (this._stateObj) {
          if (
            !this._featureContext ||
            this._featureContext.entity_id !== this._stateObj.entity_id
          ) {
            this._featureContext = { entity_id: this._stateObj.entity_id };
          }
          if (
            !this._isDragging &&
            Date.now() - this._lastInteraction > INTERACTION_HOLDOFF_MS
          ) {
            const nextValue = this._getTargetValue();
            const nextLow = this._getTargetLow();
            const nextHigh = this._getTargetHigh();
            if (
              this._targetTemperature.value !== nextValue ||
              this._targetTemperature.low !== nextLow ||
              this._targetTemperature.high !== nextHigh
            ) {
              this._targetTemperature = {
                value: nextValue,
                low: nextLow,
                high: nextHigh,
              };
            }
          }
        }
      }
    }
  }

  private get _presetTemperature() {
    const entityId = this._activePresetTarget?.entityId;
    return entityId ? getPresetTemperature(this.hass, entityId) : undefined;
  }

  private get _presetRange() {
    const preset = this._activePresetTarget;
    if (!preset?.lowEntityId || !preset?.highEntityId) return undefined;
    const low = getPresetTemperature(this.hass, preset.lowEntityId);
    const high = getPresetTemperature(this.hass, preset.highEntityId);
    if (!low || !high) return undefined;
    return { low, high };
  }

  private _getTargetValue() {
    return this._activePresetTarget
      ? this._presetTemperature?.value
      : (this._stateObj?.attributes.temperature ?? undefined);
  }

  private _getTargetLow() {
    return this._activePresetTarget
      ? this._presetRange?.low.value
      : (this._stateObj?.attributes.target_temp_low ?? undefined);
  }

  private _getTargetHigh() {
    return this._activePresetTarget
      ? this._presetRange?.high.value
      : (this._stateObj?.attributes.target_temp_high ?? undefined);
  }

  private get _step() {
    if (!this._stateObj) return 1;
    if (this._presetRange) {
      return Math.min(this._presetRange.low.step, this._presetRange.high.step);
    }
    return (
      this._presetTemperature?.step ||
      this._stateObj.attributes.target_temp_step ||
      (this.hass.config.unit_system.temperature === "°F" ? 1 : 0.5)
    );
  }
  private get _min() {
    if (this._presetRange) {
      return Math.min(this._presetRange.low.min, this._presetRange.high.min);
    }
    return (
      this._presetTemperature?.min ?? this._stateObj?.attributes.min_temp ?? 0
    );
  }
  private get _max() {
    if (this._presetRange) {
      return Math.max(this._presetRange.low.max, this._presetRange.high.max);
    }
    return (
      this._presetTemperature?.max ?? this._stateObj?.attributes.max_temp ?? 100
    );
  }

  private _snapFor(target: "value" | "low" | "high", value: number): number {
    if (target === "low" && this._presetRange) {
      return snapPresetTemperature(this._presetRange.low, value);
    }
    if (target === "high" && this._presetRange) {
      return snapPresetTemperature(this._presetRange.high, value);
    }
    return this._snap(value);
  }

  private _snap(value: number): number {
    const preset = this._presetTemperature;
    if (preset) {
      return snapPresetTemperature(preset, value);
    }
    const min = this._min;
    const max = this._max;
    const step = this._step;
    if (!step || step <= 0) return Math.min(Math.max(value, min), max);
    let snapped = min + Math.round((value - min) / step) * step;
    const digits = Math.max(
      step.toString().split(".")?.[1]?.length ?? 0,
      min.toString().split(".")?.[1]?.length ?? 0,
      max.toString().split(".")?.[1]?.length ?? 0,
    );
    snapped = parseFloat(snapped.toFixed(digits));
    return Math.min(Math.max(snapped, min), max);
  }

  private _callService(type: "value" | "low" | "high", flushPending = false) {
    if (!this._stateObj) return;
    const preset = this._activePresetTarget;
    if (preset) {
      if (type === "value") {
        const value = this._targetTemperature.value;
        if (preset.entityId && value != null) {
          setPresetTemperature(this.hass, preset.entityId, value);
        }
        return;
      }
      const targets = new Set<"low" | "high">([type]);
      if (flushPending) {
        for (const pending of this._pendingPresetTargets) {
          targets.add(pending);
        }
        this._pendingPresetTargets.clear();
      }
      if (
        targets.has("low") &&
        preset.lowEntityId &&
        this._targetTemperature.low != null
      ) {
        setPresetTemperature(
          this.hass,
          preset.lowEntityId,
          this._targetTemperature.low,
        );
      }
      if (
        targets.has("high") &&
        preset.highEntityId &&
        this._targetTemperature.high != null
      ) {
        setPresetTemperature(
          this.hass,
          preset.highEntityId,
          this._targetTemperature.high,
        );
      }
      return;
    }
    if (type === "high" || type === "low") {
      this.hass.callService("climate", "set_temperature", {
        entity_id: this._stateObj.entity_id,
        target_temp_low: this._targetTemperature.low,
        target_temp_high: this._targetTemperature.high,
      });
    } else {
      this.hass.callService("climate", "set_temperature", {
        entity_id: this._stateObj.entity_id,
        temperature: this._targetTemperature.value,
      });
    }
  }

  private _debouncedCallService = simpleDebounce(
    (target: "value" | "low" | "high", version: number) => {
      if (this.isConnected && this._targetVersion === version) {
        this._callService(target, true);
      }
    },
    1000,
  );

  private _scheduleHoldoffResync() {
    window.clearTimeout(this._holdoffResyncTimer);
    const remaining = Math.max(
      INTERACTION_HOLDOFF_MS - (Date.now() - this._lastInteraction),
      0,
    );
    this._holdoffResyncTimer = window.setTimeout(() => {
      if (this._isDragging) return;
      if (Date.now() - this._lastInteraction <= INTERACTION_HOLDOFF_MS) {
        this._scheduleHoldoffResync();
        return;
      }
      const attributes = this._stateObj?.attributes;
      if (!attributes) return;
      this._targetTemperature = {
        value: this._getTargetValue(),
        low: this._getTargetLow(),
        high: this._getTargetHigh(),
      };
    }, remaining + 50);
  }

  disconnectedCallback() {
    this._resetTargetInteraction();
    super.disconnectedCallback();
  }

  private _handleButton(ev: Event) {
    this._lastInteraction = Date.now();
    const btn = ev.currentTarget as HTMLElement & {
      target: "value" | "low" | "high";
      step: number;
    };
    const target = btn.target;
    const step = btn.step;
    const defaultValue = target === "high" ? this._max : this._min;
    let temp = this._targetTemperature[target] ?? defaultValue;
    const presetRange = this._presetRange;
    if (presetRange && (target === "low" || target === "high")) {
      const dir = step >= 0 ? 1 : -1;
      const range = target === "low" ? presetRange.low : presetRange.high;
      let next = stepPresetTemperature(range, temp, dir);
      if (
        target === "low" &&
        dir > 0 &&
        this._targetTemperature.high != null &&
        temp <= this._targetTemperature.high &&
        next > this._targetTemperature.high
      ) {
        next = clampPresetToBound(
          range,
          next,
          this._targetTemperature.high,
          "upper",
        );
      } else if (
        target === "high" &&
        dir < 0 &&
        this._targetTemperature.low != null &&
        temp >= this._targetTemperature.low &&
        next < this._targetTemperature.low
      ) {
        next = clampPresetToBound(
          range,
          next,
          this._targetTemperature.low,
          "lower",
        );
      }
      temp = next;
      this._pendingPresetTargets.add(target);
    } else if (target === "value" && this._presetTemperature) {
      temp = stepPresetTemperature(
        this._presetTemperature,
        temp,
        step >= 0 ? 1 : -1,
      );
    } else {
      temp += step;
      temp = this._snap(temp);
      if (target === "high" && this._targetTemperature.low != null)
        temp = Math.max(temp, this._snap(this._targetTemperature.low));
      if (target === "low" && this._targetTemperature.high != null)
        temp = Math.min(temp, this._snap(this._targetTemperature.high));
    }
    this._targetTemperature = { ...this._targetTemperature, [target]: temp };
    this._debouncedCallService(target, this._targetVersion);
    this._scheduleHoldoffResync();
  }

  private _handleSelect(ev: Event) {
    const btn = ev.currentTarget as HTMLElement & { target: "low" | "high" };
    this._selectTarget = btn.target;
  }

  private _valueChanged(ev: CustomEvent<{ value: number }>) {
    if (!(ev.currentTarget as Element).isConnected) return;
    const value = ev.detail.value;
    if (isNaN(value)) return;
    this._isDragging = false;
    this._lastInteraction = Date.now();
    const snapped = this._snap(value);
    this._targetTemperature = { ...this._targetTemperature, value: snapped };
    this._callService("value");
    this._scheduleHoldoffResync();
  }
  private _valueChanging(ev: CustomEvent<{ value: number }>) {
    if (!(ev.currentTarget as Element).isConnected) return;
    const value = ev.detail.value;
    if (isNaN(value)) return;
    this._isDragging = true;
    this._targetTemperature = { ...this._targetTemperature, value };
  }
  private _lowChanged(ev: CustomEvent<{ value: number }>) {
    if (!(ev.currentTarget as Element).isConnected) return;
    const value = ev.detail.value;
    if (isNaN(value)) return;
    this._isDragging = false;
    this._lastInteraction = Date.now();
    let snapped = this._snapFor("low", value);
    if (this._presetRange) {
      if (
        this._targetTemperature.high != null &&
        snapped > this._targetTemperature.high
      ) {
        snapped = clampPresetToBound(
          this._presetRange.low,
          snapped,
          this._targetTemperature.high,
          "upper",
        );
      }
      this._pendingPresetTargets.delete("low");
    }
    this._targetTemperature = { ...this._targetTemperature, low: snapped };
    this._callService("low");
    this._scheduleHoldoffResync();
  }
  private _lowChanging(ev: CustomEvent<{ value: number }>) {
    if (!(ev.currentTarget as Element).isConnected) return;
    const value = ev.detail.value;
    if (isNaN(value)) return;
    this._isDragging = true;
    this._targetTemperature = { ...this._targetTemperature, low: value };
  }
  private _highChanged(ev: CustomEvent<{ value: number }>) {
    if (!(ev.currentTarget as Element).isConnected) return;
    const value = ev.detail.value;
    if (isNaN(value)) return;
    this._isDragging = false;
    this._lastInteraction = Date.now();
    let snapped = this._snapFor("high", value);
    if (this._presetRange) {
      if (
        this._targetTemperature.low != null &&
        snapped < this._targetTemperature.low
      ) {
        snapped = clampPresetToBound(
          this._presetRange.high,
          snapped,
          this._targetTemperature.low,
          "lower",
        );
      }
      this._pendingPresetTargets.delete("high");
    }
    this._targetTemperature = { ...this._targetTemperature, high: snapped };
    this._callService("high");
    this._scheduleHoldoffResync();
  }
  private _highChanging(ev: CustomEvent<{ value: number }>) {
    if (!(ev.currentTarget as Element).isConnected) return;
    const value = ev.detail.value;
    if (isNaN(value)) return;
    this._isDragging = true;
    this._targetTemperature = { ...this._targetTemperature, high: value };
  }

  private get _supportsTargetValue() {
    if (this._activePresetTarget) {
      return (
        this._presetRange == null &&
        this._presetTemperature != null &&
        this._targetTemperature.value != null
      );
    }
    return (
      this._stateObj != null &&
      supportsFeature(
        this._stateObj,
        ClimateEntityFeature.TARGET_TEMPERATURE,
      ) &&
      this._targetTemperature.value != null
    );
  }
  private get _supportsTargetRange() {
    if (this._activePresetTarget) {
      return (
        this._presetRange != null &&
        this._targetTemperature.low != null &&
        this._targetTemperature.high != null
      );
    }
    return (
      this._stateObj != null &&
      supportsFeature(
        this._stateObj,
        ClimateEntityFeature.TARGET_TEMPERATURE_RANGE,
      ) &&
      this._targetTemperature.low != null &&
      this._targetTemperature.high != null
    );
  }

  protected render() {
    if (!this._config || !this._stateObj) return nothing;
    const stateObj = this._stateObj;
    const localize = createChainedLocalize(this.hass);

    const opStatus = resolveBtOperationalStatus(
      this.hass,
      stateObj,
      this._config,
    );
    const showCurrentAsBig =
      stateObj.attributes.current_temperature != null &&
      (this._config.show_current_as_primary ||
        (!this._supportsTargetValue && !this._supportsTargetRange));

    const active = stateActive(stateObj);
    const showButtons =
      !this._config.disable_buttons &&
      (this._supportsTargetValue || this._supportsTargetRange);
    const hasAlerts = opStatus.alerts.length > 0;
    const sizeClass = this._sizeController.value;
    const { stateColor, actionColor } = resolveActiveAccentColors(
      stateObj,
      opStatus,
    );

    const lowColor = active ? climateColor("heat") : climateColor("off");
    const highColor = active ? climateColor("cool") : climateColor("off");
    const controlMaxWidth = this._resizeController.value
      ? `${this._resizeController.value}px`
      : undefined;
    const name = computeEntityName(this.hass, stateObj, this._config.name);

    return html`
      <ha-card
        class=${classMap({ "has-fault": opStatus.hasCriticalFault })}
        style=${styleMap({
          ...this._colorOverrides,
          "--action-color": actionColor,
        })}
      >
        <p class="title">${name}</p>
        <div class="container">
          <div
            class=${classMap({
              "bt-wrapper": true,
              container: true,
              xs: sizeClass === "xs",
              sm: sizeClass === "sm",
              md: sizeClass === "md",
              lg: sizeClass === "lg",
              "has-buttons": showButtons,
              "has-alerts": hasAlerts,
            })}
            style=${styleMap({
              "--low-color": lowColor,
              "--high-color": highColor,
              "--state-color": stateColor,
              maxWidth: controlMaxWidth,
            })}
          >
            ${keyed(this._targetVersion, this._renderCircularSlider(active))}
            <div class="info">
              ${this._renderAlertsRow(opStatus.alerts)}${this._renderLabel(
                opStatus,
              )}${this._renderPrimary(showCurrentAsBig)}${this._renderSecondary(
                showCurrentAsBig,
              )}${this._renderHumidity()}
            </div>
            ${
              showButtons
                ? this._renderButtons(
                    this._supportsTargetRange ? this._selectTarget : "value",
                  )
                : nothing
            }
          </div>
        </div>
        ${
          !this._config.disable_menu
            ? html`<ha-icon-button
                class="more-info"
                .label=${localize("ui.panel.lovelace.cards.show_more_info")}
                .path=${mdiDotsVertical}
                @click=${this._onMoreInfoClick}
                tabindex="0"
              ></ha-icon-button>`
            : nothing
        }
        ${this._renderActionsSection()}
      </ha-card>
    `;
  }

  private _renderAlertsRow(alerts: BtAlertItem[]) {
    if (alerts.length === 0) return nothing;
    return html`<div class="bt-alerts-row">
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
            @click=${this._onAlertChipClick}
          >
            <ha-svg-icon .path=${alert.iconPath}></ha-svg-icon>
          </button>
        `,
      )}
    </div>`;
  }

  private _renderCircularSlider(active: boolean) {
    const stateObj = this._stateObj!;
    const preset = this._presetTemperature;
    let sliderMode =
      SLIDER_MODES[(stateObj.state as HvacMode) || "off"] || "full";
    if (
      sliderMode === "full" &&
      ["off", "auto"].includes(stateObj.state) &&
      !stateObj.attributes.hvac_modes?.includes("heat_cool")
    ) {
      if (stateObj.attributes.hvac_modes?.includes("heat")) {
        sliderMode = "start";
      } else if (stateObj.attributes.hvac_modes?.includes("cool")) {
        sliderMode = "end";
      }
    }

    if (this._supportsTargetRange) {
      const presetRange = this._presetRange;
      return html`
        <ha-control-circular-slider
          .preventInteractionOnScroll=${this.preventInteractionOnScroll}
          .inactive=${!active}
          dual
          title=${
            presetRange
              ? `${presetRange.low.name} / ${presetRange.high.name}`
              : ""
          }
          .low=${this._targetTemperature.low}
          .high=${this._targetTemperature.high}
          .min=${this._min}
          .max=${this._max}
          .step=${this._step}
          .current=${stateObj.attributes.current_temperature}
          .disabled=${this._config!.disable_slider}
          @low-changed=${this._lowChanged}
          @low-changing=${this._lowChanging}
          @high-changed=${this._highChanged}
          @high-changing=${this._highChanging}
        >
        </ha-control-circular-slider>
      `;
    }
    if (this._supportsTargetValue) {
      return html`
        <ha-control-circular-slider
          .preventInteractionOnScroll=${this.preventInteractionOnScroll}
          .inactive=${!active}
          .mode=${preset ? "full" : sliderMode}
          title=${preset?.name ?? ""}
          .value=${this._targetTemperature.value}
          .min=${this._min}
          .max=${this._max}
          .step=${this._step}
          .current=${stateObj.attributes.current_temperature}
          .disabled=${this._config!.disable_slider}
          @value-changed=${this._valueChanged}
          @value-changing=${this._valueChanging}
        >
        </ha-control-circular-slider>
      `;
    }
    return html`
      <ha-control-circular-slider
        .preventInteractionOnScroll=${this.preventInteractionOnScroll}
        .inactive=${!active}
        mode="full"
        readonly
        .current=${stateObj.attributes.current_temperature}
        .min=${this._min}
        .max=${this._max}
        .step=${this._step}
        .disabled=${!active}
      >
      </ha-control-circular-slider>
    `;
  }

  private _renderTarget(
    temperature: number,
    big = false,
    hideUnit = false,
    target: "value" | "low" | "high" = "value",
  ) {
    const digits = this._step.toString().split(".")?.[1]?.length ?? 0;
    const preset =
      target === "low"
        ? this._presetRange?.low
        : target === "high"
          ? this._presetRange?.high
          : this._presetTemperature;
    const formatOptions = preset
      ? presetTemperatureFormatOptions(temperature, preset.step)
      : { maximumFractionDigits: digits, minimumFractionDigits: digits };
    const unit = hideUnit
      ? ""
      : (preset?.unit ?? this.hass.config.unit_system.temperature);
    const formatted = formatNumber(
      temperature,
      this.hass.locale,
      formatOptions,
    );
    if (big) {
      return html`
        <ha-big-number
          .value=${temperature}
          .unit=${unit}
          .hass=${this.hass}
          .formatOptions=${formatOptions}
        ></ha-big-number>
      `;
    }
    return html`${formatted} ${unit}`;
  }

  private _renderCurrent(temperature: number, big = false) {
    if (big) {
      return html`
        <ha-big-number
          .value=${temperature}
          .unit=${this.hass.config.unit_system.temperature}
          .hass=${this.hass}
        ></ha-big-number>
      `;
    }
    let formatted = this.hass.formatEntityAttributeValue(
      this._stateObj!,
      "current_temperature",
      temperature,
    );
    if (!formatted) {
      formatted = `${temperature} ${this.hass.config.unit_system.temperature}`;
    }
    return html`${formatted}`;
  }

  private _renderLabel(opStatus: BtOperationalStatus) {
    const stateObj = this._stateObj!;

    if (stateObj.state === UNAVAILABLE) {
      return html`<div class="label-container">
        <p class="label hvac_action">
          ${this.hass.formatEntityState(stateObj)}
        </p>
      </div>`;
    }

    switch (opStatus.kind) {
      case "fault":
        return html`<div class="label-container">
          <p class="label fault-label" title=${opStatus.statusLabel ?? ""}>
            ${opStatus.statusLabel}
          </p>
        </div>`;
      case "airing_finished":
        return html`<div class="label-container">
          <p
            class="label status-icon-label"
            style="--status-color: var(--warning-color, #ffa600)"
            title=${opStatus.statusLabel ?? ""}
          >
            <ha-svg-icon .path=${mdiWindowShutterAlert}></ha-svg-icon>
          </p>
        </div>`;
      case "window_open":
      case "door_open":
        return html`<div class="label-container">
          <p class="label window-label" title=${opStatus.statusLabel ?? ""}>
            <ha-svg-icon
              .path=${
                opStatus.kind === "window_open"
                  ? mdiWindowOpenVariant
                  : mdiDoorOpen
              }
            ></ha-svg-icon>
          </p>
        </div>`;
      case "suspected_window":
        return html`<div class="label-container">
          <p
            class="label status-pill-label"
            style="--status-color: var(--warning-color, #ffa600)"
            title=${opStatus.statusLabel ?? ""}
          >
            ${opStatus.statusLabel}
          </p>
        </div>`;
      case "valve_maintenance":
        return html`<div class="label-container">
          <p
            class="label status-pill-label"
            style="--status-color: var(--info-color)"
            title=${opStatus.statusLabel ?? ""}
          >
            <ha-svg-icon .path=${mdiValve}></ha-svg-icon>
            <span>${opStatus.statusLabel}</span>
          </p>
        </div>`;
      case "devices_released":
        return html`<div class="label-container">
          <p
            class="label status-pill-label"
            style="--status-color: var(--warning-color, #ffa600)"
            title=${opStatus.statusLabel ?? ""}
          >
            <ha-svg-icon .path=${mdiHandBackRight}></ha-svg-icon>
            <span>${opStatus.statusLabel}</span>
          </p>
        </div>`;
      case "summer":
        return html`<div class="label-container">
          <p class="label summer-label" title=${opStatus.statusLabel ?? ""}>
            <ha-svg-icon .path=${mdiWhiteBalanceSunny}></ha-svg-icon>
          </p>
        </div>`;
      default:
        break;
    }

    if (
      stateObj.attributes.hvac_action &&
      stateObj.attributes.hvac_action !== "off"
    ) {
      return html`<div class="label-container">
        <p class="label hvac_action">
          ${this.hass.formatEntityAttributeValue(stateObj, "hvac_action")}
        </p>
      </div>`;
    }
    return html`<div class="label-container">
      <p class="label hvac_action">${this.hass.formatEntityState(stateObj)}</p>
    </div>`;
  }

  private _renderPrimary(showCurrentAsBig: boolean) {
    const stateObj = this._stateObj!;
    if (stateObj.state === UNAVAILABLE) return nothing;
    if (showCurrentAsBig)
      return this._renderCurrent(
        stateObj.attributes.current_temperature!,
        true,
      );
    if (this._supportsTargetValue)
      return this._renderTarget(this._targetTemperature.value!, true);
    if (this._supportsTargetRange) {
      return html`<div class="dual">
        <button
          @click=${this._handleSelect}
          .target=${"low"}
          class="target-button ${classMap({
            selected: this._selectTarget === "low",
          })}"
        >
          ${this._renderTarget(
            this._targetTemperature.low!,
            true,
            false,
            "low",
          )}</button
        ><button
          @click=${this._handleSelect}
          .target=${"high"}
          class="target-button ${classMap({
            selected: this._selectTarget === "high",
          })}"
        >
          ${this._renderTarget(
            this._targetTemperature.high!,
            true,
            false,
            "high",
          )}
        </button>
      </div>`;
    }
    return nothing;
  }

  private _renderSecondary(showCurrentAsBig: boolean) {
    const stateObj = this._stateObj!;
    const config = this._config!;
    const currentTemp = stateObj.attributes.current_temperature;
    if (config.show_secondary === false)
      return html`<p class="label secondary"></p>`;
    if (currentTemp != null && !showCurrentAsBig) {
      return html`<p class="label secondary">
        <ha-svg-icon .path=${mdiThermometer}></ha-svg-icon>
        ${this._renderCurrent(currentTemp)}
      </p>`;
    }
    if (this._supportsTargetValue && showCurrentAsBig) {
      return html`<p class="label secondary">
        <ha-svg-icon .path=${mdiThermostat}></ha-svg-icon>${this._renderTarget(
          this._targetTemperature.value!,
        )}
      </p>`;
    }
    if (this._supportsTargetRange && showCurrentAsBig) {
      return html`<p class="label secondary">
        <ha-svg-icon .path=${mdiThermostat}></ha-svg-icon
        ><button
          @click=${this._handleSelect}
          .target=${"low"}
          class="target-button ${classMap({
            selected: this._selectTarget === "low",
          })}"
        >
          ${this._renderTarget(
            this._targetTemperature.low!,
            false,
            true,
            "low",
          )}</button
        ><span>·</span
        ><button
          @click=${this._handleSelect}
          .target=${"high"}
          class="target-button ${classMap({
            selected: this._selectTarget === "high",
          })}"
        >
          ${this._renderTarget(
            this._targetTemperature.high!,
            false,
            true,
            "high",
          )}
        </button>
      </p>`;
    }
    return html`<p class="label secondary"></p>`;
  }

  private _renderHumidity() {
    const humidityDisplay = formatHumidity(
      this.hass,
      this._stateObj!,
      this._config,
    );
    if (!humidityDisplay) return nothing;

    return html`
      <p class="label secondary humidity">
        <ha-svg-icon .path=${mdiWaterPercent}></ha-svg-icon>
        <span>${humidityDisplay}</span>
      </p>
    `;
  }

  private _renderButtons(target: "value" | "low" | "high") {
    const unavailable = this._stateObj!.state === UNAVAILABLE;
    return html`<div class="buttons">
      <ha-outlined-icon-button
        .target=${target}
        .step=${-this._step}
        .disabled=${unavailable}
        @click=${this._handleButton}
        ><ha-svg-icon .path=${mdiMinus}></ha-svg-icon></ha-outlined-icon-button
      ><ha-outlined-icon-button
        .target=${target}
        .step=${this._step}
        .disabled=${unavailable}
        @click=${this._handleButton}
        ><ha-svg-icon .path=${mdiPlus}></ha-svg-icon
      ></ha-outlined-icon-button>
    </div>`;
  }

  private _renderActionsSection() {
    const stateObj = this._stateObj!;
    const config = this._config!;

    const rawModes = orderHvacModes(stateObj.attributes.hvac_modes, [
      "heat",
      "cool",
      "off",
    ]);
    const hvacModes = orderHvacModes(filterModes(rawModes, config.hvac_modes));
    const presetsIndex = Math.max(hvacModes.length - 1, 0);
    const buttonModes: string[] = config.disable_presets
      ? hvacModes
      : [
          ...hvacModes.slice(0, presetsIndex),
          "presets",
          ...hvacModes.slice(presetsIndex),
        ];

    const presetModes = (stateObj.attributes.preset_modes ?? []).filter(
      (p: string) => p !== "none",
    );
    const activePreset = stateObj.attributes.preset_mode;
    const hasPresets = presetModes.length > 0;
    const presetOnly =
      !!config.disable_all_buttons && !config.disable_presets && hasPresets;
    const showActions = !config.disable_all_buttons || presetOnly;
    if (!showActions) return nothing;

    return html`
      <div class="actions">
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
                @click=${this._onModeButtonClick}
              >
                <ha-icon .icon=${getHvacModeIcon(mode)}></ha-icon>
              </mushroom-button>
            `;
          })}
        </div>

        ${
          presetOnly
            ? html`
                <mushroom-button-group .fill=${true} ?rtl=${false}>
                  ${this.renderModeButton("presets")}
                </mushroom-button-group>
              `
            : config.features?.length
              ? html`
                  <cts-hui-card-features
                    .hass=${this.hass}
                    .context=${this._featureContext}
                    .features=${config.features}
                    color=${climateStateColor(stateObj)}
                  ></cts-hui-card-features>
                `
              : html`
                  <mushroom-button-group .fill=${true} ?rtl=${false}>
                    ${buttonModes.map((mode) => this.renderModeButton(mode))}
                  </mushroom-button-group>
                `
        }
      </div>
    `;
  }

  private renderModeButton(mode: string) {
    if (!this._stateObj?.attributes) {
      return nothing;
    }

    if (mode === "presets") {
      const presetMode = this._stateObj?.attributes?.preset_mode;
      const iconStyle: StyleInfo = {};
      const selectedMode =
        presetMode != null && presetMode !== "none" ? presetMode : "none";
      const color = climateColor(selectedMode);
      if (presetMode != null && presetMode !== "none") {
        iconStyle["--icon-color"] = color;
        iconStyle["--bg-color"] = alphaColor(color, 0.2);
      }
      const icon = getHvacModeIcon(selectedMode as HvacMode);
      const presets = (this._stateObj?.attributes?.preset_modes?.filter(
        (p) => p != "none",
      ) || []) as HvacMode[];

      if (presets.length === 1) {
        const label =
          this.hass.formatEntityAttributeValue(
            this._stateObj,
            "preset_mode",
            presets[0],
          ) || presets[0];
        return html`
          <mushroom-button
            style=${styleMap(iconStyle)}
            title=${label}
            aria-label=${label}
            .mode=${presets[0]}
            .disabled=${!isAvailable(this._stateObj)}
            @click=${this._onModeButtonClick}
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
            .mode=${selectedMode}
            .disabled=${!isAvailable(this._stateObj)}
            @click=${this._onPresetOverlayOpen}
          >
            <ha-icon .icon=${icon}></ha-icon>
          </mushroom-button>
        `;
      } else {
        return nothing;
      }
    }

    const iconStyle: StyleInfo = {};
    const color = climateColor(mode);
    if (mode === this._stateObj.state) {
      iconStyle["--icon-color"] = color;
      iconStyle["--bg-color"] = alphaColor(color, 0.2);
    }
    const label = this.hass.formatEntityState(this._stateObj, mode) || mode;

    return html`
      <mushroom-button
        style=${styleMap(iconStyle)}
        title=${label}
        aria-label=${label}
        .mode=${mode}
        .disabled=${!isAvailable(this._stateObj)}
        @click=${this._onModeButtonClick}
      >
        <ha-icon .icon=${getHvacModeIcon(mode as HvacMode)}></ha-icon>
      </mushroom-button>
    `;
  }

  private triggerModeChange(mode: string) {
    if (!this._stateObj) return;
    if (setClimateMode(this.hass, this._stateObj, mode)) {
      this._presetOverlay.setOpen(false);
    }
  }

  static get styles(): CSSResultGroup {
    return [
      super.styles,
      btStateColorsStyle,
      climateColorDefaultStyles,
      presetOverlayStyle,
      btAnimationsStyle,
      btAlertsStyle,
      ShadowStyles,
    ];
  }
}
