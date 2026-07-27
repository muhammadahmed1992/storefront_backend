import { Module } from '@nestjs/common';
import { StorefrontController } from './storefront.controller';
import { AdminModule } from '../admin/admin.module';
import { CampaignsModule } from '../campaigns/campaigns.module';
import { ProductsModule } from '../products/products.module';

@Module({
  imports: [AdminModule, CampaignsModule, ProductsModule],
  controllers: [StorefrontController],
})
export class StorefrontModule {}
