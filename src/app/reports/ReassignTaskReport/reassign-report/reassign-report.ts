import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, HostListener, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { RouterModule } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { DataProviderService } from '../../../service/data-provider.service';
import { SESSION_KEYS } from '../../../service/session-storage.keys';
import { SessionStorageService } from '../../../service/session-storage.service';
import { AssignedUser, Client, MY_DATE_TIME_FORMATS, TaskCategory } from '../../../features/task/task-index/task-index';
import { DateAdapter, MAT_DATE_LOCALE } from '@angular/material/core';
import { MyDateAdapter } from '../../../classes/my-date-adapter';
import { OWL_DATE_TIME_FORMATS, OWL_DATE_TIME_LOCALE } from '@danielmoncada/angular-datetime-picker';

import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import * as XLSX from 'xlsx';
import Swal from 'sweetalert2';
interface ReassignRow {
  taskDate: any;
  taskName: string;
  taskCategory: string;
  clientName: string;
  oldUser: string;
  newUser: string;
  assignedBy: string;
}
interface NamedUser {
  userId: number;
  name: string;
}

@Component({
  selector: 'app-reassign-report',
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
  templateUrl: './reassign-report.html',
  styleUrl: './reassign-report.scss',
})
export class ReassignReport implements OnInit {
  rows: ReassignRow[] = [];
  apiResponse: any = {};

  searchQuery = '';
  search = '';

  currentPage = 1;
  page = 0;
  size: number = environment.size;
  recordsPerPage: number = environment.recordsPerPage;

  isPanelVisible = true;
  filterKey = SESSION_KEYS.ACCESS_REPORT_FILTER;

  fromDate: Date | null = null;
  toDate: Date | null = null;

  selectedTaskCategory = '';
  selectedClientId = 0;
  selectedUserId = 0;

  financeType = -1;

  // Permissions
  addPer = 'N';
  editPer = 'N';
  deletePer = 'N';
  viewPer = 'N';
  exportExcel = 'N';
  moduleName = '';

  taskCategories: TaskCategory[] = [];
  groupedCategories: { department: string; items: TaskCategory[] }[] = [];
  showTaskCategoryDropdown = false;
  categorySearchText = '';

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
    this.loadDepartments();
    this.selectedTaskCatId = Number(this.selectedTaskCategory) || 0;
    const s = this.sessionService.getItem(this.filterKey);

    if (isPlatformBrowser(this.platformId)) {
      // this.userId = Number(sessionStorage.getItem('userId')) || 0;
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
      this.selectedTaskCategory = s.taskCategory ?? '';
      this.selectedClientId = s.clientId ?? 0;
      this.selectedUserId = s.userId ?? 0;
      this.fromDate = s.fromDate ? new Date(s.fromDate) : null;
      this.toDate = s.toDate ? new Date(s.toDate) : null;
      this.selDirector = Number(s.directorId ?? -1);
      this.selTl = Number(s.tlId ?? -1);
      this.selExec = Number(s.execId ?? -1);
    }
    this.loadTaskCategories();
    this.loadTeamTree(); // loads the report once the tree is ready
    this.loadActiveUsers();
    this.loadActiveClients();
  }

  saveFilterState(): void {
    this.sessionService.setItem(this.filterKey, {
      currentPage: this.currentPage,
      page: this.page,
      size: this.size,
      searchText: this.search.trim(),
      taskCategory: this.selectedTaskCategory,
      clientId: this.selectedClientId,
      userId: this.selectedUserId,
      fromDate: this.fromDate,
      toDate: this.toDate,
      directorId: this.selDirector,
      tlId: this.selTl,
      execId: this.selExec,
    });
  }

  getReassignReport(): void {
    const from = this.fromDate ? (this.datePipe.transform(this.fromDate, 'yyyy-MM-dd') ?? '') : '';
    const to = this.toDate ? (this.datePipe.transform(this.toDate, 'yyyy-MM-dd') ?? '') : '';

    this.dataprovider
      .getTaskReassignReport(
        this.page,
        this.size,
        this.search,
        from,
        to,
        Number(this.selectedTaskCategory) || 0,
        this.selectedClientId || 0,
        this.selectedUserId || 0,
        this.selectedDepartmentIds.join(','),
        this.buildScopeIds(),
      )
      .subscribe({
        next: (response) => {
          this.apiResponse = response;
          this.rows = response.content || []; // Spring Page uses "content"
        },
        error: (err) => console.error('Error fetching reassign report:', err),
      });
  }

  onSearch(): void {
    this.search = this.searchQuery.trim();
    this.currentPage = 1;
    this.page = 0;
    this.saveFilterState();
    this.getReassignReport();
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
    this.getReassignReport();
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

  goToPage(pageNumber: number): void {
    if (pageNumber < 1 || pageNumber > this.totalPages) return;
    this.currentPage = pageNumber;
    this.page = pageNumber - 1;
    this.saveFilterState();
    this.getReassignReport();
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

  formatDateTime(value: any): string {
    if (!value) return '';
    return this.datePipe.transform(value, 'dd-MM-yyyy hh:mm a') || '';
  }

  toggleTaskCategoryDropdown(): void {
    this.showTaskCategoryDropdown = !this.showTaskCategoryDropdown;
    this.categorySearchText = '';

    if (this.showTaskCategoryDropdown) {
      setTimeout(() => document.getElementById('taskCategorySearchInput')?.focus(), 0);
    }
  }

  selectTaskCategory(category: TaskCategory): void {
    this.selectedTaskCatId = Number(category.taskcategoryId); // drives the label and highlight
    this.selectedTaskCategory = String(category.taskcategoryId); // used by the API call
    this.showTaskCategoryDropdown = false;
    this.categorySearchText = '';
    this.onSearch();
  }
  clearTaskCategory(): void {
    this.selectedTaskCatId = 0;
    this.selectedTaskCategory = '';
    this.showTaskCategoryDropdown = false;
    this.categorySearchText = '';
    this.onSearch();
  }
  get filteredCategories(): TaskCategory[] {
    const q = this.categorySearchText.trim().toLowerCase();
    if (!q) return this.taskCategories;
    return this.taskCategories.filter((c) => (c.name || '').toLowerCase().includes(q));
  }

  loadTaskCategories(): void {
    let serviceId: number | null = null;

    if (isPlatformBrowser(this.platformId)) {
      serviceId = Number(sessionStorage.getItem('serviceId')) || null;
    }
    this.dataprovider.getTaskCategories(serviceId).subscribe({
      next: (res: any) => {
        this.taskCategories = Array.isArray(res) ? res : (res?.data ?? res?.content ?? []);
        this.buildGroupedCategories();
      },
      error: (err) => console.error('Error loading task categories:', err),
    });
  }
  private buildGroupedCategories(): void {
    const map = new Map<string, TaskCategory[]>();

    this.taskCategories.forEach((c: any) => {
      const dept: string = c.departmentName || 'Other';
      map.set(dept, [...(map.get(dept) ?? []), c]);
    });

    this.groupedCategories = [...map]
      .map(([department, items]) => ({
        department,
        items: items.sort((a, b) => (a.name || '').localeCompare(b.name || '')),
      }))
      .sort((a, b) => a.department.localeCompare(b.department));
  }
  clientSearchText: string = '';
  showClientDropdown: boolean = false;
  clients: Client[] = [];
  filteredClients: any[] = [];
  selectedClient: string = '';
  assignedUsers: AssignedUser[] = [];
  selectedAssignedTo: string = '';
  filterClients(): void {
    const search = this.clientSearchText.toLowerCase().trim();

    if (search.length < 3) {
      this.showClientDropdown = false;
      this.filteredClients = [];
      return;
    }

    this.filteredClients = this.clients.filter((c) =>
      [c.name, c.code].some((v) =>
        String(v ?? '')
          .toLowerCase()
          .includes(search),
      ),
    );

    this.showClientDropdown = true;

    if (!search) {
      this.selectedClient = '';
      this.filteredClients = [...this.clients];
    }
  }

  selectClient(client: any): void {
    this.clientSearchText = client.name;
    this.selectedClientId = Number(client.clientId); // this is what the API call uses
    this.selectedClient = String(client.clientId);
    this.showClientDropdown = false;

    this.onSearch();
  }

  clearClientSearch(): void {
    this.clientSearchText = '';
    this.selectedClientId = 0;
    this.selectedClient = '';

    this.filteredClients = [];
    this.showClientDropdown = false;

    this.onSearch();
  }
  // exportExcelPer = 'Y';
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

  clearFilters(): void {
    this.selectedDepartmentIds = [];
    this.selectedTaskCatId = 0;
    // search
    this.searchQuery = '';
    this.search = '';

    // dates
    this.fromDate = null;
    this.toDate = null;

    // dropdowns
    this.selectedTaskCategory = '';
    this.selectedUserId = 0;
    this.selectedAssignedTo = '';

    // client
    this.selectedClientId = 0;
    this.selectedClient = '';
    this.clientSearchText = '';
    this.userSearchText = '';
    this.filteredClients = [];
    this.showClientDropdown = false;

    // category dropdown state
    this.categorySearchText = '';
    this.showTaskCategoryDropdown = false;

    this.filteredUsers = [];
    this.showUserDropdown = false;

    this.financeType = -1;

    // Director / TL / Executive
    this.selDirector = -1;
    this.selTl = -1;
    this.selExec = -1;
    this.closeHierarchyDropdown();
    this.refreshDropdowns();

    // paging
    this.currentPage = 1;
    this.page = 0;
    // clear saved filter, then reload
    this.saveFilterState();
    this.getReassignReport();
  }

  loadActiveClients(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const serviceId = Number(sessionStorage.getItem('serviceId')) || null;

    this.dataprovider.findByReAssignClient(serviceId, this.selfId).subscribe({
      next: (res: any) => {
        const list: any[] = Array.isArray(res) ? res : (res?.data ?? res?.content ?? []);

        // API sends clientName / clientCode; this screen uses name / code
        this.clients = list.map((c) => ({
          ...c,
          name: c.clientName,
          code: c.clientCode,
        }));

        // restore the client name if a client filter was saved in session
        if (this.selectedClientId && !this.clientSearchText) {
          const found: any = this.clients.find((c: any) => c.clientId === this.selectedClientId);
          if (found) this.clientSearchText = found.name;
        }

        // apply anything typed while the list was still loading
        if (this.showClientDropdown) this.filterClients();
      },
      error: (err) => console.error('Error loading reassign clients:', err),
    });
  }

  isExporting = false;

  exportToExcel(): void {
    const totalRecords = this.totalRecords;

    if (totalRecords === 0) {
      Swal.fire('No Data', 'No records available for export.', 'info');
      return;
    }

    if (this.isExporting) return;
    this.isExporting = true;

    // same filters as getReassignReport(), but page 0 and size = total filtered records
    const from = this.fromDate ? (this.datePipe.transform(this.fromDate, 'yyyy-MM-dd') ?? '') : '';
    const to = this.toDate ? (this.datePipe.transform(this.toDate, 'yyyy-MM-dd') ?? '') : '';

    this.dataprovider
      .getTaskReassignReport(
        0,
        totalRecords,
        this.search,
        from,
        to,
        Number(this.selectedTaskCategory) || 0,
        this.selectedClientId || 0,
        this.selectedUserId || 0,
        this.selectedDepartmentIds.join(','),
        this.buildScopeIds(),
      )
      .subscribe({
        next: (response: any) => {
          this.isExporting = false;
          const allRows: ReassignRow[] = response?.content || [];

          if (allRows.length === 0) {
            Swal.fire('No Data', 'No records available for export.', 'info');
            return;
          }

          this.downloadReassignExcel(allRows);
        },
        error: (err) => {
          this.isExporting = false;
          console.error('Error exporting reassign report:', err);
          Swal.fire('Error', 'Unable to export reassign report.', 'error');
        },
      });
  }

  private downloadReassignExcel(rows: ReassignRow[]): void {
    const data = rows.map((r, index) => ({
      'Sr No': index + 1,
      'Task Date': this.formatDateTime(r.taskDate),
      'Task Name': r.taskName || '',
      'Task Category': r.taskCategory || '',
      Client: r.clientName || '',
      'Previous User': r.oldUser || '',
      'New User': r.newUser || '',
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);

    worksheet['!cols'] = [
      { wch: 8 }, // Sr No
      { wch: 20 }, // Task Date
      { wch: 40 }, // Task Name
      { wch: 25 }, // Task Category
      { wch: 30 }, // Client
      { wch: 22 }, // Old User
      { wch: 22 }, // New User
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Reassign Report');

    const stamp = this.datePipe.transform(new Date(), 'dd-MM-yyyy_HHmm');
    XLSX.writeFile(workbook, `Reassign_Report_${stamp}.xlsx`);
  }

  userSearchText = '';
  showUserDropdown = false;
  filteredUsers: AssignedUser[] = [];

  filterUsers(): void {
    const search = this.userSearchText.toLowerCase().trim();

    // emptied the box: remove the user filter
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

  selectUser(user: any): void {
    this.userSearchText = user.firstName;
    this.selectedUserId = Number(user.userId);
    this.showUserDropdown = false;
    this.onSearch();
  }

  clearUserSearch(): void {
    this.userSearchText = '';
    this.selectedUserId = 0;
    this.filteredUsers = [];
    this.showUserDropdown = false;
    this.onSearch();
  }
  selectedTaskCatId = 0;

  get filteredGroupedCategories(): { department: string; items: TaskCategory[] }[] {
    const q = this.categorySearchText.trim().toLowerCase();
    if (!q) return this.groupedCategories;

    return this.groupedCategories
      .map((g) => {
        // department name matches: keep all its categories
        if (g.department.toLowerCase().includes(q)) return g;
        return {
          department: g.department,
          items: g.items.filter((c) => (c.name || '').toLowerCase().includes(q)),
        };
      })
      .filter((g) => g.items.length > 0);
  }
  get selectedTaskCategoryLabel(): string {
    if (!this.selectedTaskCatId) return '--All Task Categories--';
    const c = this.taskCategories.find((x: any) => Number(x.taskcategoryId) === Number(this.selectedTaskCatId));
    return c ? c.name : '--All Task Categories--';
  }

  @HostListener('document:click', ['$event'])
  closeDropdowns(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    if (!target.closest('.task-category-dropdown')) {
      this.showTaskCategoryDropdown = false;
      this.categorySearchText = '';
    }
    if (!target.closest('.status-dropdown')) {
      this.showDepartmentDropdown = false;
    }
    if (!target.closest('.hierarchy-dropdown')) {
      this.closeHierarchyDropdown();
    }
  }
  departments: { departmentId: number; name: string }[] = [];
  selectedDepartmentIds: number[] = [];
  showDepartmentDropdown = false;

  loadDepartments(): void {
    this.dataprovider.getActiveDepartmentsList().subscribe({
      next: (res: any) => {
        const list = Array.isArray(res) ? res : (res?.data ?? res?.content ?? []);
        this.departments = [...list].sort((a: any, b: any) => (a.name ?? '').localeCompare(b.name ?? '', undefined, { sensitivity: 'base' }));
      },
      error: (err) => console.error('Error loading departments:', err),
    });
  }

  isDepartmentChecked(id: number): boolean {
    return this.selectedDepartmentIds.includes(id);
  }

  toggleDepartment(id: number): void {
    this.selectedDepartmentIds = this.isDepartmentChecked(id) ? this.selectedDepartmentIds.filter((x) => x !== id) : [...this.selectedDepartmentIds, id];
    this.onSearch();
  }

  getSelectedDepartmentLabel(): string {
    if (this.selectedDepartmentIds.length === 0) return '--All Departments--';
    const names = this.departments.filter((d) => this.selectedDepartmentIds.includes(d.departmentId)).map((d) => d.name);
    return names.length > 2 ? `${names.length} Departments Selected` : names.join(', ');
  }

  sortColumn: string = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  columns: {
    key: string;
    label: string;
    sortable: boolean;
  }[] = [
    {
      key: 'taskDate',
      label: 'Task Reassign Date',
      sortable: true,
    },
    {
      key: 'taskName',
      label: 'Task Name',
      sortable: true,
    },
    {
      key: 'taskCategory',
      label: 'Task Category',
      sortable: true,
    },
    {
      key: 'clientName',
      label: 'Client Name',
      sortable: true,
    },
    {
      key: 'oldUser',
      label: 'Previous User',
      sortable: true,
    },
    {
      key: 'newUser',
      label: 'New User',
      sortable: true,
    },
    {
      key: 'assignedBy',
      label: 'Assigned By',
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
    let sub: any = {};
    this.selfId = Number(sessionStorage.getItem('userId')) || 0;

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
      this.getReassignReport();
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
        this.getReassignReport();
      },
      error: (error: any) => {
        console.error('Failed to load reassign report team tree:', error);
        this.refreshDropdowns();
        this.getReassignReport();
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
