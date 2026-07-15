import { Module } from '@nestjs/common';
import { StorefrontController } from './storefront.controller';
import { AdminModule } from '../admin/admin.module';
import { CampaignsModule } from '../campaigns/campaigns.module';

@Module({
  imports: [AdminModule, CampaignsModule],
  controllers: [StorefrontController],
})
export class StorefrontModule {}
