import { Module } from '@nestjs/common';
import { StorefrontController } from './storefront.controller';
import { AdminModule } from '../admin/admin.module';
import { CampaignsModule } from '../campaigns/campaigns.module';
import { ProductsModule } from '../products/products.module';
import { ReviewsModule } from '../reviews/reviews.module';

@Module({
  imports: [AdminModule, CampaignsModule, ProductsModule, ReviewsModule],
  controllers: [StorefrontController],
})
export class StorefrontModule {}
