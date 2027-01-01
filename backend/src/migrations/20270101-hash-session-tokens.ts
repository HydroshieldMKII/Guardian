import { createHash } from 'crypto';
import { MigrationInterface, QueryRunner } from 'typeorm';
import { selectRows } from '@/database/migration-rows';

export class HashSessionTokens1798765200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const sessions = await selectRows<{ id: string; token: string }>(
      queryRunner,
      `SELECT id, token FROM sessions`,
    );
    for (const { id, token } of sessions) {
      await queryRunner.query(`UPDATE sessions SET token = ? WHERE id = ?`, [
        createHash('sha256').update(token).digest('hex'),
        id,
      ]);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM sessions`);
  }
}
