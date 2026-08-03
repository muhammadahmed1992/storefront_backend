import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { buildMailConfig } from '@Config/mail.config';
import { TenantBrandingContext } from '../templates/template.types';

@Injectable()
export class TenantMailContextService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly configService: ConfigService,
  ) {}

  async resolve(tenantId: number): Promise<TenantBrandingContext & {
    fromAddress: string;
    replyTo: string;
    domain: string;
    storeUrl: string;
  }> {
    const mailConfig = buildMailConfig(this.configService);

    const row = await this.db
      .selectFrom('tenants as t')
      .leftJoin('cms_branding as b', 'b.tenant_id', 't.id')
      .select([
        't.name as tenant_name',
        't.domain_identifier',
        'b.store_name',
        'b.logo_url',
        'b.primary_color',
        'b.store_tagline',
      ])
      .where('t.id', '=', tenantId)
      .executeTakeFirst();

    const storeName = row?.store_name || row?.tenant_name || 'Our Store';
    const domain = row?.domain_identifier ?? 'localhost';
    const protocol =
      this.configService.get<string>('NODE_ENV') === 'production'
        ? 'https'
        : 'http';
    const portSuffix =
      protocol === 'http' && domain === 'localhost' ? ':5173' : '';

    return {
      storeName,
      logoUrl: row?.logo_url,
      primaryColor: row?.primary_color,
      footerText: row?.store_tagline,
      copyright: `© ${new Date().getFullYear()} ${storeName}. All rights reserved.`,
      fromAddress: mailConfig.from,
      replyTo: mailConfig.replyTo || mailConfig.from,
      domain,
      storeUrl: `${protocol}://${domain}${portSuffix}`,
    };
  }

  buildOrderUrl(storeUrl: string, orderId: number): string {
    return `${storeUrl.replace(/\/$/, '')}/orders/${orderId}`;
  }

  buildAdminOrderUrl(storeUrl: string, orderId: number): string {
    return `${storeUrl.replace(/\/$/, '')}/admin/orders?orderId=${orderId}`;
  }

  buildPasswordResetUrl(storeUrl: string, token: string): string {
    return `${storeUrl.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
  }
}
