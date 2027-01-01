import { createHash } from 'crypto';
import { DataSource } from 'typeorm';
import { databaseOptions, MIGRATIONS } from '@/database/database.options';
import { AdminUser } from '@/entities/admin-user.entity';
import { Session } from '@/entities/session.entity';
import { HashSessionTokens1798765200000 } from '@/migrations/20270101-hash-session-tokens';
import { AuthSessionService } from '@/modules/auth/auth-session.service';

describe('HashSessionTokens migration', () => {
  let dataSource: DataSource;

  beforeEach(async () => {
    dataSource = await new DataSource({
      ...databaseOptions(':memory:'),
      migrations: MIGRATIONS.filter(
        (migration) => migration !== HashSessionTokens1798765200000,
      ),
    }).initialize();
    const admin = await dataSource.getRepository(AdminUser).save({
      username: 'owner',
      email: 'owner@example.com',
      passwordHash: 'hash',
    });
    await dataSource.getRepository(Session).save({
      token: 'cookie-token',
      userId: admin.id,
      userType: 'admin',
      expiresAt: new Date(Date.now() + 60_000),
    });
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  const run = async (direction: 'up' | 'down') => {
    const queryRunner = dataSource.createQueryRunner();
    await new HashSessionTokens1798765200000()[direction](queryRunner);
    await queryRunner.release();
  };

  it('keeps people signed in while hiding their tokens', async () => {
    await run('up');

    const sessions = dataSource.getRepository(Session);
    expect((await sessions.findOneByOrFail({})).token).toBe(
      createHash('sha256').update('cookie-token').digest('hex'),
    );
    await expect(
      new AuthSessionService(sessions).validateSession('cookie-token'),
    ).resolves.toMatchObject({ userType: 'admin', username: 'owner' });
  });

  it('signs everyone out when undone', async () => {
    await run('up');
    await run('down');

    expect(await dataSource.getRepository(Session).count()).toBe(0);
  });
});
