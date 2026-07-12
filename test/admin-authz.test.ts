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

describe("CRM admin: revocación real (no getSession crudo)", () => {
  it("ningún fichero de app/admin usa getSession() sin revalidar contra BD", () => {
    const files = walk(resolve(__dirname, "../app/admin"));
    // getValidSession contiene la subcadena "getSession"; exigimos que NO haya un
    // getSession que no sea parte de getValidSession.
    const offenders = files.filter((f) => /(?<!Valid)\bgetSession\b/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
