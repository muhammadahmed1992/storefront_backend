import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { RolesLookupService } from '@Common/services/roles-lookup.service';
import { ROLE_TENANT_ADMIN } from '@Common/constants/roles.constants';
import { buildMailConfig } from '@Config/mail.config';

@Injectable()
export class AdminRecipientsService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly rolesLookup: RolesLookupService,
    private readonly configService: ConfigService,
  ) {}

  async resolveAdminEmails(tenantId: number): Promise<string[]> {
    const configured = this.configService.get<string>('MAIL_ADMIN_EMAIL');
    if (configured?.trim()) {
      return configured
        .split(',')
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean);
    }

    const adminRoleId = this.rolesLookup.requireIdByName(ROLE_TENANT_ADMIN);
    const rows = await this.db
      .selectFrom('users')
      .select(['email'])
      .where('tenant_id', '=', tenantId)
      .where('role_id', '=', adminRoleId)
      .where('is_active', '=', true)
      .execute();

    return rows.map((row) => row.email.toLowerCase());
  }

  isHighValueOrder(total: number): boolean {
    const threshold = buildMailConfig(this.configService).highValueOrderThreshold;
    return total >= threshold;
  }
}
