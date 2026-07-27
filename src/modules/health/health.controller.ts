import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  MemoryHealthIndicator,
  DiskHealthIndicator,
} from '@nestjs/terminus';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private memory: MemoryHealthIndicator,
    private disk: DiskHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  @ApiOperation({
    summary: 'Health check',
    description: 'Returns system health status including memory and disk usage',
  })
  @ApiResponse({
    status: 200,
    description: 'System is healthy',
    schema: {
      example: {
        status: 'ok',
        info: {
          memory_heap: {
            status: 'up',
          },
          memory_rss: {
            status: 'up',
          },
          storage: {
            status: 'up',
          },
        },
        error: {},
        details: {
          memory_heap: {
            status: 'up',
          },
          memory_rss: {
            status: 'up',
          },
          storage: {
            status: 'up',
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 503,
    description: 'System is unhealthy',
    schema: {
      example: {
        status: 'error',
        info: {},
        error: {
          memory_heap: {
            status: 'down',
            message: 'Heap memory usage exceeded threshold',
          },
        },
        details: {
          memory_heap: {
            status: 'down',
            message: 'Heap memory usage exceeded threshold',
          },
        },
      },
    },
  })
  check() {
    return this.health.check([
      () => this.memory.checkHeap('memory_heap', 150 * 1024 * 1024),
      () => this.memory.checkRSS('memory_rss', 150 * 1024 * 1024),
      () =>
        this.disk.checkStorage('storage', {
          path: '/',
          thresholdPercent: 0.9,
        }),
    ]);
  }
}
