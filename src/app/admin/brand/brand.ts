import {
  Component, OnInit, OnDestroy,
  ChangeDetectorRef, ChangeDetectionStrategy,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-brand',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './brand.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Brand implements OnInit, OnDestroy {
  private api = 'http://localhost:3000/admin/thuonghieu';

  // ── Data ──────────────────────────────────────────────────────
  brands: any[]       = [];
  selectedBrand: any  = null;
  total  = 0;
  trang  = 1;
  gioiHan = 20;

  // ── Stats ─────────────────────────────────────────────────────
  stats = { total: 0, hienThi: 0, an: 0 };

  // ── Filter ────────────────────────────────────────────────────
  filter = { tuKhoa: '', trangThai: '' };

  // ── Loading ───────────────────────────────────────────────────
  loading       = false;
  loadingDetail = false;
  loadingSubmit = false;

  // ── Modals ────────────────────────────────────────────────────
  showForm    = false;  // dùng cho cả thêm lẫn sửa
  showDetail  = false;
  showConfirm = false;
  isEditing   = false;
  confirmData: { title: string; message: string; type: 'danger' | 'warning'; action: () => void } | null = null;

  // ── Form ──────────────────────────────────────────────────────
  form = {
    ten_thuong_hieu: '',
    mo_ta:           '',
    logo:            '',
    website:         '',
    trang_thai:      'hien_thi',
    thu_tu_hien_thi: 0,
  };

  // ── Toast ─────────────────────────────────────────────────────
  toast = { show: false, message: '', type: 'success' as 'success' | 'error' };
  private toastTimer: any;
  private searchTimer: any;

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.loadStats();
    this.loadBrands();
  }

  ngOnDestroy() {
    if (this.toastTimer)  clearTimeout(this.toastTimer);
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  // ══════════════════════════════════════════════════════════════
  // STATS
  // ══════════════════════════════════════════════════════════════
  loadStats() {
    this.http.get<any>(`${this.api}/stats`).subscribe({
      next: res => {
        this.stats = {
          total:    res.total    ?? 0,
          hienThi:  res.hienThi  ?? 0,
          an:       res.an       ?? 0,
        };
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // LOAD BRANDS
  // ══════════════════════════════════════════════════════════════
  loadBrands() {
    this.loading = true;
    this.cdr.markForCheck();

    const params: any = { trang: this.trang, gioiHan: this.gioiHan, ...this.filter };
    Object.keys(params).forEach(k => { if (!params[k] && params[k] !== 0) delete params[k]; });

    this.http.get<any>(this.api, { params }).subscribe({
      next: res => {
        this.brands  = res.data ?? [];
        this.total   = res.total ?? 0;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.showToast('Lỗi tải danh sách thương hiệu', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // FILTER / SEARCH / PAGINATION
  // ══════════════════════════════════════════════════════════════
  onSearchDebounce() {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.onSearch(), 400);
  }

  onSearch() { this.trang = 1; this.loadBrands(); }

  resetFilter() {
    this.filter = { tuKhoa: '', trangThai: '' };
    this.trang  = 1;
    this.loadBrands();
  }

  filterByStats(trangThai: string) {
    this.filter = { tuKhoa: '', trangThai };
    this.trang  = 1;
    this.loadBrands();
  }

  get totalPages() { return Math.ceil(this.total / this.gioiHan) || 1; }

  changePage(p: number) {
    if (p < 1 || p > this.totalPages) return;
    this.trang = p; this.loadBrands();
  }

  get pages(): number[] {
    const arr: number[] = [];
    const s = Math.max(1, this.trang - 2), e = Math.min(this.totalPages, this.trang + 2);
    for (let i = s; i <= e; i++) arr.push(i);
    return arr;
  }

  // ══════════════════════════════════════════════════════════════
  // MODAL FORM (THÊM / SỬA)
  // ══════════════════════════════════════════════════════════════
  openAdd() {
    this.isEditing    = false;
    this.selectedBrand = null;
    this.form = { ten_thuong_hieu: '', mo_ta: '', logo: '', website: '', trang_thai: 'hien_thi', thu_tu_hien_thi: 0 };
    this.showForm = true;
    this.cdr.markForCheck();
  }

  openEdit(brand: any) {
    this.isEditing     = true;
    this.selectedBrand = brand;
    this.form = {
      ten_thuong_hieu: brand.ten_thuong_hieu ?? '',
      mo_ta:           brand.mo_ta           ?? '',
      logo:            brand.logo            ?? '',
      website:         brand.website         ?? '',
      trang_thai:      brand.trang_thai      ?? 'hien_thi',
      thu_tu_hien_thi: brand.thu_tu_hien_thi ?? 0,
    };
    this.showForm = true;
    this.cdr.markForCheck();
  }

  closeForm() { this.showForm = false; this.cdr.markForCheck(); }

  submitForm() {
    if (!this.form.ten_thuong_hieu.trim()) {
      this.showToast('Vui lòng nhập tên thương hiệu', 'error'); return;
    }
    this.loadingSubmit = true;
    this.cdr.markForCheck();

    const req$ = this.isEditing
      ? this.http.put(`${this.api}/${this.selectedBrand.id}`, this.form)
      : this.http.post(this.api, this.form);

    req$.subscribe({
      next: () => {
        this.loadingSubmit = false;
        this.showForm      = false;
        this.showToast(this.isEditing ? 'Đã cập nhật thương hiệu' : 'Đã thêm thương hiệu mới', 'success');
        this.loadBrands(); this.loadStats();
      },
      error: (err) => {
        this.loadingSubmit = false;
        this.showToast(err?.error?.message ?? 'Lỗi lưu thương hiệu', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // MODAL CHI TIẾT
  // ══════════════════════════════════════════════════════════════
  openDetail(id: number) {
    this.loadingDetail = true;
    this.showDetail    = true;
    this.selectedBrand = null;
    this.cdr.markForCheck();

    this.http.get<any>(`${this.api}/${id}`).subscribe({
      next: res => {
        this.selectedBrand = res;
        this.loadingDetail = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loadingDetail = false;
        this.showToast('Lỗi tải chi tiết', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  closeDetail() { this.showDetail = false; this.selectedBrand = null; this.cdr.markForCheck(); }

  // ══════════════════════════════════════════════════════════════
  // ĐỔI TRẠNG THÁI (hiển thị / ẩn)
  // ══════════════════════════════════════════════════════════════
  toggleTrangThai(brand: any) {
    const action = brand.trang_thai === 'hien_thi' ? 'ẩn' : 'hiển thị';
    this.openConfirm(
      `${action.charAt(0).toUpperCase() + action.slice(1)} thương hiệu?`,
      `Bạn có chắc muốn ${action} thương hiệu "${brand.ten_thuong_hieu}"?`,
      'warning',
      () => {
        this.http.put(`${this.api}/${brand.id}/trang-thai`, {}).subscribe({
          next: (res: any) => {
            brand.trang_thai = res.trang_thai;
            this.showToast(`Đã ${action} thương hiệu`, 'success');
            this.cdr.markForCheck();
            this.loadStats();
          },
          error: () => this.showToast('Lỗi cập nhật trạng thái', 'error'),
        });
      }
    );
  }

  // ══════════════════════════════════════════════════════════════
  // XOÁ
  // ══════════════════════════════════════════════════════════════
  xoaBrand(brand: any) {
    this.openConfirm(
      'Xoá thương hiệu?',
      `Bạn có chắc muốn xoá thương hiệu "${brand.ten_thuong_hieu}"? Hành động này không thể hoàn tác.`,
      'danger',
      () => {
        this.http.delete(`${this.api}/${brand.id}`).subscribe({
          next: () => {
            this.showToast('Đã xoá thương hiệu', 'success');
            if (this.showDetail) { this.showDetail = false; }
            this.loadBrands(); this.loadStats();
          },
          error: (err) => this.showToast(err?.error?.message ?? 'Lỗi xoá thương hiệu', 'error'),
        });
      }
    );
  }

  // ══════════════════════════════════════════════════════════════
  // CONFIRM DIALOG
  // ══════════════════════════════════════════════════════════════
  openConfirm(title: string, message: string, type: 'danger' | 'warning', action: () => void) {
    this.confirmData = { title, message, type, action };
    this.showConfirm = true;
    this.cdr.markForCheck();
  }

  doConfirm() {
    this.confirmData?.action();
    this.showConfirm = false;
    this.confirmData = null;
    this.cdr.markForCheck();
  }

  cancelConfirm() {
    this.showConfirm = false;
    this.confirmData = null;
    this.cdr.markForCheck();
  }

  // ══════════════════════════════════════════════════════════════
  // TOAST
  // ══════════════════════════════════════════════════════════════
  showToast(message: string, type: 'success' | 'error' = 'success') {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toast = { show: true, message, type };
    this.cdr.markForCheck();
    this.toastTimer = setTimeout(() => { this.toast.show = false; this.cdr.markForCheck(); }, 3500);
  }

  // ══════════════════════════════════════════════════════════════
  // HELPERS
  // ══════════════════════════════════════════════════════════════
  getLogoUrl(brand: any): string {
    if (!brand?.logo) return '';
    return brand.logo.startsWith('http') ? brand.logo : `http://localhost:3000${brand.logo}`;
  }

  getInitials(name: string): string {
    if (!name) return '?';
    return name.split(' ').filter((w: string) => w).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
  }

  onImageError(e: any) { e.target.style.display = 'none'; }

  formatDate(d: string): string {
    if (!d) return '—';
    return new Date(d).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  }

  trackById(_: number, item: any) { return item.id; }
}