import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn } from '@angular/router';

const MAIN_SITE_URL = 'http://localhost:4200';
const ADMIN_TRANSFER_KEY = 'admin-auth-transfer';

export const mainSiteGuard: CanActivateFn = (_route, state) => {
  const platformId = inject(PLATFORM_ID);

  if (isPlatformBrowser(platformId)) {
    const searchParams = new URLSearchParams(window.location.search);
    const hasAdminRedirect = !!searchParams.get('adminRedirect');
    const hasTokenTransferParams =
      !!searchParams.get('user') ||
      !!searchParams.get('accessToken') ||
      !!searchParams.get('refreshToken');

    let hasWindowNameTransfer = false;

    try {
      if (window.name) {
        const parsedTransfer = JSON.parse(window.name);
        hasWindowNameTransfer = parsedTransfer?.key === ADMIN_TRANSFER_KEY;
      }
    } catch {
      hasWindowNameTransfer = false;
    }

    if (hasAdminRedirect || hasTokenTransferParams || hasWindowNameTransfer) {
      return true;
    }

    // Replace the transient admin-app URL so browser Back returns to the
    // previous meaningful page instead of bouncing through a redirect loop.
    window.location.replace(`${MAIN_SITE_URL}${state.url}`);
  }

  return false;
};
