import { Controller, Get } from '@nestjs/common';
import { tenantLocalStorage } from './tenant-context/tenant-context';

@Controller('tenant-test')
export class TenantTestController {
  @Get('debug')
  getTenantContext() {
    const currentContext = tenantLocalStorage.getStore();

    if (!currentContext) {
      return {
        status: 'error',
        message: 'Tenant context is empty. Is the middleware running for this route?',
      };
    }

    return {
      status: 'success',
      message: 'Multi-tenancy runtime isolation verified!',
      data: currentContext,
    };
  }
}