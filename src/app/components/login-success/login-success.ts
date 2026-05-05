import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, Inject } from '@angular/core';
import { UserService } from '../../services/user';

@Component({
  selector: 'app-login-success',
  standalone: true,
  templateUrl: './login-success.html',
  styleUrls: ['./login-success.css'],
})
export class LoginSuccess implements OnInit {
  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private userService: UserService,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {}

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      const accessToken = params['accessToken'];
      const refreshToken = params['refreshToken'];

      if (isPlatformBrowser(this.platformId)) {
        if (accessToken) {
          localStorage.setItem('accessToken', accessToken);
          localStorage.setItem('refreshToken', refreshToken);

          this.userService.getProfile().subscribe({
            next: (user: any) => {
              console.log('✅ User from API:', user);
              localStorage.setItem('user', JSON.stringify(user));
              this.userService.updateLocalUser(user);

              // ✅ Kiểm tra vai trò
              if (user?.vaiTro === 'quan_tri') {
                this.router.navigate(['/admin']);
              } else {
                this.router.navigate(['/']);
              }
            },
            error: (err) => {
              console.error('❌ Lỗi lấy user:', err);
              this.router.navigate(['/']);
            },
          });
        } else {
          alert('Đăng nhập Google thất bại');
          this.router.navigate(['/login']);
        }
      }
    });
  }
}
