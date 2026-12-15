type Row = Record<string, unknown>;
type Result = { data: unknown; error: { message: string } | null; count?: number };

const DEFAULTS: Record<string, () => Row> = {
  leads: () => ({ status: "new", contacted_at: null, score: null, score_reason: null, opener: null, notified_at: null }),
};

/**
 * A small in-memory stand-in for the Supabase client. It supports the calls the app makes
 * (insert, update, delete, select with eq/gte/order/limit/single/maybeSingle and counts),
 * so the API routes run against realistic behaviour without a network.
 */
export class FakeDb {
  tables: Record<string, Row[]>;
  /** Tables ("leads") or single operations ("leads:update") that fail, to test error handling. */
  failing = new Set<string>();

  constructor(seed: Record<string, Row[]> = {}) {
    this.tables = structuredClone(seed);
  }

  from = (table: string) => new Query(this, table);
}

class Query implements PromiseLike<Result> {
  private op: "select" | "insert" | "update" | "delete" = "select";
  private values: Row = {};
  private filters: ((row: Row) => boolean)[] = [];
  private returning = false;
  private head = false;
  private counting = false;
  private sort?: { column: string; ascending: boolean };
  private max?: number;
  private one?: "single" | "maybe";

  constructor(
    private db: FakeDb,
    private table: string,
  ) {}

  select(_columns?: string, options?: { count?: "exact"; head?: boolean }) {
    if (this.op === "select") {
      this.counting = options?.count === "exact";
      this.head = Boolean(options?.head);
    }
    this.returning = true;
    return this;
  }
  insert(values: Row) {
    this.op = "insert";
    this.values = values;
    return this;
  }
  update(values: Row) {
    this.op = "update";
    this.values = values;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push((row) => row[column] === value);
    return this;
  }
  gte(column: string, value: string) {
    this.filters.push((row) => String(row[column]) >= value);
    return this;
  }
  order(column: string, options: { ascending?: boolean } = {}) {
    this.sort = { column, ascending: options.ascending ?? true };
    return this;
  }
  limit(count: number) {
    this.max = count;
    return this;
  }
  single() {
    this.one = "single";
    return this;
  }
  maybeSingle() {
    this.one = "maybe";
    return this;
  }

  then<A = Result, B = never>(
    onfulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
    onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve(this.run()).then(onfulfilled, onrejected);
  }

  private run(): Result {
    if (this.db.failing.has(this.table) || this.db.failing.has(`${this.table}:${this.op}`)) return { data: null, error: { message: "boom" } };

    const rows = (this.db.tables[this.table] ??= []);
    const matches = (row: Row) => this.filters.every((filter) => filter(row));
    let affected: Row[];

    if (this.op === "insert") {
      const row: Row = {
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        ...DEFAULTS[this.table]?.(),
        ...this.values,
      };
      rows.push(row);
      affected = [row];
    } else if (this.op === "update") {
      affected = rows.filter(matches);
      for (const row of affected) Object.assign(row, this.values);
    } else if (this.op === "delete") {
      affected = rows.filter(matches);
      this.db.tables[this.table] = rows.filter((row) => !affected.includes(row));
    } else {
      affected = rows.filter(matches);
      if (this.sort) {
        const { column, ascending } = this.sort;
        affected = [...affected].sort((a, b) => (String(a[column]) < String(b[column]) ? -1 : 1) * (ascending ? 1 : -1));
      }
      if (this.max !== undefined) affected = affected.slice(0, this.max);
    }

    if (this.counting) return { data: this.head ? null : structuredClone(affected), error: null, count: affected.length };
    if (this.op !== "select" && !this.returning) return { data: null, error: null };
    if (this.one) {
      if (this.one === "single" && affected.length !== 1) return { data: null, error: { message: "no single row" } };
      return { data: affected[0] ? { ...affected[0] } : null, error: null };
    }
    return { data: structuredClone(affected), error: null };
  }
}
