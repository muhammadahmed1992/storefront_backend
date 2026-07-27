import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { OrdersRepository } from './orders.repository';
import { PromotionsModule } from '../promotions/promotions.module';
import { CampaignsModule } from '../campaigns/campaigns.module';

@Module({
  imports: [PromotionsModule, CampaignsModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrdersRepository],
  exports: [OrdersService],
})
export class OrdersModule {}
