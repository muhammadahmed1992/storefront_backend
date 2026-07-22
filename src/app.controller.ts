import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AppService } from './app.service';

@ApiTags('System')
@Controller('system')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({
    summary: 'Root endpoint',
    description: 'Returns a welcome message',
  })
  @ApiResponse({
    status: 200,
    description: 'Welcome message',
    schema: {
      example: {
        statusCode: 200,
        message: 'Operation completed successfully.',
        data: 'Hello World!',
        meta: {
          page: null,
          validationObject: null,
        },
      },
    },
  })
  getHello(): string {
    return this.appService.getHello();
  }
}
