import { Injectable } from '@nestjs/common';
import { MailEmailType } from './constants/mail.constants';
import { MailTemplateVariables } from './dto/mail-job-payload.dto';
import {
  getEmailTemplate,
  TenantBrandingContext,
} from './templates/template-registry';
import { RenderedEmail } from './templates/template.types';

@Injectable()
export class TemplateRendererService {
  render(
    emailType: MailEmailType,
    variables: MailTemplateVariables,
    branding: TenantBrandingContext,
  ): RenderedEmail {
    const template = getEmailTemplate(emailType);
    return {
      subject: template.subject(variables, branding),
      html: template.render(variables, branding),
      text: template.text(variables, branding),
    };
  }
}
