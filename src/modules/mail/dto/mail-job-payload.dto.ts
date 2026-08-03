import { MailEmailType } from '../constants/mail.constants';

export type MailTemplateVariables = Record<
  string,
  string | number | boolean | null | undefined
>;

export interface MailJobPayload {
  tenantId: number;
  to: string;
  emailType: MailEmailType;
  variables: MailTemplateVariables;
  replyTo?: string;
  /** Optional BullMQ job id for deduplication. */
  dedupeKey?: string;
}
