import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-categorie',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './categorie.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Categorie implements OnInit, OnDestroy {
  private apiUrl = 'http://localhost:3000/admin/categories';
  private uploadUrl = 'http://localhost:3000/api/upload';

  // ── Data ──────────────────────────────────────────────────────
  categories: any[] = [];
  allCategories: any[] = []; // dùng cho dropdown danh mục cha

  // ── Stats ──────────────────────────────────────────────────────
  stats = { total: 0, active: 0, hidden: 0, root: 0 };

  // ── Pagination ─────────────────────────────────────────────────
  total = 0;
  trang = 1;
  gioiHan = 20;

  // ── Filter ─────────────────────────────────────────────────────
  filter = { tuKhoa: '', trangThai: '', danhMucChaId: '' };

  // ── Sort ───────────────────────────────────────────────────────
  sortField = 'thuTuHienThi';
  sortDir: 'asc' | 'desc' = 'asc';

  // ── Bulk select ────────────────────────────────────────────────
  selectedIds: Set<number> = new Set();
  selectAll = false;

  // ── Loading ────────────────────────────────────────────────────
  loading = false;
  loadingSubmit = false;
  loadingBulk = false;
  uploadingImage = false;

  // ── Toast ──────────────────────────────────────────────────────
  toast = { show: false, message: '', type: 'success' as 'success' | 'error' };
  private toastTimer: any;
  private searchTimer: any;

  // ── Modal Thêm / Sửa ──────────────────────────────────────────
  showModal = false;
  isEdit = false;
  editId: number | null = null;

  form = {
    tenDanhMuc: '',
    slug: '',
    moTa: '',
    danhMucChaId: null as number | null,
    thuTuHienThi: 0,
    trangThai: 'hien_thi',
    icon: '',
    hinhanh: '',
  };

  // ── Confirm xoá ────────────────────────────────────────────────
  showConfirm = false;
  deleteId: number | null = null;
  deleteCategory: any = null;

  // ── Confirm bulk ───────────────────────────────────────────────
  showBulkConfirm = false;
  bulkAction: 'an' | 'hien_thi' | 'delete' | '' = '';

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
  ) {}
  clearSelection() {
    this.selectedIds.clear();
    this.selectAll = false;
    this.cdr.markForCheck();
  }
  // ══════════════════════════════════════════════════════════════
  // LIFECYCLE
  // ══════════════════════════════════════════════════════════════
  ngOnInit() {
    this.loadCategories();
    this.loadAllCategories();
  }

  ngOnDestroy() {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  // ══════════════════════════════════════════════════════════════
  // LOAD
  // ══════════════════════════════════════════════════════════════
  loadCategories() {
    this.loading = true;
    this.selectedIds.clear();
    this.selectAll = false;
    this.cdr.markForCheck();

    const params: any = {
      trang: this.trang,
      gioiHan: this.gioiHan,
      sortField: this.sortField,
      sortDir: this.sortDir,
      ...this.filter,
    };
    Object.keys(params).forEach((k) => {
      if (!params[k] && params[k] !== 0) delete params[k];
    });

    this.http.get<any>(this.apiUrl, { params }).subscribe({
      next: (res) => {
        const raw: any[] = Array.isArray(res) ? res : (res.data ?? []);
        this.categories = raw.map((c) => this.normalizeCategory(c));
        this.total = res.total ?? raw.length;

        this.stats.total = this.total;
        this.stats.active = this.categories.filter((c) => c.trangThai === 'hien_thi').length;
        this.stats.hidden = this.categories.filter((c) => c.trangThai === 'an').length;
        this.stats.root = this.categories.filter((c) => !c.danhMucChaId).length;

        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err: HttpErrorResponse) => {
        this.loading = false;
        this.showToast(this.parseError(err, 'Lỗi tải danh mục'), 'error');
        this.cdr.markForCheck();
      },
    });
  }

  loadAllCategories() {
    this.http.get<any>(this.apiUrl).subscribe({
      next: (res) => {
        this.allCategories = Array.isArray(res) ? res : (res.data ?? []);
        this.cdr.markForCheck();
      },
    });
  }

  private normalizeCategory(c: any): any {
    return {
      ...c,
      trangThai: c.trangThai ?? c.trang_thai ?? 'hien_thi',
      sanPhamCount: c.sanPhamCount ?? 0,
      danhMucCha: c.danhMucCha ?? c.DanhMucCha ?? null,
      hinhanh: c.hinhanh ?? c.hinhAnh ?? c.image ?? '',
    };
  }

  private parseError(err: HttpErrorResponse, fallback: string): string {
    if (err.status === 401) return 'Phiên đăng nhập hết hạn';
    if (err.status === 403) return 'Không có quyền truy cập';
    return err.error?.message ?? err.message ?? fallback;
  }

  // ══════════════════════════════════════════════════════════════
  // FILTER / SORT / PAGINATION
  // ══════════════════════════════════════════════════════════════
  onSearchDebounce() {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.cdr.markForCheck();
    this.searchTimer = setTimeout(() => this.onSearch(), 400);
  }

  onSearch() {
    this.trang = 1;
    this.loadCategories();
  }
  resetFilter() {
    this.filter = { tuKhoa: '', trangThai: '', danhMucChaId: '' };
    this.sortField = 'thuTuHienThi';
    this.sortDir = 'asc';
    this.trang = 1;
    this.loadCategories();
  }

  setSort(field: string) {
    if (this.sortField === field) this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    else {
      this.sortField = field;
      this.sortDir = 'asc';
    }
    this.trang = 1;
    this.loadCategories();
  }

  getSortIcon(field: string): string {
    if (this.sortField !== field) return '↕';
    return this.sortDir === 'asc' ? '↑' : '↓';
  }

  get totalPages() {
    return Math.ceil(this.total / this.gioiHan) || 1;
  }

  changePage(p: number) {
    if (p < 1 || p > this.totalPages) return;
    this.trang = p;
    this.loadCategories();
  }

  changeLimit(val: number) {
    this.gioiHan = val;
    this.trang = 1;
    this.loadCategories();
  }

  get pages(): number[] {
    const arr: number[] = [];
    const start = Math.max(1, this.trang - 2);
    const end = Math.min(this.totalPages, this.trang + 2);
    for (let i = start; i <= end; i++) arr.push(i);
    return arr;
  }

  // ══════════════════════════════════════════════════════════════
  // BULK SELECT
  // ══════════════════════════════════════════════════════════════
  toggleSelectAll() {
    if (this.selectAll) this.categories.forEach((c) => this.selectedIds.add(c.id));
    else this.selectedIds.clear();
    this.cdr.markForCheck();
  }

  toggleSelect(id: number) {
    if (this.selectedIds.has(id)) this.selectedIds.delete(id);
    else this.selectedIds.add(id);
    this.selectAll = this.selectedIds.size === this.categories.length;
    this.cdr.markForCheck();
  }

  isSelected(id: number): boolean {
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
        this.showToast(`Đã cập nhật ${ids.length} danh mục`, 'success');
        this.loadCategories();
      },
      error: (err: HttpErrorResponse) => {
        this.loadingBulk = false;
        this.showToast(this.parseError(err, 'Lỗi cập nhật hàng loạt'), 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // MODAL THÊM / SỬA
  // ══════════════════════════════════════════════════════════════
  openAdd() {
    this.isEdit = false;
    this.editId = null;
    this.form = {
      tenDanhMuc: '',
      slug: '',
      moTa: '',
      danhMucChaId: null,
      thuTuHienThi: 0,
      trangThai: 'hien_thi',
      icon: '',
      hinhanh: '',
    };
    this.showModal = true;
    this.cdr.markForCheck();
  }

  openEdit(c: any) {
    this.isEdit = true;
    this.editId = c.id;
    this.form = {
      tenDanhMuc: c.tenDanhMuc ?? '',
      slug: c.slug ?? '',
      moTa: c.moTa ?? '',
      danhMucChaId: c.danhMucChaId ?? null,
      thuTuHienThi: c.thuTuHienThi ?? 0,
      trangThai: c.trangThai ?? 'hien_thi',
      icon: c.icon ?? '',
      hinhanh: c.hinhanh ?? '',
    };
    this.showModal = true;
    this.cdr.markForCheck();
  }

  closeModal() {
    this.showModal = false;
    this.cdr.markForCheck();
  }

  onCategoryImageSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      this.showToast('Ảnh vượt quá 5MB', 'error');
      input.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('image', file);

    this.uploadingImage = true;
    this.cdr.markForCheck();

    this.http.post<any>(this.uploadUrl, formData).subscribe({
      next: (res) => {
        this.form.hinhanh = res?.url ?? '';
        this.uploadingImage = false;
        input.value = '';
        this.showToast('Tải ảnh danh mục thành công', 'success');
        this.cdr.markForCheck();
      },
      error: (err: HttpErrorResponse) => {
        this.uploadingImage = false;
        input.value = '';
        this.showToast(this.parseError(err, 'Lỗi khi tải ảnh danh mục'), 'error');
        this.cdr.markForCheck();
      },
    });
  }

  clearCategoryImage() {
    this.form.hinhanh = '';
    this.cdr.markForCheck();
  }

  // Tự sinh slug từ tên
  generateSlug() {
    if (!this.form.tenDanhMuc) return;
    this.form.slug = this.form.tenDanhMuc
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-');
    this.cdr.markForCheck();
  }

  get isFormValid(): boolean {
    return !!this.form.tenDanhMuc && !!this.form.slug;
  }

  submitForm() {
    if (!this.isFormValid) return;
    this.loadingSubmit = true;
    this.cdr.markForCheck();

    const payload = { ...this.form };

    const req$ = this.isEdit
      ? this.http.put(`${this.apiUrl}/${this.editId}`, payload)
      : this.http.post(this.apiUrl, payload);

    req$.subscribe({
      next: () => {
        this.loadingSubmit = false;
        this.showModal = false;
        this.showToast(
          this.isEdit ? 'Cập nhật danh mục thành công' : 'Thêm danh mục thành công',
          'success',
        );
        this.loadCategories();
        this.loadAllCategories();
      },
      error: (err: HttpErrorResponse) => {
        this.loadingSubmit = false;
        this.showToast(this.parseError(err, 'Lỗi khi lưu danh mục'), 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ── Quick toggle status ────────────────────────────────────────
  quickToggleStatus(c: any) {
    const newStatus = c.trangThai === 'hien_thi' ? 'an' : 'hien_thi';
    this.http.patch(`${this.apiUrl}/${c.id}/status`, { trangThai: newStatus }).subscribe({
      next: () => {
        c.trangThai = newStatus;
        this.showToast(
          newStatus === 'hien_thi' ? 'Đã hiển thị danh mục' : 'Đã ẩn danh mục',
          'success',
        );
        this.cdr.markForCheck();
      },
      error: () => this.showToast('Lỗi cập nhật trạng thái', 'error'),
    });
  }

  // ── Quick edit thứ tự ─────────────────────────────────────────
  editingOrderId: number | null = null;
  editingOrderValue: number = 0;

  startEditOrder(c: any) {
    this.editingOrderId = c.id;
    this.editingOrderValue = c.thuTuHienThi ?? 0;
    this.cdr.markForCheck();
  }

  saveOrder(c: any) {
    this.http
      .patch(`${this.apiUrl}/${c.id}/order`, { thuTuHienThi: this.editingOrderValue })
      .subscribe({
        next: () => {
          c.thuTuHienThi = this.editingOrderValue;
          this.editingOrderId = null;
          this.showToast('Đã cập nhật thứ tự', 'success');
          this.cdr.markForCheck();
        },
        error: () => this.showToast('Lỗi cập nhật thứ tự', 'error'),
      });
  }

  cancelEditOrder() {
    this.editingOrderId = null;
    this.cdr.markForCheck();
  }

  // ══════════════════════════════════════════════════════════════
  // CONFIRM XOÁ
  // ══════════════════════════════════════════════════════════════
  confirmDelete(c: any) {
    this.deleteId = c.id;
    this.deleteCategory = c;
    this.showConfirm = true;
    this.cdr.markForCheck();
  }

  cancelDelete() {
    this.deleteId = null;
    this.deleteCategory = null;
    this.showConfirm = false;
    this.cdr.markForCheck();
  }

  doDelete() {
    if (!this.deleteId) return;
    this.http.delete(`${this.apiUrl}/${this.deleteId}`).subscribe({
      next: () => {
        this.showConfirm = false;
        this.deleteId = null;
        this.deleteCategory = null;
        this.showToast('Đã xoá danh mục', 'success');
        this.loadCategories();
        this.loadAllCategories();
      },
      error: (err: HttpErrorResponse) => {
        this.showToast(this.parseError(err, 'Lỗi khi xoá danh mục'), 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // EXPORT CSV
  // ══════════════════════════════════════════════════════════════
  exportCSV() {
    const headers = [
      'ID',
      'Tên danh mục',
      'Slug',
      'Mô tả',
      'Danh mục cha',
      'Thứ tự',
      'Sản phẩm',
      'Trạng thái',
    ];
    const rows = this.categories.map((c) => [
      c.id,
      `"${c.tenDanhMuc ?? ''}"`,
      `"${c.slug ?? ''}"`,
      `"${c.moTa ?? ''}"`,
      `"${c.danhMucCha?.tenDanhMuc ?? ''}"`,
      c.thuTuHienThi ?? 0,
      c.sanPhamCount ?? 0,
      this.getTrangThaiLabel(c.trangThai),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `danh-muc-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ══════════════════════════════════════════════════════════════
  // HELPERS
  // ══════════════════════════════════════════════════════════════
  getTrangThaiClass(tt: string): string {
    if (tt === 'hien_thi') return 'bg-emerald-100 text-emerald-700';
    if (tt === 'an') return 'bg-red-100 text-red-600';
    return 'bg-gray-100 text-gray-500';
  }

  getTrangThaiLabel(tt: string): string {
    const map: Record<string, string> = { hien_thi: 'Hiển thị', an: 'Đã ẩn' };
    return map[tt] ?? tt;
  }

  getParentName(c: any): string {
    return c.danhMucCha?.tenDanhMuc ?? '—';
  }

  // Lọc danh mục cha (không cho chọn chính nó)
  getParentOptions(): any[] {
    return this.allCategories.filter((c) => c.id !== this.editId);
  }

  getImageUrl(path?: string | null): string {
    if (!path) return 'https://placehold.co/56x56/f3f4f6/9ca3af?text=No+Image';

    const trimmed = path.trim();
    if (!trimmed) return 'https://placehold.co/56x56/f3f4f6/9ca3af?text=No+Image';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;

    const normalized = trimmed.replace(/\\/g, '/').replace(/^\/+/, '');

    if (normalized.startsWith('uploads/')) {
      return `http://localhost:3000/${normalized}`;
    }

    if (normalized.startsWith('/')) {
      return `http://localhost:3000/uploads/${normalized}`;
    }

    return `http://localhost:3000/uploads/${normalized}`;
  }

  onImageError(event: Event) {
    const img = event.target as HTMLImageElement | null;
    if (!img) return;
    img.src = 'https://placehold.co/56x56/f3f4f6/9ca3af?text=No+Image';
  }

  showToast(message: string, type: 'success' | 'error' = 'success') {
    if (this.toastTimer) clearTimeout(this.toastTimer);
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
}
