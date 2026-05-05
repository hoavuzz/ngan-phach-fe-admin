import { Component, signal, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { Router, NavigationEnd, RouterOutlet, ActivatedRoute } from '@angular/router';
import { Header } from './layout/header/header';
import { Footer } from './layout/footer/footer';
import { ToastNotificationComponent } from './components/toast/toast-notification.component';
import { filter } from 'rxjs/operators';
import { CommonModule, isPlatformBrowser } from '@angular/common';
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, Header, Footer, ToastNotificationComponent, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly title = signal('fe');
  private readonly adminTransferKey = 'admin-auth-transfer';

  // 👇 signal để check admin
  isAdminPage = signal(false);

  constructor(
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
    private activatedRoute: ActivatedRoute,
  ) {
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((event: any) => {
        const url = event.urlAfterRedirects;
        this.isAdminPage.set(event.url.startsWith('/admin'));
      });
  }

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      const transferPayloadRaw = window.name;
      const queryParams = this.activatedRoute.snapshot.queryParams;
      const userParam = queryParams['user'];
      const accessTokenParam = queryParams['accessToken'];
      const refreshTokenParam = queryParams['refreshToken'];
      const adminRedirectParam = queryParams['adminRedirect'];

      if (transferPayloadRaw) {
        try {
          const parsedTransfer = JSON.parse(transferPayloadRaw);
          if (parsedTransfer?.key === this.adminTransferKey) {
            if (parsedTransfer.user) {
              localStorage.setItem('user', JSON.stringify(parsedTransfer.user));
            }

            if (parsedTransfer.accessToken) {
              localStorage.setItem('accessToken', parsedTransfer.accessToken);
            }

            if (parsedTransfer.refreshToken) {
              localStorage.setItem('refreshToken', parsedTransfer.refreshToken);
            }

            window.name = '';
          }
        } catch (e) {
          console.error('Invalid admin transfer payload', e);
        }
      }

      if (userParam) {
        try {
          const user = JSON.parse(decodeURIComponent(userParam));
          localStorage.setItem('user', JSON.stringify(user));
        } catch (e) {
          console.error('Invalid user param', e);
        }
      }

      if (accessTokenParam) {
        localStorage.setItem('accessToken', decodeURIComponent(accessTokenParam));
      }

      if (refreshTokenParam) {
        localStorage.setItem('refreshToken', decodeURIComponent(refreshTokenParam));
      }

      if (userParam || accessTokenParam || refreshTokenParam) {
        const newUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, newUrl);
      }

      if (adminRedirectParam) {
        const targetUrl = decodeURIComponent(adminRedirectParam);
        this.router.navigateByUrl(targetUrl, { replaceUrl: true });
      }
    }
  }
}
