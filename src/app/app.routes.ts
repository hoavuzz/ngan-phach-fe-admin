// src/app/app.routes.ts
import { Routes } from '@angular/router';

// ===== PAGES =====
import { HomePage } from './pages/home/home';
import { GioHang } from './pages/gio-hang/gio-hang';
import { Checkout } from './pages/checkout/checkout';
import { PaymentSuccess } from './pages/payment-success/payment-success';
import { PaymentFailed } from './pages/payment-failed/payment-failed';
import { adminGuard } from './guards/adminGuard';
import { mainSiteGuard } from './guards/mainSiteGuard';
// ===== AUTH =====
import { Login } from './components/login/login';
import { Register } from './components/register/register';
import { ForgotPassword } from './components/forgot-password/forgot-password';
import { ResetPassword } from './components/reset-password/reset-password';
import { LoginSuccess } from './components/login-success/login-success';
import { VerifySuccess } from './components/verify-success/verify-success';
import { VerifyFail } from './components/verify-fail/verify-fail';

// ===== PROFILE =====
import { ProfileLayout } from './pages/profile/profile-layout/profile-layout';
import { ProfileInfo } from './pages/profile/profile-info/profile-info';
import { Orders } from './pages/profile/orders/orders';

// ===== PRODUCT =====
import { Products } from './pages/products/products';
import { ProductDetail } from './pages/product-detail/product-detail';

// ===== NEWS =====
import { NewsDetail } from './pages/news/news-detail/news-detail';
import { NewsList } from './pages/news/news-list/news-list';

// ===== OTHER =====
import { SearchComponent } from './components/search/search';
import { FavoriteComponent } from './pages/favorite/favorite';
import { checkoutAuthGuard } from './guards/checkout-auth.guard';

// ===== CONTACT =====
import { ContactComponent } from './pages/contact/contact';
import { Introduce } from './pages/introduce/introduce';

// ===== ADMIN =====
import { Dashboard } from './admin/dashboard/dashboard';
import { Product } from './admin/product/product';
import { Order } from './admin/order/order';
import { User } from './admin/user/user';
import { Brand } from './admin/brand/brand';
import { Categorie } from './admin/categorie/categorie';
// import { Comment } from './admin/comment/comment';
import { Banner } from './admin/banner/banner';
import { News } from './admin/news/news';

export const routes: Routes = [
  // ===== HOME =====
  { path: '', component: HomePage, canActivate: [mainSiteGuard] },

  // ===== SEARCH =====
  { path: 'tim-kiem', component: SearchComponent, canActivate: [mainSiteGuard] },

  // ===== PRODUCT =====
  { path: 'products', component: Products, canActivate: [mainSiteGuard] },
  { path: 'products/:slug', component: ProductDetail, canActivate: [mainSiteGuard] },

  // ===== CART =====
  { path: 'gio-hang', component: GioHang, canActivate: [mainSiteGuard] },

  // ===== CHECKOUT =====
  { path: 'thanh-toan', component: Checkout, canActivate: [mainSiteGuard, checkoutAuthGuard] },
  { path: 'thanh-toan/thanh-cong', component: PaymentSuccess, canActivate: [mainSiteGuard] },
  { path: 'thanh-toan/that-bai', component: PaymentFailed, canActivate: [mainSiteGuard] },

  // ===== FAVORITE =====
  { path: 'yeu-thich', component: FavoriteComponent, canActivate: [mainSiteGuard] },

  // ===== AUTH =====
  { path: 'login', component: Login, canActivate: [mainSiteGuard] },
  { path: 'register', component: Register, canActivate: [mainSiteGuard] },
  { path: 'forgot-password', component: ForgotPassword, canActivate: [mainSiteGuard] },
  { path: 'reset-password', component: ResetPassword, canActivate: [mainSiteGuard] },
  { path: 'login-success', component: LoginSuccess, canActivate: [mainSiteGuard] },
  { path: 'verify-success', component: VerifySuccess, canActivate: [mainSiteGuard] },
  { path: 'verify-fail', component: VerifyFail, canActivate: [mainSiteGuard] },

  // ===== PROFILE =====
  {
    path: 'trang-ca-nhan',
    canActivate: [mainSiteGuard],
    component: ProfileLayout,
    children: [
      { path: '', component: ProfileInfo },
      { path: 'don-hang-cua-toi', component: Orders },
    ],
  },

  // ===== NEWS =====
  { path: 'tin-tuc', component: NewsList, canActivate: [mainSiteGuard] },
  { path: 'tin-tuc/:slug', component: NewsDetail, canActivate: [mainSiteGuard] },

  // ===== CONTACT =====
  { path: 'lien-he', component: ContactComponent, canActivate: [mainSiteGuard] },

  // ===== INTRODUCE =====
  { path: 'gioi-thieu', component: Introduce, canActivate: [mainSiteGuard] },

  { path: 'admin/dashboard/dashboard', redirectTo: 'admin', pathMatch: 'full' },

  // ===== ADMIN =====
  {
    path: 'admin',
    canActivate: [adminGuard],
    component: Dashboard,
    children: [
      { path: 'product', component: Product },
      { path: 'order', component: Order },
      { path: 'user', component: User },
      { path: 'brand', component: Brand },
      { path: 'categorie', component: Categorie },
      // { path: 'comment',   component: Comment },
      { path: 'banner', component: Banner },
      { path: 'news', component: News },
    ],
  },

  // ===== FALLBACK =====
  { path: '**', component: HomePage, canActivate: [mainSiteGuard] },
];
