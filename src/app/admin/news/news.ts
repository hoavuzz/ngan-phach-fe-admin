import {
  Component, OnInit, OnDestroy,
  ChangeDetectorRef, ChangeDetectionStrategy,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, forkJoin } from 'rxjs';
import { debounceTime, takeUntil } from 'rxjs/operators';

interface TinTuc {
  id: number;
  tieuDe: string;
  slug: string;
  hinhAnh: string;
  noiDung: string;
  danhMucId: number | null;
  luotXem: number;
  ngayDang: string;
  ngayTao: string;
  ngayCapNhat: string;
  trang_thai: 'hien_thi' | 'an';
  danhmuc_tintuc?: { id: number; tenDanhMuc: string };
}

interface DanhMuc {
  id: number;
  tenDanhMuc: string;
  slug: string;
  trang_thai: string;
}

interface PaginatedResponse {
  total: number;
  trang: number;
  gioiHan: number;
  data: TinTuc[];
}

@Component({
  selector: 'app-news',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './news.html',
  styleUrl: './news.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class News implements OnInit, OnDestroy {
  private api = 'http://localhost:3000/admin/tintuc';
  private catApi = 'http://localhost:3000/admin/tintuc/danhmuc';
  private readonly mediaBaseUrl = 'http://localhost:3000';
  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<void>();

  loading = false;
  saving = false;
  loadingCats = false;

  danhSach: TinTuc[] = [];
  danhMucs: DanhMuc[] = [];
  totalItems = 0;

  stats = { total: 0, hienThi: 0, da_an: 0, tongLuotXem: 0 };

  tuKhoa = '';
  danhMucId = '';
  trangThai = '';
  sortBy = 'ngayDang';

  trang = 1;
  gioiHan = 10;

  selectedIds = new Set<number>();
  checkAll = false;

  showModal = false;
  modalMode: 'them' | 'sua' = 'them';
  editId: number | null = null;

  form = {
    tieuDe: '',
    slug: '',
    noiDung: '',
    hinhAnh: '',
    danhMucId: null as number | null,
    trang_thai: 'hien_thi' as 'hien_thi' | 'an',
  };
  formErrors: Record<string, string> = {};

  showConfirm = false;
  confirmId: number | null = null;
  confirmBulk = false;

  toastMsg = '';
  toastVisible = false;
  toastType: 'success' | 'error' = 'success';
  private toastTimer: any;

  showPreview = false;
  previewItem: TinTuc | null = null;

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit() {
    this.searchSubject.pipe(debounceTime(350), takeUntil(this.destroy$))
      .subscribe(() => {
        this.trang = 1;
        this.load();
      });
    this.loadAll();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadAll() {
    this.loadingCats = true;
    forkJoin({
      news: this.http.get<PaginatedResponse>(this.api, { params: this.buildParams() }),
      categories: this.http.get<DanhMuc[]>(this.catApi),
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ news, categories }) => {
          this.danhSach = news.data ?? [];
          this.totalItems = news.total ?? 0;
          if ((news as any).stats) this.stats = (news as any).stats;
          this.danhMucs = categories ?? [];
          this.loadingCats = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.loadingCats = false;
          this.cdr.markForCheck();
        },
      });
  }

  load() {
    this.loading = true;
    this.cdr.markForCheck();
    this.http.get<PaginatedResponse>(this.api, { params: this.buildParams() })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          this.danhSach = res.data ?? [];
          this.totalItems = res.total ?? 0;
          if ((res as any).stats) this.stats = (res as any).stats;
          this.loading = false;
          this.syncCheckAll();
          this.cdr.markForCheck();
        },
        error: () => {
          this.loading = false;
          this.cdr.markForCheck();
        },
      });
  }

  private buildParams(): Record<string, string> {
    const p: Record<string, string> = {
      trang: String(this.trang),
      gioiHan: String(this.gioiHan),
    };
    if (this.tuKhoa) p['tuKhoa'] = this.tuKhoa;
    if (this.danhMucId) p['danhMucId'] = this.danhMucId;
    if (this.trangThai) p['trangThai'] = this.trangThai;
    return p;
  }

  onSearch() { this.searchSubject.next(); }
  onFilter() { this.trang = 1; this.load(); }

  clearFilters() {
    this.tuKhoa = '';
    this.danhMucId = '';
    this.trangThai = '';
    this.sortBy = 'ngayDang';
    this.trang = 1;
    this.load();
  }

  get hasActiveFilter() {
    return !!(this.tuKhoa || this.danhMucId || this.trangThai);
  }

  get totalPages() {
    return Math.ceil(this.totalItems / this.gioiHan) || 1;
  }

  get pages(): number[] {
    const arr: number[] = [];
    const start = Math.max(1, this.trang - 2);
    const end = Math.min(this.totalPages, start + 4);
    for (let i = start; i <= end; i++) arr.push(i);
    return arr;
  }

  goPage(p: number) {
    if (p < 1 || p > this.totalPages) return;
    this.trang = p;
    this.load();
  }

  toggleRow(id: number, checked: boolean) {
    if (checked) this.selectedIds.add(id);
    else this.selectedIds.delete(id);
    this.syncCheckAll();
    this.cdr.markForCheck();
  }

  toggleAllRows(checked: boolean) {
    this.danhSach.forEach(n => {
      if (checked) this.selectedIds.add(n.id);
      else this.selectedIds.delete(n.id);
    });
    this.syncCheckAll();
    this.cdr.markForCheck();
  }

  private syncCheckAll() {
    this.checkAll = this.danhSach.length > 0 && this.danhSach.every(n => this.selectedIds.has(n.id));
  }

  isSelected(id: number) {
    return this.selectedIds.has(id);
  }

  openThem() {
    this.modalMode = 'them';
    this.editId = null;
    this.formErrors = {};
    this.form = { tieuDe: '', slug: '', noiDung: '', hinhAnh: '', danhMucId: null, trang_thai: 'hien_thi' };
    this.showModal = true;
  }

  openSua(item: TinTuc) {
    this.modalMode = 'sua';
    this.editId = item.id;
    this.formErrors = {};
    this.form = {
      tieuDe: item.tieuDe,
      slug: item.slug ?? '',
      noiDung: item.noiDung,
      hinhAnh: item.hinhAnh ?? '',
      danhMucId: item.danhMucId,
      trang_thai: item.trang_thai,
    };
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
    this.editId = null;
  }

  onTieuDeChange() {
    if (this.modalMode === 'them') {
      this.form.slug = this.toSlug(this.form.tieuDe);
    }
  }

  private toSlug(s: string): string {
    return s.toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9 -]/g, '')
      .trim().replace(/\s+/g, '-');
  }

  private validateForm(): boolean {
    this.formErrors = {};
    if (!this.form.tieuDe.trim()) this.formErrors['tieuDe'] = 'Tiêu đề không được để trống';
    if (!this.form.noiDung.trim()) this.formErrors['noiDung'] = 'Nội dung không được để trống';
    return Object.keys(this.formErrors).length === 0;
  }

  save() {
    if (!this.validateForm()) {
      this.cdr.markForCheck();
      return;
    }
    this.saving = true;
    this.cdr.markForCheck();

    const payload = { ...this.form };

    const req$ = this.modalMode === 'them'
      ? this.http.post(this.api, payload)
      : this.http.put(`${this.api}/${this.editId}`, payload);

    req$.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.saving = false;
        this.closeModal();
        this.load();
        this.toast(this.modalMode === 'them' ? 'Thêm bài viết thành công!' : 'Cập nhật thành công!');
      },
      error: (err) => {
        this.saving = false;
        this.toast(err?.error?.message ?? 'Lỗi máy chủ, vui lòng thử lại!', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  toggleStatus(item: TinTuc) {
    const newStatus = item.trang_thai === 'hien_thi' ? 'an' : 'hien_thi';
    this.http.put(`${this.api}/${item.id}`, { trang_thai: newStatus })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.load();
          this.toast(newStatus === 'hien_thi' ? 'Đã hiển thị bài viết' : 'Đã ẩn bài viết');
        },
        error: () => this.toast('Cập nhật thất bại!', 'error'),
      });
  }

  askDelete(id: number) {
    this.confirmId = id;
    this.confirmBulk = false;
    this.showConfirm = true;
  }

  askBulkHide() {
    this.confirmBulk = true;
    this.confirmId = null;
    this.showConfirm = true;
  }

  closeConfirm() {
    this.showConfirm = false;
    this.confirmId = null;
    this.confirmBulk = false;
  }

  confirmAction() {
    if (this.confirmBulk) {
      const ids = [...this.selectedIds];
      const reqs = ids.map(id => this.http.delete(`${this.api}/${id}`));
      forkJoin(reqs).pipe(takeUntil(this.destroy$)).subscribe({
        next: () => {
          this.selectedIds.clear();
          this.closeConfirm();
          this.load();
          this.toast(`Đã ẩn ${ids.length} bài viết`);
        },
        error: () => this.toast('Có lỗi xảy ra!', 'error'),
      });
    } else if (this.confirmId) {
      this.http.delete(`${this.api}/${this.confirmId}`)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            this.closeConfirm();
            this.load();
            this.toast('Đã ẩn bài viết');
          },
          error: () => this.toast('Xóa thất bại!', 'error'),
        });
    }
  }

  openPreview(item: TinTuc) {
    this.previewItem = item;
    this.showPreview = true;
  }

  closePreview() {
    this.showPreview = false;
    this.previewItem = null;
  }

  getCatName(id: number | null, item?: TinTuc): string {
    if (!id) return '—';
    if (item?.danhmuc_tintuc) return item.danhmuc_tintuc.tenDanhMuc;
    return this.danhMucs.find(c => c.id === id)?.tenDanhMuc ?? '—';
  }

  fmtDate(d: string): string {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('vi-VN');
  }

  fmtNum(n: number): string {
    if (!n) return '0';
    return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
  }

  viewBarWidth(luotXem: number): number {
    const max = Math.max(...this.danhSach.map(x => x.luotXem), 1);
    return Math.round((luotXem / max) * 100);
  }

  getEndItem(): number {
    return Math.min(this.trang * this.gioiHan, this.totalItems);
  }

  getImgUrl(url?: string | null): string {
    if (!url) return '';
    if (/^https?:\/\//i.test(url)) return url;
    const normalized = url.startsWith('/') ? url : `/${url}`;
    return `${this.mediaBaseUrl}${normalized}`;
  }

  private toast(msg: string, type: 'success' | 'error' = 'success') {
    clearTimeout(this.toastTimer);
    this.toastMsg = msg;
    this.toastType = type;
    this.toastVisible = true;
    this.cdr.markForCheck();
    this.toastTimer = setTimeout(() => {
      this.toastVisible = false;
      this.cdr.markForCheck();
    }, 2800);
  }

  trackById(_: number, item: TinTuc) {
    return item.id;
  }
}
