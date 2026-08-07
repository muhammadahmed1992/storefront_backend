import { escapeHtml } from '@Common/utils/escape-html.util';
import { MailTemplateVariables } from '../dto/mail-job-payload.dto';

export interface TenantBrandingContext {
  storeName: string;
  logoUrl?: string | null;
  primaryColor?: string | null;
  footerText?: string | null;
  socialLinks?: Array<{ label: string; url: string }>;
  copyright?: string | null;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export interface EmailTemplateDefinition {
  subject: (vars: MailTemplateVariables, branding: TenantBrandingContext) => string;
  render: (vars: MailTemplateVariables, branding: TenantBrandingContext) => string;
  text: (vars: MailTemplateVariables, branding: TenantBrandingContext) => string;
}

export function renderMailLayout(
  branding: TenantBrandingContext,
  options: {
    greeting?: string;
    bodyHtml: string;
    ctaLabel?: string;
    ctaUrl?: string;
  },
): string {
  const storeName = escapeHtml(branding.storeName);
  const primary = branding.primaryColor || '#2563eb';
  const logoBlock = branding.logoUrl
    ? `<img src="${escapeHtml(branding.logoUrl)}" alt="${storeName}" style="max-height:48px;margin-bottom:16px;" />`
    : `<div style="font-size:22px;font-weight:700;color:${escapeHtml(primary)};">${storeName}</div>`;

  const greeting = options.greeting
    ? `<p style="margin:0 0 16px;font-size:16px;color:#111827;">${escapeHtml(options.greeting)}</p>`
    : '';

  const ctaBlock =
    options.ctaLabel && options.ctaUrl
      ? `<p style="margin:24px 0;">
          <a href="${escapeHtml(options.ctaUrl)}" style="display:inline-block;background:${escapeHtml(primary)};color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;">
            ${escapeHtml(options.ctaLabel)}
          </a>
        </p>`
      : '';

  const socialBlock =
    branding.socialLinks && branding.socialLinks.length
      ? `<p style="margin:16px 0 0;">
          ${branding.socialLinks
            .map(
              (link) =>
                `<a href="${escapeHtml(link.url)}" style="color:${escapeHtml(primary)};margin-right:12px;text-decoration:none;">${escapeHtml(link.label)}</a>`,
            )
            .join('')}
        </p>`
      : '';

  const footerText = branding.footerText
    ? `<p style="margin:8px 0 0;color:#6b7280;font-size:12px;">${escapeHtml(branding.footerText)}</p>`
    : '';

  const copyright = escapeHtml(
    branding.copyright ?? `© ${new Date().getFullYear()} ${branding.storeName}. All rights reserved.`,
  );

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${storeName}</title>
  </head>
  <body style="margin:0;padding:0;background:#f3f4f6;font-family:Inter,Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f4f6;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="background:#ffffff;border-radius:12px;padding:32px;max-width:600px;width:100%;">
            <tr><td>${logoBlock}</td></tr>
            <tr><td>${greeting}${options.bodyHtml}${ctaBlock}</td></tr>
            <tr>
              <td style="border-top:1px solid #e5e7eb;padding-top:24px;margin-top:24px;color:#6b7280;font-size:12px;">
                ${socialBlock}
                ${footerText}
                <p style="margin:8px 0 0;">${copyright}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function strVar(
  vars: MailTemplateVariables,
  key: string,
  fallback = '',
): string {
  const value = vars[key];
  if (value == null) return fallback;
  return String(value);
}
