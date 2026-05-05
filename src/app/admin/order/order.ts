import {
  Component, OnInit, OnDestroy,
  ChangeDetectorRef, ChangeDetectionStrategy,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-order',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './order.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Order implements OnInit, OnDestroy {

  private api = 'http://localhost:3000/admin/orders';

  // ── Data ──────────────────────────────────────────────────────
  orders:        any[] = [];
  selectedOrder: any   = null;

  // ── Stats ──────────────────────────────────────────────────────
  stats = {
    total:        0,
    choXacNhan:   0,
    dangGiao:     0,
    daGiao:       0,
    daHuy:        0,
    doanhThu:     0,
    choThanhToan: 0,
    daThanhToan:  0,
  };

  // ── Pagination ─────────────────────────────────────────────────
  total   = 0;
  trang   = 1;
  gioiHan = 20;

  // ── Filter ─────────────────────────────────────────────────────
  filter = {
    tuKhoa:             '',
    trangThai:          '',
    trangThaiThanhToan: '',
    phuongThucThanhToan:'',
    tuNgay:             '',
    denNgay:            '',
  };

  // ── Sort ───────────────────────────────────────────────────────
  sortField = 'ngayDatHang';
  sortDir: 'asc' | 'desc' = 'desc';

  // ── Bulk ───────────────────────────────────────────────────────
  selectedIds: Set<number> = new Set();
  selectAll = false;

  // ── Loading ────────────────────────────────────────────────────
  loading       = false;
  loadingDetail = false;
  loadingUpdate = false;
  loadingBulk   = false;
  loadingStats  = false;
  detailRequestId: number | null = null;

  showDetail = false;

  // ── Form cập nhật trong modal ──────────────────────────────────
  newTrangThai:          string = '';
  newTrangThaiThanhToan: string = '';
  newMaGiaoDich:         string = '';
  newGhiChuAdmin:        string = '';

  // ── Confirm thay đổi trạng thái ───────────────────────────────
  showConfirmStatus      = false;
  pendingStatusAction: 'order' | 'payment' | null = null;

  // ── Bulk confirm ───────────────────────────────────────────────
  showBulkConfirm = false;
  bulkAction: string = '';

  // ── Quick inline status (từ bảng, không mở modal) ─────────────
  quickStatusOrderId: number | null = null;
  quickStatusValue: string          = '';

  // ── Toast ──────────────────────────────────────────────────────
  toast = { show: false, message: '', type: 'success' as 'success' | 'error' };
  private toastTimer: any;
  private searchTimer: any;

  // ── Timeline lịch sử trạng thái ───────────────────────────────
  orderTimeline: any[] = [];

  // ══════════════════════════════════════════════════════════════
  // DANH SÁCH TRẠNG THÁI
  // ══════════════════════════════════════════════════════════════
  readonly dsTrangThai = [
    { value: 'cho_xac_nhan',  label: 'Chờ xác nhận',  color: 'bg-yellow-100 text-yellow-700',  dot: 'bg-yellow-400',  icon: '🕐' },
    { value: 'da_xac_nhan',   label: 'Đã xác nhận',   color: 'bg-blue-100 text-blue-700',      dot: 'bg-blue-400',    icon: '✅' },
    { value: 'dang_dong_goi', label: 'Đang đóng gói', color: 'bg-indigo-100 text-indigo-700',  dot: 'bg-indigo-400',  icon: '📦' },
    { value: 'dang_giao',     label: 'Đang giao',     color: 'bg-purple-100 text-purple-700',  dot: 'bg-purple-400',  icon: '🚚' },
    { value: 'da_giao',       label: 'Đã giao',       color: 'bg-emerald-100 text-emerald-700',dot: 'bg-emerald-500', icon: '🎉' },
    { value: 'da_huy',        label: 'Đã huỷ',        color: 'bg-red-100 text-red-600',        dot: 'bg-red-500',     icon: '❌' },
    { value: 'hoan_tra',      label: 'Hoàn trả',      color: 'bg-orange-100 text-orange-700',  dot: 'bg-orange-400',  icon: '↩️' },
  ];

  readonly dsThanhToan = [
    { value: 'chua_thanh_toan', label: 'Chưa thanh toán', color: 'bg-red-100 text-red-600',         icon: '⏳' },
    { value: 'da_thanh_toan',   label: 'Đã thanh toán',   color: 'bg-emerald-100 text-emerald-700', icon: '✅' },
    { value: 'hoan_tien',       label: 'Hoàn tiền',       color: 'bg-orange-100 text-orange-700',   icon: '↩️' },
  ];

  readonly dsPhuongThuc = [
    { value: 'cod',          label: 'COD (Thu khi giao)' },
    { value: 'bank_transfer',label: 'Chuyển khoản' },
    { value: 'momo',         label: 'MoMo' },
    { value: 'vnpay',        label: 'VNPay' },
    { value: 'zalopay',      label: 'ZaloPay' },
  ];

  // Các bước quy trình đơn hàng (theo thứ tự)
  readonly statusFlow = ['cho_xac_nhan','da_xac_nhan','dang_dong_goi','dang_giao','da_giao'];

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
    private router: Router,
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
    this.loadOrders();
    this.loadStats();
    this.route.queryParamMap.subscribe((params) => {
      const idParam = params.get('id');
      if (!idParam) return;

      const id = Number(idParam);
      if (Number.isFinite(id) && id > 0 && this.detailRequestId !== id) {
        this.openDetail(id, false);
      }
    });
  }

  ngOnDestroy() {
    if (this.toastTimer)  clearTimeout(this.toastTimer);
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  // ══════════════════════════════════════════════════════════════
  // LOAD ORDERS
  // ══════════════════════════════════════════════════════════════
  loadOrders() {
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
    Object.keys(params).forEach(k => { if (!params[k]) delete params[k]; });

    this.http.get<any>(this.api, { params }).subscribe({
      next: res => {
        this.orders  = res.data ?? res;
        this.total   = res.total ?? 0;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.showToast('Lỗi tải danh sách đơn hàng', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  loadStats() {
    this.loadingStats = true;
    this.http.get<any>(`${this.api}/thong-ke`).subscribe({
      next: res => {
        console.log('Stats API trả về:', res); // xem field names
        this.stats = {
          total:        res.total        ?? res.tongDon        ?? 0,
          choXacNhan:   res.choXacNhan   ?? res.cho_xac_nhan   ?? 0,
          dangGiao:     res.dangGiao     ?? res.dang_giao       ?? 0,
          daGiao:       res.daGiao       ?? res.da_giao         ?? 0,
          daHuy:        res.daHuy        ?? res.da_huy          ?? 0,
          doanhThu:     res.doanhThu     ?? res.doanh_thu       ?? 0,
          choThanhToan: res.choThanhToan ?? res.cho_thanh_toan  ?? 0,
           daThanhToan:  res.daThanhToan  ?? res.da_thanh_toan   ?? 0,
        };
        this.loadingStats = false;
        this.cdr.markForCheck();
      },
      error: () => { this.loadingStats = false; this.cdr.markForCheck(); },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // FILTER / SORT / PAGINATION
  // ══════════════════════════════════════════════════════════════
  onSearchDebounce() {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.onSearch(), 400);
  }

  onSearch()    { this.trang = 1; this.loadOrders(); }
  resetFilter() {
    this.filter = { tuKhoa: '', trangThai: '', trangThaiThanhToan: '', phuongThucThanhToan: '', tuNgay: '', denNgay: '' };
    this.sortField = 'ngayDatHang'; this.sortDir = 'desc';
    this.trang = 1;
    this.loadOrders();
  }

  // Bộ lọc nhanh theo ngày
  setDateFilter(preset: 'today' | 'week' | 'month') {
    const now   = new Date();
    const today = now.toISOString().slice(0, 10);
    if (preset === 'today') {
      this.filter.tuNgay = today; this.filter.denNgay = today;
    } else if (preset === 'week') {
      const mon = new Date(now); mon.setDate(now.getDate() - now.getDay() + 1);
      this.filter.tuNgay = mon.toISOString().slice(0, 10); this.filter.denNgay = today;
    } else {
      this.filter.tuNgay = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`;
      this.filter.denNgay = today;
    }
    this.onSearch();
  }

  setSort(field: string) {
    if (this.sortField === field) this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    else { this.sortField = field; this.sortDir = 'desc'; }
    this.trang = 1;
    this.loadOrders();
  }

  getSortIcon(field: string): string {
    if (this.sortField !== field) return '↕';
    return this.sortDir === 'asc' ? '↑' : '↓';
  }

  get totalPages() { return Math.ceil(this.total / this.gioiHan) || 1; }
get availableTrangThai() {
  if (!this.selectedOrder) return this.dsTrangThai;
  const current = this.selectedOrder.trangThai;
  const ci = this.statusFlow.indexOf(current);

  return this.dsTrangThai.filter(t => {
    if (t.value === current)     return true;  // giữ lại hiện tại
    if (t.value === 'da_huy')    return !['da_giao', 'hoan_tra'].includes(current);
    if (t.value === 'hoan_tra')  return current === 'da_giao';
    const ti = this.statusFlow.indexOf(t.value);
    return ti > ci; // chỉ cho tiến về phía trước
  });
}

get nextTrangThai() {
  if (!this.selectedOrder) return null;
  const ci = this.statusFlow.indexOf(this.selectedOrder.trangThai);
  if (ci < 0 || ci >= this.statusFlow.length - 1) return null;
  return this.dsTrangThai.find(t => t.value === this.statusFlow[ci + 1]) ?? null;
}
getAvailableTrangThai(order: any) {
  if (!this.selectedOrder) return this.dsTrangThai;
  const current = this.selectedOrder.trangThai;
  const ci = this.statusFlow.indexOf(current);
  const nextVal = ci >= 0 && ci < this.statusFlow.length - 1
    ? this.statusFlow[ci + 1]
    : null;

  return this.dsTrangThai.filter(t => {
    if (t.value === current)    return true;
    if (t.value === nextVal)    return true;
    if (t.value === 'da_huy')   return !['da_giao', 'hoan_tra'].includes(current);
    if (t.value === 'hoan_tra') return current === 'da_giao';
    return false;
  });
}
  changePage(p: number) {
    if (p < 1 || p > this.totalPages) return;
    this.trang = p; this.loadOrders();
  }

  changeLimit(val: number) {
    this.gioiHan = val; this.trang = 1; this.loadOrders();
  }

  get pages(): number[] {
    const arr: number[] = [];
    const s = Math.max(1, this.trang - 2), e = Math.min(this.totalPages, this.trang + 2);
    for (let i = s; i <= e; i++) arr.push(i);
    return arr;
  }

  // ══════════════════════════════════════════════════════════════
  // BULK SELECT
  // ══════════════════════════════════════════════════════════════
  toggleSelectAll() {
    if (this.selectAll) this.orders.forEach(o => this.selectedIds.add(o.id));
    else this.selectedIds.clear();
    this.cdr.markForCheck();
  }

  toggleSelect(id: number) {
    if (this.selectedIds.has(id)) this.selectedIds.delete(id);
    else this.selectedIds.add(id);
    this.selectAll = this.selectedIds.size === this.orders.length;
    this.cdr.markForCheck();
  }

  isSelected(id: number) { return this.selectedIds.has(id); }
  get selectedCount()    { return this.selectedIds.size; }

  openBulkConfirm(action: string) {
    if (!this.selectedIds.size) return;
    this.bulkAction     = action;
    this.showBulkConfirm = true;
    this.cdr.markForCheck();
  }

  cancelBulkConfirm() {
    this.showBulkConfirm = false; this.bulkAction = '';
    this.cdr.markForCheck();
  }

  doBulkAction() {
    if (!this.bulkAction || !this.selectedIds.size) return;
    this.loadingBulk = true;
    this.cdr.markForCheck();
    const ids = Array.from(this.selectedIds);

    this.http.post(`${this.api}/bulk-status`, { ids, trangThai: this.bulkAction }).subscribe({
      next: () => {
        this.loadingBulk = false; this.showBulkConfirm = false; this.bulkAction = '';
        this.showToast(`Đã cập nhật ${ids.length} đơn hàng`, 'success');
        this.loadOrders(); this.loadStats();
      },
      error: () => {
        this.loadingBulk = false;
        this.showToast('Lỗi cập nhật hàng loạt', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // QUICK STATUS (từ bảng, không cần mở modal)
  // ══════════════════════════════════════════════════════════════
  openQuickStatus(order: any) {
    this.quickStatusOrderId = order.id;
    this.quickStatusValue   = order.trangThai;
    this.cdr.markForCheck();
  }

  cancelQuickStatus() {
    this.quickStatusOrderId = null; this.quickStatusValue = '';
    this.cdr.markForCheck();
  }

  saveQuickStatus(order: any) {
    if (!this.quickStatusValue || this.quickStatusValue === order.trangThai) {
      this.cancelQuickStatus(); return;
    }
    this.http.put(`${this.api}/${order.id}/trang-thai`, { trangThai: this.quickStatusValue }).subscribe({
      next: () => {
        order.trangThai = this.quickStatusValue;
        if (this.quickStatusValue === 'da_giao') order.trangThaiThanhToan = 'da_thanh_toan';
        this.quickStatusOrderId = null;
        this.showToast('Đã cập nhật trạng thái', 'success');
        this.loadStats();
        this.cdr.markForCheck();
      },
      error: () => this.showToast('Lỗi cập nhật trạng thái', 'error'),
    });
  }

  // ══════════════════════════════════════════════════════════════
  // MODAL CHI TIẾT
  // ══════════════════════════════════════════════════════════════
  openDetail(id: number, updateUrl: boolean = true) {
    this.loadingDetail = true;
    this.detailRequestId = id;
    this.showDetail    = true;
    this.selectedOrder = null;
    this.orderTimeline = [];
    this.cdr.markForCheck();

    if (updateUrl) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { id },
        queryParamsHandling: 'merge',
      });
    }

    this.http.get<any>(`${this.api}/${id}`).subscribe({
      next: res => {
        const order = this.normalizeOrderDetail(res);
        this.selectedOrder         = order;
        this.newTrangThai          = order.trangThai;
        this.newTrangThaiThanhToan = order.trangThaiThanhToan;
        this.newMaGiaoDich         = order.maGiaoDich ?? '';
        this.newGhiChuAdmin        = order.ghiChuAdmin ?? '';
        this.loadingDetail         = false;
        this.buildTimeline(order);
        this.cdr.markForCheck();
      },
      error: () => {
        this.detailRequestId = null;
        this.loadingDetail = false;
        this.showToast('Lỗi tải chi tiết đơn hàng', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  closeDetail() {
    this.showDetail    = false;
    this.selectedOrder = null;
    this.orderTimeline = [];
    this.detailRequestId = null;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { id: null },
      queryParamsHandling: 'merge',
    });
    this.cdr.markForCheck();
  }

  // Build timeline từ lịch sử trạng thái
  private normalizeOrderDetail(order: any): any {
    const details = order?.don_hang_chi_tiets
      ?? order?.donhang_chitiets
      ?? order?.DonHangChiTiets
      ?? order?.donHangChiTiets
      ?? [];

    return {
      ...order,
      nguoidung: order?.nguoidung ?? order?.NguoiDung ?? order?.nguoiDung ?? null,
      diachigiaohang: order?.diachigiaohang ?? order?.DiaChiGiaoHang ?? order?.diaChiGiaoHang ?? null,
      magiamgia: order?.magiamgia ?? order?.MaGiamGia ?? order?.maGiamGia ?? null,
      don_hang_chi_tiets: details.map((detail: any) => ({
        ...detail,
        sanpham_bienthe: (() => {
          const bienThe = detail?.sanpham_bienthe ?? detail?.SanPhamBienThe ?? detail?.sanPhamBienThe ?? null;
          if (!bienThe) return null;

          const sanPham = bienThe?.sanpham ?? bienThe?.SanPham ?? bienThe?.sanPham ?? null;
          return {
            ...bienThe,
            sanpham: sanPham
              ? {
                  ...sanPham,
                  sanpham_hinhanhs: sanPham?.sanpham_hinhanhs ?? sanPham?.SanPhamHinhAnhs ?? sanPham?.sanPhamHinhAnhs ?? [],
                }
              : null,
          };
        })(),
      })),
    };
  }

  private buildTimeline(order: any) {
    const history: any[] = order.lichSuTrangThai ?? order.lich_su_trang_thai ?? [];
    if (history.length) {
      this.orderTimeline = history.map((h: any) => ({
        trangThai: h.trangThai,
        thoiGian:  h.thoiGian ?? h.createdAt,
        ghiChu:    h.ghiChu ?? '',
      }));
    } else {
      // Tự tạo timeline đơn giản từ ngày đặt
      this.orderTimeline = [
        { trangThai: 'cho_xac_nhan', thoiGian: order.ngayDatHang, ghiChu: 'Đơn đặt hàng' },
      ];
    }
  }

  // ── Xác nhận trước khi đổi trạng thái ─────────────────────────
  confirmUpdateTrangThai() {
    this.pendingStatusAction = 'order';
    this.showConfirmStatus   = true;
    this.cdr.markForCheck();
  }

  confirmUpdateThanhToan() {
    this.pendingStatusAction = 'payment';
    this.showConfirmStatus   = true;
    this.cdr.markForCheck();
  }

  cancelConfirmStatus() {
    this.showConfirmStatus   = false;
    this.pendingStatusAction = null;
    this.cdr.markForCheck();
  }

  doConfirmStatus() {
    this.showConfirmStatus = false;
    if (this.pendingStatusAction === 'order')   this.updateTrangThai();
    if (this.pendingStatusAction === 'payment') this.updateThanhToan();
    this.pendingStatusAction = null;
  }

  // ── Cập nhật trạng thái đơn ────────────────────────────────────
  updateTrangThai() {
    if (!this.selectedOrder) return;
    this.loadingUpdate = true;
    this.cdr.markForCheck();
    this.http.put(`${this.api}/${this.selectedOrder.id}/trang-thai`, { trangThai: this.newTrangThai }).subscribe({
      next: () => {
        this.selectedOrder.trangThai = this.newTrangThai;
        if (this.newTrangThai === 'da_giao') {
          this.selectedOrder.trangThaiThanhToan = 'da_thanh_toan';
          this.newTrangThaiThanhToan = 'da_thanh_toan';
        }
        this.buildTimeline(this.selectedOrder);
        this.loadingUpdate = false;
        this.showToast('Đã cập nhật trạng thái đơn hàng', 'success');
        this.loadOrders(); this.loadStats();
      },
      error: () => {
        this.loadingUpdate = false;
        this.showToast('Lỗi cập nhật trạng thái', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ── Cập nhật thanh toán ────────────────────────────────────────
  updateThanhToan() {
    if (!this.selectedOrder) return;
    this.loadingUpdate = true;
    this.cdr.markForCheck();
    this.http.put(`${this.api}/${this.selectedOrder.id}/thanh-toan`, {
      trangThaiThanhToan: this.newTrangThaiThanhToan,
      maGiaoDich:         this.newMaGiaoDich,
    }).subscribe({
      next: () => {
        this.selectedOrder.trangThaiThanhToan = this.newTrangThaiThanhToan;
        this.selectedOrder.maGiaoDich         = this.newMaGiaoDich;
        this.loadingUpdate = false;
        this.showToast('Đã cập nhật thanh toán', 'success');
        this.loadOrders(); this.loadStats();
      },
      error: () => {
        this.loadingUpdate = false;
        this.showToast('Lỗi cập nhật thanh toán', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ── Lưu ghi chú admin ─────────────────────────────────────────
  saveGhiChuAdmin() {
    if (!this.selectedOrder) return;
    this.loadingUpdate = true;
    this.cdr.markForCheck();
    this.http.patch(`${this.api}/${this.selectedOrder.id}/ghi-chu`, { ghiChuAdmin: this.newGhiChuAdmin }).subscribe({
      next: () => {
        this.selectedOrder.ghiChuAdmin = this.newGhiChuAdmin;
        this.loadingUpdate = false;
        this.showToast('Đã lưu ghi chú', 'success');
        this.cdr.markForCheck();
      },
      error: () => {
        this.loadingUpdate = false;
        this.showToast('Lỗi lưu ghi chú', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ── Huỷ đơn ────────────────────────────────────────────────────
  huyDon() {
    if (!this.selectedOrder) return;
    this.newTrangThai = 'da_huy';
    this.confirmUpdateTrangThai();
  }

  // ══════════════════════════════════════════════════════════════
  // IN HOÁ ĐƠN
  // ══════════════════════════════════════════════════════════════
  printInvoice() {
    if (!this.selectedOrder) return;
    const o   = this.selectedOrder;
    const rows = (o.don_hang_chi_tiets ?? []).map((ct: any) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #eee">${ct.sanpham_bienthe?.sanpham?.tenSanPham ?? 'Sản phẩm'} — ${ct.sanpham_bienthe?.tenBienThe ?? ''}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:center">${ct.soLuong}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${this.formatCurrency(ct.donGia)}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;font-weight:bold">${this.formatCurrency(ct.thanhTien)}</td>
      </tr>`).join('');

    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
      <title>Hóa đơn #${o.id}</title>
      <style>body{font-family:Arial,sans-serif;max-width:800px;margin:0 auto;padding:32px;font-size:14px}
      h1{font-size:24px;margin-bottom:4px}
      table{width:100%;border-collapse:collapse}
      th{background:#f5f5f5;padding:10px 8px;text-align:left;font-size:13px}
      .total{font-size:16px;font-weight:bold;color:#c00}
      @media print{.no-print{display:none}}</style></head>
      <body>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px">
        <div><h1>🎵 Nhạc Cụ Store</h1><p style="color:#888;margin:0">Hóa đơn bán hàng</p></div>
        <div style="text-align:right">
          <div style="font-size:18px;font-weight:bold">ĐƠN HÀNG #${o.id}</div>
          <div style="color:#888">${o.maDonHang ?? ''}</div>
          <div style="color:#888;margin-top:4px">${this.formatDate(o.ngayDatHang)}</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:24px">
        <div style="background:#f9f9f9;border-radius:8px;padding:16px">
          <strong>Khách hàng</strong><br>
          ${o.nguoidung?.hoTen ?? 'Khách vãng lai'}<br>
          ${o.nguoidung?.email ?? ''}<br>
          ${o.nguoidung?.soDienThoai ?? ''}
        </div>
        <div style="background:#f9f9f9;border-radius:8px;padding:16px">
          <strong>Giao hàng đến</strong><br>
          ${o.diachigiaohang?.hoTenNguoiNhan ?? ''}<br>
          ${o.diachigiaohang?.soDienThoai ?? ''}<br>
          ${o.diachigiaohang?.diaChiCuThe ?? ''}, ${o.diachigiaohang?.phuongXa ?? ''}<br>
          ${o.diachigiaohang?.quanHuyen ?? ''}, ${o.diachigiaohang?.tinhThanh ?? ''}
        </div>
      </div>
      <table><thead><tr>
        <th>Sản phẩm</th><th style="text-align:center">SL</th>
        <th style="text-align:right">Đơn giá</th><th style="text-align:right">Thành tiền</th>
      </tr></thead><tbody>${rows}</tbody></table>
      <div style="text-align:right;margin-top:16px;padding:16px;background:#f9f9f9;border-radius:8px">
        ${o.phiVanChuyen ? `<div>Phí vận chuyển: <strong>${this.formatCurrency(o.phiVanChuyen)}</strong></div>` : ''}
        ${o.soTienGiam   ? `<div style="color:green">Giảm giá: <strong>-${this.formatCurrency(o.soTienGiam)}</strong></div>` : ''}
        <div class="total" style="margin-top:8px">TỔNG CỘNG: ${this.formatCurrency(o.tongTien)}</div>
      </div>
      ${o.ghiChu ? `<div style="margin-top:16px;color:#888"><em>Ghi chú: ${o.ghiChu}</em></div>` : ''}
      <div style="margin-top:32px;text-align:center;color:#aaa;font-size:12px">Cảm ơn quý khách đã mua hàng!</div>
      <script>window.onload=function(){window.print()}</script>
      </body></html>`;

    const win = window.open('', '_blank');
    if (win) { win.document.write(html); win.document.close(); }
  }

  // ══════════════════════════════════════════════════════════════
  // EXPORT CSV
  // ══════════════════════════════════════════════════════════════
  exportCSV() {
    const headers = ['ID','Mã đơn','Khách hàng','Email','SĐT','Tổng tiền','Trạng thái','Thanh toán','Phương thức','Ngày đặt'];
    const rows = this.orders.map(o => [
      o.id,
      `"${o.maDonHang ?? ''}"`,
      `"${o.nguoidung?.hoTen ?? 'Khách vãng lai'}"`,
      `"${o.nguoidung?.email ?? ''}"`,
      `"${o.nguoidung?.soDienThoai ?? ''}"`,
      o.tongTien ?? 0,
      this.getTrangThaiInfo(o.trangThai).label,
      this.getThanhToanInfo(o.trangThaiThanhToan).label,
      o.phuongThucThanhToan ?? '',
      `"${this.formatDate(o.ngayDatHang)}"`,
    ]);
    const csv  = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `don-hang-${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }

  // ══════════════════════════════════════════════════════════════
  // HELPERS
  // ══════════════════════════════════════════════════════════════
  getTrangThaiInfo(val: string) {
    return this.dsTrangThai.find(t => t.value === val) ?? { label: val, color: 'bg-gray-100 text-gray-500', dot: 'bg-gray-300', icon: '•' };
  }

  getThanhToanInfo(val: string) {
    return this.dsThanhToan.find(t => t.value === val) ?? { label: val, color: 'bg-gray-100 text-gray-500', icon: '?' };
  }

  // Bước hiện tại trong quy trình (0-based)
  getCurrentStep(trangThai: string): number {
    const idx = this.statusFlow.indexOf(trangThai);
    return idx >= 0 ? idx : -1;
  }

  isStepDone(trangThai: string, step: string): boolean {
    const cur  = this.statusFlow.indexOf(trangThai);
    const sIdx = this.statusFlow.indexOf(step);
    return sIdx <= cur;
  }

  getAnhSanPham(ct: any): string {
    const anh = ct.sanpham_bienthe?.sanpham?.sanpham_hinhanhs?.[0]?.duongDan;
    if (!anh) return 'assets/no-image.png';
    return anh.startsWith('http') ? anh : `http://localhost:3000/uploads/${anh}`;
  }

  onImageError(e: any) { e.target.src = 'assets/no-image.png'; }

  formatCurrency(v: number | null | undefined): string {
    if (!v) return '0 ₫';
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(v);
  }

  formatDate(d: string): string {
    if (!d) return '—';
    return new Date(d).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  }

  formatDateRelative(d: string): string {
    if (!d) return '—';
    const diff = Date.now() - new Date(d).getTime();
    const mins  = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days  = Math.floor(diff / 86400000);
    if (mins < 1)   return 'Vừa xong';
    if (mins < 60)  return `${mins} phút trước`;
    if (hours < 24) return `${hours} giờ trước`;
    if (days < 7)   return `${days} ngày trước`;
    return this.formatDate(d);
  }

  isHuyDon(order: any): boolean {
    return order.trangThai === 'da_huy' || order.trangThai === 'hoan_tra';
  }

  // Kiểm tra có thể chuyển sang trạng thái mới không
  canChangeTo(current: string, target: string): boolean {
    if (target === 'da_huy')    return !['da_giao','hoan_tra'].includes(current);
    if (target === 'hoan_tra')  return current === 'da_giao';
    const ci = this.statusFlow.indexOf(current);
    const ti = this.statusFlow.indexOf(target);
    return ti === ci + 1; // chỉ cho phép tiến 1 bước
  }

  showToast(message: string, type: 'success' | 'error' = 'success') {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toast = { show: true, message, type };
    this.cdr.markForCheck();
    this.toastTimer = setTimeout(() => { this.toast.show = false; this.cdr.markForCheck(); }, 3500);
  }

  trackById(_: number, item: any) { return item.id; }

  getBulkActionLabel(action: string): string {
    const map: Record<string, string> = {
      da_xac_nhan: 'Xác nhận đơn',
      dang_dong_goi: 'Đang đóng gói',
      dang_giao: 'Đang giao',
      da_giao: 'Đã giao',
      da_huy: 'Huỷ đơn',
    };
    return map[action] ?? action;
  }
}
