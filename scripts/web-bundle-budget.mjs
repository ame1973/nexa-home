export const initialJavaScriptBudget = 1_200_000;

export function initialJavaScriptSizes(bundle) {
  const entries = Object.values(bundle).filter(
    (item) => item.type === "chunk" && item.isEntry,
  );
  if (entries.length === 0) throw new Error("No JavaScript entry chunk found");
  return entries.map((entry) => {
    const seen = new Set();
    const pending = [entry.fileName];
    let bytes = 0;
    while (pending.length) {
      const name = pending.pop();
      if (seen.has(name)) continue;
      seen.add(name);
      const chunk = bundle[name];
      if (!chunk || chunk.type !== "chunk") {
        throw new Error(`Missing initial JavaScript chunk: ${name}`);
      }
      bytes += Buffer.byteLength(chunk.code);
      pending.push(...chunk.imports);
    }
    return { entry: entry.fileName, bytes };
  });
}

export function checkInitialJavaScriptBudget(
  bundle,
  limit = initialJavaScriptBudget,
) {
  for (const { entry, bytes } of initialJavaScriptSizes(bundle)) {
    if (bytes > limit) {
      throw new Error(
        `Initial JavaScript for ${entry} is ${bytes} bytes; budget is ${limit} bytes`,
      );
    }
  }
}

/** @returns {import('vite').Plugin} */
export function webBundleBudget() {
  return {
    name: "nexa-initial-javascript-budget",
    apply: "build",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        checkInitialJavaScriptBudget(bundle);
        for (const chunk of Object.values(bundle)) {
          if (
            chunk.type !== "chunk" ||
            !chunk.facadeModuleId?.endsWith("/pages/service-editor.tsx")
          )
            continue;
          if (Buffer.byteLength(chunk.code) > 180_000)
            throw new Error("Service editor exceeds 180 KB");
          const pending = [chunk.fileName];
          const visited = new Set();
          while (pending.length) {
            const name = pending.pop();
            if (visited.has(name)) continue;
            visited.add(name);
            const part = bundle[name];
            if (
              Object.keys(part.modules).some((id) =>
                /[\\/](catalog-data[\\/]|service-catalog\.json)/.test(id),
              )
            )
              throw new Error("Catalog data must load on demand");
            pending.push(...part.imports);
          }
        }
      },
    },
  };
}
