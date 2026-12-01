import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DataProviderService } from '../../../service/data-provider.service';

@Component({
  selector: 'app-reimbursement-index',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatIconModule],
  templateUrl: './reimbursement-index.html',
  styleUrl: './reimbursement-index.scss',
})
export class ReimbursementIndex implements OnInit {
  list: any[] = [];
  loading = false;

  page = 1;
  size = 10;
  totalElements = 0;
  totalPages = 0;

  approvalFilter: number | null = null; // null = All

  userId: number | null = null;
  isApprover = false;

  constructor(
    private dataProvider: DataProviderService,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.userId = Number(sessionStorage.getItem('userId')) || null;
      // ADJUST: decide who can approve (role / loginType) from your own session values
      this.isApprover = sessionStorage.getItem('loginType') === 'admin';
    }
    this.loadList();
  }

  loadList(): void {
    this.loading = true;
    // approvers see everyone's claims; others see only their own
    const addedBy = this.isApprover ? null : this.userId;

    this.dataProvider.getReimbursementList(this.page, this.size, addedBy, this.approvalFilter).subscribe({
      next: (res: any) => {
        const p = res?.data;
        this.list = p?.content ?? [];
        this.totalElements = p?.totalElements ?? 0;
        this.totalPages = p?.totalPages ?? 0;
        this.loading = false;
      },
      error: (err) => {
        console.error('Failed to load reimbursements', err);
        this.list = [];
        this.loading = false;
      },
    });
  }

  onFilterChange(): void {
    this.page = 1;
    this.loadList();
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages || p === this.page) {
      return;
    }
    this.page = p;
    this.loadList();
  }

  get startIndex(): number {
    return (this.page - 1) * this.size;
  }

  // ===================== ACTIONS =====================
  addNew(): void {
    this.router.navigate(['/add-reimbursement']);
  }

  edit(row: any): void {
    this.router.navigate(['/edit-reimbursement', row.reimbursementId]);
  }

  view(row: any): void {
  this.router.navigate(['/view-reimbursement', row.reimbursementId]);
  }

  canEdit(row: any): boolean {
    return row.approvalStatus === 0 && (this.isApprover || row.addedBy === this.userId);
  }

  viewFile(row: any, download = false): void {
    this.dataProvider.getReimbursementFile(row.reimbursementId, download).subscribe({
      next: (blob: Blob) => {
        const url = URL.createObjectURL(blob);
        if (download) {
          const a = document.createElement('a');
          a.href = url;
          a.download = row.fileName;
          a.click();
        } else {
          window.open(url, '_blank');
        }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: () => alert('Unable to open the file.'),
    });
  }

  setApproval(row: any, status: number): void {
    const text = status === 1 ? 'approve' : 'reject';
    if (!confirm(`Are you sure you want to ${text} this reimbursement?`)) {
      return;
    }
    this.dataProvider.updateReimbursementApproval(row.reimbursementId, status).subscribe({
      next: (res: any) => {
        if (res?.success === false) {
          alert(res.message || 'Operation failed.');
          return;
        }
        this.loadList();
      },
      error: (err) => alert(err?.error?.message || 'Operation failed.'),
    });
  }

  remove(row: any): void {
    if (!confirm('Are you sure you want to delete this reimbursement?')) {
      return;
    }
    this.dataProvider.deleteReimbursement(row.reimbursementId).subscribe({
      next: (res: any) => {
        if (res?.success === false) {
          alert(res.message || 'Delete failed.');
          return;
        }
        if (this.list.length === 1 && this.page > 1) {
          this.page--;
        }
        this.loadList();
      },
      error: (err) => alert(err?.error?.message || 'Delete failed.'),
    });
  }

  // ===================== LABELS =====================
  approvalText(s: number): string {
    return s === 1 ? 'Approved' : s === 2 ? 'Rejected' : 'Pending';
  }

  approvalClass(s: number): string {
    return s === 1 ? 'status-active' : s === 2 ? 'status-deleted' : 'status-pending';
  }

  fileIcon(name: string): string {
    return (name || '').toLowerCase().endsWith('.pdf') ? 'picture_as_pdf' : 'image';
  }

  statusText(s: number): string {
  return s === 2 ? 'Inactive' : 'Active';
}

statusClass(s: number): string {
  return s === 2 ? 'status-inactive' : 'status-active';
}
}