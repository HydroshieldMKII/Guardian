import { DataSource } from 'typeorm';
import { databaseOptions } from '@/database/database.options';
import { AppSettings } from '@/entities/app-settings.entity';
import { UserPreference } from '@/entities/user-preference.entity';
import { UserTimeRule } from '@/entities/user-time-rule.entity';
import { DatabaseService } from '@/modules/config/services/database.service';
import { DatabaseImportService } from '@/modules/config/services/database-import.service';

describe('backup and restore', () => {
  let dataSource: DataSource;
  let database: DatabaseService;
  let importer: DatabaseImportService;

  const restore = async (backup: string) =>
    importer.importDatabase(JSON.parse(backup), {
      currentAppVersion: '1.0.0',
      compareVersions: () => 0,
      prepareSetting: (_key, value) => value,
    });

  const preferences = () => dataSource.getRepository(UserPreference);
  const timeRules = () => dataSource.getRepository(UserTimeRule);

  const storedRules = async () =>
    (await timeRules().find({ order: { id: 'ASC' } })).map((rule) => ({
      userId: rule.userId,
      deviceIdentifier: rule.deviceIdentifier,
      ruleName: rule.ruleName,
      enabled: rule.enabled,
      dayOfWeek: rule.dayOfWeek,
      startTime: rule.startTime,
      endTime: rule.endTime,
    }));

  const night = {
    userId: 'u1',
    ruleName: 'Night',
    enabled: true,
    dayOfWeek: 1,
    startTime: '22:00',
    endTime: '23:59',
  };
  const tablet = {
    ...night,
    deviceIdentifier: 'tablet',
    ruleName: 'Tablet',
    enabled: false,
  };

  beforeEach(async () => {
    dataSource = await new DataSource(databaseOptions(':memory:')).initialize();
    const settings = dataSource.getRepository(AppSettings);
    database = new DatabaseService(settings);
    importer = new DatabaseImportService(settings);

    await preferences().save({
      userId: 'u1',
      username: 'viewer',
      hidden: true,
      networkPolicy: 'lan',
      ipAccessPolicy: 'restricted',
      allowedIPs: ['10.0.0.1'],
      concurrentStreamLimit: 2,
    });
    await timeRules().save([night, tablet]);
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  it('brings every rule back for a user that still exists', async () => {
    const backup = await database.exportDatabase('1.0.0');
    await preferences().update(
      { userId: 'u1' },
      {
        hidden: false,
        networkPolicy: 'both',
        ipAccessPolicy: 'all',
        allowedIPs: [],
        concurrentStreamLimit: null,
      },
    );

    await restore(backup);

    expect(await preferences().find()).toEqual([
      expect.objectContaining({
        userId: 'u1',
        username: 'viewer',
        hidden: true,
        networkPolicy: 'lan',
        ipAccessPolicy: 'restricted',
        allowedIPs: ['10.0.0.1'],
        concurrentStreamLimit: 2,
      }),
    ]);
  });

  it('brings time rules back after a reset', async () => {
    const before = await storedRules();
    const backup = await database.exportDatabase('1.0.0');

    await database.resetDatabase();
    expect(await storedRules()).toEqual([]);

    await restore(backup);
    expect(await storedRules()).toEqual(before);
  });

  it('brings back times that older versions stored without checking', async () => {
    await timeRules().update(
      { userId: 'u1' },
      { startTime: '9:05', endTime: '24:00' },
    );
    const before = await storedRules();
    const backup = await database.exportDatabase('1.0.0');

    await restore(backup);

    expect(await storedRules()).toEqual(before);
  });

  it('updates matching time rules instead of adding them twice', async () => {
    const before = await storedRules();
    const backup = await database.exportDatabase('1.0.0');
    await timeRules().update({ userId: 'u1' }, { enabled: false });

    await expect(restore(backup)).resolves.toMatchObject({ imported: 3 });

    expect(await storedRules()).toEqual(before);
  });

  it('leaves time rules alone when the file has none', async () => {
    const before = await storedRules();

    await restore(JSON.stringify({ data: {} }));

    expect(await storedRules()).toEqual(before);
  });

  it('enables an imported rule that does not say otherwise', async () => {
    await restore(
      JSON.stringify({
        data: {
          userTimeRules: [
            {
              userId: 'u2',
              dayOfWeek: 0,
              startTime: '08:00',
              endTime: '09:00',
            },
          ],
        },
      }),
    );

    expect(await timeRules().findOneBy({ userId: 'u2' })).toMatchObject({
      enabled: true,
      ruleName: '',
      deviceIdentifier: null,
    });
  });
});
