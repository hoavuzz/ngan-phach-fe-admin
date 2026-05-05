import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const adminGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);
  const adminTransferKey = 'admin-auth-transfer';

  let user: any = {};
  const userParamFromRoute = route.queryParamMap.get('user');
  const accessTokenFromRoute = route.queryParamMap.get('accessToken');
  const refreshTokenFromRoute = route.queryParamMap.get('refreshToken');

  if (userParamFromRoute) {
    try {
      user = JSON.parse(decodeURIComponent(userParamFromRoute));
    } catch (error) {
      console.error('Failed to parse admin user from route query params:', error);
    }
  }

  if (isPlatformBrowser(platformId)) {
    const searchParams = new URLSearchParams(window.location.search);
    const userParam = searchParams.get('user') ?? userParamFromRoute;
    const accessTokenParam = searchParams.get('accessToken') ?? accessTokenFromRoute;
    const refreshTokenParam = searchParams.get('refreshToken') ?? refreshTokenFromRoute;
    const transferPayloadRaw = window.name;

    try {
      if (transferPayloadRaw) {
        const parsedTransfer = JSON.parse(transferPayloadRaw);
        if (parsedTransfer?.key === adminTransferKey) {
          if (parsedTransfer.user) {
            localStorage.setItem('user', JSON.stringify(parsedTransfer.user));
            user = parsedTransfer.user;
          }

          if (parsedTransfer.accessToken) {
            localStorage.setItem('accessToken', parsedTransfer.accessToken);
          }

          if (parsedTransfer.refreshToken) {
            localStorage.setItem('refreshToken', parsedTransfer.refreshToken);
          }

          window.name = '';
        }
      }

      if (userParam) {
        const parsedUser = JSON.parse(decodeURIComponent(userParam));
        localStorage.setItem('user', JSON.stringify(parsedUser));
        user = parsedUser;
      }

      if (accessTokenParam) {
        localStorage.setItem('accessToken', decodeURIComponent(accessTokenParam));
      }

      if (refreshTokenParam) {
        localStorage.setItem('refreshToken', decodeURIComponent(refreshTokenParam));
      }
    } catch (error) {
      console.error('Failed to restore admin auth from query params:', error);
    }

    if (!user?.vaiTro) {
      user = JSON.parse(localStorage.getItem('user') || '{}');
    }
  }

  console.log('user in guard:', user);
  console.log('vaiTro:', user?.vaiTro);

  if (user?.vaiTro === 'quan_tri') {
    return true;
  }

  return router.createUrlTree(['/login'], {
    queryParams: {
      returnUrl: state.url,
    },
  });
};
