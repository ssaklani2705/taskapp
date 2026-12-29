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

interface NamedUser {
  userId: number;
  name: string;
}

type LoginLevel = 1 | 2 | 3 | 4;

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
  financeType: number = -1;
  list: any[] = [];
  addedByUsers: NamedUser[] = [];
  tlUsers: NamedUser[] = [];
  execUsers: NamedUser[] = [];
  loading = false;
  isPanelVisible = true;

  selAddedBy = -1;
  selTl = -1;
  selExec = -1;
  level: LoginLevel = 4;

  openDropdown: 'addedBy' | 'tl' | 'exec' | null = null;
  dropdownSearch = '';

  private tlids: number[] = [];
  private eids: number[] = [];
  private addedByIds: number[] = [];

  private usersById = new Map<number, NamedUser>();
  private childrenOf = new Map<number, number[]>();

  currentPage = 1;
  recordsPerPage: number = environment.recordsPerPage;
  totalElements = 0;

  remarksQuery = '';
  dateFromQuery: Date | null = null;
  dateToQuery: Date | null = null;
  selectedStatus = '';
  selectedApproval = '';
  selectedUser = -1;

  remarks = '';
  dateFrom = '';
  dateTo = '';
  status: number | null = null;
  approvalStatus: number | null = null;
  addedByUser = -1;

  maxDate: Date = new Date();

  userId: number | null = null;
  designationId: number | null = null;
  isApprover = false;

  teamIds: number[] = [];
  teamUsers: { userId: number; name: string }[] = [];

  sortColumn = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  filterKey = 'REIMBURSEMENT_FILTER';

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

  allUsers: { userId: number; name: string }[] = [];
  isSystemAdmin = false;

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.userId = Number(sessionStorage.getItem('userId')) || null;
      this.designationId = Number(sessionStorage.getItem('designationId')) || null;
      this.isApprover = sessionStorage.getItem('loginType') === 'admin';
      this.isSystemAdmin = sessionStorage.getItem('isAdmin') === 'Y';

      // const sub = JSON.parse(sessionStorage.getItem('subordinates') || '{}');
      // const dids: number[] = sub.dids || [];
      // const tlids: number[] = sub.tlids || [];
      // const eids: number[] = sub.eids || [];

      // this.teamIds = [...dids, ...tlids, ...eids];
      // this.dropdownIds = dids.length ? dids : tlids.length ? tlids : eids;

      const sub = JSON.parse(sessionStorage.getItem('subordinates') || '{}');

      const dids: number[] = sub.dids || [];
      this.tlids = sub.tlids || [];
      this.eids = sub.eids || [];

      this.teamIds = [...dids, ...this.tlids, ...this.eids];

      this.dropdownIds = dids.length ? dids : this.tlids.length ? this.tlids : this.eids;

      const lt = Number(sub.loginType);
      this.level = (lt >= 1 && lt <= 4 ? lt : 4) as LoginLevel;

      if (this.isSystemAdmin) {
        this.level = 1;
      }

      this.addedByIds = this.level === 1 ? dids : this.level === 2 ? this.tlids : this.level === 3 ? this.eids : [];

      const saved = sessionStorage.getItem(this.filterKey);
      if (saved) {
        const s = JSON.parse(saved);
        this.financeType = s.financeType ?? -1;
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
    this.loadTeamTree();
    this.loadAllUsers();
    this.loadList();
  }

  togglePanel(): void {
    this.isPanelVisible = !this.isPanelVisible;
  }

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
          }));
      },
      error: (err) => {
        console.error('Failed to load team users', err);
        this.teamUsers = [];
      },
    });
  }

  // private buildAddedByIds(): number[] | null {
  //   const me = this.userId as number;
  //   if (this.addedByUser === -2) {
  //     return [me];
  //   }
  //   if (this.addedByUser > 0) {
  //     return [this.addedByUser];
  //   }

  //   return this.isApprover || this.isSystemAdmin ? null : [me, ...this.dropdownIds];
  // }

  // private shouldIncludeTeam(): boolean {
  //   if (this.isSystemAdmin) {
  //     return false;
  //   }
  //   return this.addedByUser > 0;
  // }

  private buildAddedByIds(): number[] | null {
    const me = this.userId;

    if (me == null) {
      return null;
    }

    // Existing User dropdown takes priority when selected.
    if (this.selectedUser === -2) {
      return [me];
    }

    if (this.selectedUser > 0) {
      return [this.selectedUser];
    }

    // New hierarchy filters
    if (this.selAddedBy === -2) {
      return [me];
    }

    if (this.selExec > 0) {
      return [this.selExec];
    }

    if (this.selTl > 0) {
      return [this.selTl];
    }

    if (this.selAddedBy > 0) {
      return [this.selAddedBy];
    }

    if (this.isSystemAdmin || this.isApprover) {
      return null;
    }

    return [...new Set([me, ...this.teamIds])];
  }

  private shouldIncludeTeam(): boolean {
    // Existing User dropdown: exact user only
    if (this.selectedUser !== -1) {
      return false;
    }

    // Self
    if (this.selAddedBy === -2) {
      return false;
    }

    // Executive: exact user only
    if (this.selExec > 0) {
      return false;
    }

    // Director or TL: include descendants
    return this.selAddedBy > 0 || this.selTl > 0;
  }

  loadList(): void {
    this.loading = true;

    this.dataProvider
      .getReimbursementList({
        page: this.currentPage,
        size: this.recordsPerPage,
        addedByIds: this.buildAddedByIds(),
        includeTeam: this.shouldIncludeTeam(),
        isAdmin: this.isSystemAdmin || this.isApprover ? 'Y' : 'N',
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
    this.financeType = -1;
    this.remarksQuery = '';
    this.dateFromQuery = null;
    this.dateToQuery = null;
    this.selectedStatus = '';
    this.selectedApproval = '';
    this.selectedUser = -1;

    this.selAddedBy = -1;
    this.selTl = -1;
    this.selExec = -1;

    this.addedByUser = -1;

    this.refreshDropdowns();

    this.onSearch();
  }

  clearDate(which: 'from' | 'to', event: Event): void {
    event.stopPropagation();
    this.financeType = -1;
    if (which === 'from') {
      this.dateFromQuery = null;
    } else {
      this.dateToQuery = null;
    }
  }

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
          financeType: this.financeType,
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

  canEdit(row: any): boolean {
    return Number(row.status) !== 3 && Number(row.approvalStatus) === 0 && (this.isApprover || Number(row.addedBy) === this.userId);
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

  dropdownIds: number[] = [];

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
          }));
      },
      error: (err) => {
        console.error('Failed to load users', err);
        this.allUsers = [];
      },
    });
  }

  userDropdownOpen = false;
  userSearch = '';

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

      // Clear new hierarchy selections
      this.selAddedBy = -1;
      this.selTl = -1;
      this.selExec = -1;

      this.refreshDropdowns();
      this.onSearch();
    }
  }

  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  closeUserDropdown(): void {
    this.userDropdownOpen = false;
    this.userSearch = '';
  }

  showApprovalModal = false;
  selectedRow: any = null;
  approvalAction = 1;
  approvalRemarks = '';
  approvalSubmitted = false;
  isSavingApproval = false;

  canApprove(row: any): boolean {
    if (Number(row.approvalStatus) !== 0 || Number(row.status) === 3) {
      return false;
    }

    if (Number(this.designationId) === 2 || this.isSystemAdmin) {
      return true;
    }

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
    this.approvalAction = action;
    this.approvalSubmitted = true;
    const remarks = this.approvalRemarks.trim();

    if (action === 2 && !remarks) {
      return;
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

  selectedName(users: NamedUser[], id: number, allLabel: string): string {
    if (id === -2) {
      return 'Self';
    }
    return users.find((u) => u.userId === id)?.name ?? allLabel;
  }

  toggleDropdown(name: 'addedBy' | 'tl' | 'exec'): void {
    this.openDropdown = this.openDropdown === name ? null : name;
    this.dropdownSearch = '';
  }

  filterUsers(users: NamedUser[]): NamedUser[] {
    const q = this.dropdownSearch.trim().toLowerCase();
    return q ? users.filter((u) => u.name.toLowerCase().includes(q)) : users;
  }

  selectAddedBy(userId: number): void {
    this.closeDropdowns();
    if (userId !== this.selAddedBy) {
      this.onAddedByChange(userId);
    }
  }

  selectTl(userId: number): void {
    this.closeDropdowns();
    if (userId !== this.selTl) {
      this.onTlChange(userId);
    }
  }

  selectExec(userId: number): void {
    this.closeDropdowns();
    if (userId !== this.selExec) {
      this.onExecChange(userId);
    }
  }

  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  closeDropdowns(): void {
    this.openDropdown = null;
    this.dropdownSearch = '';
  }

  onAddedByChange(userId: number): void {
    this.selAddedBy = userId;
    this.selTl = -1;
    this.selExec = -1;

    // Clear existing User filter
    this.selectedUser = -1;
    this.addedByUser = -1;

    this.refreshDropdowns();
    this.onSearch();
  }

  onTlChange(userId: number): void {
    this.selTl = userId;
    this.selExec = -1;

    this.selectedUser = -1;
    this.addedByUser = -1;

    this.refreshDropdowns();
    this.onSearch();
  }

  onExecChange(userId: number): void {
    this.selExec = userId;

    this.selectedUser = -1;
    this.addedByUser = -1;

    this.onSearch();
  }

  private refreshDropdowns(): void {
    this.addedByUsers = this.toUsers(this.addedByIds);

    if (this.selAddedBy === -2) {
      this.tlUsers = [];
      this.execUsers = [];
      return;
    }

    let tlIds = this.tlids;
    if (this.selAddedBy > 0) {
      const under = this.descendants(this.selAddedBy);
      tlIds = this.tlids.filter((id) => under.has(id));
    }
    this.tlUsers = this.toUsers(tlIds);

    let execIds = this.eids;
    const parent = this.selTl > 0 ? this.selTl : this.selAddedBy > 0 ? this.selAddedBy : 0;
    if (parent > 0) {
      const under = this.descendants(parent);
      execIds = this.eids.filter((id) => under.has(id));
    }
    this.execUsers = this.toUsers(execIds);
  }

  private descendants(rootId: number): Set<number> {
    const out = new Set<number>();
    let level = [rootId];
    while (level.length) {
      const next: number[] = [];
      for (const id of level) {
        for (const c of this.childrenOf.get(id) || []) {
          if (!out.has(c)) {
            out.add(c);
            next.push(c);
          }
        }
      }
      level = next;
    }
    return out;
  }

  private toUsers(ids: number[]): NamedUser[] {
    return ids
      .map((id) => this.usersById.get(id))
      .filter((u): u is NamedUser => !!u)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  get showAddedBy1(): boolean {
    return this.level === 1 || this.level === 2;
  }

  get showTl(): boolean {
    return this.level === 1 || this.level === 2;
  }

  get showExec(): boolean {
    return this.level === 1 || this.level === 2;
  }
  get childDisabled(): boolean {
    return this.selAddedBy === -2;
  }

  private loadTeamTree(): void {
    if (!this.teamIds.length) {
      this.refreshDropdowns();
      return;
    }

    this.dataProvider.getReimbursementTeamTree(this.teamIds).subscribe({
      next: (res: any) => {
        const rows: any[] = Array.isArray(res?.data) ? res.data : [];

        this.usersById.clear();
        this.childrenOf.clear();

        rows.forEach((u) => {
          if (u?.userId == null) {
            return;
          }

          const id = Number(u.userId);

          this.usersById.set(id, {
            userId: id,
            name: (u.name || '').trim() || `User ${id}`,
          });

          if (u.reportingId != null) {
            const parent = Number(u.reportingId);
            const children = this.childrenOf.get(parent) || [];

            children.push(id);
            this.childrenOf.set(parent, children);
          }
        });

        this.refreshDropdowns();
      },
      error: (err) => {
        console.error('Failed to load reimbursement team tree', err);
      },
    });
  }

  onFinanceChange(type: number): void {
    this.financeType = Number(type);

    if (this.financeType === -1) {
      this.dateFromQuery = null;
      this.dateToQuery = null;
    } else {
      const [from, to] = this.getFromDateToDate(this.financeType);
      this.dateFromQuery = from;
      // reimbursements can't be future dated, so stop at today
      this.dateToQuery = to > this.maxDate ? new Date(this.maxDate) : to;
    }

    this.onSearch(); // resets to page 1, saves the filter and reloads the list
  }

  // a period that has not started yet
  isFuturePeriod(type: number): boolean {
    return this.getFromDateToDate(type)[0] > this.maxDate;
  }
  private getFromDateToDate(type: number): [Date, Date] {
    const now = new Date();

    // financial year runs April to March
    const fy = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;

    switch (type) {
      case 1: // Finance Year
        return [new Date(fy, 3, 1), new Date(fy + 1, 2, 31)];
      case 2: // Quarter-1
        return [new Date(fy, 3, 1), new Date(fy, 5, 30)];
      case 3: // Quarter-2
        return [new Date(fy, 6, 1), new Date(fy, 8, 30)];
      case 4: // Quarter-3
        return [new Date(fy, 9, 1), new Date(fy, 11, 31)];
      case 5: // Quarter-4
        return [new Date(fy + 1, 0, 1), new Date(fy + 1, 2, 31)];
      default:
        return [new Date(), new Date()];
    }
  }
}
