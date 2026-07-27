import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminNavigationController } from './admin-navigation.controller';
import { AdminNavigationService } from './admin-navigation.service';
import { AdminSettingsController } from './admin-settings.controller';
import { AdminSettingsService } from './admin-settings.service';
import { DataAccessModule } from '@DataAccess/data-access.module';

@Module({
  imports: [DataAccessModule],
  controllers: [AdminController, AdminNavigationController, AdminSettingsController],
  providers: [AdminService, AdminNavigationService, AdminSettingsService],
  exports: [AdminNavigationService, AdminSettingsService],
})
export class AdminModule {}
