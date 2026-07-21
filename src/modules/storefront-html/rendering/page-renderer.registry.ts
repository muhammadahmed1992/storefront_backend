import { Injectable } from '@nestjs/common';
import { StorefrontPageType } from '../routes/storefront-page-type.enum';
import { StorefrontPageRenderer } from './storefront-page-renderer.interface';

@Injectable()
export class PageRendererRegistry {
  private readonly renderers = new Map<StorefrontPageType, StorefrontPageRenderer>();

  register(renderer: StorefrontPageRenderer): void {
    this.renderers.set(renderer.pageType, renderer);
  }

  get(pageType: StorefrontPageType): StorefrontPageRenderer | undefined {
    return this.renderers.get(pageType);
  }

  list(): StorefrontPageRenderer[] {
    return [...this.renderers.values()];
  }
}
