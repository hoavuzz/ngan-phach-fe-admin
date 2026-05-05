import { Component, OnInit } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { UserService } from '../../../services/user';
import { CommonModule } from '@angular/common';
@Component({
  selector: 'app-profile-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive,CommonModule],
  templateUrl: './profile-sidebar.html',
})
export class ProfileSidebar implements OnInit {
  user: any = {};

  constructor(
    private userService: UserService,
    private router: Router,
  ) {}

  ngOnInit() {
    this.loadUser();
  }

  loadUser() {
    const user = localStorage.getItem('user');
    this.user = user ? JSON.parse(user) : {};
  }

  logout() {
    this.userService.logout();
    this.router.navigate(['/']);
  }
}
