import { Injectable, Inject, OnModuleInit } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { PlatformRoleName } from '../constants/roles.constants';

/**
 * In-memory cache of user_roles.id → name.
 * Refreshed on module init; roles are low-churn configuration data.
 */
@Injectable()
export class RolesLookupService implements OnModuleInit {
  private idToName = new Map<number, string>();
  private nameToId = new Map<string, number>();

  constructor(@Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>) {}

  async onModuleInit() {
    await this.refresh();
  }

  async refresh(): Promise<void> {
    const rows = await this.db.selectFrom('user_roles').select(['id', 'name']).execute();

    this.idToName.clear();
    this.nameToId.clear();

    for (const row of rows) {
      this.idToName.set(row.id, row.name);
      this.nameToId.set(row.name, row.id);
    }
  }

  getNameById(roleId: number): string | undefined {
    return this.idToName.get(roleId);
  }

  getIdByName(name: PlatformRoleName | string): number | undefined {
    return this.nameToId.get(name);
  }

  requireIdByName(name: PlatformRoleName | string): number {
    const id = this.nameToId.get(name);
    if (id === undefined) {
      throw new Error(`Role "${name}" is not defined in user_roles. Run migrations and seed data.`);
    }
    return id;
  }
}
