import { css } from "lit";

export const btStateColorsStyle = css`
  :host {
    --bt-state-eco: 165, 214, 167;
    --bt-state-away: 176, 190, 197;
    --bt-state-boost: 239, 83, 80;
    --bt-state-sleep: 63, 81, 181;
    --bt-state-comfort: 121, 85, 72;
    --bt-state-activity: 230, 74, 25;
    --bt-state-home: 76, 175, 80;
  }
`;

export const btAlertsStyle = css`
  ha-card.has-fault {
    border-color: color-mix(
      in srgb,
      var(--bt-color-anomaly) 48%,
      var(--ha-card-border-color, transparent)
    );
  }

  .bt-alert-chip {
    appearance: none;
    padding: 0;
    margin: 0;
    font: inherit;
    width: var(--bt-alert-size, 26px);
    height: var(--bt-alert-size, 26px);
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    flex: none;
    cursor: pointer;
    pointer-events: auto;
    line-height: 0;
    --mdc-icon-size: var(--bt-alert-icon-size, 14px);
    transition:
      color 200ms var(--bt-ease-smooth, cubic-bezier(0.22, 1, 0.36, 1)),
      background-color 200ms
        var(--bt-ease-smooth, cubic-bezier(0.22, 1, 0.36, 1)),
      border-color 200ms var(--bt-ease-smooth, cubic-bezier(0.22, 1, 0.36, 1)),
      opacity 180ms ease-out;
  }

  .bt-alert-chip ha-svg-icon,
  .bt-alert-chip ha-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--bt-alert-icon-size, 14px);
    height: var(--bt-alert-icon-size, 14px);
    line-height: 0;
    flex: none;
  }

  .bt-alert-chip:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 2px;
  }

  .bt-alert-chip--error {
    color: var(--bt-color-anomaly);
    background-color: color-mix(
      in srgb,
      var(--bt-color-anomaly) 16%,
      transparent
    );
    border: 1px solid
      color-mix(in srgb, var(--bt-color-anomaly) 45%, transparent);
  }

  .bt-alert-chip--warning {
    color: var(--warning-color, #ffa600);
    background-color: color-mix(
      in srgb,
      var(--warning-color, #ffa600) 16%,
      transparent
    );
    border: 1px solid
      color-mix(in srgb, var(--warning-color, #ffa600) 45%, transparent);
  }

  @media (prefers-reduced-motion: no-preference) {
    .bt-alert-chip {
      transition:
        color 200ms var(--bt-ease-smooth, cubic-bezier(0.22, 1, 0.36, 1)),
        background-color 200ms
          var(--bt-ease-smooth, cubic-bezier(0.22, 1, 0.36, 1)),
        border-color 200ms var(--bt-ease-smooth, cubic-bezier(0.22, 1, 0.36, 1)),
        opacity 180ms ease-out,
        scale 220ms var(--bt-ease-tactile, cubic-bezier(0.34, 1.56, 0.64, 1));
    }

    @starting-style {
      .bt-alert-chip {
        opacity: 0;
        scale: 0.8;
      }
    }

    .bt-alert-chip:hover {
      scale: 1.08;
    }

    .bt-alert-chip:active {
      scale: 0.92;
      transition-duration: 110ms;
    }

    .bt-alert-chip--fault {
      animation: bt-fault-pulse 2.8s ease-in-out infinite;
    }
  }
`;

export const btAnimationsStyle = css`
  :host {
    --bt-ease-smooth: cubic-bezier(0.22, 1, 0.36, 1);
    --bt-ease-tactile: cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  @keyframes bt-fade-in {
    from {
      opacity: 0;
      translate: 0 6px;
    }
    to {
      opacity: 1;
      translate: 0 0;
    }
  }

  @keyframes bt-fault-pulse {
    0%,
    100% {
      box-shadow: 0 0 0 0
        color-mix(in srgb, var(--bt-color-anomaly) 42%, transparent);
    }
    50% {
      box-shadow: 0 0 0 5px transparent;
    }
  }

  @keyframes bt-icon-pulse {
    0%,
    100% {
      opacity: 1;
      scale: 1;
    }
    50% {
      opacity: 0.72;
      scale: 1.06;
    }
  }

  ha-card {
    contain: layout style paint;
  }

  .info,
  .label,
  .state,
  .primary-state,
  .target-button,
  .label-container,
  .buttons,
  .bt-buttons,
  .actions,
  ha-card,
  ha-big-number,
  ha-control-circular-slider,
  cts-hui-card-features,
  :host > *::before,
  ha-control-circular-slider::after {
    transition:
      color 220ms var(--bt-ease-smooth),
      background-color 220ms var(--bt-ease-smooth),
      background 220ms var(--bt-ease-smooth),
      border-color 220ms var(--bt-ease-smooth),
      box-shadow 220ms var(--bt-ease-smooth),
      opacity 220ms var(--bt-ease-smooth);
  }

  @media (prefers-reduced-motion: no-preference) {
    ha-card {
      animation: bt-fade-in 260ms var(--bt-ease-smooth) both;
    }

    mushroom-button {
      transition:
        scale 260ms ease-out,
        opacity 180ms ease-out;
      transition-timing-function:
        linear(
          0,
          0.014,
          0.056 2.5%,
          0.223 5.5%,
          0.68 12%,
          0.946 17.5%,
          1.045 21.5%,
          1.064 24.5%,
          1.046 28.5%,
          1.006 36%,
          0.992 43%,
          0.999 58%,
          1
        ),
        ease-out;
    }

    mushroom-button:hover:not([disabled]) {
      scale: 1.04;
    }

    mushroom-button:active:not([disabled]) {
      scale: 0.94;
      transition-duration: 110ms;
    }

    ha-outlined-icon-button,
    .target-button {
      transition:
        opacity 180ms ease-out,
        scale 200ms var(--bt-ease-tactile);
    }

    ha-outlined-icon-button:active:not([disabled]),
    .target-button:active {
      scale: 0.92;
    }

    .bt-badge {
      transition:
        opacity 180ms ease-out,
        scale 220ms var(--bt-ease-tactile);
    }

    @starting-style {
      .bt-badge {
        opacity: 0;
        scale: 0.75;
      }
    }

    .bt-badge--interactive:hover {
      scale: 1.08;
    }

    .bt-badge--interactive:active {
      scale: 0.92;
      transition-duration: 110ms;
    }

    .bt-badge--fault {
      animation: bt-fault-pulse 2.8s ease-in-out infinite;
    }

    .actions > * {
      transition:
        opacity 200ms ease-out,
        translate 220ms var(--bt-ease-smooth);
    }

    @starting-style {
      .actions > * {
        opacity: 0;
        translate: 0 4px;
      }
    }
  }
`;
