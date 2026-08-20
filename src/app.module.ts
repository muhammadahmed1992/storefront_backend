import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DataAccessModule } from './data-access/data-access.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { AuthModule } from '@Auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { BrandsModule } from './modules/brands/brands.module';
import { AttributesModule } from './modules/attributes/attributes.module';
import { AdminModule } from './modules/admin/admin.module';
import { ProductsModule } from './modules/products/products.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { CampaignsModule } from './modules/campaigns/campaigns.module';
import { PromotionsModule } from './modules/promotions/promotions.module';
import { StorefrontModule } from './modules/storefront/storefront.module';
import { StorefrontHtmlModule } from './modules/storefront-html/storefront-html.module';
import { StorefrontHtmlCacheModule } from './modules/storefront-html/storefront-html-cache.module';
import { OrdersModule } from './modules/orders/orders.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { WishlistModule } from './modules/wishlist/wishlist.module';
import { CartModule } from './modules/cart/cart.module';
import { CommonModule } from './common/common.module';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { MailModule } from './modules/mail/mail.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { DevModule } from './modules/dev/dev.module';
import { validate } from './config/env.validation';
import { buildLoggerParams } from './config/logging.config';

@Module({
  imports: [
    CommonModule,
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate,
      cache: true,
    }),
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        buildLoggerParams(config.get<string>('NODE_ENV', 'development')),
    }),
    EventEmitterModule.forRoot({
      wildcard: false,
      delimiter: '.',
      maxListeners: 20,
    }),
    DataAccessModule,
    AuthModule,
    HealthModule,
    CategoriesModule,
    BrandsModule,
    AttributesModule,
    AdminModule,
    ProductsModule,
    UploadsModule,
    CampaignsModule,
    PromotionsModule,
    StorefrontModule,
    StorefrontHtmlCacheModule,
    StorefrontHtmlModule,
    OrdersModule,
    ReviewsModule,
    WishlistModule,
    CartModule,
    MailModule,
    NotificationsModule,
    DevModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
