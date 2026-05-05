  // import { Component, OnInit, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
  // import { HttpClient } from '@angular/common/http';
  // import { CommonModule } from '@angular/common';

  // @Component({
  //   selector: 'app-comment',
  //   standalone: true,
  //   imports: [CommonModule],
  //   templateUrl: './comment.html',
  //   changeDetection: ChangeDetectionStrategy.OnPush, // ← thêm
  // })
  // export class Comment implements OnInit {

  //   comments: any[] = [];

  //   constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {} // ← thêm cdr

  //   ngOnInit() { this.loadComments(); }

  //   loadComments() {
  //     this.http.get<any>('http://localhost:3000/admin/binhluan').subscribe({
  //       next: res => { this.comments = res.data; this.cdr.markForCheck(); },
  //       error: err => { console.error(err); }
  //     });
  //   }

  //   approveComment(id: number) {
  //     this.http.put(`http://localhost:3000/admin/binhluan/${id}/duyet`, {}).subscribe({
  //       next: () => this.loadComments()
  //     });
  //   }

  //   deleteComment(id: number) {
  //     if (!confirm('Xoá bình luận này?')) return;
  //     this.http.delete(`http://localhost:3000/admin/binhluan/${id}`).subscribe({
  //       next: () => this.loadComments()
  //     });
  //   }
  // }