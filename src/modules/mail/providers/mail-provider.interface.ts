export interface SendMailRequest {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from: string;
  replyTo?: string;
}

export interface SendMailResult {
  messageId?: string;
  accepted?: string[];
  rejected?: string[];
  response?: string;
}

export interface MailProvider {
  send(request: SendMailRequest): Promise<SendMailResult>;
}

export const MAIL_PROVIDER = Symbol('MAIL_PROVIDER');
