import { MigrationInterface, QueryRunner } from 'typeorm';

export class IndexSessionHistoryLookups1798761600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_session_history_session_key" ON "session_history" ("session_key")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_session_history_ended_at" ON "session_history" ("ended_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_session_history_session_key"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_session_history_ended_at"`,
    );
  }
}
