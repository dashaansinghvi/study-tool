import { randomUUID } from 'crypto';

// Seeding standard data for sandbox experience
const demoUserId = 'mock-user-id';

const initialDb = {
  profiles: [
    {
      id: demoUserId,
      display_name: 'Dashaan',
      onboarded_at: new Date().toISOString(),
      plan: 'pro',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ],
  sessions: [
    {
      id: 'session-1',
      user_id: demoUserId,
      source: 'manual_paste',
      transcript:
        'Meeting with the team about launching VoiceBridge. Discussed setting up a local sandbox database bypass so the dev environment works perfectly even when offline or without Supabase keys.',
      created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
    },
  ],
  notes: [
    {
      id: 'note-1',
      user_id: demoUserId,
      session_id: 'session-1',
      title: 'Demo Note: Local Sandbox Integration',
      summary: 'Establishing robust mock database logic for offline developers.',
      content_markdown:
        '### Local Sandbox System\n\nWe successfully implemented an in-memory database mock running in the Next.js process context.\n\n### Action Items\n- [x] Create mock database seed structure\n- [ ] Run full smoke test of auth pages\n- [ ] Integrate ToughTongue recorder iframe',
      note_type: 'meeting',
      tasks: [
        { id: 'task-1', text: 'Create mock database seed structure', done: true },
        { id: 'task-2', text: 'Run full smoke test of auth pages', done: false },
        { id: 'task-3', text: 'Integrate ToughTongue recorder iframe', done: false },
      ],
      status: 'processed',
      model: 'demo-fallback',
      processed_at: new Date().toISOString(),
      created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 2).toISOString(),
    },
  ],
  destinations: [
    {
      id: 'dest-1',
      user_id: demoUserId,
      provider: 'notion',
      name: 'Shared Meeting Database',
      destination_type: 'database',
      external_id: 'notion-database-uuid',
      is_default: true,
      settings: {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ],
  connected_accounts: [
    {
      id: 'conn-1',
      user_id: demoUserId,
      provider: 'notion',
      workspace_name: 'Personal Workspace',
      status: 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ],
  billing_profiles: [
    {
      user_id: demoUserId,
      plan: 'pro',
      status: 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ],
  oauth_states: [],
  exports: [],
};

export function initMockDb() {
  if (!(globalThis as any)._mockDb) {
    (globalThis as any)._mockDb = JSON.parse(JSON.stringify(initialDb));
  }
  return (globalThis as any)._mockDb;
}

export class MockQueryBuilder {
  private tableName: string;
  private filters: Array<(row: any) => boolean> = [];
  private dataToInsertOrUpdate: any = null;
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private singleRow = false;
  private maybeSingleRow = false;
  private orderByCol: string | null = null;
  private orderDesc = false;
  private limitCount: number | null = null;

  constructor(tableName: string) {
    this.tableName = tableName;
    initMockDb();
  }

  select(columns?: string) {
    this.op = 'select';
    return this;
  }

  insert(data: any) {
    this.op = 'insert';
    this.dataToInsertOrUpdate = data;
    return this;
  }

  update(data: any) {
    this.op = 'update';
    this.dataToInsertOrUpdate = data;
    return this;
  }

  upsert(data: any) {
    this.op = 'upsert';
    this.dataToInsertOrUpdate = data;
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(column: string, value: any) {
    this.filters.push((row) => row[column] === value);
    return this;
  }

  neq(column: string, value: any) {
    this.filters.push((row) => row[column] !== value);
    return this;
  }

  in(column: string, values: any[]) {
    this.filters.push((row) => values.includes(row[column]));
    return this;
  }

  order(column: string, { ascending = true } = {}) {
    this.orderByCol = column;
    this.orderDesc = !ascending;
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  single() {
    this.singleRow = true;
    return this;
  }

  maybeSingle() {
    this.maybeSingleRow = true;
    return this;
  }

  async execute(): Promise<{ data: any; error: any }> {
    const db = initMockDb();
    if (!db[this.tableName]) {
      db[this.tableName] = [];
    }
    const table = db[this.tableName];

    const getFiltered = () => {
      return table.filter((row: any) => {
        for (const f of this.filters) {
          if (!f(row)) return false;
        }
        return true;
      });
    };

    let result: any = null;

    if (this.op === 'select') {
      let filtered = getFiltered();
      if (this.orderByCol) {
        filtered.sort((a: any, b: any) => {
          const valA = a[this.orderByCol!];
          const valB = b[this.orderByCol!];
          if (valA < valB) return this.orderDesc ? 1 : -1;
          if (valA > valB) return this.orderDesc ? -1 : 1;
          return 0;
        });
      }
      if (this.limitCount !== null) {
        filtered = filtered.slice(0, this.limitCount);
      }
      result = JSON.parse(JSON.stringify(filtered));
    } else if (this.op === 'insert') {
      const records = Array.isArray(this.dataToInsertOrUpdate)
        ? this.dataToInsertOrUpdate
        : [this.dataToInsertOrUpdate];
      const inserted: any[] = [];
      for (const rec of records) {
        const copy = {
          id: rec.id || randomUUID(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...rec,
        };
        table.push(copy);
        inserted.push(copy);
      }
      result = Array.isArray(this.dataToInsertOrUpdate)
        ? JSON.parse(JSON.stringify(inserted))
        : JSON.parse(JSON.stringify(inserted[0]));
    } else if (this.op === 'update') {
      const filtered = getFiltered();
      for (const row of filtered) {
        Object.assign(row, this.dataToInsertOrUpdate, {
          updated_at: new Date().toISOString(),
        });
      }
      result = JSON.parse(JSON.stringify(filtered));
    } else if (this.op === 'upsert') {
      const records = Array.isArray(this.dataToInsertOrUpdate)
        ? this.dataToInsertOrUpdate
        : [this.dataToInsertOrUpdate];
      const upserted: any[] = [];
      for (const rec of records) {
        let existingIndex = -1;
        if (rec.id) {
          existingIndex = table.findIndex((row: any) => row.id === rec.id);
        } else if (this.tableName === 'connected_accounts' && rec.user_id && rec.provider) {
          existingIndex = table.findIndex(
            (row: any) => row.user_id === rec.user_id && row.provider === rec.provider
          );
        } else if (this.tableName === 'exports' && rec.note_id && rec.provider) {
          existingIndex = table.findIndex(
            (row: any) => row.note_id === rec.note_id && row.provider === rec.provider
          );
        }

        if (existingIndex !== -1) {
          Object.assign(table[existingIndex], rec, {
            updated_at: new Date().toISOString(),
          });
          upserted.push(table[existingIndex]);
        } else {
          const copy = {
            id: rec.id || randomUUID(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...rec,
          };
          table.push(copy);
          upserted.push(copy);
        }
      }
      result = Array.isArray(this.dataToInsertOrUpdate)
        ? JSON.parse(JSON.stringify(upserted))
        : JSON.parse(JSON.stringify(upserted[0]));
    } else if (this.op === 'delete') {
      const filtered = getFiltered();
      const filteredIds = new Set(filtered.map((row: any) => row.id));
      db[this.tableName] = table.filter((row: any) => !filteredIds.has(row.id));
      result = JSON.parse(JSON.stringify(filtered));
    }

    if (this.singleRow) {
      if (Array.isArray(result)) {
        if (result.length === 0) {
          return { data: null, error: { message: 'No rows found', code: 'PGRST116' } };
        }
        result = result[0];
      }
    } else if (this.maybeSingleRow) {
      if (Array.isArray(result)) {
        result = result.length > 0 ? result[0] : null;
      }
    }

    return { data: result, error: null };
  }

  then(resolve: any, reject: any) {
    return this.execute().then(resolve, reject);
  }
}
