/** Foundation event for future campaign broadcasting — no sender implemented yet. */
export class CampaignPublishedEvent {
  constructor(
    public readonly tenantId: number,
    public readonly campaignId: number,
    public readonly campaignName: string,
    public readonly previewText?: string,
  ) {}
}
