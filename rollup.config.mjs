import commonjs from "@rollup/plugin-commonjs";
import json from "@rollup/plugin-json";
import nodeResolve from "@rollup/plugin-node-resolve";
import terser from "@rollup/plugin-terser";
import typescript from "@rollup/plugin-typescript";
import serve from "rollup-plugin-serve";
import ignore from "./rollup-ignore-plugin.js";
import { createRequire } from "module";
import { resolve } from "node:path";

const require = createRequire(import.meta.url);

const IGNORED_FILES = [
  "@material/mwc-notched-outline/mwc-notched-outline.js",
  "@material/mwc-ripple/mwc-ripple.js",
  "@material/mwc-list/mwc-list.js",
  "@material/mwc-list/mwc-list-item.js",
  "@material/mwc-menu/mwc-menu.js",
  "@material/mwc-menu/mwc-menu-surface.js",
  "@material/mwc-icon/mwc-icon.js",
];

const dev = process.env.ROLLUP_WATCH;

const serveOptions = {
  contentBase: ["./dist"],
  host: "0.0.0.0",
  port: 4000,
  allowCrossOrigin: true,
  headers: {
    "Access-Control-Allow-Origin": "*",
  },
};

const shimViteImportMetaGlob = {
  name: "shim-vite-import-meta-glob",
  transform(code, id) {
    if (!id.replace(/\\/g, "/").endsWith("/mushroom-cards/src/localize.ts"))
      return null;

    const glob = /import\.meta\.glob(?:<[^>]*>)?\([\s\S]*?\);/;
    if (!glob.test(code)) {
      this.error("Expected a translation glob in Mushroom's localizer");
    }
    // Share the bundled tables with the editor's synchronous lookup while
    // preserving the promise-based loader interface of Mushroom's controller.
    const tables = JSON.stringify(resolve("src/shared/mushroom-translations.ts"));
    return (
      `import { mushroomLanguages } from ${tables};\n` +
      code.replace(
        glob,
        `Object.fromEntries(
          Object.entries(mushroomLanguages)
            .filter(([language]) => language !== "en")
            .map(([language, table]) => [
              "./translations/" + language + ".json",
              () => Promise.resolve(table),
            ]),
        );`,
      )
    );
  },
};

const plugins = [
  ignore({
    files: IGNORED_FILES.map((file) => require.resolve(file)),
  }),
  typescript({
    tsconfig: "tsconfig.build.json",
    declaration: false,
  }),
  shimViteImportMetaGlob,
  nodeResolve(),
  json(),
  commonjs(),
  ...(dev ? [serve(serveOptions)] : [terser()]),
];

export default [
  {
    input: "src/better-thermostat-ui-card.ts",
    output: {
      dir: "dist",
      format: "es",
      inlineDynamicImports: true,
      // Prepend a guard to prevent duplicate customElements.define calls
      // This ensures that, when the bundle is loaded on a page that
      // registers the same custom element from another bundle or module,
      // the define call is only effective once and a console warning is issued.
      banner:
        'const _customElementsDefine = window.customElements.define;\n' +
        'window.customElements.define = (name, cl, conf) => {\n' +
        '  if (!customElements.get(name)) {\n' +
        '    _customElementsDefine.call(window.customElements, name, cl, conf);\n' +
        '  }\n' +
        '  else {\n' +
        '    console.warn(`BT UI: ${name} is loaded use the other`);\n' +
        '  }\n' +
        '};',
    },
    plugins,
    onwarn(warning, warn) {
      // Suppress circular dependency warnings from culori (internal to the library)
      if (warning.code === 'CIRCULAR_DEPENDENCY' && warning.ids?.some(id => id.includes('node_modules/culori/'))) {
        return;
      }
      warn(warning);
    },
    // Only mark Node builtin modules as external; bundle everything else so
    // 'lit' and other ESM modules are included in the output bundle.
    external: (id) => id.startsWith('node:'),
  },
];