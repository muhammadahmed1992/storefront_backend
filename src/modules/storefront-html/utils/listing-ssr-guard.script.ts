import { readFileSync } from 'fs';
import { join } from 'path';

function loadSharedListingDynamicStateSource(): string {
  return readFileSync(
    join(process.cwd(), '../shared/listing-dynamic-state.js'),
    'utf8',
  );
}

function buildDetectScript(): string {
  const shared = loadSharedListingDynamicStateSource();
  return `(function(){${shared};var b=window.__STOREFRONT_BOOTSTRAP__;if(!b||!b.listingContext)return;var p=b.page;if(StorefrontListingDynamicState.LISTING_SSR_PAGES.indexOf(p)<0)return;if(!StorefrontListingDynamicState.isDynamicListingState(p,b.listingContext,new URLSearchParams(window.location.search)))return;document.documentElement.setAttribute('data-storefront-listing-csr','pending')})();`;
}

function buildApplyScript(): string {
  const shared = loadSharedListingDynamicStateSource();
  return `(function(){if(document.documentElement.getAttribute('data-storefront-listing-csr')!=='pending')return;${shared};var g=document.getElementById('productGrid');var c=document.getElementById('resultsCount');if(c)c.textContent='Loading…';if(!g)return;g.innerHTML=StorefrontListingDynamicState.productListingSkeletonHtml(6)})();`;
}

/** Inline scripts injected into listing SSR pages — built from shared/listing-dynamic-state.js */
export const LISTING_SSR_GUARD_DETECT_SCRIPT = buildDetectScript();
export const LISTING_SSR_GUARD_APPLY_SCRIPT = buildApplyScript();
