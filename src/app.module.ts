import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DataAccessModule } from './data-access/data-access.module';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [
    
    ConfigModule.forRoot({
      isGlobal: true, // Makes ConfigService available everywhere without re-importing ConfigModule
      envFilePath: '.env', // Looks for the .env file at your root directory
    }),DataAccessModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
