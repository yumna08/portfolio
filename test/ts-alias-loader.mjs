import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const projectRoot = process.cwd();
const srcRoot = path.join(projectRoot, "src");

function resolveTsCandidate(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    path.join(basePath, "index.ts"),
    path.join(basePath, "index.tsx"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const target = resolveTsCandidate(path.join(srcRoot, specifier.slice(2)));
    if (target) {
      return { url: target, shortCircuit: true };
    }
  }

  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file://")) {
    const parentDir = path.dirname(new URL(context.parentURL).pathname);
    const target = resolveTsCandidate(path.resolve(parentDir, specifier));
    if (target) {
      return { url: target, shortCircuit: true };
    }
  }

  if (specifier.startsWith("next/") && !specifier.endsWith(".js") && !specifier.endsWith(".mjs")) {
    try {
      return await nextResolve(`${specifier}.js`, context);
    } catch {
      // fall through to default resolution
    }
  }

  return nextResolve(specifier, context);
}
