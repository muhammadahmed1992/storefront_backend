import { Injectable } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DB } from './database.types';
import { tenantLocalStorage } from './tenant-context/tenant-context';

@Injectable()
export abstract class BaseRepository {
  constructor(protected readonly db: Kysely<DB>) {}

  protected get tenantId(): number {
    const contextStore = tenantLocalStorage.getStore();
    if (!contextStore) {
      throw new Error(
        'Tenant context execution error: Database transaction attempted outside an active request lifetime.',
      );
    }
    return contextStore.id;
  }

  protected hasFeature(slug: string): boolean {
    const contextStore = tenantLocalStorage.getStore();
    return !!contextStore?.enabledFeatureSlugs?.includes(slug);
  }
}
