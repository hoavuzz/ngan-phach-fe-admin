import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart.service';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.css',
})
export class ProductDetail implements OnInit {
  product: any;
  soLuong = 1;
  allProducts: any[] = [];
  relatedProducts: any[] = [];
  gia = 0;
  tonKho = 0;
  selectedBienThe: any = null;
  selected: any = {};

  constructor(
    private route: ActivatedRoute,
    private http: HttpClient,
    private cd: ChangeDetectorRef,
    private cartService: CartService,
  ) {}

  ngOnInit() {
    this.route.params.subscribe((params) => {
      const slug = params['slug'];

      this.http.get<any>('http://localhost:3000/api/products/' + slug).subscribe((res) => {
        this.product = res;

        if (this.product.sanpham_bienthes?.length > 0) {
          this.selectedBienThe = this.product.sanpham_bienthes[0];
          this.gia = Number(this.selectedBienThe.giaBan || this.selectedBienThe.giaKhuyenMai || 0);
          this.tonKho = this.selectedBienThe.tonKho;
        } else {
          this.gia = Number(this.product.giaThamKhao);
          this.tonKho = 0;
        }

        this.http.get<any>('http://localhost:3000/api/products').subscribe((list) => {
          this.allProducts = list.data;
          this.relatedProducts = this.allProducts
            .filter((p) => p.id !== this.product.id && p.danhMucId === this.product.danhMucId)
            .slice(0, 4);

          this.cd.detectChanges();
        });
      });
    });
  }

  tang() {
    if (this.soLuong < this.tonKho) {
      this.soLuong++;
    }
  }

  giam() {
    if (this.soLuong > 1) {
      this.soLuong--;
    }
  }

  onQuantityChange() {
    const normalizedQty = Math.floor(Number(this.soLuong) || 1);

    if (normalizedQty < 1) {
      this.soLuong = 1;
      return;
    }

    if (this.tonKho > 0 && normalizedQty > this.tonKho) {
      this.soLuong = this.tonKho;
      return;
    }

    this.soLuong = normalizedQty;
  }

  chonBienThe(bt: any) {
    this.selectedBienThe = bt;
    this.gia = Number(bt.giaBan || bt.giaKhuyenMai || 0);
    this.tonKho = bt.tonKho;

    if (this.soLuong > this.tonKho) {
      this.soLuong = 1;
    }
  }

  addToCart() {
    if (!this.selectedBienThe?.id) {
      return;
    }

    this.cartService
      .addToCart({ id_bienthe: Number(this.selectedBienThe.id) }, this.soLuong)
      .subscribe();
  }

  chonThuocTinh(ten: string, value: string) {
    this.selected[ten] = value;

    const key = Object.values(this.selected).join('-');
    const bienThe = this.product.bienTheMap?.[key];

    if (bienThe) {
      this.selectedBienThe = bienThe;
      this.gia = bienThe.giaBan;
      this.tonKho = bienThe.tonKho;
    }
  }

  getRemainingStock(): number {
    return Math.max(Number(this.tonKho || 0) - Number(this.soLuong || 0), 0);
  }

  getImageUrl(imagePath?: string | null): string {
    if (!imagePath) {
      return 'https://via.placeholder.com/500';
    }

    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
      return imagePath;
    }

    if (imagePath.startsWith('/uploads/')) {
      return `http://localhost:3000${imagePath}`;
    }

    return `http://localhost:3000/uploads/${imagePath}`;
  }

  getProductImage(product: any): string {
    const imagePath =
      product?.hinhAnhDaiDien ||
      product?.hinhAnhDauTien ||
      product?.hinhAnh ||
      product?.sanpham_hinhanhs?.[0]?.duongDan ||
      product?.sanPhamHinhAnhs?.[0]?.duongDan;

    return this.getImageUrl(imagePath);
  }

  onImageError(event: Event) {
    const target = event.target as HTMLImageElement | null;

    if (target) {
      target.src = 'https://via.placeholder.com/500';
    }
  }
}
