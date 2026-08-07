import { Logger } from '@nestjs/common';

export type LifecycleAction = 'create' | 'update' | 'archive' | 'restore';

export function logLifecycleAction(
  logger: Logger,
  entity: string,
  action: LifecycleAction,
  id: number | string,
  tenantId?: number,
): void {
  logger.log({
    event: 'lifecycle',
    entity,
    action,
    id,
    tenantId: tenantId ?? null,
  });
}

export function logTransactionFailure(
  logger: Logger,
  entity: string,
  action: string,
  error: unknown,
): void {
  const message = error instanceof Error ? error.message : String(error);
  const constraint =
    typeof error === 'object' && error !== null && 'constraint' in error
      ? String((error as { constraint?: string }).constraint ?? '')
      : undefined;
  logger.error({
    event: 'transaction_failure',
    entity,
    action,
    message,
    ...(constraint ? { constraint } : {}),
  });
}
