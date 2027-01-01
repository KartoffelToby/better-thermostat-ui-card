import { css, CSSResultGroup, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import memoizeOne from "memoize-one";
import { LovelaceCardEditor } from "mushroom-cards/src/ha";
import { MushroomBaseElement } from "mushroom-cards/src/utils/base-element";
import { HaFormSchema } from "mushroom-cards/src/utils/form/ha-form";
import { BetterThermostatUINormalCardConfig } from "./climate-card-config";
import { CLIMATE_CARD_EDITOR_NAME, CLIMATE_ENTITY_DOMAINS } from "./const";
import { isBtEntity } from "../shared/bt";
import { createChainedLocalize } from "../shared/localize";
import { controlsActivePreset } from "../shared/preset-temperature";
import {
  GENERIC_LABELS,
  computeColorLabel,
  computeColorsSchema,
  computeDisplaySection,
  computeFeaturesSection,
  computeInteractionSection,
  computeSensorsSection,
  computeWarningsSection,
} from "../shared/editor-schema";

const computeSchema = memoizeOne(
  (isBt: boolean, hvacModes?: string, presetModes?: string): HaFormSchema[] => [
    {
      name: "entity",
      selector: { entity: { domain: CLIMATE_ENTITY_DOMAINS } },
    },
    { name: "name", selector: { text: {} } },
    ...(!isBt ? [computeSensorsSection()] : []),
    computeDisplaySection([
      { name: "show_current_as_primary" },
      { name: "show_secondary" },
    ]),
    computeColorsSchema(hvacModes, presetModes, isBt),
    computeInteractionSection(),
    computeFeaturesSection(),
    ...(isBt ? [computeWarningsSection(true)] : []),
  ],
);

@customElement(CLIMATE_CARD_EDITOR_NAME)
export class NormalClimateCardEditor
  extends MushroomBaseElement
  implements LovelaceCardEditor
{
  @state() private _config?: BetterThermostatUINormalCardConfig;

  static get styles(): CSSResultGroup {
    const base = super.styles;
    const baseArray = Array.isArray(base) ? base : base ? [base] : [];
    return [
      ...baseArray,
      css`
        :host {
          display: block;
          padding-bottom: 16px;
        }
        ha-alert {
          display: block;
          margin-bottom: 16px;
        }
      `,
    ];
  }

  public setConfig(config: BetterThermostatUINormalCardConfig): void {
    this._config = config;
  }

  private get _stateObj() {
    return this._config?.entity
      ? this.hass?.states[this._config.entity]
      : undefined;
  }

  private _computeLabel = (schema: HaFormSchema) => {
    const localize = createChainedLocalize(this.hass!);
    if (schema.name === "entity") {
      return (
        localize("ui.panel.lovelace.editor.card.generic.entity") || schema.name
      );
    }
    if (schema.name === "colors") {
      return localize("editor.card.climate.section_colors") || schema.name;
    }
    const colorLabel = computeColorLabel(
      this.hass!,
      this._stateObj,
      schema.name,
      localize,
    );
    if (colorLabel !== undefined) return colorLabel;
    if (GENERIC_LABELS.includes(schema.name)) {
      return localize(`editor.card.generic.${schema.name}`) || schema.name;
    }
    return localize(`editor.card.climate.${schema.name}`) || schema.name;
  };

  private _computeHelper = (schema: HaFormSchema) =>
    schema.name === "colors"
      ? createChainedLocalize(this.hass!)(
          "editor.card.climate.section_colors_helper",
        )
      : undefined;

  protected render() {
    if (!this.hass) return html``;
    const localize = createChainedLocalize(this.hass);

    const stateObj = this._stateObj;
    const isBt = !stateObj || isBtEntity(stateObj);
    const schema = computeSchema(
      isBt,
      stateObj ? (stateObj.attributes.hvac_modes ?? []).join(",") : undefined,
      stateObj ? (stateObj.attributes.preset_modes ?? []).join(",") : undefined,
    );

    return html`
      ${
        !isBt
          ? html`
              <ha-alert alert-type="info">
                ${localize("editor.card.climate.not_bt_info")}
              </ha-alert>
            `
          : ""
      }
      <ha-form
        .hass=${this.hass}
        .data=${{
          ...this._config,
          low_battery_threshold: this._config?.low_battery_threshold ?? 10,
          control_active_preset: controlsActivePreset(this._config),
        }}
        .schema=${schema}
        .computeLabel=${this._computeLabel}
        .computeHelper=${this._computeHelper}
        @value-changed=${this._valueChanged}
      ></ha-form>
    `;
  }

  private _valueChanged(ev: CustomEvent) {
    ev.stopPropagation();
    const value = {
      ...(ev.detail.value as BetterThermostatUINormalCardConfig),
    };
    if (value.colors) {
      const colors = Object.fromEntries(
        Object.entries(value.colors).filter(([, v]) =>
          Array.isArray(v) ? v.length === 3 : Boolean(v),
        ),
      );
      if (Object.keys(colors).length === 0) {
        delete value.colors;
      } else {
        value.colors = colors;
      }
    }
    this._config = value;
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: value },
        bubbles: true,
        composed: true,
      }),
    );
  }
}
