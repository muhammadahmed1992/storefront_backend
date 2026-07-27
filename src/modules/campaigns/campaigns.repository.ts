import { Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { buildPaginationMeta } from '@Common/query/pagination.util';
import {
  applyCampaignListFilters,
  applyCampaignListOrderBy,
  CampaignListExecutionContext,
} from './query/campaign-query.translator';

@Injectable()
export class CampaignsRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  async search(context: CampaignListExecutionContext) {
    return this.executeSearch(context);
  }

  async searchStorefront(context: CampaignListExecutionContext) {
    return this.executeSearch(context);
  }

  private async executeSearch(context: CampaignListExecutionContext) {
    const { parsedQuery } = context;
    const filtered = applyCampaignListFilters(this.buildListBaseQuery(), context);

    const countRow = await filtered
      .select((eb) => eb.fn.count<number>('mc.id').as('total'))
      .executeTakeFirst();
    const total = Number(countRow?.total ?? 0);

    const rows = await applyCampaignListOrderBy(filtered, context)
      .selectAll('mc')
      .limit(parsedQuery.pageSize)
      .offset(context.offset)
      .execute();

    return {
      rows,
      pagination: buildPaginationMeta(parsedQuery.page, parsedQuery.pageSize, total),
    };
  }

  private buildListBaseQuery() {
    return this.db
      .selectFrom('marketing_campaigns as mc')
      .where('mc.tenant_id', '=', this.tenantId);
  }
}
