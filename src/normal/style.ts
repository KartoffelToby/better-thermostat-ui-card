import { css } from "lit";

export const ShadowStyles = css`
  :host {
    position: relative;
    display: block;
    height: 100%;
    width: 100% !important;
    box-sizing: border-box;
    overflow: visible;
    --default-deep-orange: 244, 99, 108 !important;
  }
  ha-card {
    position: relative;
    height: 100%;
    width: 100%;
    padding: 0 12px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow: hidden;
  }

  .title {
    width: 100%;
    font-size: var(--ha-font-size-l);
    line-height: var(--ha-line-height-expanded);
    padding: 8px 36px;
    margin: 0;
    text-align: center;
    box-sizing: border-box;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: none;
  }

  mushroom-climate-hvac-modes-control {
    justify-content: center !important;
  }

  .more-info {
    position: absolute;
    cursor: pointer;
    top: 0;
    right: 0;
    inset-inline-end: 0px;
    inset-inline-start: initial;
    border-radius: 100%;
    color: var(--secondary-text-color);
    direction: var(--direction);
  }

  cts-hui-card-features {
    width: 100%;
    flex: none;
    padding: 0 0 12px 0;
  }

  ha-control-circular-slider {
    width: 100%;
    --default-deep-orange: 244, 99, 108 !important;
    --control-circular-slider-color: var(
      --state-color,
      var(--primary-text-color)
    );
    --control-circular-slider-low-color: var(
      --low-color,
      var(--disabled-color)
    );
    --control-circular-slider-high-color: var(
      --high-color,
      var(--disabled-color)
    );
  }

  hui-climate-preset-modes-card-feature
    ha-control-select-menu
    .select-anchor
    .content {
    display: none;
  }

  ::slotted(mushroom-button-group) {
    display: none;
  }

  ha-control-circular-slider::after {
    display: block;
    content: "";
    position: absolute;
    top: -10%;
    left: -10%;
    right: -10%;
    bottom: -10%;
    background: radial-gradient(
      50% 50% at 50% 50%,
      var(--action-color, transparent) 0%,
      transparent 100%
    );
    opacity: 0.16;
    pointer-events: none;
  }

  .container {
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    max-width: 100%;
    box-sizing: border-box;
    flex: 1;
    min-height: 0;
  }

  .container > .bt-wrapper {
    width: 100%;
    max-width: 320px;
    aspect-ratio: 1 / 1;
    max-height: 100%;
    margin: 0 auto;
    position: relative;
    container-type: inline-size;
    container-name: container;
    box-sizing: border-box;
    contain: layout style paint;
  }

  .info {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    font-size: clamp(11px, 4.8cqi, 15px);
    line-height: 1.25;
    letter-spacing: 0.1px;
    gap: clamp(2px, 1.5cqi, 5px);
    padding: 0 20%;
    box-sizing: border-box;
    --mdc-icon-size: clamp(12px, 4.8cqi, 16px);
  }

  .bt-wrapper.has-buttons .info {
    padding-bottom: clamp(16px, 8cqi, 26px);
  }

  .bt-wrapper:not(.has-buttons) .info {
    padding-top: 3%;
  }

  .info * {
    margin: 0;
  }

  .info .target-button {
    pointer-events: auto;
  }

  .bt-wrapper ha-big-number {
    font-size: 48px;
  }

  .bt-alerts-row {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 10px;
    width: 100%;
    --bt-alert-size: 28px;
    --bt-alert-icon-size: 26px;
  }

  .bt-alerts-row .bt-alert-chip {
    background-color: transparent;
    border: 0;
    border-radius: 6px;
  }

  @media (prefers-reduced-motion: no-preference) {
    .bt-alerts-row .bt-alert-chip--fault {
      animation: bt-icon-pulse 2.8s ease-in-out infinite;
    }
  }

  @container container (max-width: 280px) {
    .bt-alerts-row {
      --bt-alert-size: 24px;
      --bt-alert-icon-size: 22px;
      gap: 8px;
    }
  }

  .label-container {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    width: 100%;
    gap: 6px;
  }

  .label {
    font-weight: var(--ha-font-weight-medium, 500);
    text-align: center;
    color: var(--action-color, inherit);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    line-height: 1.2;
    min-height: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .label ha-svg-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    line-height: 0;
  }

  .label span {
    white-space: nowrap;
  }

  .label.disabled {
    color: var(--secondary-text-color);
  }

  .primary-state {
    font-size: 36px;
  }

  .label.humidity {
    color: var(--bt-color-humidity);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }

  .buttons {
    position: absolute;
    bottom: clamp(4px, 2.8cqi, 10px);
    left: 0;
    right: 0;
    margin: 0 auto;
    gap: clamp(16px, 7.5cqi, 24px);
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  .buttons > * {
    pointer-events: auto;
  }

  .bt-buttons {
    display: flex;
    align-items: center;
    gap: 24px;
    justify-content: center;
    padding: 0 0 1em 0;
  }

  .actions {
    padding: 0 0 12px 0;
    justify-content: center;
    gap: 18px;
  }

  .dual {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 16px;
  }

  .dual ha-big-number {
    font-size: 32px;
  }

  @supports (font-size: 1cqi) {
    .bt-wrapper ha-big-number {
      font-size: clamp(20px, 15.5cqi, 48px);
    }

    .dual {
      gap: clamp(6px, 4.8cqi, 18px);
    }

    .dual ha-big-number {
      font-size: clamp(15px, 11.8cqi, 36px);
    }
  }

  .target-button {
    outline: none;
    background: none;
    color: inherit;
    font: inherit;
    border: none;
    opacity: 0.7;
    padding: 0;
    cursor: pointer;
  }

  .target-button.selected {
    opacity: 1;
  }

  .target-button:focus-visible {
    outline: 2px solid var(--action-color, var(--primary-color));
    outline-offset: 2px;
    border-radius: 6px;
  }

  .label.hvac_action {
    color: var(--action-color, inherit) !important;
  }

  .label.fault-label {
    color: var(--bt-color-anomaly);
    font-size: clamp(10.5px, 4.6cqi, 14.5px);
    font-weight: var(--ha-font-weight-medium, 500);
  }

  .label.window-label {
    color: var(--bt-color-window-open);
    --mdc-icon-size: clamp(20px, 15cqi, 48px);
  }

  .label.summer-label {
    color: var(--bt-color-summer);
    --mdc-icon-size: clamp(20px, 15cqi, 48px);
  }

  .label.status-icon-label {
    color: var(--status-color, var(--action-color, inherit));
    --mdc-icon-size: clamp(20px, 15cqi, 48px);
  }

  .bt-wrapper.has-alerts .label.window-label,
  .bt-wrapper.has-alerts .label.summer-label,
  .bt-wrapper.has-alerts .label.status-icon-label {
    --mdc-icon-size: clamp(16px, 9.5cqi, 28px);
  }

  .label.status-pill-label {
    color: var(--status-color, var(--action-color, inherit));
    font-size: clamp(10.5px, 4.6cqi, 14.5px);
    flex-direction: column;
    gap: 3px;
    --mdc-icon-size: clamp(16px, 8.5cqi, 26px);
  }

  .bt-wrapper.has-alerts .label.status-pill-label {
    flex-direction: row;
    gap: 5px;
    --mdc-icon-size: clamp(12px, 4.8cqi, 16px);
  }

  .label.secondary:not(.humidity) {
    color: var(--action-color, inherit);
    gap: clamp(3px, 1.5cqi, 6px);
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .preset-select {
    justify-content: center;
    align-content: center;
    gap: 12px;
    flex-wrap: wrap;
    background-color: color-mix(
      in srgb,
      var(--card-background-color) 65%,
      transparent
    );
    padding: 16px;
  }

  .container.md .state {
    font-size: var(--ha-font-size-3xl);
  }
  .container.md .bt-alerts-row {
    --bt-alert-size: 22px;
    --bt-alert-icon-size: 20px;
    gap: 8px;
  }
  .container.md .buttons {
    display: none;
  }
  .container.md.has-buttons .info {
    padding-top: 3%;
    padding-bottom: 0;
  }

  .container.sm .state {
    font-size: var(--ha-font-size-2xl);
  }
  .container.sm .bt-alerts-row {
    --bt-alert-size: 18px;
    --bt-alert-icon-size: 16px;
    gap: 6px;
  }
  .container.sm .label.status-pill-label {
    --mdc-icon-size: 24px;
  }
  .container.sm .label.status-pill-label span {
    display: none;
  }
  .container.sm .buttons {
    display: none;
  }
  .container.sm.has-buttons .info {
    padding-top: 3%;
    padding-bottom: 0;
  }

  .container.xs .state {
    font-size: var(--ha-font-size-l);
  }
  .container.xs .bt-alerts-row {
    --bt-alert-size: 16px;
    --bt-alert-icon-size: 14px;
    gap: 4px;
  }
  .container.xs .buttons {
    display: none;
  }
  .container.xs.has-buttons .info {
    padding-top: 3%;
    padding-bottom: 0;
  }
  .container.xs .info .label {
    display: none;
  }

  @supports not (font-size: 1cqi) {
    .container.md ha-big-number {
      font-size: 40px;
    }
    .container.sm ha-big-number {
      font-size: 30px;
    }
    .container.xs ha-big-number {
      font-size: 22px;
    }
    .container.md .dual ha-big-number {
      font-size: 28px;
    }
    .container.sm .dual ha-big-number {
      font-size: 21px;
    }
    .container.xs .dual ha-big-number {
      font-size: 16px;
    }
  }
`;
