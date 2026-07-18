import { Global, Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { DataAccessModule } from '../data-access/data-access.module';
import { RolesLookupService } from './services/roles-lookup.service';
import { CorsOriginValidator } from './services/cors-origin.validator';
import { TenantOwnershipService } from './services/tenant-ownership.service';
import { UploadOwnershipService } from './services/upload-ownership.service';
import { RolesGuard } from './guards/roles.guard';
import { FeatureGuard } from './guards/feature.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { ParseQueryPipe } from './pipes/parse-query.pipe';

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
    {
      provide: APP_PIPE,
      useClass: ParseQueryPipe,
    },
  ],
  exports: [RolesLookupService, CorsOriginValidator, TenantOwnershipService, UploadOwnershipService, RolesGuard, FeatureGuard, JwtAuthGuard],
})
export class CommonModule {}
