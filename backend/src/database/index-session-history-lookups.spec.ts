import { DataSource } from 'typeorm';
import { IndexSessionHistoryLookups1798761600000 } from '@/migrations/20270101-index-session-history-lookups';

describe('IndexSessionHistoryLookups migration', () => {
  let dataSource: DataSource;

  beforeEach(async () => {
    dataSource = new DataSource({
      type: 'better-sqlite3',
      database: ':memory:',
    });
    await dataSource.initialize();
    await dataSource.query(
      `CREATE TABLE session_history (id integer PRIMARY KEY, session_key varchar, ended_at datetime)`,
    );
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  const indexes = async () => {
    const rows: { name: string }[] = await dataSource.query(
      `SELECT name FROM sqlite_master WHERE type = 'index' ORDER BY name`,
    );
    return rows.map(({ name }) => name);
  };

  it('adds the indexes, can run twice and can be undone', async () => {
    const migration = new IndexSessionHistoryLookups1798761600000();
    const queryRunner = dataSource.createQueryRunner();

    await migration.up(queryRunner);
    await migration.up(queryRunner);
    expect(await indexes()).toEqual([
      'idx_session_history_ended_at',
      'idx_session_history_session_key',
    ]);

    await migration.down(queryRunner);
    expect(await indexes()).toEqual([]);
  });
});
