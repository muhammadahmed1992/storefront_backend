import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { DataAccessModule } from '@DataAccess/data-access.module';

@Module({
  imports: [DataAccessModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
