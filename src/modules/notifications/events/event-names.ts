export const NOTIFICATION_EVENTS = {
  CUSTOMER_REGISTERED: 'notification.customer.registered',
  EMAIL_VERIFICATION_REQUESTED: 'notification.auth.email_verification_requested',
  PASSWORD_RESET_REQUESTED: 'notification.auth.password_reset_requested',
  PASSWORD_CHANGED: 'notification.auth.password_changed',
  EMAIL_CHANGED: 'notification.auth.email_changed',
  ORDER_CREATED: 'notification.order.created',
  ORDER_STATUS_CHANGED: 'notification.order.status_changed',
  ORDER_PAYMENT_FAILED: 'notification.order.payment_failed',
  ORDER_PAYMENT_SUCCESS: 'notification.order.payment_success',
  ORDER_REFUNDED: 'notification.order.refunded',
  CONTACT_FORM_SUBMITTED: 'notification.customer.contact_form_submitted',
  CONTACT_FORM_REPLY: 'notification.customer.contact_form_reply',
  CAMPAIGN_PUBLISHED: 'notification.marketing.campaign_published',
} as const;

export type NotificationEventName =
  (typeof NOTIFICATION_EVENTS)[keyof typeof NOTIFICATION_EVENTS];
