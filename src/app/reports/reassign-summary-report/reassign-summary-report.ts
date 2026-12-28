import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, HostListener, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { RouterModule } from '@angular/router';
import { DateAdapter, MAT_DATE_LOCALE } from '@angular/material/core';
import { OWL_DATE_TIME_FORMATS, OWL_DATE_TIME_LOCALE } from '@danielmoncada/angular-datetime-picker';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import * as XLSX from 'xlsx';
import Swal from 'sweetalert2';
import { forkJoin, Observable } from 'rxjs';
import { MyDateAdapter } from '../../classes/my-date-adapter';
import { MY_DATE_TIME_FORMATS } from '../../features/task/task-index/task-index';
import { DataProviderService } from '../../service/data-provider.service';
import { SessionStorageService } from '../../service/session-storage.service';
import { environment } from '../../../environments/environment';
import { SESSION_KEYS } from '../../service/session-storage.keys';

interface ReassignRow {
  userName: string;
  taskCount: number;
}

interface AssignedUser {
  userId: number;
  firstName: string;
}

interface Department {
  departmentId: number;
  name: string;
}

interface NamedUser {
  userId: number;
  name: string;
}

@Component({
  selector: 'app-reassign-summary-report',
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
  templateUrl: './reassign-summary-report.html',
  styleUrl: './reassign-summary-report.scss',
})
export class ReassignSummaryReport implements OnInit {
  rows: ReassignRow[] = [];
  apiResponse: any = {};

  searchQuery = '';
  search = '';

  currentPage = 1;
  page = 0;
  size: number = environment.size;
  recordsPerPage: number = environment.recordsPerPage;

  isPanelVisible = true;
  filterKey = SESSION_KEYS.REASSIGN_SUMMARY_REPORT;

  fromDate: Date | null = null;
  toDate: Date | null = null;

  financeType = -1;

  selectedTaskCategory = '';
  selectedClientId = 0;
  selectedUserId = 0;

  assignedUsers: AssignedUser[] = [];
  userSearchText = '';
  showUserDropdown = false;
  exportingExcel = false;
  filteredUsers: AssignedUser[] = [];

  // Permissions
  addPer = 'N';
  editPer = 'N';
  deletePer = 'N';
  viewPer = 'N';
  exportExcel = 'N';
  moduleName = '';

  // ===================== DIRECTOR / TL / EXECUTIVE =====================

  loginTypenew = 4;
  selDirector = -1;
  selTl = -1;
  selExec = -1;

  private dids: number[] = [];
  private tlids: number[] = [];
  private eids: number[] = [];
  private teamIds: number[] = [];

  private usersById = new Map<number, NamedUser>();
  private childrenOf = new Map<number, number[]>();

  directorUsers: NamedUser[] = [];
  tlUsers: NamedUser[] = [];
  execUsers: NamedUser[] = [];

  openDropdown: 'director' | 'tl' | 'exec' | null = null;
  dropdownSearch = '';
  selfId = 0;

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
      this.loadHierarchyFromSession();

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
    }

    if (s) {
      this.currentPage = s.currentPage ?? 1;
      this.page = s.page ?? this.currentPage - 1;
      this.size = s.size ?? environment.size;
      this.recordsPerPage = this.size;
      this.search = s.searchText ?? '';
      this.searchQuery = this.search;
      this.userSearchText = this.search;
      this.selectedUserId = s.userId ?? 0;
      this.selectedDepartmentIds = s.departmentIds ?? [];
      this.fromDate = s.fromDate ? new Date(s.fromDate) : null;
      this.toDate = s.toDate ? new Date(s.toDate) : null;
      this.selDirector = Number(s.directorId ?? -1);
      this.selTl = Number(s.tlId ?? -1);
      this.selExec = Number(s.execId ?? -1);
    }

    this.loadTeamTree(); // loads the report once the tree is ready
    this.loadActiveUsers();
    this.loadDepartments();
  }

  getReassignSummaryReport(): void {
    const formattedFromDate = this.fromDate ? (this.datePipe.transform(this.fromDate, 'yyyy-MM-dd') ?? undefined) : undefined;

    const formattedToDate = this.toDate ? (this.datePipe.transform(this.toDate, 'yyyy-MM-dd') ?? undefined) : undefined;

    this.dataprovider.getOldUserTaskCount(this.page, this.size, formattedFromDate, formattedToDate, this.searchQuery.trim(), this.selectedDepartmentIds, this.buildScopeIds()).subscribe({
      next: (response) => {
        this.apiResponse = response;
        this.rows = response?.content ?? [];
      },
      error: (error) => {
        console.error('Error fetching old user task count:', error);
        this.rows = [];
        this.apiResponse = {};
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

    // Reset pagination
    this.currentPage = 1;
    this.page = 0;

    // Save updated filters and reload report
    this.saveFilterState();
    this.getReassignSummaryReport();
  }

  private getFromDateToDate(type: number): [Date, Date] {
    const now = new Date();

    // Determine current financial year's starting year.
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

  loadDepartments(): void {
    this.dataprovider.getReassignSummaryReportDepartments().subscribe({
      next: (response: any[]) => {
        this.departments = (response ?? [])
          .map((item: any) => ({
            departmentId: Number(item.departmentId),
            name: item.name,
          }))
          .filter((department: Department) => Number.isInteger(department.departmentId) && department.departmentId > 0)
          .sort((a, b) => a.name.localeCompare(b.name));

        const availableIds = new Set(this.departments.map((department) => department.departmentId));

        const oldSelection = [...this.selectedDepartmentIds];

        this.selectedDepartmentIds = oldSelection.filter((id) => availableIds.has(id));

        this.saveFilterState();

        if (oldSelection.length !== this.selectedDepartmentIds.length) {
          this.currentPage = 1;
          this.page = 0;
          this.getReassignSummaryReport();
        }
      },
      error: (error) => {
        console.error('Error loading departments:', error);
        this.departments = [];
        this.selectedDepartmentIds = [];
      },
    });
  }

  loadActiveUsers(): void {
    this.dataprovider.getallUsers().subscribe({
      next: (users) => {
        this.assignedUsers = users || [];

        if (this.selectedUserId && !this.userSearchText) {
          const found: any = this.assignedUsers.find((u: any) => u.userId === this.selectedUserId);
          if (found) this.userSearchText = found.firstName;
        }
      },
      error: (err) => console.error('Error loading users:', err),
    });
  }

  onSearch(): void {
    this.searchQuery = this.userSearchText.trim();
    this.search = this.searchQuery;

    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getReassignSummaryReport();
    this.loadDepartments();
  }

  goToPage(pageNumber: number): void {
    if (pageNumber < 1 || pageNumber > this.totalPages) return;

    this.currentPage = pageNumber;
    this.page = pageNumber - 1;
    this.saveFilterState();
    this.getReassignSummaryReport();
  }

  saveFilterState(): void {
    this.sessionService.setItem(this.filterKey, {
      currentPage: this.currentPage,
      page: this.page,
      size: this.size,
      searchText: this.userSearchText.trim(),
      userId: this.selectedUserId,
      departmentIds: this.selectedDepartmentIds,
      fromDate: this.fromDate,
      toDate: this.toDate,
      directorId: this.selDirector,
      tlId: this.selTl,
      execId: this.selExec,
    });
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
    return this.apiResponse?.totalElements || 0;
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

  filterUsers(): void {
    const search = this.userSearchText.toLowerCase().trim();

    if (!search) {
      this.selectedUserId = 0;
      this.filteredUsers = [];
      this.showUserDropdown = false;
      return;
    }

    if (search.length < 3) {
      this.filteredUsers = [];
      this.showUserDropdown = false;
      return;
    }

    this.filteredUsers = this.assignedUsers.filter((u: any) => (u.firstName || '').toLowerCase().includes(search));
    this.showUserDropdown = true;
  }

  selectUser(user: AssignedUser): void {
    this.userSearchText = user.firstName;
    this.selectedUserId = Number(user.userId);
    this.showUserDropdown = false;
    this.onSearch();
  }

  clearUserSearch(): void {
    this.userSearchText = '';
    this.searchQuery = '';
    this.search = '';
    this.selectedUserId = 0;
    this.filteredUsers = [];
    this.showUserDropdown = false;
    this.onSearch();
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.search = '';
    this.userSearchText = '';
    this.financeType = -1;
    this.selectedUserId = 0;

    this.fromDate = null;
    this.toDate = null;

    this.selectedDepartmentIds = [];
    this.showDepartmentDropdown = false;

    this.currentPage = 1;
    this.page = 0;

    this.filteredUsers = [];
    this.userSearchText = '';
    this.showUserDropdown = false;

    this.selDirector = -1;
    this.selTl = -1;
    this.selExec = -1;
    this.closeHierarchyDropdown();
    this.refreshDropdowns();

    this.saveFilterState();
    this.getReassignSummaryReport();
  }

  departments: Department[] = [];
  selectedDepartmentIds: number[] = [];
  showDepartmentDropdown = false;

  onDepartmentChange(departmentId: number, checked: boolean): void {
    if (!Number.isInteger(departmentId) || departmentId <= 0) {
      return;
    }

    if (checked) {
      if (!this.selectedDepartmentIds.includes(departmentId)) {
        this.selectedDepartmentIds = [...this.selectedDepartmentIds, departmentId];
      }
    } else {
      this.selectedDepartmentIds = this.selectedDepartmentIds.filter((id) => id !== departmentId);
    }

    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getReassignSummaryReport();
  }

  clearDepartments(): void {
    this.selectedDepartmentIds = [];
    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getReassignSummaryReport();
  }

  exportToExcel(): void {
    if (this.exportingExcel) {
      return;
    }

    this.exportingExcel = true;

    const fromDate = this.fromDate ? (this.datePipe.transform(this.fromDate, 'yyyy-MM-dd') ?? undefined) : undefined;

    const toDate = this.toDate ? (this.datePipe.transform(this.toDate, 'yyyy-MM-dd') ?? undefined) : undefined;

    const username = this.searchQuery.trim();
    const departmentIds = [...this.selectedDepartmentIds];
    const userIds = this.buildScopeIds();

    this.dataprovider.getOldUserTaskCount(0, this.size, fromDate, toDate, username, departmentIds, userIds).subscribe({
      next: (response: any) => {
        const firstPageData: ReassignRow[] = response?.content ?? [];
        const totalPages = response?.totalPages ?? 1;

        if (totalPages <= 1) {
          this.downloadExcel(firstPageData);
          return;
        }

        const requests: Observable<any>[] = [];

        for (let pageIndex = 1; pageIndex < totalPages; pageIndex++) {
          requests.push(this.dataprovider.getOldUserTaskCount(pageIndex, this.size, fromDate, toDate, username, departmentIds, userIds));
        }

        forkJoin(requests).subscribe({
          next: (responses: any[]) => {
            const allRows: ReassignRow[] = [...firstPageData, ...responses.flatMap((pageResponse: any) => pageResponse?.content ?? [])];

            this.downloadExcel(allRows);
          },
          error: (error) => {
            console.error('Error fetching reassign summary pages for export:', error);

            this.exportingExcel = false;

            Swal.fire({
              icon: 'error',
              title: 'Export Failed',
              text: 'Unable to export the reassign summary report. Please try again.',
            });
          },
        });
      },
      error: (error) => {
        console.error('Error fetching reassign summary report for export:', error);

        this.exportingExcel = false;

        Swal.fire({
          icon: 'error',
          title: 'Export Failed',
          text: 'Unable to fetch the report for Excel export. Please try again.',
        });
      },
    });
  }

  private downloadExcel(data: ReassignRow[]): void {
    try {
      const rows = data.map((row, index) => ({
        '#': index + 1,
        User: row.userName ?? '',
        Count: row.taskCount ?? 0,
      }));

      const worksheet = XLSX.utils.json_to_sheet(rows);

      worksheet['!cols'] = [{ wch: 12 }, { wch: 30 }, { wch: 15 }];

      const workbook = XLSX.utils.book_new();

      XLSX.utils.book_append_sheet(workbook, worksheet, 'Reassign Summary');

      const now = new Date();
      const pad = (value: number) => String(value).padStart(2, '0');

      const timestamp = `${now.getFullYear()}` + `${pad(now.getMonth() + 1)}` + `${pad(now.getDate())}_` + `${pad(now.getHours())}` + `${pad(now.getMinutes())}` + `${pad(now.getSeconds())}`;

      const filename = `Reassign_Summary_Report_${timestamp}.xlsx`;

      XLSX.writeFile(workbook, filename);
    } catch (error) {
      console.error('Error creating Excel file:', error);

      Swal.fire({
        icon: 'error',
        title: 'Export Failed',
        text: 'Unable to create the Excel file. Please try again.',
      });
    } finally {
      this.exportingExcel = false;
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    if (!target.closest('.department-dropdown')) {
      this.showDepartmentDropdown = false;
    }
    if (!target.closest('.hierarchy-dropdown')) {
      this.closeHierarchyDropdown();
    }
  }

  sortColumn: string = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  columns: {
    key: string;
    label: string;
    sortable: boolean;
  }[] = [
    {
      key: 'userName',
      label: 'User',
      sortable: true,
    },
    {
      key: 'taskCount',
      label: 'Count',
      sortable: true,
    },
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

  // ===================== DIRECTOR / TL / EXECUTIVE METHODS =====================

  get showDirector(): boolean {
    return this.loginTypenew === 1;
  }

  get showTl(): boolean {
    return this.loginTypenew === 1 || this.loginTypenew === 2;
  }

  get showExec(): boolean {
    return this.loginTypenew === 1 || this.loginTypenew === 2 || this.loginTypenew === 3;
  }

  private loadHierarchyFromSession(): void {
    this.selfId = Number(sessionStorage.getItem('userId')) || 0;
    let sub: any = {};

    try {
      sub = JSON.parse(sessionStorage.getItem('subordinates') || '{}');
    } catch (error) {
      console.error('Invalid subordinates:', error);
    }

    this.loginTypenew = Number(sub.loginType ?? 4);

    if (sessionStorage.getItem('isAdmin') === 'Y') {
      this.loginTypenew = 1;
    }

    if (this.loginTypenew < 1 || this.loginTypenew > 4) {
      this.loginTypenew = 4;
    }

    this.dids = (sub.dids || []).map(Number);
    this.tlids = (sub.tlids || []).map(Number);
    this.eids = (sub.eids || []).map(Number);
    this.teamIds = [...new Set([...this.dids, ...this.tlids, ...this.eids])];
  }

  private loadTeamTree(): void {
    if (!this.teamIds.length) {
      this.refreshDropdowns();
      this.getReassignSummaryReport();
      return;
    }

    this.dataprovider.getReimbursementTeamTree(this.teamIds).subscribe({
      next: (res: any) => {
        const rows: any[] = Array.isArray(res?.data) ? res.data : [];

        this.usersById.clear();
        this.childrenOf.clear();

        rows.forEach((u: any) => {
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
        this.getReassignSummaryReport();
      },
      error: (error: any) => {
        console.error('Failed to load reassign summary team tree:', error);
        this.refreshDropdowns();
        this.getReassignSummaryReport();
      },
    });
  }

  private descendants(rootId: number): Set<number> {
    const result = new Set<number>();
    let currentLevel = [rootId];

    while (currentLevel.length > 0) {
      const nextLevel: number[] = [];

      for (const id of currentLevel) {
        for (const childId of this.childrenOf.get(id) || []) {
          if (!result.has(childId)) {
            result.add(childId);
            nextLevel.push(childId);
          }
        }
      }

      currentLevel = nextLevel;
    }

    return result;
  }

  private toUsers(ids: number[]): NamedUser[] {
    return ids
      .map((id) => this.usersById.get(Number(id)))
      .filter((u): u is NamedUser => !!u)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private refreshDropdowns(): void {
    this.directorUsers = this.toUsers(this.dids);

    if (this.loginTypenew === 1) {
      let tlIds = this.tlids;

      if (this.selDirector > 0) {
        const underDirector = this.descendants(this.selDirector);
        tlIds = this.tlids.filter((id) => underDirector.has(id));
      }

      this.tlUsers = this.toUsers(tlIds);
    } else if (this.loginTypenew === 2) {
      this.tlUsers = this.toUsers(this.tlids);
    } else {
      this.tlUsers = [];
    }

    let executiveIds = this.eids;

    if (this.selTl > 0) {
      const underTl = this.descendants(this.selTl);
      executiveIds = this.eids.filter((id) => underTl.has(id));
    } else if (this.loginTypenew === 1 && this.selDirector > 0) {
      const underDirector = this.descendants(this.selDirector);
      executiveIds = this.eids.filter((id) => underDirector.has(id));
    }

    this.execUsers = this.showExec ? this.toUsers(executiveIds) : [];
  }

  selectDirector(userId: number): void {
    this.closeHierarchyDropdown();

    if (userId !== this.selDirector) {
      this.selDirector = userId;
      this.selTl = -1;
      this.selExec = -1;

      this.refreshDropdowns();
      this.onSearch();
    }
  }

  selectTl(userId: number): void {
    this.closeHierarchyDropdown();

    if (userId !== this.selTl) {
      this.selTl = userId;
      this.selExec = -1;

      this.refreshDropdowns();
      this.onSearch();
    }
  }

  selectExec(userId: number): void {
    this.closeHierarchyDropdown();

    if (userId !== this.selExec) {
      this.selExec = userId;
      this.onSearch();
    }
  }

  // Selected Director / TL / Executive as "1,2,3"; empty string = no selection
  private buildScopeIds(): string {
    if (this.showExec && this.selExec > 0) {
      return String(this.selExec);
    }

    const rootId = this.showTl && this.selTl > 0 ? this.selTl : this.showDirector && this.selDirector > 0 ? this.selDirector : 0;

    return rootId ? [...new Set([rootId, ...this.descendants(rootId)])].join(',') : '';
  }

  @HostListener('document:keydown.escape')
  closeHierarchyDropdown(): void {
    this.openDropdown = null;
    this.dropdownSearch = '';
  }

  filterHierarchyUsers(users: NamedUser[]): NamedUser[] {
    if (!this.dropdownSearch?.trim()) {
      return users;
    }

    const search = this.dropdownSearch.trim().toLowerCase();

    return users.filter((u) => u.name?.toLowerCase().includes(search));
  }

  toggleHierarchyDropdown(type: 'director' | 'tl' | 'exec'): void {
    if (this.openDropdown === type) {
      this.openDropdown = null;
      this.dropdownSearch = '';
    } else {
      this.openDropdown = type;
      this.dropdownSearch = '';
    }
  }

  selectedHierarchyName(users: NamedUser[], selectedId: number, defaultLabel: string): string {
    if (selectedId === -1) {
      return defaultLabel;
    }

    const selectedUser = users.find((u) => Number(u.userId) === Number(selectedId));

    return selectedUser?.name ?? defaultLabel;
  }
}
