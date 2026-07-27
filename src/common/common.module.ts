import { Global, Module } from '@nestjs/common';
import { DataAccessModule } from '../data-access/data-access.module';
import { RolesLookupService } from './services/roles-lookup.service';
import { CorsOriginValidator } from './services/cors-origin.validator';
import { TenantOwnershipService } from './services/tenant-ownership.service';
import { UploadOwnershipService } from './services/upload-ownership.service';
import { RolesGuard } from './guards/roles.guard';
import { FeatureGuard } from './guards/feature.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Global()
@Module({
  imports: [DataAccessModule],
  providers: [
    RolesLookupService,
    CorsOriginValidator,
    TenantOwnershipService,
    UploadOwnershipService,
    RolesGuard,
    FeatureGuard,
    JwtAuthGuard,
  ],
  exports: [RolesLookupService, CorsOriginValidator, TenantOwnershipService, UploadOwnershipService, RolesGuard, FeatureGuard, JwtAuthGuard],
})
export class CommonModule {}
