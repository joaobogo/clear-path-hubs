// In-memory stand-in for the Supabase client, for tests of server handlers
// that must not reach a real database. It supports the query shapes those
// handlers use: select (columns ignored, whole rows returned), eq (including
// "table.column" paths into an embedded row), in, order, limit, range,
// maybeSingle, single, and rpc with a canned result.

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;

function read(row: Row, path: string): unknown {
  return path.split(".").reduce<unknown>((v, k) => (v == null ? v : (v as Row)[k]), row);
}

class Query {
  private filters: Array<(r: Row) => boolean> = [];
  private sorts: Array<{ col: string; asc: boolean }> = [];
  private window: [number, number] | null = null;
  private max: number | null = null;
  private wantCount = false;

  constructor(private rows: Row[]) {}

  select(_cols?: string, opts?: { count?: string }) {
    this.wantCount = opts?.count === "exact";
    return this;
  }
  eq(col: string, value: unknown) {
    this.filters.push((r) => read(r, col) === value);
    return this;
  }
  in(col: string, values: unknown[]) {
    this.filters.push((r) => values.includes(read(r, col)));
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.sorts.push({ col, asc: opts?.ascending !== false });
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  range(from: number, to: number) {
    this.window = [from, to];
    return this;
  }

  private run() {
    let out = this.rows.filter((r) => this.filters.every((f) => f(r)));
    const count = out.length;
    if (this.sorts.length) {
      out = [...out].sort((a, b) => {
        for (const { col, asc } of this.sorts) {
          const x = read(a, col) as string | number;
          const y = read(b, col) as string | number;
          if (x === y) continue;
          return (x < y ? -1 : 1) * (asc ? 1 : -1);
        }
        return 0;
      });
    }
    if (this.window) out = out.slice(this.window[0], this.window[1] + 1);
    if (this.max != null) out = out.slice(0, this.max);
    return { out, count };
  }

  async maybeSingle() {
    const { out } = this.run();
    return { data: out[0] ?? null, error: null };
  }
  async single() {
    const { out } = this.run();
    return out.length === 1
      ? { data: out[0], error: null }
      : { data: null, error: { message: `expected one row, got ${out.length}` } };
  }
  then<T>(
    resolve: (v: { data: Row[]; error: null; count: number | null }) => T,
    reject?: (e: unknown) => T,
  ) {
    const { out, count } = this.run();
    return Promise.resolve({ data: out, error: null, count: this.wantCount ? count : null }).then(
      resolve,
      reject,
    );
  }
}

export function createFakeSupabase(tables: Tables, rpc: Record<string, unknown> = {}) {
  return {
    from(table: string) {
      return new Query(tables[table] ?? []);
    },
    async rpc(name: string) {
      return { data: rpc[name] ?? null, error: null };
    },
  };
}
