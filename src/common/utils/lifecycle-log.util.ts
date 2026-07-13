import { Logger } from '@nestjs/common';

export type LifecycleAction = 'create' | 'update' | 'archive' | 'restore';

export function logLifecycleAction(
  logger: Logger,
  entity: string,
  action: LifecycleAction,
  id: number | string,
  tenantId?: number,
): void {
  const tenant = tenantId != null ? ` tenantId=${tenantId}` : '';
  logger.log(`${entity} ${action} id=${id}${tenant}`);
}

export function logTransactionFailure(
  logger: Logger,
  entity: string,
  action: string,
  error: unknown,
): void {
  const message = error instanceof Error ? error.message : String(error);
  logger.error(`${entity} ${action} transaction failed: ${message}`);
}
