import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull } from 'typeorm';
import { UserTimeRule } from '@/entities/user-time-rule.entity';
import { ConfigService } from '@/modules/config/services/config.service';
import { TimePolicyService } from '@/modules/users/services/time-policy.service';
import { arrayContaining } from '@/test-matchers';
import type { Mock } from 'vitest';

const rule = (overrides: Partial<UserTimeRule> = {}): UserTimeRule =>
  Object.assign(new UserTimeRule(), {
    id: 1,
    userId: 'u1',
    ruleName: 'Bedtime',
    enabled: true,
    dayOfWeek: 1,
    startTime: '22:00',
    endTime: '23:30',
    ...overrides,
  });

describe('TimePolicyService', () => {
  let service: TimePolicyService;
  let repository: { find: Mock };
  let configService: { getCurrentTimeInTimezone: Mock };

  beforeEach(async () => {
    repository = {
      find: vi.fn().mockResolvedValue([]),
    };

    configService = {
      getCurrentTimeInTimezone: vi
        .fn()
        .mockResolvedValue(new Date('2026-01-05T23:00:00.000Z')),
    };

    const module = await Test.createTestingModule({
      providers: [
        TimePolicyService,
        { provide: getRepositoryToken(UserTimeRule), useValue: repository },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get(TimePolicyService);
  });

  describe('lookups', () => {
    it('lists policies for a user in creation order', async () => {
      await service.getTimePolicies('u1');
      expect(repository.find).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        order: { createdAt: 'ASC' },
      });
    });

    it('includes user-wide policies when querying a device', async () => {
      await service.getTimePoliciesForDevice('u1', 'device-a');
      expect(repository.find).toHaveBeenCalledWith({
        where: [
          { userId: 'u1', deviceIdentifier: 'device-a' },
          { userId: 'u1', deviceIdentifier: IsNull() },
        ],
        order: { createdAt: 'ASC' },
      });
    });
  });

  describe('isTimeScheduleAllowed', () => {
    it('allows when no policies exist', async () => {
      repository.find.mockResolvedValue([]);
      await expect(service.isTimeScheduleAllowed('u1')).resolves.toBe(true);
    });

    it('allows when every policy is disabled', async () => {
      repository.find.mockResolvedValue([rule({ enabled: false })]);
      await expect(service.isTimeScheduleAllowed('u1')).resolves.toBe(true);
    });

    it('blocks inside an active blocking window', async () => {
      repository.find.mockResolvedValue([
        rule({ dayOfWeek: 1, startTime: '22:00', endTime: '23:30' }),
      ]);
      await expect(service.isTimeScheduleAllowed('u1')).resolves.toBe(false);
    });

    it('allows outside the window', async () => {
      repository.find.mockResolvedValue([
        rule({ dayOfWeek: 1, startTime: '08:00', endTime: '09:00' }),
      ]);
      await expect(service.isTimeScheduleAllowed('u1')).resolves.toBe(true);
    });

    it('allows on a different day', async () => {
      repository.find.mockResolvedValue([
        rule({ dayOfWeek: 5, startTime: '22:00', endTime: '23:30' }),
      ]);
      await expect(service.isTimeScheduleAllowed('u1')).resolves.toBe(true);
    });

    it('blocks on the inclusive window boundaries', async () => {
      repository.find.mockResolvedValue([
        rule({ dayOfWeek: 1, startTime: '23:00', endTime: '23:00' }),
      ]);
      await expect(service.isTimeScheduleAllowed('u1')).resolves.toBe(false);
    });

    it('compares times numerically for legacy unpadded values', async () => {
      configService.getCurrentTimeInTimezone.mockResolvedValue(
        new Date('2026-01-05T18:39:00.000Z'),
      );
      repository.find.mockResolvedValue([
        rule({ dayOfWeek: 1, startTime: '9:05', endTime: '23:59' }),
      ]);
      await expect(service.isTimeScheduleAllowed('u1')).resolves.toBe(false);
    });

    it('reads the day and time from the shifted instant, not the process zone', async () => {
      configService.getCurrentTimeInTimezone.mockResolvedValue(
        new Date(Date.UTC(2026, 0, 6, 0, 10)),
      );
      repository.find.mockResolvedValue([
        rule({ dayOfWeek: 2, startTime: '00:00', endTime: '00:30' }),
      ]);
      await expect(service.isTimeScheduleAllowed('u1')).resolves.toBe(false);
    });

    it('queries device-scoped policies when a device is given', async () => {
      await service.isTimeScheduleAllowed('u1', 'device-a');
      expect(repository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: arrayContaining([
            { userId: 'u1', deviceIdentifier: 'device-a' },
          ]),
        }),
      );
    });
  });

  describe('getPolicySummary', () => {
    it('reports no restrictions when nothing is enabled', async () => {
      repository.find.mockResolvedValue([]);
      await expect(service.getPolicySummary('u1')).resolves.toBe(
        'No time restrictions',
      );
    });

    it('describes a single blocking window', async () => {
      repository.find.mockResolvedValue([
        rule({ dayOfWeek: 1, startTime: '22:00', endTime: '23:30' }),
      ]);
      await expect(service.getPolicySummary('u1')).resolves.toBe(
        'BLOCK: Mon 22:00-23:30',
      );
    });

    it('joins several windows', async () => {
      repository.find.mockResolvedValue([
        rule({ id: 1, dayOfWeek: 0, startTime: '01:00', endTime: '02:00' }),
        rule({ id: 2, dayOfWeek: 6, startTime: '03:00', endTime: '04:00' }),
      ]);
      await expect(service.getPolicySummary('u1')).resolves.toBe(
        'BLOCK: Sun 01:00-02:00; BLOCK: Sat 03:00-04:00',
      );
    });

    it('labels an out-of-range day defensively', async () => {
      repository.find.mockResolvedValue([rule({ dayOfWeek: 9 })]);
      await expect(service.getPolicySummary('u1')).resolves.toContain(
        'Invalid Day',
      );
    });

    it('ignores disabled policies', async () => {
      repository.find.mockResolvedValue([rule({ enabled: false })]);
      await expect(service.getPolicySummary('u1')).resolves.toBe(
        'No time restrictions',
      );
    });
  });

  it('summarises the policies of one device', async () => {
    await expect(service.getPolicySummary('u1', 'dev-1')).resolves.toBe(
      'No time restrictions',
    );
  });
});
