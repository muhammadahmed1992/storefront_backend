import { Module } from '@nestjs/common';
import { ProductsModule } from '@Modules/products/products.module';
import { CategoriesModule } from '@Modules/categories/categories.module';
import { BrandsModule } from '@Modules/brands/brands.module';
import { AttributesModule } from '@Modules/attributes/attributes.module';
import { DevProductsController } from './dev-products.controller';
import { CatalogParserService } from './catalog/catalog-parser.service';
import { CatalogResourceResolver } from './services/catalog-resource-resolver.service';
import { CatalogProductGeneratorService } from './services/catalog-product-generator.service';

const isProduction = process.env.NODE_ENV === 'production';

const devControllers = isProduction ? [] : [DevProductsController];
const devProviders = isProduction
  ? []
  : [CatalogParserService, CatalogResourceResolver, CatalogProductGeneratorService];

@Module({
  imports: [ProductsModule, CategoriesModule, BrandsModule, AttributesModule],
  controllers: devControllers,
  providers: devProviders,
})
export class DevModule {}
