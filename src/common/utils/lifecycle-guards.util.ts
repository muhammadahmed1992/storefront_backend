import { BadRequestException } from '@nestjs/common';
import { getCatalogLifecycleStatus } from './catalog-lifecycle';

export function assertNotArchived(
  row: { status?: string; deleted_at?: Date | string | null; is_active?: boolean | null },
  action: string,
  entityLabel: string,
  supportsInactive = true,
): void {
  const status =
    row.status ??
    getCatalogLifecycleStatus(row.is_active, row.deleted_at ?? null, supportsInactive);

  if (status === 'deleted' || row.deleted_at != null) {
    throw new BadRequestException(`Archived ${entityLabel} cannot be ${action}`);
  }
}

export function assertRestorable(
  row: { status?: string; deleted_at?: Date | string | null } | null | undefined,
  entityLabel: string,
): void {
  if (!row) {
    throw new BadRequestException(`${entityLabel} not found`);
  }

  const status = row.status ?? (row.deleted_at != null ? 'deleted' : 'active');
  if (status !== 'deleted' && row.deleted_at == null) {
    throw new BadRequestException(`Only archived ${entityLabel} can be restored`);
  }
}
