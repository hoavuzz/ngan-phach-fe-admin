import {
  Component, OnInit, OnDestroy,
  ChangeDetectorRef, ChangeDetectionStrategy,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-product',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './product.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Product implements OnInit, OnDestroy {

  private api = 'http://localhost:3000/admin/products';

  products:    any[] = [];
  danhMucs:    any[] = [];
  thuongHieus: any[] = [];

  stats = { total: 0, hienThi: 0, daAn: 0, hetHang: 0 };

  total   = 0;
  trang   = 1;
  gioiHan = 20;

  filter = { tuKhoa: '', danhMucId: '', thuongHieuId: '', trangThai: '', hetHang: '' };

  sortField = '';
  sortDir: 'asc' | 'desc' = 'desc';

  selectedIds: Set<number> = new Set();
  selectAll = false;

  loading             = false;
  loadingSubmit       = false;
  loadingVariants     = false;
  loadingVariantSave  = false;
  loadingBulk         = false;

  toast = { show: false, message: '', type: 'success' as 'success' | 'error' };
  private toastTimer: any;
  private searchTimer: any;

  showModal             = false;
  isEdit                = false;
  editId: number | null = null;
  activeTab: 'info' | 'images' | 'variants' = 'info';

  form = {
    tenSanPham: '', moTaNgan: '', moTaChiTiet: '',
    danhMucId: '', thuong_hieu_id: '',
    nguonGoc: '', chatLieu: '', xuatXu: '', ngheNhan: '',
    giaThamKhao: '', videoDemo: '', trang_thai: 'hien_thi',
  };

  selectedFiles:  File[]   = [];
  imageUrls:      string[] = [];
  imageUrlInput            = '';
  previewUrls:    string[] = [];
  existingImages: any[]    = [];
  removeImageIds: number[] = [];
  mainImageIndex: number   = 0;

  bienThes: {
    tenBienThe: string; maBienThe: string;
    giaBan: number | null; giaKhuyenMai: number | null;
    tonKho: number | null; trongLuong: number | null;
    trangThai: string; attrIds: number[];
  }[] = [];

  showVariantModal      = false;
  currentProduct: any   = null;
  variantList: {
    id: number; tenBienThe: string; maBienThe: string;
    giaBan: number | null; giaKhuyenMai: number | null;
    tonKho: number | null; trongLuong: number | null;
    trangThai: string; sanpham_giatrithuoctinhs?: any[];
  }[] = [];
  variantAttributes: Record<number, number[]> = {};
  showAddVariant = false;

  newVariant = {
    tenBienThe: '', maBienThe: '',
    giaBan: null as number | null, giaKhuyenMai: null as number | null,
    tonKho: null as number | null, trongLuong: null as number | null,
  };
  newVariantAttrIds: number[] = [];

  editingVariantId: number | null = null;
  editVariantForm = {
    tenBienThe: '', maBienThe: '',
    giaBan: null as number | null, giaKhuyenMai: null as number | null,
    tonKho: null as number | null, trangThai: 'hien_thi',
  };

  quickStockProductId: number | null = null;
  quickStockVariantId: number | null = null;
  quickStockValue: number | null     = null;

  showConfirm             = false;
  deleteId: number | null = null;
  showConfirmVariant             = false;
  deleteVariantId: number | null = null;
  showBulkConfirm  = false;
  bulkAction: 'an' | 'hien_thi' | '' = '';

  thuocTinhs:         any[]          = [];
  showManageThuocTinh = false;
  showAddThuocTinh    = false;
  newThuocTinhName    = '';
  addingValueForId: number | null = null;
  newGiaTriValue      = '';
  loadingThuocTinh    = false;

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  clearSelection() {
    this.selectedIds.clear();
    this.selectAll = false;
    this.cdr.markForCheck();
  }

  ngOnInit() {
    Promise.all([
      this.http.get<any>('http://localhost:3000/admin/categories').toPromise(),
      this.http.get<any>('http://localhost:3000/admin/thuonghieu').toPromise(),
    ]).then(([dm, th]) => {
      this.danhMucs    = Array.isArray(dm) ? dm : (dm?.data ?? []);
      this.thuongHieus = Array.isArray(th) ? th : (th?.data ?? []);
      this.cdr.markForCheck();
      this.loadProducts();
    }).catch(() => this.loadProducts());
  }

  ngOnDestroy() {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  // ══════════════════════════════════════════════════════════════
  // LOAD PRODUCTS — ĐÃ SỬA: bỏ return sớm, loading luôn = false
  // ══════════════════════════════════════════════════════════════
  loadProducts() {
    this.loading = true;
    this.selectedIds.clear();
    this.selectAll = false;
    this.cdr.markForCheck();

    const params: any = { trang: this.trang, gioiHan: this.gioiHan, ...this.filter };
    if (this.sortField) { params.sortField = this.sortField; params.sortDir = this.sortDir; }
    Object.keys(params).forEach(k => { if (!params[k]) delete params[k]; });

    this.http.get<any>(this.api, { params }).subscribe({
      next: res => {
        const raw: any[] = res.data ?? res;
        this.products    = raw.map((p: any) => this.normalizeProduct(p));
        this.total       = res.total ?? 0;
        this.stats.total = this.total;

        if (res.stats) {
          this.stats.hienThi = res.stats.hienThi ?? this.stats.hienThi;
          this.stats.daAn    = res.stats.daAn    ?? this.stats.daAn;
          this.stats.hetHang = res.stats.hetHang ?? this.stats.hetHang;
        } else {
          this.stats.hienThi = this.products.filter(p => p.trang_thai === 'hien_thi').length;
          this.stats.daAn    = this.products.filter(p => p.trang_thai === 'an').length;
          this.stats.hetHang = this.products.filter(p => this.getTongTonKho(p) === 0).length;
        }

        this.loading = false; // ← luôn chạy, không return sớm nữa
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.showToast('Lỗi tải danh sách sản phẩm', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  private normalizeProduct(p: any): any {
    const bienThes = p.sanpham_bienthes ?? p.SanPhamBienThes ?? p.bienthes ?? [];
    const hinhanhs = p.sanpham_hinhanhs ?? p.SanPhamHinhAnhs ?? p.hinhanhs ?? [];
    return {
      ...p,
      sanpham_bienthes: bienThes,
      sanpham_hinhanhs: hinhanhs,
      danhmusnhaccu:
        p.danhmusnhaccu ?? p.danhmucnhaccu ?? p.DanhMucNhacCu
        ?? this.danhMucs.find(d => d.id == p.danhMucId) ?? null,
      thuonghieu:
        p.thuonghieu ?? p.ThuongHieu
        ?? this.thuongHieus.find(t => t.id == p.thuong_hieu_id) ?? null,
    };
  }

  onSearchDebounce() {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.onSearch(), 400);
  }

  onSearch()    { this.trang = 1; this.loadProducts(); }
  resetFilter() {
    this.filter = { tuKhoa: '', danhMucId: '', thuongHieuId: '', trangThai: '', hetHang: '' };
    this.sortField = '';
    this.trang = 1;
    this.loadProducts();
  }

  setSort(field: string) {
    if (this.sortField === field) this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    else { this.sortField = field; this.sortDir = 'desc'; }
    this.trang = 1;
    this.loadProducts();
  }

  getSortIcon(field: string): string {
    if (this.sortField !== field) return '↕';
    return this.sortDir === 'asc' ? '↑' : '↓';
  }

  get totalPages() { return Math.ceil(this.total / this.gioiHan) || 1; }

  changePage(p: number) {
    if (p < 1 || p > this.totalPages) return;
    this.trang = p;
    this.loadProducts();
  }

  changeLimit(val: number) { this.gioiHan = val; this.trang = 1; this.loadProducts(); }

  get pages(): number[] {
    const arr: number[] = [];
    const start = Math.max(1, this.trang - 2);
    const end   = Math.min(this.totalPages, this.trang + 2);
    for (let i = start; i <= end; i++) arr.push(i);
    return arr;
  }

  toggleSelectAll() {
    if (this.selectAll) this.products.forEach(p => this.selectedIds.add(p.id));
    else this.selectedIds.clear();
    this.cdr.markForCheck();
  }

  toggleSelect(id: number) {
    if (this.selectedIds.has(id)) this.selectedIds.delete(id);
    else this.selectedIds.add(id);
    this.selectAll = this.selectedIds.size === this.products.length;
    this.cdr.markForCheck();
  }

  isSelected(id: number): boolean { return this.selectedIds.has(id); }
  get selectedCount(): number { return this.selectedIds.size; }

  openBulkConfirm(action: 'an' | 'hien_thi') {
    if (!this.selectedIds.size) return;
    this.bulkAction = action;
    this.showBulkConfirm = true;
    this.cdr.markForCheck();
  }

  cancelBulkConfirm() { this.showBulkConfirm = false; this.bulkAction = ''; this.cdr.markForCheck(); }

  doBulkAction() {
    if (!this.bulkAction || !this.selectedIds.size) return;
    this.loadingBulk = true;
    this.cdr.markForCheck();
    const ids = Array.from(this.selectedIds);
    this.http.post(`${this.api}/bulk-status`, { ids, trangThai: this.bulkAction }).subscribe({
      next: () => {
        this.loadingBulk = false;
        this.showBulkConfirm = false;
        this.bulkAction = '';
        this.showToast(`Đã cập nhật ${ids.length} sản phẩm`, 'success');
        this.loadProducts();
      },
      error: () => {
        this.loadingBulk = false;
        this.showToast('Lỗi khi cập nhật hàng loạt', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  openAdd() {
    this.isEdit = false; this.editId = null;
    this.activeTab = 'info';
    this.resetForm();
    this.showModal = true;
    if (!this.thuocTinhs.length) this.loadThuocTinhs();
    this.cdr.markForCheck();
  }

  openEdit(p: any) {
    this.isEdit = true; this.editId = p.id;
    this.activeTab = 'info';
    this.selectedFiles = []; this.previewUrls = [];
    this.removeImageIds = []; this.imageUrls = []; this.imageUrlInput = '';
    this.existingImages = [...(p.sanpham_hinhanhs ?? [])];
    this.mainImageIndex = this.existingImages.findIndex(i => i.anhChinh);
    if (this.mainImageIndex < 0) this.mainImageIndex = 0;
    this.bienThes = [];
    this.form = {
      tenSanPham:     p.tenSanPham     ?? '',
      moTaNgan:       p.moTaNgan       ?? '',
      moTaChiTiet:    p.moTaChiTiet    ?? '',
      danhMucId:      p.danhMucId      ?? '',
      thuong_hieu_id: p.thuong_hieu_id ?? '',
      nguonGoc:       p.nguonGoc       ?? '',
      chatLieu:       p.chatLieu       ?? '',
      xuatXu:         p.xuatXu         ?? '',
      ngheNhan:       p.ngheNhan       ?? '',
      giaThamKhao:    p.giaThamKhao    ?? '',
      videoDemo:      p.videoDemo      ?? '',
      trang_thai:     p.trang_thai     ?? 'hien_thi',
    };
    this.showModal = true;
    this.cdr.markForCheck();
  }

  closeModal() { this.showModal = false; this.cdr.markForCheck(); }

  private resetForm() {
    this.selectedFiles = []; this.previewUrls = [];
    this.existingImages = []; this.removeImageIds = [];
    this.bienThes = []; this.imageUrls = []; this.imageUrlInput = '';
    this.form = {
      tenSanPham: '', moTaNgan: '', moTaChiTiet: '',
      danhMucId: '', thuong_hieu_id: '',
      nguonGoc: '', chatLieu: '', xuatXu: '', ngheNhan: '',
      giaThamKhao: '', videoDemo: '', trang_thai: 'hien_thi',
    };
  }

  get isFormValid(): boolean {
    return !!this.form.tenSanPham && !!this.form.moTaChiTiet && !!this.form.danhMucId;
  }

  addBienThe() {
    this.bienThes.push({
      tenBienThe: '', maBienThe: '',
      giaBan: null, giaKhuyenMai: null,
      tonKho: null, trongLuong: null,
      trangThai: 'hien_thi', attrIds: [],
    });
    this.cdr.markForCheck();
  }

  removeBienThe(index: number) { this.bienThes.splice(index, 1); this.cdr.markForCheck(); }

  toggleQuickBienTheAttr(bt: any, giaTriId: number) {
    const idx = bt.attrIds.indexOf(giaTriId);
    if (idx >= 0) bt.attrIds.splice(idx, 1);
    else bt.attrIds.push(giaTriId);
    this.cdr.markForCheck();
  }

  onFilesSelected(event: any) {
    const files: FileList = event.target.files;
    if (!files) return;
    Array.from(files).forEach((file: File) => {
      if (file.size > 5 * 1024 * 1024) { this.showToast(`${file.name} vượt quá 5MB`, 'error'); return; }
      this.selectedFiles.push(file);
      const reader = new FileReader();
      reader.onload = (e: any) => { this.previewUrls.push(e.target.result); this.cdr.markForCheck(); };
      reader.readAsDataURL(file);
    });
    event.target.value = '';
  }

  removeNewImage(index: number) {
    this.selectedFiles.splice(index, 1);
    this.previewUrls.splice(index, 1);
    this.cdr.markForCheck();
  }

  removeExistingImage(img: any) {
    this.removeImageIds.push(img.id);
    this.existingImages = this.existingImages.filter(i => i.id !== img.id);
    this.cdr.markForCheck();
  }

  // ── Thêm ảnh qua URL ─────────────────────────────────────────
  addImageByUrl() {
    const url = this.imageUrlInput.trim();
    if (!url) return;
    if (!url.startsWith('http')) {
      this.showToast('URL không hợp lệ, phải bắt đầu bằng http/https', 'error');
      return;
    }
    this.imageUrls.push(url);
    this.previewUrls.push(url);
    this.imageUrlInput = '';
    this.cdr.markForCheck();
  }

  removeImageUrl(index: number) {
    this.imageUrls.splice(index, 1);
    this.previewUrls.splice(this.selectedFiles.length + index, 1);
    this.cdr.markForCheck();
  }

  setMainImage(img: any) {
    this.http.put(`${this.api}/image/${img.id}/main`, { sanPhamId: this.editId }).subscribe({
      next: () => {
        this.existingImages.forEach(i => i.anhChinh = false);
        img.anhChinh = true;
        this.showToast('Đã đặt ảnh chính', 'success');
        this.cdr.markForCheck();
      },
      error: () => this.showToast('Lỗi đặt ảnh chính', 'error'),
    });
  }

  submitForm() {
    if (!this.isFormValid) return;
    this.loadingSubmit = true;
    this.cdr.markForCheck();

    const fd = new FormData();
    Object.entries(this.form).forEach(([k, v]) => fd.append(k, v as string));
    this.selectedFiles.forEach(f => fd.append('hinhanh', f));
    if (this.removeImageIds.length) fd.append('removeImageIds', JSON.stringify(this.removeImageIds));
    if (this.imageUrls.length > 0) fd.append('imageUrls', JSON.stringify(this.imageUrls));

    const req$ = this.isEdit
      ? this.http.put(`${this.api}/${this.editId}`, fd)
      : this.http.post(this.api, fd);

    req$.subscribe({
      next: (res: any) => {
        if (!this.isEdit && this.bienThes.length > 0 && res?.id) {
          this.createBienThesAfterProduct(res.id);
        } else {
          this.loadingSubmit = false;
          this.showModal     = false;
          this.showToast(this.isEdit ? 'Cập nhật sản phẩm thành công' : 'Thêm sản phẩm thành công', 'success');
          this.loadProducts();
        }
      },
      error: err => {
        this.loadingSubmit = false;
        this.showToast(err?.error?.message ?? 'Lỗi khi lưu sản phẩm', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  private createBienThesAfterProduct(productId: number) {
    const valid = this.bienThes.filter(bt => bt.tenBienThe && bt.giaBan);
    if (!valid.length) {
      this.loadingSubmit = false; this.showModal = false;
      this.showToast('Thêm sản phẩm thành công', 'success');
      this.loadProducts(); return;
    }
    const calls = valid.map(bt =>
      new Promise<void>((resolve) => {
        this.http.post<any>(`${this.api}/${productId}/bien-the`, {
          tenBienThe: bt.tenBienThe, maBienThe: bt.maBienThe || undefined,
          giaBan: bt.giaBan, giaKhuyenMai: bt.giaKhuyenMai || undefined,
          tonKho: bt.tonKho ?? 0, trongLuong: bt.trongLuong || undefined,
          trangThai: bt.trangThai,
        }).subscribe({
          next: (res) => {
            if (bt.attrIds.length > 0 && res?.id) {
              this.http.post(`${this.api}/bien-the/${res.id}/thuoc-tinh`,
                { giaTriIds: bt.attrIds }).subscribe({ complete: () => resolve() });
            } else resolve();
          },
          error: (e) => { console.warn('Lỗi tạo biến thể:', e); resolve(); },
        });
      })
    );
    Promise.all(calls).then(() => {
      this.loadingSubmit = false; this.showModal = false;
      this.showToast(`Thêm sản phẩm và ${valid.length} biến thể thành công`, 'success');
      this.loadProducts();
    });
  }

  loadThuocTinhs() {
    this.http.get<any[]>(`${this.api}/thuoc-tinh`).subscribe({
      next: res => { this.thuocTinhs = res ?? []; this.cdr.markForCheck(); },
      error: () => {},
    });
  }

  addThuocTinh() {
    if (!this.newThuocTinhName.trim()) return;
    this.loadingThuocTinh = true; this.cdr.markForCheck();
    this.http.post<any>(`${this.api}/thuoc-tinh`, { tenHienThi: this.newThuocTinhName.trim() }).subscribe({
      next: res => {
        this.thuocTinhs.push({ ...res, sanpham_giatrithuoctinhs: [] });
        this.newThuocTinhName = ''; this.showAddThuocTinh = false; this.loadingThuocTinh = false;
        this.showToast('Thêm thuộc tính thành công', 'success'); this.cdr.markForCheck();
      },
      error: () => { this.loadingThuocTinh = false; this.showToast('Lỗi thêm thuộc tính', 'error'); this.cdr.markForCheck(); }
    });
  }

  addGiaTriThuocTinh(thuocTinh: any) {
    if (!this.newGiaTriValue.trim()) return;
    this.http.post<any>(`${this.api}/thuoc-tinh/${thuocTinh.id}/gia-tri`, {
      giaTri: this.newGiaTriValue.trim(), giaTriHienThi: this.newGiaTriValue.trim()
    }).subscribe({
      next: res => {
        if (!thuocTinh.sanpham_giatrithuoctinhs) thuocTinh.sanpham_giatrithuoctinhs = [];
        thuocTinh.sanpham_giatrithuoctinhs.push(res);
        this.newGiaTriValue = ''; this.addingValueForId = null;
        this.showToast('Thêm giá trị thành công', 'success'); this.cdr.markForCheck();
      },
      error: () => this.showToast('Lỗi thêm giá trị', 'error')
    });
  }

  deleteGiaTriThuocTinh(thuocTinh: any, giaTriId: number) {
    this.http.delete(`${this.api}/thuoc-tinh/gia-tri/${giaTriId}`).subscribe({
      next: () => {
        thuocTinh.sanpham_giatrithuoctinhs =
          thuocTinh.sanpham_giatrithuoctinhs.filter((g: any) => g.id !== giaTriId);
        this.showToast('Đã xoá giá trị', 'success'); this.cdr.markForCheck();
      },
      error: () => this.showToast('Lỗi xoá giá trị', 'error')
    });
  }

  initVariantAttributes(variants: any[]) {
    this.variantAttributes = {};
    variants.forEach(bt => {
      const ids = (bt.sanpham_giatrithuoctinhs ?? bt.SanPhamGiaTriThuocTinhs ?? []).map((g: any) => g.id);
      this.variantAttributes[bt.id] = ids;
    });
  }

  toggleAttribute(bienTheId: number, giaTriId: number) {
    const current = this.variantAttributes[bienTheId] ?? [];
    const idx = current.indexOf(giaTriId);
    if (idx >= 0) current.splice(idx, 1); else current.push(giaTriId);
    this.variantAttributes[bienTheId] = [...current];
    this.cdr.markForCheck();
  }

  isAttributeSelected(bienTheId: number, giaTriId: number): boolean {
    return (this.variantAttributes[bienTheId] ?? []).includes(giaTriId);
  }

  saveVariantAttributes(bienTheId: number) {
    const giaTriIds = this.variantAttributes[bienTheId] ?? [];
    this.http.post(`${this.api}/bien-the/${bienTheId}/thuoc-tinh`, { giaTriIds }).subscribe({
      next: () => this.showToast('Đã lưu thuộc tính', 'success'),
      error: () => this.showToast('Lỗi lưu thuộc tính', 'error'),
    });
  }

  toggleNewVariantAttr(giaTriId: number) {
    const idx = this.newVariantAttrIds.indexOf(giaTriId);
    if (idx >= 0) this.newVariantAttrIds.splice(idx, 1); else this.newVariantAttrIds.push(giaTriId);
    this.cdr.markForCheck();
  }

  quickToggleStatus(p: any) {
    const newStatus = p.trang_thai === 'hien_thi' ? 'an' : 'hien_thi';
    this.http.patch(`${this.api}/${p.id}/status`, { trangThai: newStatus }).subscribe({
      next: () => {
        p.trang_thai = newStatus;
        this.showToast(newStatus === 'hien_thi' ? 'Đã hiển thị sản phẩm' : 'Đã ẩn sản phẩm', 'success');
        this.cdr.markForCheck();
      },
      error: () => this.showToast('Lỗi cập nhật trạng thái', 'error'),
    });
  }

  openQuickStock(p: any) {
    const variants: any[] = p.sanpham_bienthes ?? [];
    if (!variants.length) { this.showToast('Sản phẩm chưa có biến thể. Mở quản lý biến thể để thêm.', 'error'); return; }
    if (variants.length === 1) {
      this.quickStockProductId = p.id;
      this.quickStockVariantId = variants[0].id;
      this.quickStockValue     = variants[0].tonKho ?? 0;
    } else { this.openVariants(p); }
    this.cdr.markForCheck();
  }

  saveQuickStock() {
    if (!this.quickStockVariantId || this.quickStockValue === null) return;
    this.http.patch(`${this.api}/bien-the/${this.quickStockVariantId}/stock`, { tonKho: this.quickStockValue }).subscribe({
      next: () => {
        const p = this.products.find(x => x.id === this.quickStockProductId);
        if (p) { const bt = p.sanpham_bienthes.find((b: any) => b.id === this.quickStockVariantId); if (bt) bt.tonKho = this.quickStockValue; }
        this.quickStockProductId = null; this.quickStockVariantId = null; this.quickStockValue = null;
        this.showToast('Đã cập nhật tồn kho', 'success'); this.cdr.markForCheck();
      },
      error: () => this.showToast('Lỗi cập nhật tồn kho', 'error'),
    });
  }

  cancelQuickStock() {
    this.quickStockProductId = null; this.quickStockVariantId = null; this.quickStockValue = null;
    this.cdr.markForCheck();
  }

  openVariants(p: any) {
    this.currentProduct = p; this.variantList = [];
    this.showAddVariant = false; this.editingVariantId = null;
    this.resetNewVariant(); this.showVariantModal = true;
    this.loadVariants(p.id);
    if (!this.thuocTinhs.length) this.loadThuocTinhs();
    this.cdr.markForCheck();
  }

  closeVariantModal() {
    this.showVariantModal = false; this.currentProduct = null; this.thuocTinhs = [];
    this.cdr.markForCheck();
  }

  loadVariants(productId: number) {
    this.loadingVariants = true; this.cdr.markForCheck();
    this.http.get<any>(`${this.api}/${productId}`).subscribe({
      next: res => {
        this.variantList = res.sanpham_bienthes ?? res.SanPhamBienThes ?? [];
        this.initVariantAttributes(this.variantList);
        this.loadingVariants = false; this.cdr.markForCheck();
      },
      error: () => { this.loadingVariants = false; this.showToast('Lỗi tải biến thể', 'error'); this.cdr.markForCheck(); },
    });
  }

  toggleAddVariant() {
    this.showAddVariant = !this.showAddVariant;
    if (this.showAddVariant) this.resetNewVariant();
    this.cdr.markForCheck();
  }

  resetNewVariant() {
    this.newVariant = { tenBienThe: '', maBienThe: '', giaBan: null, giaKhuyenMai: null, tonKho: null, trongLuong: null };
    this.newVariantAttrIds = [];
  }

  submitNewVariant() {
    if (!this.newVariant.tenBienThe || !this.newVariant.giaBan) { this.showToast('Vui lòng nhập tên và giá bán', 'error'); return; }
    this.loadingVariantSave = true; this.cdr.markForCheck();
    this.http.post<any>(`${this.api}/${this.currentProduct.id}/bien-the`, {
      ...this.newVariant,
      maBienThe: this.newVariant.maBienThe || undefined,
      giaKhuyenMai: this.newVariant.giaKhuyenMai || undefined,
      tonKho: this.newVariant.tonKho ?? 0,
      trongLuong: this.newVariant.trongLuong || undefined,
      trangThai: 'hien_thi',
    }).subscribe({
      next: (res: any) => {
        if (this.newVariantAttrIds.length > 0 && res?.id) {
          this.http.post(`${this.api}/bien-the/${res.id}/thuoc-tinh`, { giaTriIds: this.newVariantAttrIds }).subscribe();
        }
        this.loadingVariantSave = false; this.showAddVariant = false;
        this.showToast('Thêm biến thể thành công', 'success');
        this.loadVariants(this.currentProduct.id);
      },
      error: () => { this.loadingVariantSave = false; this.showToast('Lỗi khi thêm biến thể', 'error'); this.cdr.markForCheck(); },
    });
  }

  startEditVariant(bt: any) {
    this.editingVariantId = bt.id;
    this.editVariantForm = {
      tenBienThe: bt.tenBienThe ?? '', maBienThe: bt.maBienThe ?? '',
      giaBan: bt.giaBan ?? null, giaKhuyenMai: bt.giaKhuyenMai ?? null,
      tonKho: bt.tonKho ?? null, trangThai: bt.trangThai ?? 'hien_thi',
    };
    this.cdr.markForCheck();
  }

  cancelEditVariant() { this.editingVariantId = null; this.cdr.markForCheck(); }

  saveEditVariant(bienTheId: number) {
    if (!this.editVariantForm.tenBienThe || !this.editVariantForm.giaBan) { this.showToast('Vui lòng nhập tên và giá bán', 'error'); return; }
    this.loadingVariantSave = true; this.cdr.markForCheck();
    this.http.put(`${this.api}/bien-the/${bienTheId}`, this.editVariantForm).subscribe({
      next: () => {
        this.loadingVariantSave = false; this.editingVariantId = null;
        this.showToast('Cập nhật biến thể thành công', 'success');
        this.loadVariants(this.currentProduct.id);
      },
      error: () => { this.loadingVariantSave = false; this.showToast('Lỗi khi cập nhật biến thể', 'error'); this.cdr.markForCheck(); },
    });
  }

  confirmDeleteVariant(id: number) { this.deleteVariantId = id; this.showConfirmVariant = true; this.cdr.markForCheck(); }
  cancelDeleteVariant() { this.deleteVariantId = null; this.showConfirmVariant = false; this.cdr.markForCheck(); }

  doDeleteVariant() {
    if (!this.deleteVariantId) return;
    this.http.delete(`${this.api}/bien-the/${this.deleteVariantId}`).subscribe({
      next: () => { this.showConfirmVariant = false; this.showToast('Đã xoá biến thể', 'success'); this.loadVariants(this.currentProduct.id); },
      error: () => { this.showToast('Lỗi khi xoá biến thể', 'error'); this.cdr.markForCheck(); },
    });
  }

  confirmDelete(id: number) { this.deleteId = id; this.showConfirm = true; this.cdr.markForCheck(); }
  cancelDelete()             { this.deleteId = null; this.showConfirm = false; this.cdr.markForCheck(); }

  doDelete() {
    if (!this.deleteId) return;
    this.http.delete(`${this.api}/${this.deleteId}`).subscribe({
      next: () => { this.showConfirm = false; this.deleteId = null; this.showToast('Đã ẩn sản phẩm', 'success'); this.loadProducts(); },
      error: () => this.showToast('Lỗi khi ẩn sản phẩm', 'error'),
    });
  }

  exportCSV() {
    const headers = ['ID', 'Tên sản phẩm', 'Danh mục', 'Thương hiệu', 'Giá từ', 'Tồn kho', 'Biến thể', 'Trạng thái'];
    const rows = this.products.map(p => [
      p.id, `"${p.tenSanPham ?? ''}"`,
      `"${p.danhmusnhaccu?.tenDanhMuc ?? ''}"`,
      `"${p.thuonghieu?.ten_thuong_hieu ?? ''}"`,
      this.getGiaMin(p), this.getTongTonKho(p),
      (p.sanpham_bienthes?.length ?? 0), this.getTrangThaiLabel(p.trang_thai),
    ]);
    const csv  = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `san-pham-${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }

  getAnhChinh(p: any): string {
    const hinhanhs = p.sanpham_hinhanhs ?? [];
    const anhChinh = hinhanhs.find((a: any) => a.anhChinh) ?? hinhanhs[0];
    const anh = anhChinh?.duongDan;
    if (!anh) return 'https://placehold.co/56x56/f3f4f6/9ca3af?text=No+Image';
    return anh.startsWith('http') ? anh : `http://localhost:3000/uploads/${anh}`;
  }

  onImageError(e: any) { e.target.src = 'https://placehold.co/56x56/f3f4f6/9ca3af?text=No+Image'; }

  getImageUrl(duongDan: string): string {
    if (!duongDan) return 'assets/no-image.png';
    return duongDan.startsWith('http') ? duongDan : `http://localhost:3000/uploads/${duongDan}`;
  }

  getGiaMin(p: any): number {
    const bts: any[] = p.sanpham_bienthes ?? [];
    if (bts.length) { const prices = bts.map(b => b.giaKhuyenMai || b.giaBan || 0).filter(v => v > 0); if (prices.length) return Math.min(...prices); }
    return p.giaThamKhao ?? 0;
  }

  getGiaGoc(p: any): number {
    const bts: any[] = p.sanpham_bienthes ?? [];
    if (!bts.length) return 0;
    const prices = bts.map(b => b.giaBan || 0).filter(v => v > 0);
    return prices.length ? Math.min(...prices) : 0;
  }

  hasSale(p: any): boolean {
    return (p.sanpham_bienthes ?? []).some((b: any) => b.giaKhuyenMai && b.giaKhuyenMai < b.giaBan);
  }

  getTongTonKho(p: any): number {
    return (p.sanpham_bienthes ?? []).reduce((s: number, b: any) => s + (b.tonKho ?? 0), 0);
  }

  getMinGiaFromList(list: any[]): number {
    if (!list.length) return 0;
    const prices = list.map(b => b.giaKhuyenMai || b.giaBan || 0).filter(v => v > 0);
    return prices.length ? Math.min(...prices) : 0;
  }

  getTongTonKhoFromList(list: any[]): number {
    return list.reduce((s, b) => s + (b.tonKho ?? 0), 0);
  }

  formatCurrency(v: number | null | undefined): string {
    if (!v) return '—';
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(v);
  }

  formatNumber(v: number): string { return new Intl.NumberFormat('vi-VN').format(v); }

  getTrangThaiClass(tt: string): string {
    if (tt === 'hien_thi') return 'bg-emerald-100 text-emerald-700';
    if (tt === 'an')       return 'bg-red-100 text-red-600';
    return 'bg-gray-100 text-gray-500';
  }

  getTrangThaiLabel(tt: string): string {
    const map: Record<string, string> = { hien_thi: 'Hiển thị', an: 'Đã ẩn', ngung_ban: 'Ngừng bán' };
    return map[tt] ?? tt;
  }

  getTonKhoClass(val: number): string {
    if (val === 0) return 'text-red-600 font-bold';
    if (val <= 5)  return 'text-amber-500 font-semibold';
    if (val <= 20) return 'text-blue-600';
    return 'text-emerald-700';
  }

  showToast(message: string, type: 'success' | 'error' = 'success') {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toast = { show: true, message, type };
    this.cdr.markForCheck();
    this.toastTimer = setTimeout(() => { this.toast.show = false; this.cdr.markForCheck(); }, 3500);
  }

  trackById(_: number, item: any) { return item.id; }
}