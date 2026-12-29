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
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';

interface NamedUser {
  userId: number;
  name: string;
}

interface SummaryRow {
  addedBy: number;
  addedByName: string;
  totalRequest: number;
  amount: number;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
  approvedAmount: number;
  pendingAmount: number;
  rejectedAmount: number;
}

type LoginLevel = 1 | 2 | 3 | 4;

@Component({
  selector: 'app-reimbursement-summary',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatDatepickerModule, MatNativeDateModule, MatCardModule, MatDividerModule],
  templateUrl: './reimbursement-summary.html',
  styleUrl: './reimbursement-summary.scss',
  providers: [
    { provide: DateAdapter, useClass: MyDateAdapter },
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' },
  ],
})
export class ReimbursementSummary implements OnInit {
  financeType = -1;
  rows: SummaryRow[] = [];
  loading = false;
  isPanelVisible = true;

  currentPage = 1;
  recordsPerPage: number = environment.recordsPerPage;

  dateFromQuery: Date | null = null;
  dateToQuery: Date | null = null;
  selAddedBy = -1; // -1 All, -2 Self, or user id (Director / TL / Executive, depending on level)
  selTl = -1; // -1 All, or TL id          (level 1 only)
  selExec = -1; // -1 All, or Executive id  (level 1 and 2)

  dateFrom = '';
  dateTo = '';

  maxDate: Date = new Date();

  userId: number | null = null;
  isSystemAdmin = false;
  level: LoginLevel = 4;

  private dids: number[] = [];
  private tlids: number[] = [];
  private eids: number[] = [];
  private teamIds: number[] = []; // everyone below
  private addedByIds: number[] = []; // direct reports (Added By dropdown)

  // team tree (userId -> user, userId -> direct reports)
  private usersById = new Map<number, NamedUser>();
  private childrenOf = new Map<number, number[]>();

  // dropdown lists
  addedByUsers: NamedUser[] = [];
  tlUsers: NamedUser[] = [];
  execUsers: NamedUser[] = [];

  // searchable dropdowns: only one is open at a time
  openDropdown: 'addedBy' | 'tl' | 'exec' | null = null;
  dropdownSearch = '';

  sortColumn = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  columns: {
    key: string;
    label: string;
    sortable: boolean;
  }[] = [
    { key: 'addedByName', label: 'User', sortable: false },
    { key: 'totalRequest', label: 'Total Request', sortable: true },
    { key: 'amount', label: 'Amount', sortable: true },
    { key: 'approvedCount', label: 'Approved Count', sortable: true },
    { key: 'pendingCount', label: 'Pending Count', sortable: true },
    { key: 'rejectedCount', label: 'Rejected Count', sortable: true },
    { key: 'approvedAmount', label: 'Approved Amount', sortable: true },
    { key: 'pendingAmount', label: 'Pending Amount', sortable: true },
    { key: 'rejectedAmount', label: 'Rejected Amount', sortable: true },
  ];

  constructor(
    private dataProvider: DataProviderService,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {
    this.maxDate.setHours(0, 0, 0, 0);
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.userId = Number(sessionStorage.getItem('userId')) || null;
      this.isSystemAdmin = sessionStorage.getItem('isAdmin') === 'Y';

      const sub = JSON.parse(sessionStorage.getItem('subordinates') || '{}');
      this.dids = sub.dids || [];
      this.tlids = sub.tlids || [];
      this.eids = sub.eids || [];
      this.teamIds = [...this.dids, ...this.tlids, ...this.eids];

      const lt = Number(sub.loginType);
      this.level = (lt >= 1 && lt <= 4 ? lt : 4) as LoginLevel;
      if (this.isSystemAdmin) {
        this.level = 1; // Admin is treated as CGM & Admin
      }

      // Added By dropdown: 1 -> Directors, 2 -> TLs, 3 -> Executives
      this.addedByIds = this.level === 1 ? this.dids : this.level === 2 ? this.tlids : this.level === 3 ? this.eids : [];
    }

    this.loadTeamTree();
    this.loadSummary();
  }

  togglePanel(): void {
    this.isPanelVisible = !this.isPanelVisible;
  }

  // ===================== DROPDOWN VISIBILITY =====================
  get showAddedBy(): boolean {
    return this.level <= 3; // CGM & Admin, Director, TL
  }
  get showTl(): boolean {
    return this.level === 1; // CGM & Admin
  }
  get showExec(): boolean {
    return this.level <= 2; // CGM & Admin, Director
  }
  // CGM & Admin see every user on "All"
  get canSeeAll(): boolean {
    return this.level === 1;
  }
  // when "Self" is picked the child dropdowns do not apply
  get childDisabled(): boolean {
    return this.selAddedBy === -2;
  }

  // ===================== TEAM TREE =====================
  private loadTeamTree(): void {
    if (!this.teamIds.length) {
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
          this.usersById.set(id, { userId: id, name: (u.name || '').trim() || `User ${id}` });
          if (u.reportingId != null) {
            const parent = Number(u.reportingId);
            const list = this.childrenOf.get(parent) || [];
            list.push(id);
            this.childrenOf.set(parent, list);
          }
        });

        this.refreshDropdowns();
      },
      error: (err) => console.error('Failed to load team tree', err),
    });
  }

  // everyone below a user (any depth)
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

  // rebuild the TL and Executive lists from the current selections
  private refreshDropdowns(): void {
    this.addedByUsers = this.toUsers(this.addedByIds);

    if (this.selAddedBy === -2) {
      this.tlUsers = [];
      this.execUsers = [];
      return;
    }

    // TL list: only TLs under the selected Director
    let tlIds = this.tlids;
    if (this.selAddedBy > 0) {
      const under = this.descendants(this.selAddedBy);
      tlIds = this.tlids.filter((id) => under.has(id));
    }
    this.tlUsers = this.toUsers(tlIds);

    // Executive list: under the selected TL, else under the selected Director/TL (Added By), else all
    let execIds = this.eids;
    const parent = this.selTl > 0 ? this.selTl : this.selAddedBy > 0 ? this.selAddedBy : 0;
    if (parent > 0) {
      const under = this.descendants(parent);
      execIds = this.eids.filter((id) => under.has(id));
    }
    this.execUsers = this.toUsers(execIds);
  }

  // ===================== SEARCHABLE DROPDOWNS =====================
  toggleDropdown(name: 'addedBy' | 'tl' | 'exec'): void {
    this.openDropdown = this.openDropdown === name ? null : name;
    this.dropdownSearch = '';
  }

  filterUsers(users: NamedUser[]): NamedUser[] {
    const q = this.dropdownSearch.trim().toLowerCase();
    return q ? users.filter((u) => u.name.toLowerCase().includes(q)) : users;
  }

  selectedName(users: NamedUser[], id: number, allLabel: string): string {
    if (id === -2) {
      return 'Self';
    }
    return users.find((u) => u.userId === id)?.name ?? allLabel;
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

  // close when clicking outside or pressing Esc
  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  closeDropdowns(): void {
    this.openDropdown = null;
    this.dropdownSearch = '';
  }

  // ===================== DROPDOWN CHANGES =====================
  onAddedByChange(userId: number): void {
    this.selAddedBy = userId;
    this.selTl = -1;
    this.selExec = -1;
    this.refreshDropdowns();
    this.onSearch();
  }

  onTlChange(userId: number): void {
    this.selTl = userId;
    this.selExec = -1;
    this.refreshDropdowns();
    this.onSearch();
  }

  onExecChange(userId: number): void {
    this.selExec = userId;
    this.onSearch();
  }

  // ===================== FILTER -> API PARAMS =====================
  // most specific dropdown wins: Executive > TL > Added By
  private buildScope(): { ids: number[] | null; includeTeam: boolean } {
    const me = this.userId as number;

    if (this.showExec && this.selExec > 0) {
      return { ids: [this.selExec], includeTeam: false };
    }
    if (this.showTl && this.selTl > 0) {
      return { ids: [this.selTl], includeTeam: true }; // TL + executives under TL
    }
    if (this.showAddedBy && this.selAddedBy === -2) {
      return { ids: [me], includeTeam: false }; // Self
    }
    if (this.showAddedBy && this.selAddedBy > 0) {
      return { ids: [this.selAddedBy], includeTeam: true }; // person + everyone under them
    }

    // All
    if (this.canSeeAll) {
      return { ids: null, includeTeam: false }; // CGM & Admin: every user
    }
    return { ids: [me, ...this.teamIds], includeTeam: false }; // self + everyone below
  }

  loadSummary(): void {
    this.loading = true;
    const scope = this.buildScope();

    this.dataProvider
      .getReimbursementSummary({
        addedByIds: scope.ids,
        includeTeam: scope.includeTeam,
        isAdmin: this.canSeeAll ? 'Y' : 'N',
        dateFrom: this.dateFrom,
        dateTo: this.dateTo,
      })
      .subscribe({
        next: (res: any) => {
          this.rows = (Array.isArray(res?.data) ? res.data : []).map((r: any) => ({
            ...r,
            addedByName: r.addedByName || `User ${r.addedBy}`,
          }));
          this.currentPage = 1;
          this.sortColumn = '';
          this.loading = false;
        },
        error: (err) => {
          console.error('Failed to load summary', err);
          this.rows = [];
          this.currentPage = 1;
          this.loading = false;
        },
      });
  }

  onSearch(): void {
    this.dateFrom = this.dateFromQuery ? this.formatDateForApi(this.dateFromQuery) : '';
    this.dateTo = this.dateToQuery ? this.formatDateForApi(this.dateToQuery) : '';
    this.loadSummary();
  }

  clearFilters(): void {
    this.financeType = -1;
    this.dateFromQuery = null;
    this.dateToQuery = null;
    this.selAddedBy = -1;
    this.selTl = -1;
    this.selExec = -1;
    this.refreshDropdowns();
    this.onSearch();
  }

  clearDate(which: 'from' | 'to', event: Event): void {
    this.financeType = -1;
    event.stopPropagation();
    if (which === 'from') {
      this.dateFromQuery = null;
    } else {
      this.dateToQuery = null;
    }
    this.onSearch();
  }

  // ===================== PAGINATION =====================
  get totalElements(): number {
    return this.rows.length;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalElements / this.recordsPerPage));
  }

  get startIndex(): number {
    return (this.currentPage - 1) * this.recordsPerPage;
  }

  get pagedRows(): SummaryRow[] {
    return this.rows.slice(this.startIndex, this.startIndex + this.recordsPerPage);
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
  }

  goToFirstPage(): void {
    this.goToPage(1);
  }

  goToLastPage(): void {
    this.goToPage(this.totalPages);
  }

  // ===================== TOTALS (all pages) =====================
  get totals(): Omit<SummaryRow, 'addedBy' | 'addedByName'> {
    const t = {
      totalRequest: 0,
      amount: 0,
      approvedCount: 0,
      pendingCount: 0,
      rejectedCount: 0,
      approvedAmount: 0,
      pendingAmount: 0,
      rejectedAmount: 0,
    };
    for (const r of this.rows) {
      t.totalRequest += Number(r.totalRequest);
      t.amount += Number(r.amount);
      t.approvedCount += Number(r.approvedCount);
      t.pendingCount += Number(r.pendingCount);
      t.rejectedCount += Number(r.rejectedCount);
      t.approvedAmount += Number(r.approvedAmount);
      t.pendingAmount += Number(r.pendingAmount);
      t.rejectedAmount += Number(r.rejectedAmount);
    }
    return t;
  }

  // ===================== SORT (all rows, then back to page 1) =====================
  sortData(column: string): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    const dir = this.sortDirection === 'asc' ? 1 : -1;
    this.rows = [...this.rows].sort((a: any, b: any) => {
      if (column === 'addedByName') {
        return a[column].toLowerCase().localeCompare(b[column].toLowerCase()) * dir;
      }
      return (Number(a[column]) - Number(b[column])) * dir;
    });
    this.currentPage = 1;
  }

  rowValue(row: any, key: string): any {
    return row[key];
  }

  totalValue(key: string): any {
    return (this.totals as any)[key];
  }

  // isAmountKey(key: string): boolean {
  //   return key.toLowerCase().endsWith('amount');
  // }

  back(): void {
    this.router.navigate(['/reimbursement']);
  }

  private formatDateForApi(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // ===================== EXPORT =====================
  async exportToExcel(): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || this.rows.length === 0) {
      return;
    }

    const XLSX = await import('xlsx');

    const header = this.columns.map((c) => c.label);
    const body = this.rows.map((r: any) => this.columns.map((c) => (c.key === 'addedByName' ? r.addedByName : Number(r[c.key]))));
    const total = this.columns.map((c) => (c.key === 'addedByName' ? 'Total' : Number(this.totalValue(c.key))));

    // add a serial number column in front
    const aoa: any[][] = [['#', ...header], ...body.map((row, i) => [i + 1, ...row]), ['', ...total]];

    const ws = XLSX.utils.aoa_to_sheet(aoa);

    // column widths
    ws['!cols'] = [{ wch: 6 }, ...this.columns.map((c) => ({ wch: c.key === 'addedByName' ? 28 : 18 }))];

    // 2-decimal format on amount columns (data rows + total row)
    const lastRow = aoa.length - 1;
    this.columns.forEach((c, idx) => {
      if (!this.isAmountKey(c.key)) {
        return;
      }
      const col = idx + 1; // +1 for the # column
      for (let r = 1; r <= lastRow; r++) {
        const cell = ws[XLSX.utils.encode_cell({ r, c: col })];
        if (cell) {
          cell.z = '#,##0.00';
        }
      }
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Reimbursement Summary');

    const stamp = this.formatDateForApi(new Date());
    XLSX.writeFile(wb, `Reimbursement_Summary_${stamp}.xlsx`);
  }

  isAmountKey(key: string): boolean {
    return (key ?? '').toLowerCase().includes('amount');
  }

  isCountKey(key: string): boolean {
    return (key ?? '').toLowerCase().includes('count');
  }

  isTotalKey(key: string): boolean {
    return (key ?? '').toLowerCase().includes('total');
  }
  // ===================== FINANCE FILTER =====================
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

    this.onSearch();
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
