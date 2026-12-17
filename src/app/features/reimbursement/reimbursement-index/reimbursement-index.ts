import { Component, HostListener, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DATE_LOCALE, MatNativeDateModule, DateAdapter } from '@angular/material/core';
import { environment } from '../../../../environments/environment';
import { DataProviderService } from '../../../service/data-provider.service';
import { MyDateAdapter } from '../../../classes/my-date-adapter';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-reimbursement-index',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatDatepickerModule, MatNativeDateModule],
  templateUrl: './reimbursement-index.html',
  styleUrl: './reimbursement-index.scss',
  providers: [
    { provide: DateAdapter, useClass: MyDateAdapter },
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' },
  ],
})
export class ReimbursementIndex implements OnInit {
  list: any[] = [];
  loading = false;
  isPanelVisible = true;

  // pagination (1-based, same as your existing API)
  currentPage = 1;
  recordsPerPage: number = environment.recordsPerPage;
  totalElements = 0;

  // values bound to the filter form
  remarksQuery = '';
  dateFromQuery: Date | null = null;
  dateToQuery: Date | null = null;
  selectedStatus = '';
  selectedApproval = '';
  selectedUser = -1; // -1 All, -2 Self, or a user id

  // values actually applied (sent to API)
  remarks = '';
  dateFrom = ''; // yyyy-MM-dd
  dateTo = ''; // yyyy-MM-dd
  status: number | null = null;
  approvalStatus: number | null = null;
  addedByUser = -1;

  maxDate: Date = new Date();

  userId: number | null = null;
  designationId: number | null = null; // add this
  isApprover = false;

  // team (from login subordinates)
  teamIds: number[] = [];
  teamUsers: { userId: number; name: string }[] = [];

  sortColumn = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  filterKey = 'REIMBURSEMENT_FILTER'; // swap for SESSION_KEYS.REIMBURSEMENT_FILTER if you add one

  baseColumns = [
    { key: 'date', label: 'Date', sortable: true },
    { key: 'amount', label: 'Amount', sortable: true },
    { key: 'remarks', label: 'Remarks', sortable: true },
    { key: 'status', label: 'Status', sortable: true },
    { key: 'approvalStatus', label: 'Approval Status', sortable: true },
  ];

  approverColumns = [
    { key: 'date', label: 'Date', sortable: true },
    { key: 'amount', label: 'Amount', sortable: true },
    { key: 'remarks', label: 'Remarks', sortable: true },
    { key: 'addedByName', label: 'Added By', sortable: true },
    { key: 'status', label: 'Status', sortable: true },
    { key: 'approvalStatus', label: 'Approval Status', sortable: true },
  ];

  constructor(
    private dataProvider: DataProviderService,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {
    this.maxDate.setHours(0, 0, 0, 0);
  }
  allUsers: { userId: number; name: string }[] = []; // System Admin dropdown
  isSystemAdmin = false; // add this
  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.userId = Number(sessionStorage.getItem('userId')) || null;
      this.designationId = Number(sessionStorage.getItem('designationId')) || null; // add this
      // ADJUST: decide who can approve from your own session values
      this.isApprover = sessionStorage.getItem('loginType') === 'admin';
      this.isSystemAdmin = sessionStorage.getItem('isAdmin') === 'Y';
      const sub = JSON.parse(sessionStorage.getItem('subordinates') || '{}');
      const dids: number[] = sub.dids || [];
      const tlids: number[] = sub.tlids || [];
      const eids: number[] = sub.eids || [];

      this.teamIds = [...dids, ...tlids, ...eids]; // everyone below (used for "All")
      this.dropdownIds = dids.length ? dids : tlids.length ? tlids : eids; // direct reports only

      const saved = sessionStorage.getItem(this.filterKey);
      if (saved) {
        const s = JSON.parse(saved);
        this.currentPage = s.currentPage || 1;
        this.remarks = s.remarks || '';
        this.dateFrom = s.dateFrom || '';
        this.dateTo = s.dateTo || '';
        this.status = s.status ?? null;
        this.approvalStatus = s.approvalStatus ?? null;
        this.addedByUser = s.addedByUser ?? -1;

        this.remarksQuery = this.remarks;
        this.dateFromQuery = this.parseDate(this.dateFrom);
        this.dateToQuery = this.parseDate(this.dateTo);
        this.selectedStatus = this.status === null ? '' : String(this.status);
        this.selectedApproval = this.approvalStatus === null ? '' : String(this.approvalStatus);
        this.selectedUser = this.addedByUser;
      }
    }

    this.loadTeamUsers();
    this.loadList();
    this.loadAllUsers();
  }

  togglePanel(): void {
    this.isPanelVisible = !this.isPanelVisible;
  }

  // ===================== TEAM =====================
  get showAddedBy(): boolean {
    return this.isApprover || this.isSystemAdmin || this.teamIds.length > 0;
  }

  get columns() {
    return this.showAddedBy ? this.approverColumns : this.baseColumns;
  }

  private loadTeamUsers(): void {
    if (!this.dropdownIds.length) {
      this.teamUsers = [];
      return;
    }
    this.dataProvider.getReimbursementTeamUsers(this.dropdownIds).subscribe({
      next: (res: any) => {
        const rows: any[] = Array.isArray(res?.data) ? res.data : [];
        const seen = new Set<number>();
        this.teamUsers = rows
          .filter((u) => u?.userId != null && !seen.has(u.userId) && seen.add(u.userId))
          .map((u) => ({
            userId: Number(u.userId),
            name: (u.name || '').trim() || `User ${u.userId}`,
          }))
          // .sort((a, b) => a.name.localeCompare(b.name));
      },
      error: (err) => {
        console.error('Failed to load team users', err);
        this.teamUsers = [];
      },
    });
  }

  private buildAddedByIds(): number[] | null {
    const me = this.userId as number;
    if (this.addedByUser === -2) {
      return [me]; // Self
    }
    if (this.addedByUser > 0) {
      return [this.addedByUser]; // one person picked
    }
    // All (-1): approvers and System Admin see everything; others send self + direct reports
    return this.isApprover || this.isSystemAdmin ? null : [me, ...this.dropdownIds];
  }

  private shouldIncludeTeam(): boolean {
    if (this.isSystemAdmin) {
      return false;
    }
    return this.addedByUser > 0; // expand only when a person is picked in the dropdown
  }

  loadList(): void {
    this.loading = true;

    this.dataProvider
      .getReimbursementList({
        page: this.currentPage,
        size: this.recordsPerPage,
        addedByIds: this.buildAddedByIds(),
        // includeTeam: this.addedByUser > 0, // a person was picked: include everyone under them
        includeTeam: this.shouldIncludeTeam(),
        isAdmin: this.isSystemAdmin || this.isApprover ? 'Y' : 'N', // add
        userId: this.userId,
        remarks: this.remarks,
        dateFrom: this.dateFrom,
        dateTo: this.dateTo,
        status: this.status,
        approvalStatus: this.approvalStatus,
      })
      .subscribe({
        next: (res: any) => {
          const p = res?.data;
          this.list = p?.content ?? [];
          this.totalElements = p?.totalElements ?? 0;
          this.loading = false;
        },
        error: (err) => {
          console.error('Failed to load reimbursements', err);
          this.list = [];
          this.totalElements = 0;
          this.loading = false;
        },
      });
  }

  onSearch(): void {
    this.remarks = this.remarksQuery.trim();
    this.dateFrom = this.dateFromQuery ? this.formatDateForApi(this.dateFromQuery) : '';
    this.dateTo = this.dateToQuery ? this.formatDateForApi(this.dateToQuery) : '';
    this.status = this.selectedStatus === '' ? null : +this.selectedStatus;
    this.approvalStatus = this.selectedApproval === '' ? null : +this.selectedApproval;
    this.addedByUser = this.selectedUser;
    this.currentPage = 1;
    this.saveFilter();
    this.loadList();
  }

  clearFilters(): void {
    this.remarksQuery = '';
    this.dateFromQuery = null;
    this.dateToQuery = null;
    this.selectedStatus = '';
    this.selectedApproval = '';
    this.selectedUser = -1;
    this.onSearch();
  }

  clearDate(which: 'from' | 'to', event: Event): void {
    event.stopPropagation();
    if (which === 'from') {
      this.dateFromQuery = null;
    } else {
      this.dateToQuery = null;
    }
  }

  // ===================== PAGINATION =====================
  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalElements / this.recordsPerPage));
  }

  get startIndex(): number {
    return (this.currentPage - 1) * this.recordsPerPage;
  }

  get recordSummary(): string {
    const total = this.totalElements;
    const start = total === 0 ? 0 : this.startIndex + 1;
    const end = Math.min(this.currentPage * this.recordsPerPage, total);
    return `Page ${this.currentPage} of ${this.totalPages}, (${start} - ${end} of ${total} record${total > 1 ? 's' : ''})`;
  }

  pages(): number[] {
    const delta = 5;
    const start = Math.max(1, this.currentPage - delta);
    const end = Math.min(this.totalPages, this.currentPage + delta);
    const arr: number[] = [];
    for (let i = start; i <= end; i++) {
      arr.push(i);
    }
    return arr;
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages || p === this.currentPage) {
      return;
    }
    this.currentPage = p;
    this.saveFilter();
    this.loadList();
  }

  goToFirstPage(): void {
    this.goToPage(1);
  }

  goToLastPage(): void {
    this.goToPage(this.totalPages);
  }

  // ===================== SORT (current page) =====================
  sortData(column: string): void {
    if (!column) {
      return;
    }
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    this.list.sort((a: any, b: any) => {
      let valA = a[column] ?? '';
      let valB = b[column] ?? '';
      if (column === 'amount' || column === 'status' || column === 'approvalStatus') {
        valA = Number(valA);
        valB = Number(valB);
      } else {
        valA = valA.toString().toLowerCase();
        valB = valB.toString().toLowerCase();
      }
      if (valA < valB) {
        return this.sortDirection === 'asc' ? -1 : 1;
      }
      if (valA > valB) {
        return this.sortDirection === 'asc' ? 1 : -1;
      }
      return 0;
    });
  }

  // ===================== ACTIONS =====================
  private saveFilter(): void {
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.setItem(
        this.filterKey,
        JSON.stringify({
          currentPage: this.currentPage,
          remarks: this.remarks,
          dateFrom: this.dateFrom,
          dateTo: this.dateTo,
          status: this.status,
          approvalStatus: this.approvalStatus,
          addedByUser: this.addedByUser,
        }),
      );
    }
  }

  addNew(): void {
    this.saveFilter();
    this.router.navigate(['/add-reimbursement']);
  }

  view(row: any): void {
    this.saveFilter();
    this.router.navigate(['/view-reimbursement', row.reimbursementId]);
  }

  edit(row: any): void {
    this.saveFilter();
    this.router.navigate(['/edit-reimbursement', row.reimbursementId]);
  }

  // canEdit(row: any): boolean {
  //   return row.approvalStatus === 0 && (this.isApprover || row.addedBy === this.userId);
  // }
  canEdit(row: any): boolean {
  return (
    Number(row.status) !== 3 && // deleted records cannot be edited or deleted
    Number(row.approvalStatus) === 0 &&
    (this.isApprover || Number(row.addedBy) === this.userId)
  );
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

  remove(row: any): void {
    Swal.fire({
      title: 'Are you sure?',
      text: 'Do you want to delete this reimbursement?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete',
      cancelButtonText: 'Cancel',
    }).then((result) => {
      if (!result.isConfirmed) {
        return;
      }
      this.dataProvider.deleteReimbursement(row.reimbursementId).subscribe({
        next: (res: any) => {
          if (res?.success === false) {
            Swal.fire('Error', res.message || 'Delete failed.', 'error');
            return;
          }
          if (this.list.length === 1 && this.currentPage > 1) {
            this.currentPage--;
          }
          this.loadList();
        },
        error: (err) => Swal.fire('Error', err?.error?.message || 'Delete failed.', 'error'),
      });
    });
  }

  approvalText(s: number): string {
    return s === 1 ? 'Approved' : s === 2 ? 'Rejected' : 'Pending';
  }

  approvalClass(s: number): string {
    return s === 1 ? 'status-active' : s === 2 ? 'status-deleted' : 'status-pending';
  }

  statusText(s: number): string {
    return s === 3 ? 'Deleted' : s === 2 ? 'Inactive' : 'Active';
  }

  statusClass(s: number): string {
    return s === 3 ? 'status-deleted' : s === 2 ? 'status-inactive' : 'status-active';
  }

  fileIcon(name: string): string {
    return (name || '').toLowerCase().endsWith('.pdf') ? 'fa-file-pdf' : 'fa-image';
  }

  // ===================== DATE HELPERS =====================
  private formatDateForApi(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private parseDate(value: any): Date | null {
    if (!value) {
      return null;
    }
    const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }

  dropdownIds: number[] = []; // direct reports only, used for the dropdown

  private loadAllUsers(): void {
    if (!this.isSystemAdmin) {
      return;
    }
    this.dataProvider.getallUsers().subscribe({
      next: (res: any) => {
        const rows: any[] = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        const seen = new Set<number>();
        this.allUsers = rows
          .filter((u) => u?.userId != null && !seen.has(u.userId) && seen.add(u.userId))
          .map((u) => ({
            userId: Number(u.userId),
            name: ((u.firstName ?? u.name) || '').trim() || `User ${u.userId}`,
          }))
          // .sort((a, b) => a.name.localeCompare(b.name));
      },
      error: (err) => {
        console.error('Failed to load users', err);
        this.allUsers = [];
      },
    });
  }

  // ===================== SEARCHABLE USER DROPDOWN =====================
userDropdownOpen = false;
userSearch = '';

// admin sees all users, others see their direct reports
get userOptions(): { userId: number; name: string }[] {
  return this.isSystemAdmin ? this.allUsers : this.teamUsers;
}

get filteredUserOptions(): { userId: number; name: string }[] {
  const q = this.userSearch.trim().toLowerCase();
  return q ? this.userOptions.filter((u) => u.name.toLowerCase().includes(q)) : this.userOptions;
}

get allUsersLabel(): string {
  return this.isSystemAdmin ? 'All Users' : 'All';
}

get selectedUserName(): string {
  if (this.selectedUser === -2) {
    return 'Self';
  }
  return this.userOptions.find((u) => u.userId === this.selectedUser)?.name ?? this.allUsersLabel;
}

toggleUserDropdown(): void {
  this.userDropdownOpen = !this.userDropdownOpen;
  this.userSearch = '';
}

selectUser(userId: number): void {
  this.closeUserDropdown();
  if (userId !== this.selectedUser) {
    this.selectedUser = userId;
    this.onSearch();
  }
}

// close when clicking outside or pressing Esc
@HostListener('document:click')
@HostListener('document:keydown.escape')
closeUserDropdown(): void {
  this.userDropdownOpen = false;
  this.userSearch = '';
}

  //Approval
  showApprovalModal = false;
  selectedRow: any = null;
  approvalAction = 1; // 1 = approve, 2 = reject
  approvalRemarks = '';
  approvalSubmitted = false;
  isSavingApproval = false;

  // canApprove(row: any): boolean {
  //   return Number(row.approvalStatus) === 0 && Number(row.addedBy) !== this.userId && row.status !== 3; // not deleted
  // }

// canApprove(row: any): boolean {
//   return (
//     Number(row.approvalStatus) === 0 &&
//     Number(row.status) !== 3 &&
//     (Number(this.designationId) === 2 || this.isSystemAdmin)
//   );
// }

canApprove(row: any): boolean {
  if (Number(row.approvalStatus) !== 0 || Number(row.status) === 3) {
    return false;
  }

  // Designation 2 and admin can approve any claim, including their own
  if (Number(this.designationId) === 2 || this.isSystemAdmin) {
    return true;
  }

  // Everyone else can approve only claims added by someone else
  return Number(row.addedBy) !== Number(this.userId);
}
  get isUpdate(): boolean {
    return !!this.selectedRow && this.selectedRow.approvalStatus !== 0;
  }

  get modalTitle(): string {
    const action = this.approvalAction === 1 ? 'Approve' : 'Reject';
    return this.isUpdate ? `Update Decision: ${action} Reimbursement` : `${action} Reimbursement`;
  }

  openApprovalModal(row: any): void {
    this.selectedRow = row;
    this.approvalRemarks = '';
    this.approvalSubmitted = false;
    this.showApprovalModal = true;
  }

  closeApprovalModal(): void {
    if (this.isSavingApproval) {
      return;
    }
    this.showApprovalModal = false;
    this.selectedRow = null;
  }

  submitApproval(action: number): void {
    if (this.isSavingApproval || !this.selectedRow) {
      return;
    }
    this.approvalAction = action; // 1 = approve, 2 = reject
    this.approvalSubmitted = true;
    const remarks = this.approvalRemarks.trim();

    if (action === 2 && !remarks) {
      return; // remarks required for reject
    }

    this.isSavingApproval = true;
    this.dataProvider.updateReimbursementApproval(this.selectedRow.reimbursementId, action, remarks, this.userId).subscribe({
      next: (res: any) => {
        this.isSavingApproval = false;
        if (res?.success === false) {
          Swal.fire('Error', res.message || 'Operation failed.', 'error');
          return;
        }
        this.showApprovalModal = false;
        this.selectedRow = null;
        Swal.fire('Success', res?.message || 'Updated successfully', 'success');
        this.loadList();
      },
      error: (err) => {
        this.isSavingApproval = false;
        Swal.fire('Error', err?.error?.message || 'Operation failed.', 'error');
      },
    });
  }

  remarksRow: any = null;

openRemarksModal(row: any): void {
  this.remarksRow = row;
}

closeRemarksModal(): void {
  this.remarksRow = null;
}
}
