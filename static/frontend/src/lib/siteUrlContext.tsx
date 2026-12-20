import { createContext, useContext } from 'react';

const SiteUrlContext = createContext<string | null>(null);

export const SiteUrlProvider = SiteUrlContext.Provider;

export function useSiteUrl(): string | null {
  return useContext(SiteUrlContext);
}
