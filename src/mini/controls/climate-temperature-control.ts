import { mdiMinus, mdiPlus } from "@mdi/js";
import {
  clampPresetToBound,
  getPresetTemperature,
  presetTemperatureFormatOptions,
  setPresetTemperature,
  stepPresetTemperature,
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
import type { StyleInfo } from "lit/directives/style-map.js";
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
const PRESET_CONFIRMATION_TIMEOUT_MS = 10000;

type PresetSlot = "value" | "low" | "high";
type PresetEdit = { value: number; sent: boolean };

@customElement("better-thermostat-mini-temperature-control")
export class ClimateTemperatureControl extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public entity!: BtClimateEntity;

  @property({ attribute: false }) public presetTemperatureEntity?:
    string | null;

  @property({ attribute: false }) public presetLowTemperatureEntity?: string;

  @property({ attribute: false }) public presetHighTemperatureEntity?: string;

  @property({ attribute: false }) public disablePresetControl = false;

  @state() private _presetEdits: Partial<Record<PresetSlot, PresetEdit>> = {};

  private _presetChangeTimers: Partial<Record<PresetSlot, number>> = {};

  private get _isPresetControlled(): boolean {
    return (
      this.presetTemperatureEntity !== undefined ||
      this.presetLowTemperatureEntity !== undefined ||
      this.presetHighTemperatureEntity !== undefined
    );
  }

  private _getPresetEntityId(slot: PresetSlot): string | undefined {
    if (slot === "low") return this.presetLowTemperatureEntity;
    if (slot === "high") return this.presetHighTemperatureEntity;
    return this.presetTemperatureEntity ?? undefined;
  }

  private _getPreset(slot: PresetSlot) {
    const entityId = this._getPresetEntityId(slot);
    return entityId ? getPresetTemperature(this.hass, entityId) : undefined;
  }

  private get _presetTemperature() {
    return this._getPreset("value");
  }

  private get _presetRange() {
    const low = this._getPreset("low");
    const high = this._getPreset("high");
    if (!low || !high) return undefined;
    return { low, high };
  }

  @property() public fill: boolean = false;

  private get _stepSize(): number {
    if (this.entity.attributes.target_temp_step) {
      return this.entity.attributes.target_temp_step;
    }
    return this.hass!.config.unit_system.temperature === UNIT_F ? 1 : 0.5;
  }

  protected willUpdate(changed: PropertyValues): void {
    const slots = Object.keys(this._presetEdits) as PresetSlot[];
    if (slots.length === 0) return;

    const range = this._presetRange;
    for (const slot of slots) {
      const edit = this._presetEdits[slot];
      if (!edit) continue;
      const prop =
        slot === "low"
          ? "presetLowTemperatureEntity"
          : slot === "high"
            ? "presetHighTemperatureEntity"
            : "presetTemperatureEntity";
      const preset = this._getPreset(slot);
      if (
        changed.has(prop) ||
        !preset ||
        ((slot === "low" || slot === "high") && !range) ||
        this.disablePresetControl ||
        !isAvailable(this.entity) ||
        (edit.sent && preset.value === edit.value)
      ) {
        this._clearPresetEdit(slot);
      }
    }
  }

  private _clearPresetEdit(slot?: PresetSlot): void {
    if (slot) {
      window.clearTimeout(this._presetChangeTimers[slot]);
      delete this._presetChangeTimers[slot];
      if (slot in this._presetEdits) {
        const next = { ...this._presetEdits };
        delete next[slot];
        this._presetEdits = next;
      }
      return;
    }
    for (const key of Object.keys(this._presetChangeTimers) as PresetSlot[]) {
      window.clearTimeout(this._presetChangeTimers[key]);
    }
    this._presetChangeTimers = {};
    if (Object.keys(this._presetEdits).length > 0) {
      this._presetEdits = {};
    }
  }

  disconnectedCallback(): void {
    this._clearPresetEdit();
    super.disconnectedCallback();
  }

  private _stepPreset(event: MouseEvent): void {
    event.stopPropagation();
    const btn = event.currentTarget as HTMLButtonElement;
    const slot = (btn.dataset.slot as PresetSlot) || "value";
    const entityId = this._getPresetEntityId(slot);
    const preset = this._getPreset(slot);
    const range =
      slot === "low" || slot === "high" ? this._presetRange : undefined;
    if (
      !entityId ||
      !preset ||
      ((slot === "low" || slot === "high") && !range) ||
      this.disablePresetControl ||
      !isAvailable(this.entity)
    )
      return;

    const direction = btn.value === "+" ? 1 : -1;
    const current = this._presetEdits[slot]?.value ?? preset.value;
    let next = stepPresetTemperature(preset, current, direction);
    if (slot === "low" && direction > 0 && range) {
      const highVal = this._presetEdits.high?.value ?? range.high.value;
      if (current <= highVal && next > highVal) {
        next = clampPresetToBound(preset, next, highVal, "upper");
      }
    } else if (slot === "high" && direction < 0 && range) {
      const lowVal = this._presetEdits.low?.value ?? range.low.value;
      if (current >= lowVal && next < lowVal) {
        next = clampPresetToBound(preset, next, lowVal, "lower");
      }
    }
    const edit: PresetEdit = { value: next, sent: false };
    this._presetEdits = { ...this._presetEdits, [slot]: edit };
    window.clearTimeout(this._presetChangeTimers[slot]);
    this._presetChangeTimers[slot] = window.setTimeout(
      () => void this._sendPresetEdit(slot, entityId, edit),
      PRESET_CHANGE_DELAY_MS,
    );
  }

  private async _sendPresetEdit(
    slot: PresetSlot,
    entityId: string,
    edit: PresetEdit,
  ): Promise<void> {
    if (this._presetEdits[slot] !== edit) return;
    if (
      !this.isConnected ||
      this._getPresetEntityId(slot) !== entityId ||
      this.disablePresetControl ||
      !isAvailable(this.entity) ||
      !this._getPreset(slot) ||
      ((slot === "low" || slot === "high") && !this._presetRange)
    ) {
      this._clearPresetEdit(slot);
      return;
    }

    // Keep using the requested value until the entity reports it. A click
    // while the service is in flight must build on this value.
    edit.sent = true;
    const finish = () => {
      if (this._presetEdits[slot] === edit) this._clearPresetEdit(slot);
    };
    this._presetChangeTimers[slot] = window.setTimeout(
      finish,
      PRESET_CONFIRMATION_TIMEOUT_MS,
    );
    try {
      await setPresetTemperature(this.hass, entityId, edit.value);
    } catch (error) {
      finish();
      console.warn("Failed to set preset temperature", error);
    }
  }

  private _renderPreset(
    slot: PresetSlot,
    preset: NonNullable<ReturnType<typeof getPresetTemperature>>,
    style?: StyleInfo,
  ) {
    const value = this._presetEdits[slot]?.value ?? preset.value;
    const formatted = formatNumber(
      value,
      this.hass.locale,
      presetTemperatureFormatOptions(value, preset.step),
    );
    const disabled = this.disablePresetControl || !isAvailable(this.entity);

    return html`
      <div
        class="preset-input"
        style=${style ? styleMap(style) : nothing}
        ?data-fill=${this.fill}
        title=${preset.name}
      >
        <button
          type="button"
          value="-"
          data-slot=${slot}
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
          data-slot=${slot}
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
    if (!this.isConnected || this._isPresetControlled) return;
    const value = e.detail.value;
    this.hass!.callService("climate", "set_temperature", {
      entity_id: this.entity.entity_id,
      temperature: value,
    });
  }

  onLowValueChange(e: CustomEvent<{ value: number }>): void {
    if (!this.isConnected || this._isPresetControlled) return;
    const value = e.detail.value;
    this.hass!.callService("climate", "set_temperature", {
      entity_id: this.entity.entity_id,
      target_temp_low: value,
      target_temp_high: this.entity.attributes.target_temp_high,
    });
  }

  onHighValueChange(e: CustomEvent<{ value: number }>): void {
    if (!this.isConnected || this._isPresetControlled) return;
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

    const presetRange = this._presetRange;
    const preset = presetRange ? undefined : this._presetTemperature;
    const min = this.entity.attributes.min_temp ?? 0;
    const max = this.entity.attributes.max_temp ?? 100;
    const supportsValue =
      !this._isPresetControlled &&
      supportsFeature(this.entity, ClimateEntityFeature.TARGET_TEMPERATURE) &&
      this.entity.attributes.temperature != null;
    const supportsRange =
      !this._isPresetControlled &&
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
        ${
          presetRange
            ? html`${this._renderPreset(
                "low",
                presetRange.low,
                modeStyle("heat"),
              )}${this._renderPreset("high", presetRange.high, modeStyle("cool"))}`
            : preset
              ? this._renderPreset("value", preset)
              : nothing
        }
        ${
          supportsValue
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
            : nothing
        }
        ${
          supportsRange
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
            : nothing
        }
      </mushroom-button-group>
    `;
  }

  static styles = css`
    .preset-input {
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-sizing: border-box;
      width: 0;
      flex-grow: 0;
      flex-shrink: 1;
      flex-basis: calc(var(--control-height) * var(--control-button-ratio) * 3);
      min-width: 0;
      height: var(--control-height);
      padding: 6px;
      border-radius: var(--control-border-radius);
      background: var(--bg-color, rgba(var(--rgb-primary-text-color), 0.05));
      color: var(--text-color, var(--primary-text-color));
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
