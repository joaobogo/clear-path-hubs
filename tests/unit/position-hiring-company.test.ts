import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { briefingEmployer } from "@/lib/candidate-insights.server";

describe("briefingEmployer", () => {
  it("names the client as the employer when no hiring company is set", () => {
    expect(briefingEmployer("CLCS People", null)).toEqual({
      hiring_organization_name: "CLCS People",
    });
  });

  it("names the hiring company as the employer and the client as the recruiting firm", () => {
    expect(
      briefingEmployer("CLCS People", {
        hiring_company_name: " Next Pathway ",
        context_note: "Snowflake's migration partner",
      }),
    ).toEqual({
      hiring_organization_name: "Next Pathway",
      recruiting_firm_name: "CLCS People",
      hiring_organization_context: "Snowflake's migration partner",
    });
  });

  it("ignores a blank name or one equal to the client", () => {
    expect(briefingEmployer("Acme", { hiring_company_name: "  " })).toEqual({
      hiring_organization_name: "Acme",
    });
    expect(briefingEmployer("Acme", { hiring_company_name: "acme" })).toEqual({
      hiring_organization_name: "Acme",
    });
  });
});

describe("position_hiring_company stays confidential", () => {
  const root = process.cwd();
  const migration = readFileSync(
    join(root, "supabase/migrations/20261205180000_position_hiring_company.sql"),
    "utf8",
  );

  it("is readable by platform staff only and writable by no client role", () => {
    expect(migration).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(migration).toMatch(/REVOKE ALL ON public\.position_hiring_company FROM anon/);
    expect(migration).toMatch(/REVOKE ALL ON public\.position_hiring_company FROM authenticated/);
    expect(migration).toMatch(/GRANT SELECT ON public\.position_hiring_company TO authenticated/);
    expect(migration).not.toMatch(/GRANT (INSERT|UPDATE|DELETE|ALL)/i);
    expect(migration).toMatch(/USING \(public\.is_platform_staff\(auth\.uid\(\)\)\)/);
  });

  it("is read only by the staff functions and the briefing pipeline", () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (
          /\.(ts|tsx)$/.test(name) &&
          readFileSync(p, "utf8").includes("position_hiring_company")
        )
          hits.push(p.slice(root.length + 1));
      }
    };
    walk(join(root, "src"));
    // The generated database types name every table; they read nothing.
    const readers = hits.filter((h) => h !== "src/integrations/supabase/types.ts");
    expect(readers.sort()).toEqual([
      "src/lib/pipeline-runner.server.ts",
      "src/lib/position-hiring-company.functions.ts",
    ]);
  });
});
