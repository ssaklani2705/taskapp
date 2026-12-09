import { Component, Inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { DataProviderService } from '../../../service/data-provider.service';

@Component({
  selector: 'app-reimbursement-view',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatCardModule, MatDividerModule, MatIconModule],
  templateUrl: './view-reimbursement.html',
  styleUrl: './view-reimbursement.scss',
})
export class ReimbursementView implements OnInit, OnDestroy {
  reimbursementId = 0;
  reimbursement: any = null;
  loading = true;

  userId: number | null = null;
  isApprover = false;

  // image preview
  previewUrl: SafeUrl | null = null;
  private objectUrl: string | null = null;
  previewLoading = false;
  transactionHistory: any[] = [];

  constructor(
    private dataProvider: DataProviderService,
    private route: ActivatedRoute,
    private router: Router,
    private sanitizer: DomSanitizer,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.userId = Number(sessionStorage.getItem('userId')) || null;
      // ADJUST: same rule as the list page
      this.isApprover = sessionStorage.getItem('loginType') === 'admin';
    }

    this.reimbursementId = Number(this.route.snapshot.paramMap.get('reimbursementId'));

    if (!this.reimbursementId) {
      this.backToIndexPage();
      return;
    }
    this.loadReimbursement();
  }

  ngOnDestroy(): void {
    this.revokePreview();
  }

  // ===================== LOAD =====================
  private loadReimbursement(): void {
    this.loading = true;

    this.dataProvider.getReimbursementById(this.reimbursementId).subscribe({
      next: (res: any) => {
        this.loading = false;

        if (!res?.success || !res?.data) {
          alert(res?.message || 'Reimbursement not found.');
          this.backToIndexPage();
          return;
        }

        this.reimbursement = res.data;
        this.transactionHistory = res.data.transactionHistory ?? [];

        if (this.reimbursement.fileName && this.isImage(this.reimbursement.fileName)) {
          this.loadPreview();
        }
      },
      error: (err) => {
        this.loading = false;
        console.error('Failed to load reimbursement', err);
        alert(err?.error?.message || 'Failed to load reimbursement.');
        this.backToIndexPage();
      },
    });
  }

  private loadPreview(): void {
    this.previewLoading = true;

    this.dataProvider.getReimbursementFile(this.reimbursementId).subscribe({
      next: (blob: Blob) => {
        this.revokePreview();
        this.objectUrl = URL.createObjectURL(blob);
        this.previewUrl = this.sanitizer.bypassSecurityTrustUrl(this.objectUrl); // blob created by us, safe
        this.previewLoading = false;
      },
      error: () => {
        this.previewLoading = false;
      },
    });
  }

  private revokePreview(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    this.previewUrl = null;
  }

  // ===================== FILE =====================
  openFile(): void {
    this.dataProvider.getReimbursementFile(this.reimbursementId).subscribe({
      next: (blob: Blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: () => alert('Unable to open the file.'),
    });
  }

  downloadFile(): void {
    this.dataProvider.getReimbursementFile(this.reimbursementId, true).subscribe({
      next: (blob: Blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = this.reimbursement.fileName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: () => alert('Unable to download the file.'),
    });
  }

  isImage(name: string): boolean {
    return /\.(jpg|jpeg|png)$/i.test(name || '');
  }

  fileIcon(name: string): string {
    return (name || '').toLowerCase().endsWith('.pdf') ? 'picture_as_pdf' : 'image';
  }

  // ===================== ACTIONS =====================
  get canEdit(): boolean {
    return !!this.reimbursement && this.reimbursement.approvalStatus === 0 && (this.isApprover || this.reimbursement.addedBy === this.userId);
  }

  get canApprove(): boolean {
    return !!this.reimbursement && this.isApprover && this.reimbursement.approvalStatus === 0;
  }

  edit(): void {
    this.router.navigate(['/edit-reimbursement', this.reimbursementId]);
  }

  // setApproval(status: number): void {
  //   const text = status === 1 ? 'approve' : 'reject';
  //   if (!confirm(`Are you sure you want to ${text} this reimbursement?`)) {
  //     return;
  //   }

  //   this.dataProvider.updateReimbursementApproval(this.reimbursementId, status).subscribe({
  //     next: (res: any) => {
  //       if (res?.success === false) {
  //         alert(res.message || 'Operation failed.');
  //         return;
  //       }
  //       this.loadReimbursement(); // refresh status and buttons
  //     },
  //     error: (err) => alert(err?.error?.message || 'Operation failed.'),
  //   });
  // }

  backToIndexPage(): void {
    this.router.navigate(['/reimbursement-index']);
  }

  // ===================== LABELS =====================
  approvalText(s: number): string {
    return s === 1 ? 'Approved' : s === 2 ? 'Rejected' : 'Pending';
  }

  approvalClass(s: number): string {
    return s === 1 ? 'status-active' : s === 2 ? 'status-deleted' : 'status-pending';
  }
}