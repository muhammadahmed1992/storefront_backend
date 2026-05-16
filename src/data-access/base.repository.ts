import { Injectable } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DB } from './database.types';
import { tenantLocalStorage } from './tenant-context/tenant-context';

@Injectable()
export abstract class BaseRepository {
  // Explicit constructor accepting a typed Kysely connection
  constructor(protected readonly db: Kysely<DB>) {}

  /**
   * Safe execution proxy that guarantees automated data partitioning
   */
  protected get tenantId(): number {
    const contextStore = tenantLocalStorage.getStore();
    if (!contextStore) {
      throw new Error(
        'Tenant context execution error: Database transaction attempted outside an active request lifetime.',
      );
    }
    return contextStore.id;
  }

  /**
   * Safe execution feature-flag toggle evaluation utility
   */
  protected hasFeature(flagKey: string): boolean {
    const contextStore = tenantLocalStorage.getStore();
    return !!contextStore?.featureFlags?.[flagKey];
  }
}
