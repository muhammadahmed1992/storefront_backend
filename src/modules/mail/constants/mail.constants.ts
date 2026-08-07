export const MAIL_QUEUE = 'mail';

/** Canonical transactional email types — used for templates, logging, and dedupe keys. */
export const MAIL_EMAIL_TYPES = {
  // Auth
  OTP_VERIFICATION: 'auth.otp_verification',
  WELCOME: 'auth.welcome',
  PASSWORD_RESET: 'auth.password_reset',
  EMAIL_CHANGED: 'auth.email_changed',
  PASSWORD_CHANGED: 'auth.password_changed',
  // Orders
  ORDER_CONFIRMATION: 'orders.confirmation',
  ORDER_CANCELLED: 'orders.cancelled',
  ORDER_REFUNDED: 'orders.refunded',
  ORDER_SHIPPED: 'orders.shipped',
  ORDER_DELIVERED: 'orders.delivered',
  PAYMENT_FAILED: 'orders.payment_failed',
  PAYMENT_SUCCESS: 'orders.payment_success',
  // Admin
  ADMIN_NEW_ORDER: 'admin.new_order',
  ADMIN_HIGH_VALUE_ORDER: 'admin.high_value_order',
  ADMIN_FAILED_PAYMENT: 'admin.failed_payment',
  ADMIN_DAILY_SUMMARY: 'admin.daily_summary',
  // Customer
  CONTACT_FORM_RECEIVED: 'customer.contact_form_received',
  CONTACT_FORM_REPLY: 'customer.contact_form_reply',
  // Marketing (foundation)
  CAMPAIGN_EMAIL: 'marketing.campaign',
} as const;

export type MailEmailType =
  (typeof MAIL_EMAIL_TYPES)[keyof typeof MAIL_EMAIL_TYPES];

export const MAIL_JOB_DEFAULTS = {
  attempts: 5,
  backoffType: 'exponential' as const,
  backoffDelayMs: 5000,
  removeOnComplete: 1000,
  removeOnFail: 5000,
};
