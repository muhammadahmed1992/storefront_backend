import { MAIL_EMAIL_TYPES } from '../constants/mail.constants';
import {
  EmailTemplateDefinition,
  renderMailLayout,
  strVar,
  TenantBrandingContext,
} from './template.types';

function paragraph(text: string): string {
  return `<p style="margin:0 0 12px;color:#374151;line-height:1.6;">${text}</p>`;
}

function otpTemplate(): EmailTemplateDefinition {
  return {
    subject: (vars, branding) =>
      `${strVar(vars, 'otp')} is your verification code — ${branding.storeName}`,
    text: (vars, branding) =>
      `Your verification code for ${branding.storeName} is ${strVar(vars, 'otp')}. It expires in ${strVar(vars, 'expiryMinutes', '10')} minutes.`,
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: `Hello ${strVar(vars, 'customerName', 'there')},`,
        bodyHtml: [
          paragraph('Use the verification code below to confirm your email address.'),
          `<p style="font-size:28px;font-weight:700;letter-spacing:4px;color:#111827;margin:16px 0;">${strVar(vars, 'otp')}</p>`,
          paragraph(
            `This code expires in ${strVar(vars, 'expiryMinutes', '10')} minutes. If you did not create an account, you can ignore this email.`,
          ),
        ].join(''),
      }),
  };
}

function welcomeTemplate(): EmailTemplateDefinition {
  return {
    subject: (_vars, branding) => `Welcome to ${branding.storeName}!`,
    text: (vars, branding) =>
      `Welcome to ${branding.storeName}, ${strVar(vars, 'customerName', 'there')}!`,
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: `Welcome, ${strVar(vars, 'customerName', 'there')}!`,
        bodyHtml: paragraph(
          `Thanks for joining ${branding.storeName}. Your account is ready — start exploring our products whenever you are ready.`,
        ),
        ctaLabel: 'Start shopping',
        ctaUrl: strVar(vars, 'storeUrl'),
      }),
  };
}

function passwordResetTemplate(): EmailTemplateDefinition {
  return {
    subject: (_vars, branding) => `Reset your ${branding.storeName} password`,
    text: (vars, branding) =>
      `Reset your ${branding.storeName} password: ${strVar(vars, 'resetLink')}. Link expires in ${strVar(vars, 'expiryMinutes', '60')} minutes.`,
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: `Hello ${strVar(vars, 'customerName', 'there')},`,
        bodyHtml: [
          paragraph('We received a request to reset your password.'),
          paragraph(
            `This link expires in ${strVar(vars, 'expiryMinutes', '60')} minutes and can only be used once.`,
          ),
        ].join(''),
        ctaLabel: 'Reset password',
        ctaUrl: strVar(vars, 'resetLink'),
      }),
  };
}

function emailChangedTemplate(): EmailTemplateDefinition {
  return {
    subject: (_vars, branding) => `Your ${branding.storeName} email was updated`,
    text: (vars, branding) =>
      `Your ${branding.storeName} account email was changed to ${strVar(vars, 'newEmail')}.`,
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: `Hello ${strVar(vars, 'customerName', 'there')},`,
        bodyHtml: paragraph(
          `Your account email was updated to <strong>${strVar(vars, 'newEmail')}</strong>. If you did not make this change, contact support immediately.`,
        ),
      }),
  };
}

function passwordChangedTemplate(): EmailTemplateDefinition {
  return {
    subject: (_vars, branding) => `Your ${branding.storeName} password was changed`,
    text: (_vars, branding) =>
      `Your ${branding.storeName} password was changed successfully.`,
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: `Hello ${strVar(vars, 'customerName', 'there')},`,
        bodyHtml: paragraph(
          'Your password was changed successfully. If you did not make this change, reset your password immediately and contact support.',
        ),
      }),
  };
}

function orderConfirmationTemplate(): EmailTemplateDefinition {
  return {
    subject: (vars) => `Order confirmed — #${strVar(vars, 'orderNumber')}`,
    text: (vars, branding) =>
      `Thanks for your order #${strVar(vars, 'orderNumber')} at ${branding.storeName}. Total: ${strVar(vars, 'orderTotal')}.`,
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: `Thanks, ${strVar(vars, 'customerName', 'there')}!`,
        bodyHtml: [
          paragraph(`Your order <strong>#${strVar(vars, 'orderNumber')}</strong> has been received.`),
          paragraph(`Order total: <strong>${strVar(vars, 'orderTotal')}</strong>`),
          paragraph(strVar(vars, 'orderSummary', '')),
        ].join(''),
        ctaLabel: 'View order',
        ctaUrl: strVar(vars, 'orderUrl'),
      }),
  };
}

function orderStatusTemplate(statusLabel: string): EmailTemplateDefinition {
  return {
    subject: (vars) => `Order #${strVar(vars, 'orderNumber')} — ${statusLabel}`,
    text: (vars, branding) =>
      `Order #${strVar(vars, 'orderNumber')} at ${branding.storeName} is now ${statusLabel.toLowerCase()}.`,
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: `Hello ${strVar(vars, 'customerName', 'there')},`,
        bodyHtml: [
          paragraph(
            `Your order <strong>#${strVar(vars, 'orderNumber')}</strong> is now <strong>${statusLabel.toLowerCase()}</strong>.`,
          ),
          vars.trackingNumber
            ? paragraph(`Tracking number: <strong>${strVar(vars, 'trackingNumber')}</strong>`)
            : '',
        ].join(''),
        ctaLabel: vars.orderUrl ? 'View order' : undefined,
        ctaUrl: strVar(vars, 'orderUrl'),
      }),
  };
}

function paymentTemplate(success: boolean): EmailTemplateDefinition {
  const label = success ? 'Payment received' : 'Payment failed';
  return {
    subject: (vars) => `${label} — Order #${strVar(vars, 'orderNumber')}`,
    text: (vars, branding) =>
      `${label} for order #${strVar(vars, 'orderNumber')} at ${branding.storeName}.`,
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: `Hello ${strVar(vars, 'customerName', 'there')},`,
        bodyHtml: paragraph(
          success
            ? `We received your payment for order <strong>#${strVar(vars, 'orderNumber')}</strong>.`
            : `Payment for order <strong>#${strVar(vars, 'orderNumber')}</strong> could not be processed. Please try again or use another payment method.`,
        ),
        ctaLabel: 'View order',
        ctaUrl: strVar(vars, 'orderUrl'),
      }),
  };
}

function adminOrderTemplate(title: string): EmailTemplateDefinition {
  return {
    subject: (vars) => `${title} — #${strVar(vars, 'orderNumber')}`,
    text: (vars, branding) =>
      `${title} at ${branding.storeName}: order #${strVar(vars, 'orderNumber')} — ${strVar(vars, 'orderTotal')}.`,
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: 'Hello Admin,',
        bodyHtml: [
          paragraph(`<strong>${title}</strong>`),
          paragraph(`Order: <strong>#${strVar(vars, 'orderNumber')}</strong>`),
          paragraph(`Customer: ${strVar(vars, 'customerName')} (${strVar(vars, 'customerEmail')})`),
          paragraph(`Total: <strong>${strVar(vars, 'orderTotal')}</strong>`),
        ].join(''),
        ctaLabel: 'Open in admin',
        ctaUrl: strVar(vars, 'adminOrderUrl'),
      }),
  };
}

function adminDailySummaryTemplate(): EmailTemplateDefinition {
  return {
    subject: (_vars, branding) => `Daily summary — ${branding.storeName}`,
    text: (_vars, branding) => `Daily store summary for ${branding.storeName}.`,
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: 'Hello Admin,',
        bodyHtml: paragraph(
          strVar(vars, 'summaryBody', 'Daily summary reporting will be available in a future release.'),
        ),
      }),
  };
}

function contactFormTemplate(reply: boolean): EmailTemplateDefinition {
  return {
    subject: (vars, branding) =>
      reply
        ? `Re: ${strVar(vars, 'subject', 'Your message')} — ${branding.storeName}`
        : `We received your message — ${branding.storeName}`,
    text: (vars, branding) =>
      reply
        ? `Reply from ${branding.storeName}: ${strVar(vars, 'messageBody')}`
        : `Thanks for contacting ${branding.storeName}. We received your message.`,
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: `Hello ${strVar(vars, 'customerName', 'there')},`,
        bodyHtml: reply
          ? paragraph(strVar(vars, 'messageBody'))
          : paragraph(
              'Thanks for reaching out. We received your message and will get back to you soon.',
            ),
      }),
  };
}

function campaignEmailTemplate(): EmailTemplateDefinition {
  return {
    subject: (vars, branding) =>
      strVar(vars, 'campaignName', branding.storeName),
    text: (vars) => strVar(vars, 'previewText', 'Campaign email preview'),
    render: (vars, branding) =>
      renderMailLayout(branding, {
        greeting: strVar(vars, 'greeting', `Hello from ${branding.storeName}`),
        bodyHtml: paragraph(
          strVar(
            vars,
            'bodyHtml',
            'Campaign email broadcasting is not enabled yet. This template is reserved for future marketing sends.',
          ),
        ),
        ctaLabel: strVar(vars, 'ctaLabel'),
        ctaUrl: strVar(vars, 'ctaUrl'),
      }),
  };
}

const TEMPLATE_REGISTRY: Record<string, EmailTemplateDefinition> = {
  [MAIL_EMAIL_TYPES.OTP_VERIFICATION]: otpTemplate(),
  [MAIL_EMAIL_TYPES.WELCOME]: welcomeTemplate(),
  [MAIL_EMAIL_TYPES.PASSWORD_RESET]: passwordResetTemplate(),
  [MAIL_EMAIL_TYPES.EMAIL_CHANGED]: emailChangedTemplate(),
  [MAIL_EMAIL_TYPES.PASSWORD_CHANGED]: passwordChangedTemplate(),
  [MAIL_EMAIL_TYPES.ORDER_CONFIRMATION]: orderConfirmationTemplate(),
  [MAIL_EMAIL_TYPES.ORDER_CANCELLED]: orderStatusTemplate('Cancelled'),
  [MAIL_EMAIL_TYPES.ORDER_REFUNDED]: orderStatusTemplate('Refunded'),
  [MAIL_EMAIL_TYPES.ORDER_SHIPPED]: orderStatusTemplate('Shipped'),
  [MAIL_EMAIL_TYPES.ORDER_DELIVERED]: orderStatusTemplate('Delivered'),
  [MAIL_EMAIL_TYPES.PAYMENT_FAILED]: paymentTemplate(false),
  [MAIL_EMAIL_TYPES.PAYMENT_SUCCESS]: paymentTemplate(true),
  [MAIL_EMAIL_TYPES.ADMIN_NEW_ORDER]: adminOrderTemplate('New order received'),
  [MAIL_EMAIL_TYPES.ADMIN_HIGH_VALUE_ORDER]: adminOrderTemplate('High value order'),
  [MAIL_EMAIL_TYPES.ADMIN_FAILED_PAYMENT]: adminOrderTemplate('Failed payment alert'),
  [MAIL_EMAIL_TYPES.ADMIN_DAILY_SUMMARY]: adminDailySummaryTemplate(),
  [MAIL_EMAIL_TYPES.CONTACT_FORM_RECEIVED]: contactFormTemplate(false),
  [MAIL_EMAIL_TYPES.CONTACT_FORM_REPLY]: contactFormTemplate(true),
  [MAIL_EMAIL_TYPES.CAMPAIGN_EMAIL]: campaignEmailTemplate(),
};

export function getEmailTemplate(emailType: string): EmailTemplateDefinition {
  const template = TEMPLATE_REGISTRY[emailType];
  if (!template) {
    throw new Error(`Unknown email template type: ${emailType}`);
  }
  return template;
}

export type { TenantBrandingContext };
