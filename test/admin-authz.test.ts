import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, join } from "node:path";

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

describe("CRM admin: revocación real (no decode crudo del JWT)", () => {
  it("ningún fichero de app/admin llama a getSession()/decodeSession() para autorizar (deben pasar por getValidSession, que revalida contra BD)", () => {
    const files = walk(resolve(__dirname, "../app/admin"));
    // "getSession" NO es substring de "getValidSession" (getVALIDSession), así
    // que basta el \b de palabra; se detecta además decodeSession(), que es el
    // otro camino de decode crudo (lib/jwt.ts) que un futuro fichero podría
    // importar directamente para saltarse la revalidación.
    const offenders = files.filter((f) => /\b(getSession|decodeSession)\s*\(/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
