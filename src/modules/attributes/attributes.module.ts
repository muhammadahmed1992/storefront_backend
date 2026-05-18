import { Module } from '@nestjs/common';
import { AttributesController } from './attributes.controller';
import { AttributeTypesController } from './attribute-types.controller';
import { AttributeValuesController } from './attribute-values.controller';
import { AttributesService } from './attributes.service';
import { AttributesRepository } from './attributes.repository';

@Module({
  controllers: [
    AttributesController,
    AttributeTypesController,      // Frontend-compatible /api/attributeTypes
    AttributeValuesController,     // Frontend-compatible /api/attribute-values
  ],
  providers: [AttributesService, AttributesRepository],
  exports: [AttributesService],
})
export class AttributesModule {}
