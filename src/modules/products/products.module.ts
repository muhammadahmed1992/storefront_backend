import { Module, forwardRef } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { VariantsController } from './variants.controller';
import { ProductsService } from './products.service';
import { VariantsService } from './variants.service';
import { ProductsRepository } from './products.repository';
import { VariantsRepository } from './variants.repository';
import { AttributeValueResolverService } from './services/attribute-value-resolver.service';
import { CategoriesModule } from '../categories/categories.module';
import { BrandsModule } from '../brands/brands.module';
import { CampaignsModule } from '../campaigns/campaigns.module';

@Module({
  imports: [
    CategoriesModule,
    BrandsModule,
    forwardRef(() => CampaignsModule),
  ],
  controllers: [ProductsController, VariantsController],
  providers: [
    ProductsService,
    VariantsService,
    ProductsRepository,
    VariantsRepository,
    AttributeValueResolverService,
  ],
  exports: [ProductsService],
})
export class ProductsModule {}
