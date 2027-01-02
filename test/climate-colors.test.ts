import { describe, expect, it } from "bun:test";
import {
  CLIMATE_COLOR_KEYS,
  CLIMATE_EXTRA_COLOR_KEYS,
  CLIMATE_HVAC_COLOR_KEYS,
  CLIMATE_PRESET_COLOR_KEYS,
  climateActionColor,
  climateColor,
  climateColorDefaultStyles,
  climateColorOverrides,
  climateStateColor,
  getHvacActionIcon,
  getHvacModeIcon,
  resolveActiveAccentColors,
} from "../src/shared/climate-colors";
import { alphaColor, computeCssColor } from "../src/shared/color";

describe("climateColor", () => {
  it("maps keys to --bt-color-* variables with dashes", () => {
    expect(climateColor("heat")).toBe("var(--bt-color-heat)");
    expect(climateColor("fan_only")).toBe("var(--bt-color-fan-only)");
    expect(climateColor("heat_cool")).toBe("var(--bt-color-heat-cool)");
    expect(climateColor("eco")).toBe("var(--bt-color-eco)");
  });

  it("unknown modes (incl. 'none') fall back to off", () => {
    expect(climateColor("none")).toBe("var(--bt-color-off)");
    expect(climateColor("something_else")).toBe("var(--bt-color-off)");
  });
});

describe("climateActionColor", () => {
  it("maps actions to their implied mode colors", () => {
    expect(climateActionColor("heating")).toBe("var(--bt-color-heat)");
    expect(climateActionColor("cooling")).toBe("var(--bt-color-cool)");
    expect(climateActionColor("drying")).toBe("var(--bt-color-dry)");
  });

  it("idle keeps its own color; unknown actions fall back to off", () => {
    expect(climateActionColor("idle")).toBe("var(--bt-color-idle)");
    expect(climateActionColor("off")).toBe("var(--bt-color-off)");
    expect(climateActionColor("something_new")).toBe("var(--bt-color-off)");
  });

  it("extended actions resolve to the mode they imply", () => {
    expect(climateActionColor("fan")).toBe("var(--bt-color-fan-only)");
    expect(climateActionColor("preheating")).toBe("var(--bt-color-heat)");
    expect(climateActionColor("defrosting")).toBe("var(--bt-color-heat)");
  });
});

describe("climateStateColor", () => {
  it("maps the entity state through the --bt-color-* layer", () => {
    expect(climateStateColor({ state: "heat" })).toBe("var(--bt-color-heat)");
    expect(climateStateColor({ state: "fan_only" })).toBe(
      "var(--bt-color-fan-only)",
    );
    expect(climateStateColor({ state: "off" })).toBe("var(--bt-color-off)");
  });

  it("unavailable keeps HA's unavailable color", () => {
    expect(climateStateColor({ state: "unavailable" })).toBe(
      "var(--state-unavailable-color)",
    );
  });
});

describe("climateColorOverrides", () => {
  it("returns an empty object without config", () => {
    expect(climateColorOverrides(undefined)).toEqual({});
  });

  it("maps config keys to variables, resolving theme tokens", () => {
    expect(
      climateColorOverrides({ heat: "deep-orange", fan_only: "#ff00ff" }),
    ).toEqual({
      "--bt-color-heat": "var(--deep-orange-color)",
      "--bt-color-fan-only": "#ff00ff",
    });
  });

  it("ignores unknown keys and empty values", () => {
    expect(climateColorOverrides({ bogus: "red", heat: "" } as any)).toEqual(
      {},
    );
  });

  it("supports off, idle, summer, window_open, anomaly, humidity and RGB tuples", () => {
    expect(
      climateColorOverrides({
        off: "blue-grey",
        idle: "#888888",
        summer: "amber",
        window_open: "cyan",
        anomaly: "red",
        humidity: [10, 20, 30],
      }),
    ).toEqual({
      "--bt-color-off": "var(--blue-grey-color)",
      "--bt-color-idle": "#888888",
      "--bt-color-summer": "var(--amber-color)",
      "--bt-color-window-open": "var(--cyan-color)",
      "--bt-color-anomaly": "var(--red-color)",
      "--bt-color-humidity": "rgb(10, 20, 30)",
    });
  });
});

describe("climateColorDefaultStyles", () => {
  it("defines a default for every color key the API can emit", () => {
    const cssText = climateColorDefaultStyles.cssText;
    for (const key of CLIMATE_COLOR_KEYS) {
      expect(cssText).toContain(`--bt-color-${key.replace(/_/g, "-")}:`);
    }
    for (const extra of ["grey", "window-open", "anomaly"]) {
      expect(cssText).toContain(`--bt-color-${extra}:`);
    }
    expect(cssText).toContain("--bt-badge-background:");
  });

  it("key groups cover all 19 documented keys", () => {
    expect(CLIMATE_HVAC_COLOR_KEYS.length).toBe(7);
    expect(CLIMATE_PRESET_COLOR_KEYS.length).toBe(7);
    expect(CLIMATE_EXTRA_COLOR_KEYS.length).toBe(5);
    expect(CLIMATE_COLOR_KEYS.length).toBe(19);
  });
});

describe("resolveActiveAccentColors", () => {
  it("prioritizes fault, warning states, contact, maintenance, summer, off, preset, action, state", () => {
    const entity = (state: string, attrs: Record<string, unknown> = {}) =>
      ({ entity_id: "climate.bt", state, attributes: attrs }) as any;

    expect(
      resolveActiveAccentColors(entity("heat", { hvac_action: "heating" }), {
        kind: "fault",
      }),
    ).toEqual({
      stateColor: "var(--bt-color-anomaly)",
      actionColor: "var(--bt-color-anomaly)",
    });
    expect(
      resolveActiveAccentColors(entity("heat"), { kind: "airing_finished" }),
    ).toEqual({
      stateColor: "var(--warning-color, #ffa600)",
      actionColor: "var(--warning-color, #ffa600)",
    });
    expect(
      resolveActiveAccentColors(entity("off"), { kind: "window_open" }),
    ).toEqual({
      stateColor: "var(--bt-color-window-open)",
      actionColor: "var(--bt-color-window-open)",
    });
    expect(
      resolveActiveAccentColors(entity("off"), { kind: "summer" }),
    ).toEqual({
      stateColor: "var(--bt-color-summer)",
      actionColor: "var(--bt-color-summer)",
    });
    expect(
      resolveActiveAccentColors(entity("off"), { kind: "normal" }),
    ).toEqual({
      stateColor: "var(--bt-color-off)",
      actionColor: "var(--bt-color-off)",
    });
    expect(
      resolveActiveAccentColors(entity("heat", { preset_mode: "eco" }), {
        kind: "normal",
      }),
    ).toEqual({
      stateColor: "var(--bt-color-eco)",
      actionColor: "var(--bt-color-eco)",
    });
    expect(
      resolveActiveAccentColors(
        entity("heat_cool", { hvac_action: "cooling" }),
        { kind: "normal" },
      ),
    ).toEqual({
      stateColor: "var(--bt-color-cool)",
      actionColor: "var(--bt-color-cool)",
    });
  });
});

describe("computeCssColor", () => {
  it("maps theme tokens to their variables", () => {
    expect(computeCssColor("deep-orange")).toBe("var(--deep-orange-color)");
    expect(computeCssColor("red")).toBe("var(--red-color)");
  });

  it("passes raw CSS through (YAML escape hatch)", () => {
    expect(computeCssColor("#ff00ff")).toBe("#ff00ff");
    expect(computeCssColor("rgb(1, 2, 3)")).toBe("rgb(1, 2, 3)");
    expect(computeCssColor("rebeccapurple")).toBe("rebeccapurple");
  });
});

describe("alphaColor", () => {
  it("builds a color-mix with percentage alpha", () => {
    expect(alphaColor("var(--bt-color-heat)", 0.2)).toBe(
      "color-mix(in srgb, var(--bt-color-heat) 20%, transparent)",
    );
    expect(alphaColor("#fff", 0.05)).toBe(
      "color-mix(in srgb, #fff 5%, transparent)",
    );
  });
});

describe("icons", () => {
  it("known modes and fallback", () => {
    expect(getHvacModeIcon("heat")).toBe("mdi:fire");
    expect(getHvacModeIcon("eco")).toBe("mdi:leaf");
    expect(getHvacModeIcon("bogus")).toBe("mdi:thermostat");
  });

  it("action icons, including extended actions via their implied mode", () => {
    expect(getHvacActionIcon("heating")).toBe("mdi:fire");
    expect(getHvacActionIcon("idle")).toBe("mdi:clock-outline");
    expect(getHvacActionIcon("fan")).toBe("mdi:fan");
    expect(getHvacActionIcon("preheating")).toBe("mdi:fire");
    expect(getHvacActionIcon("something_new")).toBe("");
  });
});
