import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  ChangeDetectionStrategy,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-banner',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './banner.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Banner implements OnInit, OnDestroy {
  // ── Data ──────────────────────────────────────────────────────
  banners: any[] = [];
  filteredBanners: any[] = [];

  // ── Stats ──────────────────────────────────────────────────────
  stats = { total: 0, hienThi: 0, daAn: 0, trangChu: 0, sanPham: 0, sidebar: 0, footer: 0 };

  // ── Filter ─────────────────────────────────────────────────────
  activeVitri = ''; // '' = tất cả
  filterTrangThai = '';

  // ── View mode ─────────────────────────────────────────────────
  viewMode: 'table' | 'grid' = 'table';

  // ── Loading ────────────────────────────────────────────────────
  loading = false;
  loadingSubmit = false;
  submitted = false;
  isEdit = false;
  editId: number | null = null;
  togglingId: number | null = null;

  // ── Bulk select ────────────────────────────────────────────────
  selectedIds: Set<number> = new Set();
  selectAll = false;
  loadingBulk = false;
  showBulkConfirm = false;
  bulkAction: 'an' | 'hien_thi' | 'delete' | '' = '';

  // ── Form ───────────────────────────────────────────────────────
  form = {
    url: '',
    tieuDe: '',
    lienKet: '',
    vitri: '',
    thuTuHienThi: 0,
    trangThai: 'hien_thi',
    moTa: '',
  };

  previewUrl = '';
  uploadMode: 'url' | 'file' = 'url';
  uploadingFile = false;
  selectedFile: File | null = null;
  filePreviewUrl = '';

  // ── Quick edit ─────────────────────────────────────────────────
  quickEditId: number | null = null;
  quickEditValue: number = 0;

  // ── Preview modal ──────────────────────────────────────────────
  showPreview = false;
  previewBanner: any = null;

  // ── Modal / Confirm ───────────────────────────────────────────
  showModal = false;
  showConfirm = false;
  deleteTarget: any = null;

  // ── Toast ─────────────────────────────────────────────────────
  toast = { show: false, message: '', type: 'success' as 'success' | 'error' };
  private toastTimer: any;

  private readonly apiUrl = 'http://localhost:3000/admin/banners';
  private readonly uploadUrl = 'http://localhost:3000/admin/upload'; // endpoint upload ảnh

  // ── Vị trí mapping (khớp đúng DB) ─────────────────────────────
  readonly vitriList = [
    {
      value: 'trang_chu',
      label: 'Trang Chủ',
      icon: '🏠',
      color: 'bg-blue-100 text-blue-700',
      ratio: '16:5',
      desc: 'Banner chính trang chủ',
    },
    {
      value: 'san_pham',
      label: 'Sản Phẩm',
      icon: '🎵',
      color: 'bg-purple-100 text-purple-700',
      ratio: '4:1',
      desc: 'Banner trang danh sách sản phẩm',
    },
    {
      value: 'sidebar',
      label: 'Sidebar',
      icon: '📌',
      color: 'bg-emerald-100 text-emerald-700',
      ratio: '1:2',
      desc: 'Banner cột bên',
    },
    {
      value: 'footer',
      label: 'Footer',
      icon: '📋',
      color: 'bg-orange-100 text-orange-700',
      ratio: '8:1',
      desc: 'Banner cuối trang',
    },
  ];
  clearSelection() {
    this.selectedIds.clear();
    this.selectAll = false;
    this.cdr.markForCheck();
  }
  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit() {
    this.loadBanners();
  }
  ngOnDestroy() {
    clearTimeout(this.toastTimer);
  }

  // ══════════════════════════════════════════════════════════════
  // LOAD
  // ══════════════════════════════════════════════════════════════
  loadBanners() {
    this.loading = true;
    this.selectedIds.clear();
    this.selectAll = false;
    this.cdr.markForCheck();

    this.http.get<any[]>(this.apiUrl).subscribe({
      next: (data) => {
        const raw = Array.isArray(data) ? data : ((data as any)?.data ?? []);
        this.banners = raw.sort((a: any, b: any) => (a.thuTuHienThi ?? 0) - (b.thuTuHienThi ?? 0));
        this.buildStats();
        this.applyFilter();
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.showToast(err?.error?.message ?? 'Lỗi tải banner', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  private buildStats() {
    this.stats.total = this.banners.length;
    this.stats.hienThi = this.banners.filter((b) => b.trangThai === 'hien_thi').length;
    this.stats.daAn = this.banners.filter((b) => b.trangThai === 'an').length;
    this.stats.trangChu = this.banners.filter((b) => b.vitri === 'trang_chu').length;
    this.stats.sanPham = this.banners.filter((b) => b.vitri === 'san_pham').length;
    this.stats.sidebar = this.banners.filter((b) => b.vitri === 'sidebar').length;
    this.stats.footer = this.banners.filter((b) => b.vitri === 'footer').length;
  }

  applyFilter() {
    this.filteredBanners = this.banners.filter((b) => {
      const matchVitri = !this.activeVitri || b.vitri === this.activeVitri;
      const matchStatus = !this.filterTrangThai || b.trangThai === this.filterTrangThai;
      return matchVitri && matchStatus;
    });
    this.cdr.markForCheck();
  }

  setVitriTab(vitri: string) {
    this.activeVitri = vitri;
    this.selectedIds.clear();
    this.selectAll = false;
    this.applyFilter();
  }

  // ══════════════════════════════════════════════════════════════
  // BULK SELECT
  // ══════════════════════════════════════════════════════════════
  toggleSelectAll() {
    if (this.selectAll) this.filteredBanners.forEach((b) => this.selectedIds.add(b.id));
    else this.selectedIds.clear();
    this.cdr.markForCheck();
  }

  toggleSelect(id: number) {
    if (this.selectedIds.has(id)) this.selectedIds.delete(id);
    else this.selectedIds.add(id);
    this.selectAll = this.selectedIds.size === this.filteredBanners.length;
    this.cdr.markForCheck();
  }

  isSelected(id: number) {
    return this.selectedIds.has(id);
  }
  get selectedCount() {
    return this.selectedIds.size;
  }

  openBulkConfirm(action: 'an' | 'hien_thi' | 'delete') {
    if (!this.selectedIds.size) return;
    this.bulkAction = action;
    this.showBulkConfirm = true;
    this.cdr.markForCheck();
  }

  cancelBulkConfirm() {
    this.showBulkConfirm = false;
    this.bulkAction = '';
    this.cdr.markForCheck();
  }

  doBulkAction() {
    if (!this.bulkAction || !this.selectedIds.size) return;
    this.loadingBulk = true;
    this.cdr.markForCheck();
    const ids = Array.from(this.selectedIds);

    const req$ =
      this.bulkAction === 'delete'
        ? this.http.post(`${this.apiUrl}/bulk-delete`, { ids })
        : this.http.post(`${this.apiUrl}/bulk-status`, { ids, trangThai: this.bulkAction });

    req$.subscribe({
      next: () => {
        this.loadingBulk = false;
        this.showBulkConfirm = false;
        this.bulkAction = '';
        this.showToast(`Đã cập nhật ${ids.length} banner`, 'success');
        this.loadBanners();
      },
      error: (err) => {
        this.loadingBulk = false;
        this.showToast(err?.error?.message ?? 'Lỗi cập nhật hàng loạt', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // MODAL THÊM / SỬA
  // ══════════════════════════════════════════════════════════════
  openAddModal(vitri?: string) {
    this.isEdit = false;
    this.editId = null;
    this.submitted = false;
    this.previewUrl = '';
    this.selectedFile = null;
    this.filePreviewUrl = '';
    this.uploadMode = 'url';
    this.form = {
      url: '',
      tieuDe: '',
      lienKet: '',
      vitri: vitri ?? this.activeVitri,
      thuTuHienThi: 0,
      trangThai: 'hien_thi',
      moTa: '',
    };
    this.showModal = true;
    this.cdr.markForCheck();
  }

  openEditModal(b: any) {
    this.isEdit = true;
    this.editId = b.id;
    this.submitted = false;
    this.previewUrl = this.getImgUrl(b.url);
    this.selectedFile = null;
    this.filePreviewUrl = '';
    this.uploadMode = 'url';
    this.form = {
      url: b.url ?? '',
      tieuDe: b.tieuDe ?? '',
      lienKet: b.lienKet ?? '',
      vitri: b.vitri ?? '',
      thuTuHienThi: b.thuTuHienThi ?? 0,
      trangThai: b.trangThai ?? 'hien_thi',
      moTa: b.moTa ?? '',
    };
    this.showModal = true;
    this.cdr.markForCheck();
  }

  closeModal() {
    this.showModal = false;
    this.cdr.markForCheck();
  }

  onUrlChange(url: string) {
    this.previewUrl = url;
    this.cdr.markForCheck();
  }

  onFileSelected(event: any) {
    const file: File = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      this.showToast('File quá lớn (tối đa 5MB)', 'error');
      return;
    }
    this.selectedFile = file;
    const reader = new FileReader();
    reader.onload = (e: any) => {
      this.filePreviewUrl = e.target.result;
      this.cdr.markForCheck();
    };
    reader.readAsDataURL(file);
    event.target.value = '';
    this.cdr.markForCheck();
  }

  // Upload file lên server rồi lấy URL
  uploadFile(): Promise<string> {
    if (!this.selectedFile) return Promise.resolve(this.form.url);
    this.uploadingFile = true;
    this.cdr.markForCheck();
    const fd = new FormData();
    fd.append('file', this.selectedFile);
    return this.http
      .post<any>(this.uploadUrl, fd)
      .toPromise()
      .then((res: any) => {
        this.uploadingFile = false;
        this.cdr.markForCheck();
        return res.url ?? res.path ?? '';
      })
      .catch(() => {
        this.uploadingFile = false;
        this.cdr.markForCheck();
        return this.form.url;
      });
  }

  // ══════════════════════════════════════════════════════════════
  // SUBMIT
  // ══════════════════════════════════════════════════════════════
  async submitForm() {
    this.submitted = true;
    const urlToUse = this.uploadMode === 'file' && this.selectedFile ? '' : this.form.url;
    if ((!urlToUse && !this.selectedFile) || !this.form.vitri) {
      this.cdr.markForCheck();
      return;
    }

    this.loadingSubmit = true;
    this.cdr.markForCheck();

    // Upload file nếu có
    let finalUrl = this.form.url;
    if (this.uploadMode === 'file' && this.selectedFile) {
      finalUrl = await this.uploadFile();
      if (!finalUrl) {
        this.loadingSubmit = false;
        this.showToast('Lỗi upload ảnh', 'error');
        return;
      }
    }

    const payload = { ...this.form, url: finalUrl };
    const req$ = this.isEdit
      ? this.http.put(`${this.apiUrl}/${this.editId}`, payload)
      : this.http.post(this.apiUrl, payload);

    req$.subscribe({
      next: () => {
        this.loadingSubmit = false;
        this.submitted = false;
        this.showModal = false;
        this.showToast(
          this.isEdit ? 'Cập nhật banner thành công' : 'Thêm banner thành công',
          'success',
        );
        this.loadBanners();
      },
      error: (err) => {
        this.loadingSubmit = false;
        this.showToast(err?.error?.message ?? 'Lỗi khi lưu banner', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // TOGGLE STATUS
  // ══════════════════════════════════════════════════════════════
  toggleStatus(b: any) {
    const newStatus = b.trangThai === 'hien_thi' ? 'an' : 'hien_thi';
    this.togglingId = b.id;
    this.cdr.markForCheck();

    this.http.put(`${this.apiUrl}/${b.id}`, { ...b, trangThai: newStatus }).subscribe({
      next: () => {
        b.trangThai = newStatus;
        this.togglingId = null;
        this.buildStats();
        this.showToast(newStatus === 'hien_thi' ? 'Đã hiển thị banner' : 'Đã ẩn banner', 'success');
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.togglingId = null;
        this.showToast(err?.error?.message ?? 'Lỗi cập nhật trạng thái', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // REORDER — move up / move down
  // ══════════════════════════════════════════════════════════════
  openQuickEdit(b: any) {
    this.quickEditId = b.id;
    this.quickEditValue = b.thuTuHienThi ?? 0;
    this.cdr.markForCheck();
  }

  cancelQuickEdit() {
    this.quickEditId = null;
    this.cdr.markForCheck();
  }

  saveQuickOrder(b: any) {
    this.http.put(`${this.apiUrl}/${b.id}`, { ...b, thuTuHienThi: this.quickEditValue }).subscribe({
      next: () => {
        b.thuTuHienThi = this.quickEditValue;
        this.quickEditId = null;
        this.banners.sort((a, b) => (a.thuTuHienThi ?? 0) - (b.thuTuHienThi ?? 0));
        this.applyFilter();
        this.showToast('Đã cập nhật thứ tự', 'success');
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.quickEditId = null;
        this.showToast(err?.error?.message ?? 'Lỗi cập nhật thứ tự', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  moveUp(b: any) {
    const idx = this.filteredBanners.indexOf(b);
    if (idx <= 0) return;
    const prev = this.filteredBanners[idx - 1];
    const tmp = prev.thuTuHienThi ?? 0;
    this.swapOrder(b, prev, b.thuTuHienThi ?? 0, tmp);
  }

  moveDown(b: any) {
    const idx = this.filteredBanners.indexOf(b);
    if (idx >= this.filteredBanners.length - 1) return;
    const next = this.filteredBanners[idx + 1];
    this.swapOrder(b, next, next.thuTuHienThi ?? 0, b.thuTuHienThi ?? 0);
  }

  private swapOrder(a: any, b: any, newA: number, newB: number) {
    Promise.all([
      this.http.put(`${this.apiUrl}/${a.id}`, { ...a, thuTuHienThi: newA }).toPromise(),
      this.http.put(`${this.apiUrl}/${b.id}`, { ...b, thuTuHienThi: newB }).toPromise(),
    ])
      .then(() => {
        a.thuTuHienThi = newA;
        b.thuTuHienThi = newB;
        this.banners.sort((x, y) => (x.thuTuHienThi ?? 0) - (y.thuTuHienThi ?? 0));
        this.applyFilter();
        this.showToast('Đã đổi thứ tự', 'success');
      })
      .catch(() => this.showToast('Lỗi đổi thứ tự', 'error'));
  }

  // ══════════════════════════════════════════════════════════════
  // PREVIEW MODAL
  // ══════════════════════════════════════════════════════════════
  openPreview(b: any) {
    this.previewBanner = b;
    this.showPreview = true;
    this.cdr.markForCheck();
  }

  closePreview() {
    this.showPreview = false;
    this.previewBanner = null;
    this.cdr.markForCheck();
  }

  // ══════════════════════════════════════════════════════════════
  // XOÁ
  // ══════════════════════════════════════════════════════════════
  confirmDelete(b: any) {
    this.deleteTarget = b;
    this.showConfirm = true;
    this.cdr.markForCheck();
  }

  cancelDelete() {
    this.deleteTarget = null;
    this.showConfirm = false;
    this.cdr.markForCheck();
  }

  doDelete() {
    if (!this.deleteTarget) return;
    this.loadingSubmit = true;
    this.cdr.markForCheck();

    this.http.delete(`${this.apiUrl}/${this.deleteTarget.id}`).subscribe({
      next: () => {
        this.loadingSubmit = false;
        this.showConfirm = false;
        this.deleteTarget = null;
        this.showToast('Đã xoá banner', 'success');
        this.loadBanners();
      },
      error: (err) => {
        this.loadingSubmit = false;
        this.showToast(err?.error?.message ?? 'Lỗi khi xoá', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // COPY URL
  // ══════════════════════════════════════════════════════════════
  copyUrl(url: string) {
    const full = this.getImgUrl(url);
    navigator.clipboard
      .writeText(full)
      .then(() => {
        this.showToast('Đã sao chép URL', 'success');
      })
      .catch(() => this.showToast('Không thể sao chép', 'error'));
  }

  // ══════════════════════════════════════════════════════════════
  // EXPORT CSV
  // ══════════════════════════════════════════════════════════════
  exportCSV() {
    const headers = ['ID', 'Tiêu đề', 'URL', 'Vị trí', 'Thứ tự', 'Trạng thái', 'Ngày tạo'];
    const rows = this.filteredBanners.map((b) => [
      b.id,
      `"${b.tieuDe ?? ''}"`,
      `"${b.url ?? ''}"`,
      this.vitriInfo(b.vitri)?.label ?? b.vitri,
      b.thuTuHienThi ?? 0,
      b.trangThai === 'hien_thi' ? 'Hiển thị' : 'Đã ẩn',
      `"${b.ngayTao ? new Date(b.ngayTao).toLocaleString('vi-VN') : ''}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `banners-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ══════════════════════════════════════════════════════════════
  // HELPERS
  // ══════════════════════════════════════════════════════════════
  vitriInfo(vitri: string) {
    return this.vitriList.find((v) => v.value === vitri);
  }

  vitriLabel(vitri: string): string {
    return this.vitriInfo(vitri)?.label ?? vitri ?? '—';
  }

  vitriColor(vitri: string): string {
    return this.vitriInfo(vitri)?.color ?? 'bg-gray-100 text-gray-500';
  }

  getImgUrl(url: string): string {
    if (!url) return '';
    if (url.startsWith('http')) return url;

    const normalizedPath = url.startsWith('/') ? url : `/${url}`;
    return `http://localhost:3000/uploads${normalizedPath}`;
  }

  onImgErr(e: any) {
    e.target.src = 'assets/no-image.png';
  }

  formatDate(d: string): string {
    if (!d) return '—';
    return new Date(d).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  }

  get isFormValid(): boolean {
    const hasImage =
      (this.uploadMode === 'file' && !!this.selectedFile) ||
      (this.uploadMode === 'url' && !!this.form.url);
    return hasImage && !!this.form.vitri;
  }

  showToast(message: string, type: 'success' | 'error' = 'success') {
    clearTimeout(this.toastTimer);
    this.toast = { show: true, message, type };
    this.cdr.markForCheck();
    this.toastTimer = setTimeout(() => {
      this.toast.show = false;
      this.cdr.markForCheck();
    }, 3500);
  }

  trackById(_: number, item: any) {
    return item.id;
  }

  getBulkLabel(action: string): string {
    const m: Record<string, string> = { an: 'Ẩn', hien_thi: 'Hiển thị', delete: 'Xoá' };
    return m[action] ?? action;
  }
}
