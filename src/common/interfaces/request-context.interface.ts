// src/common/interfaces/request-context.interface.ts
export interface TenantContext {
  id: number;
  name: string;
  domain_identifier: string;
  storage_key: string;
}

export interface UserContext {
  id: number;
  email: string;
  role_id: number;
}