import { Global, Module } from '@nestjs/common';
import { RolesLookupService } from './services/roles-lookup.service';
import { RolesGuard } from './guards/roles.guard';
import { FeatureGuard } from './guards/feature.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Global()
@Module({
  providers: [RolesLookupService, RolesGuard, FeatureGuard, JwtAuthGuard],
  exports: [RolesLookupService, RolesGuard, FeatureGuard, JwtAuthGuard],
})
export class CommonModule {}
