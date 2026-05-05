import { Component, OnInit, OnDestroy, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-user',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class User implements OnInit, OnDestroy {

  private api = 'http://localhost:3000/admin/users';

  // ── Data ──────────────────────────────────────────────────────
  users: any[]        = [];
  selectedUser: any   = null;
  loginLogs: any[]    = [];
  userOrders: any[]   = [];
  total     = 0;
  trang     = 1;
  gioiHan   = 20;

  // ── Stats ─────────────────────────────────────────────────────
  stats = { total: 0, hoatDong: 0, daKhoa: 0, daXoa: 0, quanTri: 0, nhanVien: 0, khachHang: 0 };

  // ── Filter ────────────────────────────────────────────────────
  filter = { tuKhoa: '', vaiTro: '', trangThai: '' };

  // ── Loading ───────────────────────────────────────────────────
  loading        = false;
  loadingDetail  = false;
  loadingSubmit  = false;
  loadingLogs    = false;
  loadingOrders  = false;
  loadingStats   = false;

  // ── Modals ────────────────────────────────────────────────────
  showDetail   = false;
  showAddModal = false;
  showPwdModal = false;
  showConfirm  = false;
  confirmData: { title: string; message: string; action: () => void } | null = null;

  activeTab = 'info';

  // ── Forms ─────────────────────────────────────────────────────
  addForm  = { tenDangNhap: '', email: '', matKhau: '', hoTen: '', soDienThoai: '', vaiTro: 'khach_hang' };
  editForm = { hoTen: '', soDienThoai: '', vaiTro: '', trangThai: '', diemTichLuy: 0 };
  pwdForm  = { matKhauMoi: '', xacNhan: '' };
  pwdError = '';

  // ── Timers ────────────────────────────────────────────────────
  private searchTimer: any;
  private toastTimer: any;

  // ── Toast ─────────────────────────────────────────────────────
  toast = { show: false, message: '', type: 'success' as 'success' | 'error' };

  // ── Current user role (từ localStorage/session) ───────────────
  currentUserRole: string = 'quan_tri'; // lấy từ auth service thực tế

  readonly dsVaiTro = [
    { value: 'khach_hang', label: 'Khách hàng', color: 'bg-blue-100 text-blue-700',   icon: '👤' },
    { value: 'nhan_vien',  label: 'Nhân viên',  color: 'bg-purple-100 text-purple-700', icon: '🧑‍💼' },
    { value: 'quan_tri',   label: 'Quản trị',   color: 'bg-red-100 text-red-700',      icon: '👑' },
  ];

  readonly dsTrangThai = [
    { value: 'hoat_dong', label: 'Hoạt động', color: 'bg-emerald-100 text-emerald-700' },
    { value: 'khoa',      label: 'Đã khoá',   color: 'bg-orange-100 text-orange-600' },
    { value: 'da_xoa',    label: 'Đã xoá',    color: 'bg-gray-100 text-gray-500' },
  ];

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.loadStats();
    this.loadUsers();
  }

  ngOnDestroy() {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    if (this.toastTimer)  clearTimeout(this.toastTimer);
  }

  // ══════════════════════════════════════════════════════════════
  // PHÂN QUYỀN
  // ══════════════════════════════════════════════════════════════
  get isAdmin(): boolean { return this.currentUserRole === 'quan_tri'; }

  canEdit(u: any): boolean {
    // Admin có thể sửa tất cả; nhân viên chỉ sửa khách hàng
    if (this.isAdmin) return true;
    return u?.vaiTro === 'khach_hang';
  }

  canDelete(u: any): boolean {
    // Chỉ admin mới xoá được; không xoá được tài khoản quan_tri
    return this.isAdmin && u?.vaiTro !== 'quan_tri';
  }

  canLock(u: any): boolean {
    // Admin khoá tất cả trừ quan_tri; nhân viên không khoá được
    return this.isAdmin && u?.vaiTro !== 'quan_tri';
  }

  canChangeRole(u: any): boolean {
    // Chỉ admin mới đổi vai trò; không đổi vai trò quan_tri
    return this.isAdmin && u?.vaiTro !== 'quan_tri';
  }

  // ══════════════════════════════════════════════════════════════
  // STATS
  // ══════════════════════════════════════════════════════════════
  loadStats() {
    this.loadingStats = true;
    this.http.get<any>(`${this.api}/stats`).subscribe({
      next: res => {
        this.stats = {
          total:      res.total      ?? 0,
          hoatDong:   res.hoatDong   ?? 0,
          daKhoa:     res.daKhoa     ?? 0,
          daXoa:      res.daXoa      ?? 0,
          quanTri:    res.quanTri    ?? 0,
          nhanVien:   res.nhanVien   ?? 0,
          khachHang:  res.khachHang  ?? 0,
        };
        this.loadingStats = false;
        this.cdr.markForCheck();
      },
      error: () => { this.loadingStats = false; this.cdr.markForCheck(); },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // LOAD USERS
  // ══════════════════════════════════════════════════════════════
  loadUsers() {
    this.loading = true;
    this.cdr.markForCheck();
    const params: any = { trang: this.trang, gioiHan: this.gioiHan, ...this.filter };
    Object.keys(params).forEach(k => { if (!params[k]) delete params[k]; });

    this.http.get<any>(this.api, { params }).subscribe({
      next: res => {
        this.users   = res.data ?? [];
        this.total   = res.total ?? 0;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.showToast('Lỗi tải danh sách người dùng', 'error');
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

  onSearch() { this.trang = 1; this.loadUsers(); }

  resetFilter() {
    this.filter = { tuKhoa: '', vaiTro: '', trangThai: '' };
    this.trang  = 1;
    this.loadUsers();
  }

  filterByStats(field: string, value: string) {
    this.filter = { tuKhoa: '', vaiTro: '', trangThai: '' };
    if (field === 'trangThai') this.filter.trangThai = value;
    if (field === 'vaiTro')    this.filter.vaiTro    = value;
    this.trang = 1;
    this.loadUsers();
  }

  get totalPages() { return Math.ceil(this.total / this.gioiHan) || 1; }

  changePage(p: number) {
    if (p < 1 || p > this.totalPages) return;
    this.trang = p; this.loadUsers();
  }

  get pages(): number[] {
    const arr: number[] = [];
    const s = Math.max(1, this.trang - 2), e = Math.min(this.totalPages, this.trang + 2);
    for (let i = s; i <= e; i++) arr.push(i);
    return arr;
  }

  // ══════════════════════════════════════════════════════════════
  // MODAL CHI TIẾT
  // ══════════════════════════════════════════════════════════════
  openDetail(id: number) {
    this.loadingDetail = true;
    this.showDetail    = true;
    this.selectedUser  = null;
    this.loginLogs     = [];
    this.userOrders    = [];
    this.activeTab     = 'info';
    this.cdr.markForCheck();

    this.http.get<any>(`${this.api}/${id}`).subscribe({
      next: res => {
        this.selectedUser = res;
        this.editForm = {
          hoTen:       res.hoTen       ?? '',
          soDienThoai: res.soDienThoai ?? '',
          vaiTro:      res.vaiTro      ?? 'khach_hang',
          trangThai:   res.trangThai   ?? 'hoat_dong',
          diemTichLuy: res.diemTichLuy ?? 0,
        };
        this.loadingDetail = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loadingDetail = false;
        this.showToast('Lỗi tải chi tiết người dùng', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  closeDetail() {
    this.showDetail   = false;
    this.selectedUser = null;
    this.cdr.markForCheck();
  }

  switchTab(tab: string) {
    this.activeTab = tab;
    if (tab === 'logs')   this.loadLogs();
    if (tab === 'orders') this.loadUserOrders();
    this.cdr.markForCheck();
  }

  // ══════════════════════════════════════════════════════════════
  // TAB LỊCH SỬ ĐĂNG NHẬP
  // ══════════════════════════════════════════════════════════════
  loadLogs() {
    if (!this.selectedUser || this.loginLogs.length) return;
    this.loadingLogs = true;
    this.cdr.markForCheck();
    this.http.get<any[]>(`${this.api}/${this.selectedUser.id}/lich-su-dang-nhap`).subscribe({
      next: res => { this.loginLogs = res ?? []; this.loadingLogs = false; this.cdr.markForCheck(); },
      error: () => { this.loadingLogs = false; this.cdr.markForCheck(); },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // TAB ĐƠN HÀNG CỦA USER
  // ══════════════════════════════════════════════════════════════
  loadUserOrders() {
    if (!this.selectedUser || this.userOrders.length) return;
    this.loadingOrders = true;
    this.cdr.markForCheck();
    this.http.get<any>(`http://localhost:3000/admin/orders?nguoiDungId=${this.selectedUser.id}&gioiHan=10`).subscribe({
      next: res => {
        this.userOrders   = res.data ?? res ?? [];
        this.loadingOrders = false;
        this.cdr.markForCheck();
      },
      error: () => { this.loadingOrders = false; this.cdr.markForCheck(); },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // SAVE EDIT
  // ══════════════════════════════════════════════════════════════
  saveEdit() {
    if (!this.selectedUser || !this.canEdit(this.selectedUser)) return;
    this.loadingSubmit = true;
    this.cdr.markForCheck();

    // Nếu không phải admin, không cho đổi vaiTro
    const payload = { ...this.editForm };
    if (!this.canChangeRole(this.selectedUser)) delete (payload as any).vaiTro;

    this.http.put(`${this.api}/${this.selectedUser.id}`, payload).subscribe({
      next: () => {
        Object.assign(this.selectedUser, payload);
        this.loadingSubmit = false;
        this.showToast('Đã lưu thay đổi', 'success');
        this.loadUsers(); this.loadStats();
      },
      error: () => {
        this.loadingSubmit = false;
        this.showToast('Lỗi lưu thay đổi', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // KHOÁ / MỞ KHOÁ
  // ══════════════════════════════════════════════════════════════
  toggleKhoa(u: any) {
    if (!this.canLock(u)) { this.showToast('Bạn không có quyền thực hiện thao tác này', 'error'); return; }
    const action = u.trangThai === 'khoa' ? 'mở khoá' : 'khoá';
    this.openConfirm(
      `${action.charAt(0).toUpperCase() + action.slice(1)} tài khoản?`,
      `Bạn có chắc muốn ${action} tài khoản "${u.hoTen}"?`,
      () => {
        this.http.put(`${this.api}/${u.id}/khoa`, {}).subscribe({
          next: () => {
            u.trangThai = u.trangThai === 'khoa' ? 'hoat_dong' : 'khoa';
            if (this.selectedUser?.id === u.id) {
              this.selectedUser.trangThai = u.trangThai;
              this.editForm.trangThai     = u.trangThai;
            }
            this.showToast(`Đã ${action} tài khoản`, 'success');
            this.cdr.markForCheck();
            this.loadStats();
          },
          error: () => this.showToast(`Lỗi ${action} tài khoản`, 'error'),
        });
      }
    );
  }

  // ══════════════════════════════════════════════════════════════
  // XOÁ USER
  // ══════════════════════════════════════════════════════════════
  xoaUser(u: any) {
    if (!this.canDelete(u)) { this.showToast('Bạn không có quyền xoá tài khoản này', 'error'); return; }
    this.openConfirm(
      'Xoá tài khoản?',
      `Bạn có chắc muốn xoá tài khoản "${u.hoTen}"? Hành động này không thể hoàn tác.`,
      () => {
        this.http.delete(`${this.api}/${u.id}`).subscribe({
          next: () => {
            this.showToast('Đã xoá tài khoản', 'success');
            this.showDetail = false;
            this.cdr.markForCheck();
            this.loadUsers(); this.loadStats();
          },
          error: () => this.showToast('Lỗi xoá tài khoản', 'error'),
        });
      }
    );
  }

  // ══════════════════════════════════════════════════════════════
  // THÊM TÀI KHOẢN
  // ══════════════════════════════════════════════════════════════
  openAdd() {
    if (!this.isAdmin) { this.showToast('Chỉ quản trị viên mới thêm được tài khoản', 'error'); return; }
    this.addForm     = { tenDangNhap: '', email: '', matKhau: '', hoTen: '', soDienThoai: '', vaiTro: 'khach_hang' };
    this.showAddModal = true;
    this.cdr.markForCheck();
  }

  closeAdd() { this.showAddModal = false; this.cdr.markForCheck(); }

  submitAdd() {
    if (!this.addForm.tenDangNhap || !this.addForm.email || !this.addForm.matKhau) return;
    this.loadingSubmit = true;
    this.cdr.markForCheck();
    this.http.post(this.api, this.addForm).subscribe({
      next: () => {
        this.loadingSubmit = false;
        this.showAddModal  = false;
        this.showToast('Đã tạo tài khoản thành công', 'success');
        this.cdr.markForCheck();
        this.loadUsers(); this.loadStats();
      },
      error: (err) => {
        this.loadingSubmit = false;
        this.showToast(err?.error?.message ?? 'Lỗi tạo tài khoản', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // ĐỔI MẬT KHẨU
  // ══════════════════════════════════════════════════════════════
  openPwd() {
    if (!this.isAdmin) return;
    this.pwdForm = { matKhauMoi: '', xacNhan: '' };
    this.pwdError = '';
    this.showPwdModal = true;
    this.cdr.markForCheck();
  }

  closePwd() { this.showPwdModal = false; this.cdr.markForCheck(); }

  submitPwd() {
    this.pwdError = '';
    if (this.pwdForm.matKhauMoi.length < 6) { this.pwdError = 'Mật khẩu phải có ít nhất 6 ký tự'; this.cdr.markForCheck(); return; }
    if (this.pwdForm.matKhauMoi !== this.pwdForm.xacNhan) { this.pwdError = 'Mật khẩu không khớp'; this.cdr.markForCheck(); return; }
    this.loadingSubmit = true;
    this.cdr.markForCheck();
    this.http.put(`${this.api}/${this.selectedUser.id}/doi-mat-khau`, { matKhauMoi: this.pwdForm.matKhauMoi }).subscribe({
      next: () => {
        this.loadingSubmit = false;
        this.showPwdModal  = false;
        this.showToast('Đã đổi mật khẩu thành công', 'success');
        this.cdr.markForCheck();
      },
      error: () => {
        this.loadingSubmit = false;
        this.showToast('Lỗi đổi mật khẩu', 'error');
        this.cdr.markForCheck();
      },
    });
  }

  // ══════════════════════════════════════════════════════════════
  // EXPORT CSV
  // ══════════════════════════════════════════════════════════════
  exportCSV() {
    const headers = ['ID', 'Họ tên', 'Email', 'Tên đăng nhập', 'SĐT', 'Vai trò', 'Trạng thái', 'Ngày tạo'];
    const rows = this.users.map(u => [
      u.id,
      `"${u.hoTen ?? ''}"`,
      `"${u.email ?? ''}"`,
      `"${u.tenDangNhap ?? ''}"`,
      `"${u.soDienThoai ?? ''}"`,
      this.getVaiTroInfo(u.vaiTro).label,
      this.getTrangThaiInfo(u.trangThai).label,
      `"${this.formatDate(u.ngayTao)}"`,
    ]);
    const csv  = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `nguoi-dung-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }

  // ══════════════════════════════════════════════════════════════
  // CONFIRM DIALOG
  // ══════════════════════════════════════════════════════════════
  openConfirm(title: string, message: string, action: () => void) {
    this.confirmData = { title, message, action };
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
  getVaiTroInfo(v: string)    { return this.dsVaiTro.find(x => x.value === v)    ?? { label: v, color: 'bg-gray-100 text-gray-500', icon: '?' }; }
  getTrangThaiInfo(v: string) { return this.dsTrangThai.find(x => x.value === v) ?? { label: v, color: 'bg-gray-100 text-gray-500' }; }

  getAvatarUrl(u: any): string {
    if (!u?.anhDaiDien) return '';
    return u.anhDaiDien.startsWith('http') ? u.anhDaiDien : `http://localhost:3000/uploads/${u.anhDaiDien}`;
  }

  onImageError(e: any) { e.target.style.display = 'none'; }

  getInitials(name: string): string {
    if (!name) return '?';
    return name.split(' ').map((w: string) => w[0]).slice(-2).join('').toUpperCase();
  }

  formatCurrency(v: number) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(v || 0);
  }

  formatDate(d: string): string {
    if (!d) return '—';
    return new Date(d).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  }

  formatDateRelative(d: string): string {
    if (!d) return '—';
    const diff  = Date.now() - new Date(d).getTime();
    const mins  = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days  = Math.floor(diff / 86400000);
    if (mins  < 1)  return 'Vừa xong';
    if (mins  < 60) return `${mins} phút trước`;
    if (hours < 24) return `${hours} giờ trước`;
    if (days  < 7)  return `${days} ngày trước`;
    return this.formatDate(d);
  }

  getOrderStatusInfo(val: string) {
    const map: Record<string, { label: string; color: string }> = {
      cho_xac_nhan:  { label: 'Chờ xác nhận',  color: 'bg-yellow-100 text-yellow-700' },
      da_xac_nhan:   { label: 'Đã xác nhận',   color: 'bg-blue-100 text-blue-700' },
      dang_dong_goi: { label: 'Đóng gói',       color: 'bg-indigo-100 text-indigo-700' },
      dang_giao:     { label: 'Đang giao',      color: 'bg-purple-100 text-purple-700' },
      da_giao:       { label: 'Đã giao',        color: 'bg-emerald-100 text-emerald-700' },
      da_huy:        { label: 'Đã huỷ',         color: 'bg-red-100 text-red-600' },
    };
    return map[val] ?? { label: val, color: 'bg-gray-100 text-gray-500' };
  }

  trackById(_: number, item: any) { return item.id; }
}