import { css, ReactiveController, ReactiveControllerHost } from "lit";

type PresetOverlayHost = ReactiveControllerHost & Element;

export class PresetOverlayController implements ReactiveController {
  private _host: PresetOverlayHost;

  private _open = false;

  constructor(host: PresetOverlayHost) {
    this._host = host;
    host.addController(this);
  }

  get open(): boolean {
    return this._open;
  }

  setOpen(open: boolean): void {
    if (this._open === open) return;
    this._open = open;
    if (open) {
      this._addListeners();
    } else {
      this._removeListeners();
    }
    this._host.requestUpdate();
  }

  hostConnected(): void {
    if (this._open) {
      this._addListeners();
    }
  }

  hostDisconnected(): void {
    this._removeListeners();
    this._open = false;
    this._host.requestUpdate();
  }

  private _addListeners(): void {
    window.addEventListener("pointerdown", this._onDocumentPointerDown);
    window.addEventListener("keydown", this._onDocumentKeyDown);
  }

  private _removeListeners(): void {
    window.removeEventListener("pointerdown", this._onDocumentPointerDown);
    window.removeEventListener("keydown", this._onDocumentKeyDown);
  }

  private _onDocumentPointerDown = (ev: Event): void => {
    const path = ev.composedPath();
    const presetEl = this._host.shadowRoot?.querySelector(".preset-select");
    if (!presetEl) return;
    if (!path.includes(presetEl)) {
      this.setOpen(false);
    }
  };

  private _onDocumentKeyDown = (ev: KeyboardEvent): void => {
    if (ev.key === "Escape") {
      this.setOpen(false);
    }
  };
}

export const presetOverlayStyle = css`
  .preset-select {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    flex-direction: row;
    box-sizing: border-box;
    overflow: hidden;
    opacity: 0;
    scale: 0.96;
    visibility: hidden;
    pointer-events: none;
    z-index: -1;
    backdrop-filter: blur(0px);
    transition:
      opacity 200ms ease-out,
      scale 260ms cubic-bezier(0.22, 1, 0.36, 1),
      visibility 220ms;
    transition-behavior: allow-discrete;
  }
  .preset-select.open {
    opacity: 1;
    scale: 1;
    visibility: visible;
    pointer-events: auto;
    z-index: 10;
    backdrop-filter: blur(10px);
  }
  .preset-select mushroom-button {
    opacity: 0;
    translate: 0 8px;
    transition:
      opacity 180ms ease-out,
      translate 240ms cubic-bezier(0.22, 1, 0.36, 1),
      scale 220ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  .preset-select.open mushroom-button {
    opacity: 1;
    translate: 0 0;
    transition-delay: calc(min(var(--bt-i, 0), 8) * 24ms);
  }
  @media (prefers-reduced-motion: reduce) {
    .preset-select {
      scale: none;
      transition:
        opacity 120ms ease,
        visibility 120ms;
      transition-behavior: allow-discrete;
    }
    .preset-select mushroom-button {
      translate: none;
      transition: opacity 120ms ease;
    }
    .preset-select.open mushroom-button {
      transition-delay: 0ms;
    }
  }
`;
