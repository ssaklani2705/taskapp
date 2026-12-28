import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, HostListener, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { RouterModule } from '@angular/router';
import { environment } from '../../../environments/environment';
import { DataProviderService } from '../../service/data-provider.service';
import { SESSION_KEYS } from '../../service/session-storage.keys';
import { SessionStorageService } from '../../service/session-storage.service';
import { DateAdapter, MAT_DATE_LOCALE } from '@angular/material/core';
import { MyDateAdapter } from '../../classes/my-date-adapter';
import { OWL_DATE_TIME_FORMATS, OWL_DATE_TIME_LOCALE } from '@danielmoncada/angular-datetime-picker';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import * as XLSX from 'xlsx';
import Swal from 'sweetalert2';
import { MY_DATE_TIME_FORMATS } from '../../features/task/task-index/task-index';
// NOTE: both must be exported from reimbursement-summary.ts

export interface ReOpenRecord {
  taskId: number;
  title: string | null;
  taskStartDate: string | null;
  taskEndDate: string | null;
  assignedToId: number | null;
  assignedToName: string | null;
  reopenById: number | null;
  reopenByName: string | null;
  reopenDate: string;
  description: string | null;
}

export interface ReopenUser {
  userId: number;
  userName: string;
}

type LoginLevel = 1 | 2 | 3 | 4;

interface NamedUser {
  userId: number;
  name: string;
}
@Component({
  selector: 'app-reopen-report',
  imports: [CommonModule, FormsModule, RouterModule, MatCardModule, MatIconModule, MatDividerModule, MatDatepickerModule, MatNativeDateModule, MatFormFieldModule, MatInputModule],
  providers: [
    DatePipe,
    {
      provide: DateAdapter,
      useClass: MyDateAdapter,
    },
    {
      provide: MAT_DATE_LOCALE,
      useValue: 'en-GB',
    },
    {
      provide: OWL_DATE_TIME_LOCALE,
      useValue: 'en-GB',
    },
    {
      provide: OWL_DATE_TIME_FORMATS,
      useValue: MY_DATE_TIME_FORMATS,
    },
  ],
  templateUrl: './reopen-report.html',
  styleUrl: './reopen-report.scss',
})
export class ReopenReport implements OnInit {
  rows: ReOpenRecord[] = [];
  reopenHistory: any = {};

  searchQuery = '';
  search = '';

  // OLD Re-Opened By filter (unchanged)
  selectedReopenBy: number | null = 0;

  currentPage = 1;
  page = 0;
  size: number = environment.size;
  recordsPerPage: number = environment.recordsPerPage;

  totalItems = 0;

  isLoading = false;
  isPanelVisible = true;
  isExporting = false;
  filterKey = SESSION_KEYS.REOPEN_REPORT_FILTER;

  fromDate: Date | null = null;
  toDate: Date | null = null;
  financeType: number = -1;

  // Permissions
  addPer = 'N';
  editPer = 'N';
  deletePer = 'N';
  viewPer = 'N';
  exportExcel = 'N';
  moduleName = '';

  // OLD Re-Opened By dropdown state (unchanged)
  reopenByUsers: ReopenUser[] = [];
  showReopenByDropdown = false;
  reopenBySearchText = '';
  selectedReopenByLabel = '--All Re-Opened By--';

  // NEW Added By / TL / Executives state
  userId: number | null = null;
  isSystemAdmin = false;
  level: LoginLevel = 4;

  selAddedBy = -1; // -1 All, -2 Self, or user id
  selTl = -1;
  selExec = -1;

  private dids: number[] = [];
  private tlids: number[] = [];
  private eids: number[] = [];
  private teamIds: number[] = [];
  private addedByIds: number[] = [];

  private usersById = new Map<number, NamedUser>();
  private childrenOf = new Map<number, number[]>();

  addedByUsers: NamedUser[] = [];
  tlUsers: NamedUser[] = [];
  execUsers: NamedUser[] = [];

  openDropdown: 'addedBy' | 'tl' | 'exec' | null = null;
  dropdownSearch = '';

  constructor(
    private dataprovider: DataProviderService,
    private datePipe: DatePipe,
    private sessionService: SessionStorageService,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {}

  ngOnInit(): void {
    this.sessionService.clearOtherSessions(this.filterKey);

    const s = this.sessionService.getItem(this.filterKey);

    if (isPlatformBrowser(this.platformId)) {
      const storedModules = sessionStorage.getItem('selectedModuleDetail');
      if (storedModules) {
        try {
          const parsed = JSON.parse(storedModules);
          this.moduleName = parsed.name ?? '';
          this.addPer = parsed.addPer ?? 'N';
          this.editPer = parsed.editPer ?? 'N';
          this.deletePer = parsed.deletePer ?? 'N';
          this.viewPer = parsed.viewPer ?? 'N';
          this.exportExcel = parsed.exportExcel ?? 'N';
        } catch (error) {
          console.error('Invalid selectedModuleDetail:', error);
        }
      }

      // login level + team ids (for Added By / TL / Executives)
      this.userId = Number(sessionStorage.getItem('userId')) || null;
      this.isSystemAdmin = sessionStorage.getItem('isAdmin') === 'Y';

      let sub: any = {};
      try {
        sub = JSON.parse(sessionStorage.getItem('subordinates') || '{}');
      } catch {
        sub = {};
      }
      this.dids = sub.dids || [];
      this.tlids = sub.tlids || [];
      this.eids = sub.eids || [];
      this.teamIds = [...this.dids, ...this.tlids, ...this.eids];

      const lt = Number(sub.loginType);
      this.level = (lt >= 1 && lt <= 4 ? lt : 4) as LoginLevel;
      if (this.isSystemAdmin) this.level = 1;

      this.addedByIds = this.level === 1 ? this.dids : this.level === 2 ? this.tlids : this.level === 3 ? this.eids : [];
    }

    if (s) {
      this.currentPage = s.currentPage ?? 1;
      this.page = s.page ?? this.currentPage - 1;
      this.size = s.size ?? environment.size;
      this.recordsPerPage = this.size;
      this.search = s.searchText ?? '';
      this.searchQuery = this.search;

      this.selectedReopenBy = s.reopenBy ?? 0;

      this.selAddedBy = s.selAddedBy ?? -1;
      this.selTl = s.selTl ?? -1;
      this.selExec = s.selExec ?? -1;

      this.fromDate = s.fromDate ? new Date(s.fromDate) : null;
      this.toDate = s.toDate ? new Date(s.toDate) : null;
    }

    this.loadReopenByUsers(); // old
    this.loadTeamTree(); // new
    this.getReOpenReport();
  }

  // getReOpenReport(): void {
  //   this.isLoading = true;

  //   const formattedFromDate = this.fromDate ? this.formatDateForApi(this.fromDate, false) : undefined;
  //   const formattedToDate = this.toDate ? this.formatDateForApi(this.toDate, true) : undefined;

  //   const scope = this.buildScope();

  //   this.dataprovider
  //     .getReopenReport(
  //       this.page,
  //       this.size,
  //       this.search?.trim() || '',
  //       formattedFromDate,
  //       formattedToDate,
  //       this.selectedReopenBy, // old, unchanged
  //       { ids: scope.ids, includeTeam: scope.includeTeam, isAdmin: this.canSeeAll ? 'Y' : 'N' }, // new
  //     )
  //     .subscribe({
  //       next: (response: any) => {
  //         this.isLoading = false;

  //         if (response.success) {
  //           this.rows = response.data || [];
  //           this.totalItems = response.totalItems ?? 0;
  //           this.currentPage = this.page + 1;
  //           this.recordsPerPage = this.size;
  //         } else {
  //           this.rows = [];
  //           this.totalItems = 0;
  //         }
  //       },
  //       error: (error) => {
  //         this.isLoading = false;
  //         console.error('Error fetching reopen report:', error);
  //         this.rows = [];
  //         this.totalItems = 0;
  //       },
  //     });
  // }

  getReOpenReport(): void {
    this.isLoading = true;

    const formattedFromDate = this.fromDate ? this.formatDateForApi(this.fromDate, false) : undefined;
    const formattedToDate = this.toDate ? this.formatDateForApi(this.toDate, true) : undefined;

    this.dataprovider.getReopenReport(this.page, this.size, this.search?.trim() || '', formattedFromDate, formattedToDate, this.selectedReopenBy).subscribe({
      next: (response: any) => {
        this.isLoading = false;

        if (response.success) {
          this.rows = response.data || [];
          this.totalItems = response.totalItems ?? 0;
          this.currentPage = this.page + 1;
          this.recordsPerPage = this.size;
        } else {
          this.rows = [];
          this.totalItems = 0;
        }
      },
      error: (error) => {
        this.isLoading = false;
        console.error('Error fetching reopen report:', error);
        this.rows = [];
        this.totalItems = 0;
      },
    });
  }

  onFinanceChange(type: number): void {
    this.financeType = Number(type);

    if (this.financeType === -1) {
      this.fromDate = null;
      this.toDate = null;
    } else {
      const dates = this.getFromDateToDate(this.financeType);
      this.fromDate = dates[0];
      this.toDate = dates[1];
    }

    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getReOpenReport();
  }

  private getFromDateToDate(type: number): [Date, Date] {
    const now = new Date();

    // Current financial year's starting year.
    const financialYearStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;

    let startDate: Date;
    let endDate: Date;

    switch (type) {
      // Finance Year: April to March
      case 1:
        startDate = new Date(financialYearStart, 3, 1);
        endDate = new Date(financialYearStart + 1, 2, 31);
        break;

      // Quarter-1: April to June
      case 2:
        startDate = new Date(financialYearStart, 3, 1);
        endDate = new Date(financialYearStart, 5, 30);
        break;

      // Quarter-2: July to September
      case 3:
        startDate = new Date(financialYearStart, 6, 1);
        endDate = new Date(financialYearStart, 8, 30);
        break;

      // Quarter-3: October to December
      case 4:
        startDate = new Date(financialYearStart, 9, 1);
        endDate = new Date(financialYearStart, 11, 31);
        break;

      // Quarter-4: January to March
      case 5:
        startDate = new Date(financialYearStart + 1, 0, 1);
        endDate = new Date(financialYearStart + 1, 2, 31);
        break;

      default:
        startDate = new Date();
        endDate = new Date();
        break;
    }

    return [startDate, endDate];
  }

  // ===================== OLD RE-OPENED BY DROPDOWN (unchanged) =====================
  loadReopenByUsers(): void {
    // service filter only for TL
    const serviceId = isPlatformBrowser(this.platformId) && this.level === 3 ? Number(sessionStorage.getItem('serviceId')) || null : null;

    this.dataprovider.getReopenReportReopenedByUsers(serviceId, this.userId ?? 0, this.level, this.teamIds).subscribe({
      next: (response: any[]) => {
        this.reopenByUsers = response || [];

        if (this.selectedReopenBy) {
          const selected = this.reopenByUsers.find((user) => user.userId === this.selectedReopenBy);
          this.selectedReopenByLabel = selected ? selected.userName : '--All Re Opened By--';
        }
      },
      error: (error) => {
        console.error('Error loading reopened by users:', error);
        this.reopenByUsers = [];
      },
    });
  }

  toggleReopenByDropdown(): void {
    this.showReopenByDropdown = !this.showReopenByDropdown;

    if (!this.showReopenByDropdown) {
      this.reopenBySearchText = '';
    }
  }

  get filteredReopenByUsers(): ReopenUser[] {
    const search = this.reopenBySearchText.trim().toLowerCase();

    if (!search) {
      return this.reopenByUsers;
    }

    return this.reopenByUsers.filter((user) => user.userName?.toLowerCase().includes(search));
  }

  selectReopenBy(item: ReopenUser): void {
    this.selectedReopenBy = item.userId;
    this.selectedReopenByLabel = item.userName;

    this.showReopenByDropdown = false;
    this.reopenBySearchText = '';

    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getReOpenReport();
  }

  clearReopenBy(): void {
    this.selectedReopenBy = 0;
    this.selectedReopenByLabel = '--All Re Opened By--';

    this.showReopenByDropdown = false;
    this.reopenBySearchText = '';

    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getReOpenReport();
  }

  // The only document:click listener: closes all four dropdowns
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    // Keep a list open only when the click is on its own button or panel
    if (!target.closest('.reopen-by-dropdown .cat-trigger, .reopen-by-dropdown .cat-panel')) {
      this.showReopenByDropdown = false;
      this.reopenBySearchText = '';
    }

    if (!target.closest('.hier-dropdown .cat-trigger, .hier-dropdown .cat-panel')) {
      this.closeDropdowns();
    }
  }

  // ===================== NEW ADDED BY / TL / EXECUTIVES =====================
  get showAddedBy(): boolean {
    return this.level <= 3;
  }
  get showTl(): boolean {
    return this.level === 1;
  }
  get showExec(): boolean {
    return this.level <= 2;
  }
  get canSeeAll(): boolean {
    return this.level === 1;
  }
  get childDisabled(): boolean {
    return this.selAddedBy === -2;
  }

  private loadTeamTree(): void {
    if (!this.teamIds.length) return;
    this.dataprovider.getReimbursementTeamTree(this.teamIds).subscribe({
      next: (res: any) => {
        const rows: any[] = Array.isArray(res?.data) ? res.data : [];
        this.usersById.clear();
        this.childrenOf.clear();
        rows.forEach((u) => {
          if (u?.userId == null) return;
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

  private descendants(rootId: number): Set<number> {
    const out = new Set<number>();
    let lvl = [rootId];
    while (lvl.length) {
      const next: number[] = [];
      for (const id of lvl) {
        for (const c of this.childrenOf.get(id) || []) {
          if (!out.has(c)) {
            out.add(c);
            next.push(c);
          }
        }
      }
      lvl = next;
    }
    return out;
  }

  private toUsers(ids: number[]): NamedUser[] {
    return ids
      .map((id) => this.usersById.get(id))
      .filter((u): u is NamedUser => !!u)
      .sort((a, b) => a.name.localeCompare(b.name));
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

  // toggleDropdown(name: 'addedBy' | 'tl' | 'exec'): void {
  //   this.openDropdown = this.openDropdown === name ? null : name;
  //   this.dropdownSearch = '';
  // }

  filterUsers(users: NamedUser[]): NamedUser[] {
    const q = this.dropdownSearch.trim().toLowerCase();
    return q ? users.filter((u) => u.name.toLowerCase().includes(q)) : users;
  }

  selectedName(users: NamedUser[], id: number, allLabel: string): string {
    if (id === -2) return 'Self';
    return users.find((u) => u.userId === id)?.name ?? allLabel;
  }

  selectAddedBy(id: number): void {
    this.closeDropdowns();
    if (id !== this.selAddedBy) {
      this.selAddedBy = id;
      this.selTl = -1;
      this.selExec = -1;
      this.refreshDropdowns();
      this.applyFilter();
    }
  }

  selectTl(id: number): void {
    this.closeDropdowns();
    if (id !== this.selTl) {
      this.selTl = id;
      this.selExec = -1;
      this.refreshDropdowns();
      this.applyFilter();
    }
  }

  selectExec(id: number): void {
    this.closeDropdowns();
    if (id !== this.selExec) {
      this.selExec = id;
      this.applyFilter();
    }
  }

  private applyFilter(): void {
    this.currentPage = 1;
    this.page = 0;
    this.saveFilterState();
    this.getReOpenReport();
  }

  @HostListener('document:keydown.escape')
  closeDropdowns(): void {
    this.openDropdown = null;
    this.dropdownSearch = '';
  }

  // most specific dropdown wins: Executive > TL > Added By
  private buildScope(): { ids: number[] | null; includeTeam: boolean } {
    const me = this.userId as number;
    if (this.showExec && this.selExec > 0) return { ids: [this.selExec], includeTeam: false };
    if (this.showTl && this.selTl > 0) return { ids: [this.selTl], includeTeam: true };
    if (this.showAddedBy && this.selAddedBy === -2) return { ids: [me], includeTeam: false };
    if (this.showAddedBy && this.selAddedBy > 0) return { ids: [this.selAddedBy], includeTeam: true };
    if (this.canSeeAll) return { ids: null, includeTeam: false };
    return { ids: [me, ...this.teamIds], includeTeam: false };
  }

  // ===================== COMMON =====================
  formatDateForApi(date: Date, isToDate: boolean): string {
    const formattedDate = new Date(date);

    if (isToDate) {
      formattedDate.setDate(formattedDate.getDate() + 1);
    }

    const year = formattedDate.getFullYear();
    const month = String(formattedDate.getMonth() + 1).padStart(2, '0');
    const day = String(formattedDate.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}T00:00:00`;
  }

  formatDateTime(date: string | null | undefined): string {
    if (!date) {
      return '-';
    }

    return this.datePipe.transform(date, 'dd-MM-yyyy hh:mm a') ?? '-';
  }

  onSearch(): void {
    this.search = this.searchQuery.trim();
    this.currentPage = 1;
    this.page = 0;
    this.saveFilterState();
    this.getReOpenReport();
  }

  goToPage(pageNumber: number): void {
    if (pageNumber < 1 || pageNumber > this.totalPages) return;
    this.currentPage = pageNumber;
    this.page = pageNumber - 1;
    this.saveFilterState();
    this.getReOpenReport();
  }

  goToFirstPage(): void {
    this.goToPage(1);
  }

  goToLastPage(): void {
    this.goToPage(this.totalPages);
  }

  pages(): number[] {
    const delta = 5;
    const start = Math.max(1, this.currentPage - delta);
    const end = Math.min(this.totalPages, this.currentPage + delta);
    const arr: number[] = [];
    for (let i = start; i <= end; i++) arr.push(i);
    return arr;
  }

  get totalRecords(): number {
    return this.totalItems;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalRecords / this.recordsPerPage));
  }

  get recordSummary(): string {
    const total = this.totalRecords;
    const start = total === 0 ? 0 : (this.currentPage - 1) * this.recordsPerPage + 1;
    const end = Math.min(this.currentPage * this.recordsPerPage, total);
    return `Page ${this.currentPage} of ${this.totalPages}, (${start} - ${end} of ${total} record${total > 1 ? 's' : ''})`;
  }

  togglePanel(): void {
    this.isPanelVisible = !this.isPanelVisible;
  }

  saveFilterState(): void {
    this.sessionService.setItem(this.filterKey, {
      currentPage: this.currentPage,
      page: this.page,
      size: this.size,
      searchText: this.search.trim(),
      fromDate: this.fromDate,
      toDate: this.toDate,
      reopenBy: this.selectedReopenBy, // old
      selAddedBy: this.selAddedBy, // new
      selTl: this.selTl,
      selExec: this.selExec,
    });
  }

  sortColumn: string = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  columns: {
    key: string;
    label: string;
    sortable: boolean;
  }[] = [
    { key: 'taskId', label: 'Task Id', sortable: true },
    { key: 'title', label: 'Title', sortable: true },
    { key: 'taskStartDate', label: 'Task Start Date', sortable: true },
    { key: 'taskEndDate', label: 'Task End Date', sortable: true },
    { key: 'assignedToName', label: 'Assigned To', sortable: true },
    { key: 'reopenByName', label: 'Re-open By', sortable: true },
    { key: 'reopenDate', label: 'Re-open Date', sortable: true },
    { key: 'description', label: 'Description', sortable: true },
  ];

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

    this.rows.sort((a: any, b: any) => {
      let valA = a[column];
      let valB = b[column];

      valA = valA ?? '';
      valB = valB ?? '';

      if (!isNaN(valA) && !isNaN(valB)) {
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

  clearFilters(): void {
    this.searchQuery = '';
    this.search = '';

    this.fromDate = null;
    this.toDate = null;
    this.financeType = -1;

    // old
    this.selectedReopenBy = 0;
    this.selectedReopenByLabel = '--All Re Opened By--';
    this.reopenBySearchText = '';
    this.showReopenByDropdown = false;

    // new
    this.selAddedBy = -1;
    this.selTl = -1;
    this.selExec = -1;
    this.openDropdown = null;
    this.dropdownSearch = '';
    this.refreshDropdowns();

    this.currentPage = 1;
    this.page = 0;

    this.sortColumn = '';
    this.sortDirection = 'asc';

    this.sessionService.removeItem(this.filterKey);

    this.getReOpenReport();
  }

  // exportToCSV(): void {
  //   if (this.totalRecords === 0) {
  //     Swal.fire('No Data', 'No records available for export.', 'info');
  //     return;
  //   }

  //   if (this.isExporting) return;

  //   this.isExporting = true;

  //   const formattedFromDate = this.fromDate ? this.formatDateForApi(this.fromDate, false) : undefined;
  //   const formattedToDate = this.toDate ? this.formatDateForApi(this.toDate, true) : undefined;

  //   const scope = this.buildScope();

  //   this.dataprovider
  //     .getReopenReport(
  //       0,
  //       this.totalRecords, // export everything
  //       this.search?.trim() || '',
  //       formattedFromDate,
  //       formattedToDate,
  //       this.selectedReopenBy, // old, unchanged
  //       { ids: scope.ids, includeTeam: scope.includeTeam, isAdmin: this.canSeeAll ? 'Y' : 'N' }, // new
  //     )
  //     .subscribe({
  //       next: (response: any) => {
  //         this.isExporting = false;

  //         const result = response?.data ?? response;

  //         const allRows: ReOpenRecord[] = Array.isArray(result) ? result : (result?.content ?? []);

  //         if (!allRows.length) {
  //           Swal.fire('No Data', 'No records available for export.', 'info');
  //           return;
  //         }

  //         this.downloadReopenCSV(allRows);
  //       },
  //       error: (err) => {
  //         this.isExporting = false;

  //         console.error('Error exporting reopen report:', err);

  //         Swal.fire('Error', 'Unable to export reopen report.', 'error');
  //       },
  //     });
  // }

  exportToCSV(): void {
    if (this.totalRecords === 0) {
      Swal.fire('No Data', 'No records available for export.', 'info');
      return;
    }

    if (this.isExporting) return;

    this.isExporting = true;

    const formattedFromDate = this.fromDate ? this.formatDateForApi(this.fromDate, false) : undefined;
    const formattedToDate = this.toDate ? this.formatDateForApi(this.toDate, true) : undefined;

    this.dataprovider
      .getReopenReport(
        0,
        this.totalRecords, // export everything
        this.search?.trim() || '',
        formattedFromDate,
        formattedToDate,
        this.selectedReopenBy,
      )
      .subscribe({
        next: (response: any) => {
          this.isExporting = false;

          const result = response?.data ?? response;

          const allRows: ReOpenRecord[] = Array.isArray(result) ? result : (result?.content ?? []);

          if (!allRows.length) {
            Swal.fire('No Data', 'No records available for export.', 'info');
            return;
          }

          this.downloadReopenCSV(allRows);
        },
        error: (err) => {
          this.isExporting = false;

          console.error('Error exporting reopen report:', err);

          Swal.fire('Error', 'Unable to export reopen report.', 'error');
        },
      });
  }

  private downloadReopenCSV(rows: ReOpenRecord[]): void {
    const data = rows.map((r, index) => ({
      'Sr No': index + 1,
      'Task Id': r.taskId ?? '',
      Title: r.title || '',
      'Task Start Date': this.formatDateTime(r.taskStartDate),
      'Task End Date': this.formatDateTime(r.taskEndDate),
      'Assigned To': r.assignedToName?.trim() || 'System',
      'Re-opened By': r.reopenByName?.trim() || 'System',
      'Re-open Date': this.formatDateTime(r.reopenDate),
      Description: r.description || '',
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const csv = XLSX.utils.sheet_to_csv(worksheet);

    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `Reopen_Report.csv`;

    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  toggleDropdown(name: 'addedBy' | 'tl' | 'exec'): void {
    this.openDropdown = this.openDropdown === name ? null : name;
    this.dropdownSearch = '';
    this.showReopenByDropdown = false;
    this.reopenBySearchText = '';
  }
}
