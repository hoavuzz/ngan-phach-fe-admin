// dashboard.ts
import {
  Component, OnInit, OnDestroy,
  ChangeDetectorRef, ChangeDetectionStrategy,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterOutlet, RouterLink, RouterLinkActive, NavigationEnd } from '@angular/router';
import { forkJoin } from 'rxjs';
import { filter } from 'rxjs/operators';

interface ChartItem    { label: string; value: number; isCurrent: boolean; }
interface DonutSegment { label: string; count: number; pct: number; color: string; dash: string; offset: string; }

@Component({
  selector:        'app-dashboard',
  standalone:      true,
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl:     './dashboard.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard implements OnInit, OnDestroy {

  Math = Math;

  private api        = 'http://localhost:3000/api/dashboard';
  private productApi = 'http://localhost:3000/admin/products';

  isHome = false;

  // ── Loading ──────────────────────────────────────────────────
  loadingOrders   = false;
  loadingProducts = false;
  loadingChart    = false;

  // ── Period ───────────────────────────────────────────────────
  readonly periods = [
    { key: 'today',  label: 'Hôm nay'  },
    { key: 'week',   label: 'Tuần này' },
    { key: 'month',  label: 'Tháng này'},
    { key: 'year',   label: 'Năm này'  },
    { key: 'custom', label: 'Tuỳ chọn' },
  ];
  activePeriod = 'month';
  customFrom   = '';
  customTo     = '';

  // ── Chart view ───────────────────────────────────────────────
  readonly chartViews = [
    { key: 'day',   label: 'Ngày'  },
    { key: 'month', label: 'Tháng' },
    { key: 'year',  label: 'Năm'   },
  ];
  activeChartView = 'month';

  // ── Stats ────────────────────────────────────────────────────
  stats: any = {
    tongDonHang: 0, donHangHomNay: 0,
    tongNguoiDung: 0, nguoiDungMoi: 0,
    tongSanPham: 0,  doanhThuThang: 0,
    donChoDuyet: 0,  donDangGiao: 0,
    donDaGiao: 0,    donDaHuy: 0,
    donHoanTra: 0,
    nguoiDungHoatDong: 0,
    hienThi: 0,  daAn: 0,
    doanhThuThangTruoc: 0, donHangThangTruoc: 0,
  };

  recentOrders:  any[]         = [];
  topProducts:   any[]         = [];
  tonKhoThap:    any[]         = [];
  chartData:     ChartItem[]   = [];
  donutSegments: DonutSegment[] = [];

  deltaRevenue = 0;
  deltaOrders  = 0;
  sparkRevenue: number[] = [];

  // ── Đơn hàng mới — toggle 5 / 10 ───────────────────────────
  orderLimit: 5 | 10 = 5;

  // ── Inline stock edit ────────────────────────────────────────
  editingStockId:    number | null = null;
  editingStockValue: number        = 0;
  savingStock                      = false;

  currentUser: any = null;
  today = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
  currentYear = new Date().getFullYear();

  private autoRefreshTimer: any;

  constructor(
    private http:   HttpClient,
    private router: Router,
    private cdr:    ChangeDetectorRef,
  ) {}

  ngOnInit() {
    this.checkIsHome(this.router.url);
    this.router.events.pipe(filter(e => e instanceof NavigationEnd))
      .subscribe((e: any) => { this.checkIsHome(e.urlAfterRedirects); this.cdr.markForCheck(); });

    const stored = localStorage.getItem('user');
    if (stored) this.currentUser = JSON.parse(stored);

    this.loadDashboard();
    this.autoRefreshTimer = setInterval(() => this.loadDashboard(), 120_000);
  }

  ngOnDestroy() { clearInterval(this.autoRefreshTimer); }

  checkIsHome(url: string) {
    const normalizedUrl = url.split('?')[0].split('#')[0];
    this.isHome = normalizedUrl === '/admin' || normalizedUrl === '/admin/';
  }

  setPeriod(key: string)    { this.activePeriod = key; this.loadDashboard(); }
  setChartView(key: string) { this.activeChartView = key; this.buildChartData(); this.cdr.markForCheck(); }

  // ── Toggle số đơn hàng hiển thị ────────────────────────────
  setOrderLimit(n: 5 | 10) {
    if (this.orderLimit === n) return;
    this.orderLimit = n;
    this.loadOrders();
  }

  get periodLabel(): string {
    return this.periods.find(p => p.key === this.activePeriod)?.label.toLowerCase() ?? '';
  }

  get chartSubtitle(): string {
    return { day: 'Theo ngày trong tháng', month: `Theo tháng — năm ${this.currentYear}`, year: 'Theo năm (5 năm gần nhất)' }[this.activeChartView] ?? '';
  }

  // ── Load riêng đơn hàng (dùng cho toggle) ───────────────────
  loadOrders() {
    this.loadingOrders = true;
    this.cdr.markForCheck();
    this.http.get<any[]>(`${this.api}/don-hang-moi?gioiHan=${this.orderLimit}`)
      .subscribe({
        next: data => { this.recentOrders = data; this.loadingOrders = false; this.cdr.markForCheck(); },
        error: ()   => { this.loadingOrders = false; this.cdr.markForCheck(); },
      });
  }

  // ── Load toàn bộ dashboard ───────────────────────────────────
  loadDashboard() {
    this.loadingOrders = this.loadingProducts = this.loadingChart = true;
    this.cdr.markForCheck();

    const params: any = { period: this.activePeriod };
    if (this.activePeriod === 'custom') { params.from = this.customFrom; params.to = this.customTo; }

    forkJoin({
      tongQuan:   this.http.get<any>(`${this.api}/tong-quan`, { params }),
      donHangMoi: this.http.get<any[]>(`${this.api}/don-hang-moi?gioiHan=${this.orderLimit}`),
      topSanPham: this.http.get<any[]>(`${this.api}/top-san-pham?gioiHan=5`),
      doanhThu:   this.http.get<any>(`${this.api}/doanh-thu-theo-thang`),
      tonKhoThap: this.http.get<any[]>(`${this.api}/ton-kho-thap?nguong=10`),
    }).subscribe({
      next: ({ tongQuan, donHangMoi, topSanPham, doanhThu, tonKhoThap }) => {
        this.stats        = { ...this.stats, ...tongQuan };
        this.recentOrders = donHangMoi;
        this.topProducts  = topSanPham;   // ← plain JSON, không còn .dataValues
        this.tonKhoThap   = tonKhoThap;

        const raw: any[] = doanhThu.data ?? [];
        const monthly    = Array.from({ length: 12 }, (_, i) => {
          const found = raw.find((d: any) => d.thang === i + 1);
          return found ? Number(found.doanhThu) : 0;
        });
        this.stats._monthly = monthly;

        this.deltaRevenue = this.calcDelta(this.stats.doanhThuThang, this.stats.doanhThuThangTruoc ?? 0);
        this.deltaOrders  = this.calcDelta(this.stats.tongDonHang,   this.stats.donHangThangTruoc  ?? 0);
        this.sparkRevenue = monthly.slice(-7);

        this.buildChartData();
        this.buildDonutSegments();

        this.loadingOrders = this.loadingProducts = this.loadingChart = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loadingOrders = this.loadingProducts = this.loadingChart = false;
        this.cdr.markForCheck();
      },
    });
  }

  buildChartData() {
    const now     = new Date();
    const mon     = now.getMonth();
    const monthly: number[] = this.stats._monthly ?? Array(12).fill(0);

    if (this.activeChartView === 'month') {
      const labels = ['T1','T2','T3','T4','T5','T6','T7','T8','T9','T10','T11','T12'];
      this.chartData = monthly.map((v, i) => ({ label: labels[i], value: v, isCurrent: i === mon }));
    } else if (this.activeChartView === 'day') {
      const base = this.stats.doanhThuThang ?? 0;
      const days = new Date(now.getFullYear(), mon + 1, 0).getDate();
      this.chartData = Array.from({ length: days }, (_, i) => ({
        label: `${i + 1}`, value: Math.floor(base / days * (0.6 + Math.random() * 0.8)), isCurrent: i === now.getDate() - 1,
      }));
    } else {
      const yearBase = (monthly).reduce((s, v) => s + v, 0);
      this.chartData = Array.from({ length: 5 }, (_, i) => ({
        label: `${now.getFullYear() - 4 + i}`, value: Math.floor(yearBase * (0.4 + i * 0.15)), isCurrent: i === 4,
      }));
    }
  }

  buildDonutSegments() {
    const circ = 2 * Math.PI * 38;
    const segs = [
      { label: 'Chờ xác nhận', count: this.stats.donChoDuyet ?? 0, color: '#f59e0b' },
      { label: 'Đang giao',    count: this.stats.donDangGiao ?? 0, color: '#6366f1' },
      { label: 'Đã giao',      count: this.stats.donDaGiao   ?? 0, color: '#10b981' },
      { label: 'Đã huỷ',       count: this.stats.donDaHuy    ?? 0, color: '#ef4444' },
      { label: 'Hoàn trả',     count: this.stats.donHoanTra  ?? 0, color: '#f97316' },
    ];
    const total = segs.reduce((s, x) => s + x.count, 0) || 1;
    let cumulative = 0;
    this.donutSegments = segs.map(s => {
      const pct = Math.round((s.count / total) * 100);
      const len = (s.count / total) * circ;
      const off = -cumulative;
      cumulative += len;
      return { ...s, pct, dash: `${len.toFixed(1)} ${(circ - len).toFixed(1)}`, offset: off.toFixed(1) };
    });
  }

  // ── Inline stock edit ────────────────────────────────────────
  startEditStock(item: any) {
    this.editingStockId    = item.id;
    this.editingStockValue = item.tonKho;
  }

  cancelEditStock() { this.editingStockId = null; this.savingStock = false; }

  saveStock(item: any) {
    if (this.savingStock) return;
    this.savingStock = true;
    this.cdr.markForCheck();

    // ✅ Endpoint đúng: PATCH /admin/products/bien-the/:bienTheId/stock
    this.http.patch(
      `${this.productApi}/bien-the/${item.id}/stock`,
      { tonKho: this.editingStockValue },
    ).subscribe({
      next: () => {
        item.tonKho = this.editingStockValue;
        if (this.editingStockValue >= 10) {
          this.tonKhoThap = this.tonKhoThap.filter(x => x.id !== item.id);
        }
        this.editingStockId = null;
        this.savingStock    = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.savingStock = false;
        this.cdr.markForCheck();
        alert('Lưu thất bại, vui lòng thử lại!');
      },
    });
  }

  // ── Computed ─────────────────────────────────────────────────
  get maxChartVal() { return Math.max(...this.chartData.map(d => d.value), 1); }
  barHeight(val: number)               { return Math.round((val / this.maxChartVal) * 100); }
  sparkHeight(val: number, arr: number[]) { return Math.round((val / Math.max(...arr, 1)) * 100); }

  get totalRevenuePeriod() { return this.chartData.reduce((s, d) => s + d.value, 0); }
  get avgRevenuePeriod()   { const nz = this.chartData.filter(d => d.value > 0); return nz.length ? Math.round(this.totalRevenuePeriod / nz.length) : 0; }
  get peakRevenue()        { return Math.max(...this.chartData.map(d => d.value), 0); }
  get userActivityPct()    { const t = this.stats.tongNguoiDung ?? 0; const a = this.stats.nguoiDungHoatDong ?? 0; return t > 0 ? Math.round((a / t) * 100) : 0; }
  get successRate()        { const t = this.stats.tongDonHang ?? 0; return t > 0 ? +((this.stats.donDaGiao ?? 0) / t * 100).toFixed(1) : 0; }
  get avgOrderValue()      { const t = this.stats.tongDonHang ?? 0; return t > 0 ? Math.round((this.stats.doanhThuThang ?? 0) / t) : 0; }

  private calcDelta(cur: number, prev: number) { if (!prev) return cur > 0 ? 100 : 0; return Math.round(((cur - prev) / prev) * 100); }

  absVal(n: number)     { return Math.abs(n); }
  viewOrder(id: number) { this.router.navigate(['/admin/order'], { queryParams: { id } }); }

  getInitials(name?: string) {
    if (!name) return 'A';
    return name.split(' ').map((w: string) => w[0]).slice(-2).join('').toUpperCase();
  }

  formatCurrency(value: number | null | undefined) {
    if (!value) return '0 ₫';
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
  }

  formatDate(dateStr: string) {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('vi-VN');
  }

  getTrangThaiLabel(tt: string) {
    return ({ cho_xac_nhan: 'Chờ xác nhận', da_xac_nhan: 'Đã xác nhận', dang_dong_goi: 'Đóng gói', dang_giao: 'Đang giao', da_giao: 'Đã giao', da_huy: 'Đã huỷ', hoan_tra: 'Hoàn trả' } as any)[tt] ?? tt;
  }

  getTrangThaiClass(tt: string) {
    return ({ cho_xac_nhan: 'bg-amber-50 text-amber-700', da_xac_nhan: 'bg-blue-50 text-blue-700', dang_dong_goi: 'bg-purple-50 text-purple-700', dang_giao: 'bg-indigo-50 text-indigo-700', da_giao: 'bg-emerald-50 text-emerald-700', da_huy: 'bg-red-50 text-red-600', hoan_tra: 'bg-orange-50 text-orange-700' } as any)[tt] ?? 'bg-gray-100 text-gray-500';
  }

  trackByIndex(i: number) { return i; }
}
