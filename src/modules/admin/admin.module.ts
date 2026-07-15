import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminNavigationController } from './admin-navigation.controller';
import { AdminNavigationService } from './admin-navigation.service';
import { DataAccessModule } from '@DataAccess/data-access.module';

@Module({
  imports: [DataAccessModule],
  controllers: [AdminController, AdminNavigationController],
  providers: [AdminService, AdminNavigationService],
  exports: [AdminNavigationService],
})
export class AdminModule {}
