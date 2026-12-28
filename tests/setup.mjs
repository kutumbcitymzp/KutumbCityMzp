// Lets the tests import the app's TypeScript as it is: resolves the "@/" alias and missing extensions.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = resolvePath(dirname(fileURLToPath(import.meta.url)), "../src");

function toFile(base) {
  return [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find(existsSync);
}

registerHooks({
  resolve(specifier, context, next) {
    let base = null;
    if (specifier.startsWith("@/")) base = resolvePath(SRC, specifier.slice(2));
    else if (specifier.startsWith(".") && context.parentURL?.includes("/src/")) {
      base = resolvePath(dirname(fileURLToPath(context.parentURL)), specifier);
    }
    const file = base && toFile(base);
    return file ? { url: pathToFileURL(file).href, shortCircuit: true } : next(specifier, context);
  },
});
