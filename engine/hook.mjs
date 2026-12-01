// ESM resolve hook: lets scene build.mjs files in any course folder import "openclass/kit", "openclass/math"
// and the bundled math libraries (d3-*, mathjax-full, ml-matrix) without a node_modules of their own.
const PKG = new URL("../", import.meta.url);
const OWN = { "openclass/kit": new URL("engine/lottie-kit.mjs", PKG).href, "openclass/math": new URL("engine/math.mjs", PKG).href };

export async function resolve(specifier, context, next) {
  if (OWN[specifier]) return { url: OWN[specifier], shortCircuit: true };
  try {
    return await next(specifier, context);
  } catch (e) {
    const bare = !/^(\.|\/|[a-z]+:)/i.test(specifier);
    if (!bare) throw e;
    return next(specifier, { ...context, parentURL: new URL("package.json", PKG).href });
  }
}
