import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { UserTimeRule } from '@/entities/user-time-rule.entity';
import { isScheduleActive, readClock } from '@/common/utils/time-of-day';
import { ConfigService } from '@/modules/config/services/config.service';

@Injectable()
export class TimePolicyService {
  private readonly DAY_NAMES_SHORT = [
    'Sun',
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
  ];

  constructor(
    @InjectRepository(UserTimeRule)
    private readonly timeRuleRepository: Repository<UserTimeRule>,
    private readonly configService: ConfigService,
  ) {}

  async getTimePolicies(userId: string): Promise<UserTimeRule[]> {
    return this.timeRuleRepository.find({
      where: { userId },
      order: { createdAt: 'ASC' },
    });
  }

  async getTimePoliciesForDevice(
    userId: string,
    deviceIdentifier: string,
  ): Promise<UserTimeRule[]> {
    return this.timeRuleRepository.find({
      where: [
        { userId, deviceIdentifier },
        { userId, deviceIdentifier: IsNull() },
      ],
      order: { createdAt: 'ASC' },
    });
  }

  async isTimeScheduleAllowed(
    userId: string,
    deviceIdentifier?: string,
  ): Promise<boolean> {
    const policies = deviceIdentifier
      ? await this.getTimePoliciesForDevice(userId, deviceIdentifier)
      : await this.getTimePolicies(userId);

    const enabledPolicies = policies.filter((policy) => policy.enabled);

    if (enabledPolicies.length === 0) {
      return true;
    }

    const clock = readClock(
      await this.configService.getCurrentTimeInTimezone(),
    );

    return !enabledPolicies.some((policy) => isScheduleActive(policy, clock));
  }

  async getPolicySummary(
    userId: string,
    deviceIdentifier?: string,
  ): Promise<string> {
    const policies = deviceIdentifier
      ? await this.getTimePoliciesForDevice(userId, deviceIdentifier)
      : await this.getTimePolicies(userId);

    const enabledPolicies = policies.filter((policy) => policy.enabled);

    if (enabledPolicies.length === 0) {
      return 'No time restrictions';
    }

    const summaries = enabledPolicies.map((policy) => {
      const day = this.formatDayOfWeek(policy.dayOfWeek);
      return `BLOCK: ${day} ${policy.startTime}-${policy.endTime}`;
    });

    return summaries.join('; ');
  }

  private formatDayOfWeek(day: number): string {
    return this.DAY_NAMES_SHORT[day] || 'Invalid Day';
  }
}
