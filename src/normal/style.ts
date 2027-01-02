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
    --bt-in-oklab: ;
  }

  @supports (background: linear-gradient(in oklab, white, black)) {
    :host {
      --bt-in-oklab: in oklab;
    }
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
    isolation: isolate;
  }

  ha-card::before {
    display: block;
    content: "";
    position: absolute;
    inset: 0;
    background: radial-gradient(
      85% 75% at 50% 48% var(--bt-in-oklab),
      var(--action-color, transparent) 0%,
      color-mix(in oklab, var(--action-color, transparent) 42%, transparent) 45%,
      transparent 100%
    );
    opacity: 0.18;
    pointer-events: none;
    z-index: 0;
  }

  .title {
    position: relative;
    z-index: 1;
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
    z-index: 2;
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

  .container {
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    z-index: 1;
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
    contain: layout style;
  }

  .info {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    font-size: var(--ha-font-size-l);
    line-height: var(--ha-line-height-normal);
    letter-spacing: 0.1px;
    gap: var(--ha-space-2, 8px);
    padding: 0 16%;
    box-sizing: border-box;
    --mdc-icon-size: 16px;
  }

  .info * {
    margin: 0;
  }

  .info .target-button {
    pointer-events: auto;
  }

  .bt-alerts-row {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 12px;
    width: 100%;
    --bt-alert-size: 30px;
    --bt-alert-icon-size: 28px;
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
    line-height: var(--ha-line-height-normal);
    min-height: 1.35em;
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

  .actions > :not(.preset-select) {
    position: relative;
    z-index: 1;
  }

  .dual {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 18px;
  }

  .dual ha-big-number {
    font-size: 36px;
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
    font-size: var(--ha-font-size-l);
    font-weight: var(--ha-font-weight-medium, 500);
  }

  .label.window-label {
    color: var(--bt-color-window-open);
    --mdc-icon-size: clamp(24px, 16cqi, 52px);
  }

  .label.summer-label {
    color: var(--bt-color-summer);
    --mdc-icon-size: clamp(24px, 16cqi, 52px);
  }

  .label.status-icon-label {
    color: var(--status-color, var(--action-color, inherit));
    --mdc-icon-size: clamp(24px, 16cqi, 52px);
  }

  .bt-wrapper.has-alerts .label.window-label,
  .bt-wrapper.has-alerts .label.summer-label,
  .bt-wrapper.has-alerts .label.status-icon-label {
    --mdc-icon-size: clamp(16px, 9.5cqi, 28px);
  }

  .label.status-pill-label {
    color: var(--status-color, var(--action-color, inherit));
    font-size: var(--ha-font-size-l);
    flex-direction: column;
    gap: 3px;
    --mdc-icon-size: clamp(18px, 9cqi, 28px);
  }

  .bt-wrapper.has-alerts .label.status-pill-label {
    flex-direction: row;
    gap: 5px;
    --mdc-icon-size: 16px;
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

  .bt-wrapper.has-alerts .info {
    gap: 4px;
  }

  .bt-wrapper.has-alerts .label-container {
    max-width: 84%;
  }

  .bt-wrapper.has-alerts .label.status-pill-label,
  .bt-wrapper.has-alerts .label.fault-label {
    font-size: clamp(11px, 4.5cqi, 15px);
  }

  .bt-wrapper.lg .info {
    font-size: 20px;
    gap: 9px;
    --mdc-icon-size: 20px;
  }

  .bt-wrapper.lg ha-big-number {
    font-size: 60px;
  }

  .bt-wrapper.lg .label.window-label,
  .bt-wrapper.lg .label.summer-label,
  .bt-wrapper.lg .label.status-icon-label {
    --mdc-icon-size: clamp(24px, 17cqi, 56px);
  }

  .bt-wrapper.lg .label.status-pill-label {
    font-size: 16px;
    --mdc-icon-size: clamp(20px, 8.5cqi, 28px);
  }

  .bt-wrapper.lg .label.fault-label {
    font-size: 20px;
  }

  @supports (font-size: 1cqi) {
    .bt-wrapper.lg .info {
      font-size: clamp(16px, 6.8cqi, 21px);
      gap: clamp(6px, 2.8cqi, 10px);
      --mdc-icon-size: clamp(16px, 6.6cqi, 20px);
    }

    .bt-wrapper.lg ha-big-number {
      font-size: clamp(48px, 19.5cqi, 62px);
    }

    .bt-wrapper.lg .label.fault-label {
      font-size: clamp(16px, 6.8cqi, 21px);
    }

    .bt-wrapper.lg .label.status-pill-label {
      font-size: clamp(13px, 5cqi, 17px);
    }
  }

  .bt-wrapper.lg.has-alerts .info {
    font-size: clamp(14px, 5.6cqi, 18px);
    gap: 5px;
    --mdc-icon-size: clamp(14px, 5.6cqi, 18px);
  }

  .bt-wrapper.lg.has-alerts ha-big-number {
    font-size: clamp(42px, 16.5cqi, 54px);
  }

  .bt-wrapper.lg.has-alerts .label-container {
    max-width: 82%;
  }

  .bt-wrapper.lg.has-alerts .label.window-label,
  .bt-wrapper.lg.has-alerts .label.summer-label,
  .bt-wrapper.lg.has-alerts .label.status-icon-label {
    --mdc-icon-size: clamp(16px, 9.5cqi, 30px);
  }

  .bt-wrapper.lg.has-alerts .label.fault-label,
  .bt-wrapper.lg.has-alerts .label.status-pill-label {
    font-size: clamp(13px, 5.2cqi, 17px);
  }

  .bt-wrapper.lg.has-alerts.has-buttons .info {
    padding-bottom: 22px;
  }

  .bt-wrapper.lg.has-alerts.has-buttons ha-big-number {
    font-size: clamp(40px, 15.5cqi, 50px);
  }

  @container container (max-width: 285px) {
    .bt-wrapper.lg.has-buttons .info {
      font-size: 16px;
      gap: 5px;
      padding-bottom: 20px;
      --mdc-icon-size: 16px;
    }

    .bt-wrapper.lg.has-buttons ha-big-number {
      font-size: 48px;
    }

    .bt-wrapper.lg.has-alerts.has-buttons .info {
      font-size: 14px;
      gap: 3px;
      padding-bottom: 24px;
      --mdc-icon-size: 14px;
    }

    .bt-wrapper.lg.has-alerts.has-buttons ha-big-number {
      font-size: 40px;
    }

    .bt-wrapper.lg.has-alerts.has-buttons .label.fault-label,
    .bt-wrapper.lg.has-alerts.has-buttons .label.status-pill-label {
      font-size: 14px;
    }
  }

  .container.md ha-big-number {
    font-size: 44px;
  }
  .container.md .state {
    font-size: var(--ha-font-size-3xl);
  }
  .container.md .info {
    margin-top: 10px;
    gap: 6px;
    padding-bottom: 0;
  }
  .container.md .buttons {
    display: none;
  }
  .container.md ha-control-circular-slider {
    margin-bottom: -16px;
  }
  .container.md .bt-alerts-row {
    --bt-alert-size: 22px;
    --bt-alert-icon-size: 20px;
    gap: 8px;
  }
  .container.md .label-container {
    max-width: 86%;
  }
  .container.md .label.status-pill-label {
    --mdc-icon-size: 28px;
  }
  .container.md .label.status-pill-label span {
    display: none;
  }
  .container.md.has-alerts ha-big-number {
    font-size: 36px;
  }
  .container.md.has-alerts .info {
    margin-top: 6px;
    font-size: var(--ha-font-size-m, 14px);
    gap: 3px;
    --mdc-icon-size: 14px;
  }
  .container.md.has-alerts .label.fault-label,
  .container.md.has-alerts .label.status-pill-label {
    font-size: var(--ha-font-size-m, 14px);
  }

  .container.sm ha-big-number {
    font-size: var(--ha-font-size-4xl);
  }
  .container.sm .state {
    font-size: var(--ha-font-size-2xl);
  }
  .container.sm .info {
    margin-top: 10px;
    font-size: var(--ha-font-size-m);
    gap: 2px;
    padding-bottom: 0;
    --mdc-icon-size: 14px;
  }
  .container.sm .buttons {
    display: none;
  }
  .container.sm ha-control-circular-slider {
    margin-bottom: -16px;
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
  .container.sm.has-alerts ha-big-number {
    font-size: 26px;
  }
  .container.sm.has-alerts .info {
    margin-top: 4px;
    font-size: 11.5px;
    gap: 1px;
    --mdc-icon-size: 12px;
  }
  .container.sm.has-alerts .label.fault-label {
    font-size: 11.5px;
  }

  .container.xs ha-big-number {
    font-size: var(--ha-font-size-4xl);
  }
  .container.xs .state {
    font-size: var(--ha-font-size-l);
  }
  .container.xs .info {
    margin-top: 10px;
    padding-bottom: 0;
  }
  .container.xs .buttons {
    display: none;
  }
  .container.xs ha-control-circular-slider {
    margin-bottom: -16px;
  }
  .container.xs .bt-alerts-row {
    --bt-alert-size: 16px;
    --bt-alert-icon-size: 14px;
    gap: 4px;
  }
  .container.xs .info .label {
    display: none;
  }
  .container.xs.has-alerts ha-big-number {
    font-size: 24px;
  }
  .container.xs.has-alerts .info {
    margin-top: 2px;
    gap: 2px;
  }

  @supports (font-size: 1cqi) {
    .bt-wrapper .dual {
      gap: clamp(6px, 4.8cqi, 20px);
    }

    .bt-wrapper.container .dual ha-big-number,
    .bt-wrapper.container.has-alerts .dual ha-big-number,
    .bt-wrapper.container.has-buttons .dual ha-big-number,
    .bt-wrapper.container.has-alerts.has-buttons .dual ha-big-number {
      font-size: clamp(16px, 12.6cqi, 40px);
    }

    .container.xs .dual ha-big-number,
    .container.xs.has-alerts .dual ha-big-number {
      font-size: 15px;
    }
  }

  @supports not (font-size: 1cqi) {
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
