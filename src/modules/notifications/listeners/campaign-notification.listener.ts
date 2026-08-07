import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NOTIFICATION_EVENTS } from '../events/event-names';
import { CampaignPublishedEvent } from '../events/campaign.events';

/** Foundation listener — campaign broadcast wiring deferred to marketing module. */
@Injectable()
export class CampaignNotificationListener {
  private readonly logger = new Logger(CampaignNotificationListener.name);

  @OnEvent(NOTIFICATION_EVENTS.CAMPAIGN_PUBLISHED, { async: true })
  onCampaignPublished(event: CampaignPublishedEvent): void {
    this.logger.debug(
      `Campaign published event received campaignId=${event.campaignId} — broadcast not implemented`,
    );
  }
}
