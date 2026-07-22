import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { VariantsController } from './variants.controller';
import { ProductsService } from './products.service';
import { VariantsService } from './variants.service';
import { ProductsRepository } from './products.repository';
import { VariantsRepository } from './variants.repository';
import { AttributeValueResolverService } from './services/attribute-value-resolver.service';
import { CategoriesModule } from '../categories/categories.module';

@Module({
  imports: [CategoriesModule],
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
