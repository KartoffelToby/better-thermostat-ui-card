import { mdiMinus, mdiPlus } from "@mdi/js";
import {
  getPresetTemperature,
  setPresetTemperature,
  snapPresetTemperature,
} from "../../shared/preset-temperature";
import {
  css,
  html,
  LitElement,
  nothing,
  TemplateResult,
  PropertyValues,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { styleMap } from "lit/directives/style-map.js";
import {
  computeRTL,
  formatNumber,
  HomeAssistant,
  isAvailable,
  UNIT_F,
} from "mushroom-cards/src/ha";
import { ensureElementLoaded } from "../../shared/ensure-element-loaded";
import {
  BtClimateEntity,
  ClimateEntityFeature,
  supportsFeature,
} from "../../shared/climate";
import { alphaColor } from "../../shared/color";
import "../../normal/components/cts-ha-svg-icon";

// HA core's guard: the feature bit AND a non-null value — key presence alone
// is not enough (integrations report temperature: null in fan_only/dry).
export const isTemperatureControlVisible = (entity: BtClimateEntity) =>
  (supportsFeature(entity, ClimateEntityFeature.TARGET_TEMPERATURE) &&
    entity.attributes.temperature != null) ||
  (supportsFeature(entity, ClimateEntityFeature.TARGET_TEMPERATURE_RANGE) &&
    entity.attributes.target_temp_low != null &&
    entity.attributes.target_temp_high != null);

const PRESET_CHANGE_DELAY_MS = 2000;

function fractionDigits(value: number): number {
  const [coefficient, exponent = "0"] = value.toString().split("e");
  const decimals = coefficient.split(".")[1]?.length ?? 0;
  return Math.max(0, decimals - Number(exponent));
}

@customElement("better-thermostat-mini-temperature-control")
export class ClimateTemperatureControl extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public entity!: BtClimateEntity;

  @property({ attribute: false }) public presetTemperatureEntity?: string | null;

  @property({ attribute: false }) public disablePresetControl = false;

  @state() private _pendingPresetValue?: number;

  private _presetChangeTimer?: number;

  private get _presetTemperature() {
    return this.presetTemperatureEntity
      ? getPresetTemperature(this.hass, this.presetTemperatureEntity)
      : undefined;
  }

  @property() public fill: boolean = false;

  private get _stepSize(): number {
    if (this.entity.attributes.target_temp_step) {
      return this.entity.attributes.target_temp_step;
    }
    return this.hass!.config.unit_system.temperature === UNIT_F ? 1 : 0.5;
  }

  disconnectedCallback(): void {
    window.clearTimeout(this._presetChangeTimer);
    this._pendingPresetValue = undefined;
    super.disconnectedCallback();
  }

  private _stepPreset(event: MouseEvent): void {
    event.stopPropagation();
    const entityId = this.presetTemperatureEntity;
    const preset = this._presetTemperature;
    if (
      !entityId ||
      !preset ||
      this.disablePresetControl ||
      !isAvailable(this.entity)
    )
      return;

    const direction =
      (event.currentTarget as HTMLButtonElement).value === "+" ? 1 : -1;
    const value = snapPresetTemperature(
      preset,
      (this._pendingPresetValue ?? preset.value) + direction * preset.step,
    );
    this._pendingPresetValue = value;
    window.clearTimeout(this._presetChangeTimer);
    this._presetChangeTimer = window.setTimeout(() => {
      this._pendingPresetValue = undefined;
      if (
        this.isConnected &&
        this.presetTemperatureEntity === entityId &&
        !this.disablePresetControl &&
        isAvailable(this.entity)
      ) {
        setPresetTemperature(this.hass, entityId, value);
      }
    }, PRESET_CHANGE_DELAY_MS);
  }

  private _renderPreset(
    preset: NonNullable<ReturnType<typeof getPresetTemperature>>,
  ) {
    const value = this._pendingPresetValue ?? preset.value;
    const stepDigits = Math.min(fractionDigits(preset.step), 20);
    const formatted = formatNumber(value, this.hass.locale, {
      minimumFractionDigits: stepDigits,
      maximumFractionDigits: Math.min(
        Math.max(stepDigits, fractionDigits(value)),
        20,
      ),
    });
    const disabled = this.disablePresetControl || !isAvailable(this.entity);

    return html`
      <div class="preset-input" ?data-fill=${this.fill} title=${preset.name}>
        <button
          type="button"
          value="-"
          aria-label="−"
          .disabled=${disabled}
          @click=${this._stepPreset}
        >
          <cts-ha-svg-icon .path=${mdiMinus}></cts-ha-svg-icon>
        </button>
        <span class="value">${formatted}</span>
        <button
          type="button"
          value="+"
          aria-label="+"
          .disabled=${disabled}
          @click=${this._stepPreset}
        >
          <cts-ha-svg-icon .path=${mdiPlus}></cts-ha-svg-icon>
        </button>
      </div>
    `;
  }

  onValueChange(e: CustomEvent<{ value: number }>): void {
    if (!this.isConnected || this.presetTemperatureEntity !== undefined) return;
    const value = e.detail.value;
    this.hass!.callService("climate", "set_temperature", {
      entity_id: this.entity.entity_id,
      temperature: value,
    });
  }

  onLowValueChange(e: CustomEvent<{ value: number }>): void {
    if (!this.isConnected) return;
    if (this.presetTemperatureEntity !== undefined) return;
    const value = e.detail.value;
    this.hass!.callService("climate", "set_temperature", {
      entity_id: this.entity.entity_id,
      target_temp_low: value,
      target_temp_high: this.entity.attributes.target_temp_high,
    });
  }

  onHighValueChange(e: CustomEvent<{ value: number }>): void {
    if (!this.isConnected) return;
    if (this.presetTemperatureEntity !== undefined) return;
    const value = e.detail.value;
    this.hass!.callService("climate", "set_temperature", {
      entity_id: this.entity.entity_id,
      target_temp_low: this.entity.attributes.target_temp_low,
      target_temp_high: value,
    });
  }

  protected render(): TemplateResult {
    const rtl = computeRTL(this.hass);

    const available = isAvailable(this.entity);

    const preset = this._presetTemperature;
    const min = this.entity.attributes.min_temp ?? 0;
    const max = this.entity.attributes.max_temp ?? 100;
    const supportsValue =
      this.presetTemperatureEntity === undefined &&
      supportsFeature(this.entity, ClimateEntityFeature.TARGET_TEMPERATURE) &&
      this.entity.attributes.temperature != null;
    const supportsRange =
      this.presetTemperatureEntity === undefined &&
      supportsFeature(
        this.entity,
        ClimateEntityFeature.TARGET_TEMPERATURE_RANGE,
      ) &&
      this.entity.attributes.target_temp_low != null &&
      this.entity.attributes.target_temp_high != null;
    const value = this.entity.attributes.temperature ?? min;
    const low = this.entity.attributes.target_temp_low ?? min;
    const high = this.entity.attributes.target_temp_high ?? max;

    const formatOptions: Intl.NumberFormatOptions =
      this._stepSize === 1
        ? { maximumFractionDigits: 0 }
        : { minimumFractionDigits: 1, maximumFractionDigits: 1 };

    // Reads the inherited --bt-color-* layer: the mini card recolors
    // --bt-color-heat to the active preset instead of reassigning triplets.
    const modeStyle = (mode: "heat" | "cool") => ({
      "--bg-color": alphaColor(`var(--bt-color-${mode})`, 0.05),
      "--icon-color": `var(--bt-color-${mode})`,
      "--text-color": `var(--bt-color-${mode})`,
    });

    return html`
      <mushroom-button-group .fill=${this.fill} ?rtl=${rtl}>
        ${preset ? this._renderPreset(preset) : nothing}
        ${supportsValue
          ? html`
              <mushroom-input-number
                .locale=${this.hass.locale}
                .value=${value}
                .step=${this._stepSize}
                .min=${min}
                .max=${max}
                .disabled=${!available}
                .formatOptions=${formatOptions}
                @change=${this.onValueChange}
              ></mushroom-input-number>
            `
          : nothing}
        ${supportsRange
          ? html`
              <mushroom-input-number
                style=${styleMap(modeStyle("heat"))}
                .locale=${this.hass.locale}
                .value=${low}
                .step=${this._stepSize}
                .min=${min}
                .max=${max}
                .disabled=${!available}
                .formatOptions=${formatOptions}
                @change=${this.onLowValueChange}
              ></mushroom-input-number
              ><mushroom-input-number
                style=${styleMap(modeStyle("cool"))}
                .locale=${this.hass.locale}
                .value=${high}
                .step=${this._stepSize}
                .min=${min}
                .max=${max}
                .disabled=${!available}
                .formatOptions=${formatOptions}
                @change=${this.onHighValueChange}
              ></mushroom-input-number>
            `
          : nothing}
      </mushroom-button-group>
    `;
  }

  static styles = css`
    .preset-input {
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-sizing: border-box;
      flex-basis: calc(var(--control-height) * var(--control-button-ratio) * 3);
      min-width: 0;
      height: var(--control-height);
      padding: 6px;
      border-radius: var(--control-border-radius);
      background: rgba(var(--rgb-primary-text-color), 0.05);
      color: var(--primary-text-color);
    }
    .preset-input[data-fill] {
      flex-grow: 1;
    }
    .preset-input button {
      display: grid;
      place-items: center;
      height: 100%;
      padding: 0 2px;
      border: 0;
      border-radius: var(--control-border-radius);
      background: none;
      color: inherit;
      cursor: pointer;
    }
    .preset-input cts-ha-svg-icon {
      font-size: var(--control-height);
      --mdc-icon-size: var(--control-icon-size);
      line-height: 0;
    }
    .preset-input button:disabled {
      color: rgb(var(--rgb-disabled));
      cursor: not-allowed;
    }
    .preset-input .value {
      padding: 0 2px;
      text-align: center;
      font-weight: bold;
    }
  `;

  protected async firstUpdated(changedProperties: PropertyValues) {
    super.firstUpdated(changedProperties);

    await Promise.all([
      ensureElementLoaded(
        "mushroom-button",
        () => import("mushroom-cards/src/shared/button"),
      ),
      ensureElementLoaded(
        "mushroom-button-group",
        () => import("mushroom-cards/src/shared/button-group"),
      ),
      ensureElementLoaded(
        "mushroom-input-number",
        () => import("mushroom-cards/src/shared/input-number"),
      ),
    ]);
  }
}
