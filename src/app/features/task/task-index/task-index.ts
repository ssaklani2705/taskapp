import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { Component, HostListener, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { Common } from '../../../classes/common';
import { DataProviderService } from '../../../service/data-provider.service';
import Swal from 'sweetalert2';
import { SessionStorageService } from '../../../service/session-storage.service';
import { SESSION_KEYS } from '../../../service/session-storage.keys';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { DateAdapter, MAT_DATE_LOCALE, MatNativeDateModule, MatOptionModule } from '@angular/material/core';
import { MyDateAdapter } from '../../../classes/my-date-adapter';
import { MatDividerModule } from '@angular/material/divider';
import * as XLSX from 'xlsx';
import { MatTooltipModule } from '@angular/material/tooltip';
import { OwlMomentDateTimeModule } from '@danielmoncada/angular-datetime-picker-moment-adapter';
import { OwlDateTimeModule, OWL_DATE_TIME_FORMATS, OWL_DATE_TIME_LOCALE } from '@danielmoncada/angular-datetime-picker';
import { forkJoin, Subscription } from 'rxjs';

export const MY_DATE_TIME_FORMATS = {
  parseInput: 'DD-MM-YYYY HH:mm',
  fullPickerInput: 'DD-MM-YYYY HH:mm',
  datePickerInput: 'DD-MM-YYYY',
  timePickerInput: 'HH:mm',
  monthYearLabel: 'MMM YYYY',
  dateA11yLabel: 'LL',
  monthYearA11yLabel: 'MMMM YYYY',
};

interface Task {
  taskId: number;
  clientName: string;
  date: string;
  endDate: string;
  dueDateTime: string;
  taskCategoryName: string;
  assignedToName: string;
  priority: number;
  status: number;
  title: string;
  taskStatus: number;
  addedBy: String;
  assignedTo: string;
  assignedbyName: string;
  description: string;
  taskCategoryId: any;
  userType: any;
  buddyName: any;
  buddyId: any;
}

export interface Client {
  clientId: number;
  name: string;
  code?: string;
  clientCode?: string;
}

export interface TaskCategory {
  taskcategoryId: number;
  name: string;
  departmentName?: string;
}

export interface AssignedUser {
  userId: number;
  firstName: string;
}

interface NamedUser {
  userId: number;
  name: string;
}

// subordinates.loginType: 1 = CGM & Admin, 2 = Director, 3 = TL, 4 = Executive
type LoginLevel = 1 | 2 | 3 | 4;

@Component({
  selector: 'app-task-index',
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MatCardModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatIconModule,
    MatDividerModule,
    MatOptionModule,
    MatTooltipModule,
    OwlDateTimeModule,
    OwlMomentDateTimeModule,
  ],
  templateUrl: './task-index.html',
  styleUrl: './task-index.scss',
  providers: [
    DatePipe,
    { provide: DateAdapter, useClass: MyDateAdapter },
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' },
    { provide: OWL_DATE_TIME_LOCALE, useValue: 'en-GB' },
    { provide: OWL_DATE_TIME_FORMATS, useValue: MY_DATE_TIME_FORMATS },
  ],
})
export class TaskIndex implements OnInit {
  taskIdQuery: string = '';
  taskIdFilter: number = 0; // 0 = no task id filter
  showAssignUserModal = false;
  selectedAssignTask: any = null;
  assignRemarks: string = '';
  users: any[] = [];

  isLoadingAssignUsers = false;
  dashboardFilter: string = '';
  tasks: Task[] = [];
  apiResponseTaskDetails: any = {};

  loginType = '';
  isHod = '';

  clients: Client[] = [];
  filteredClients: any[] = [];
  taskCategories: TaskCategory[] = [];
  assignedToOptions: AssignedUser[] = []; // Executive login only

  // ---- Assigned To / TL / Executives filters ----
  level: LoginLevel = 4;
  private dids: number[] = [];
  private tlids: number[] = [];
  private eids: number[] = [];
  private teamIds: number[] = []; // everyone below
  private addedByIds: number[] = []; // direct reports
  private usersById = new Map<number, NamedUser>();
  private childrenOf = new Map<number, number[]>();

  addedByUsers: NamedUser[] = [];
  tlUsers: NamedUser[] = [];
  execUsers: NamedUser[] = [];

  selAddedBy = -1; // -1 All, -2 Self, or user id
  selTl = -1;
  selExecIds: number[] = []; // Executives applied filter (empty = all)
  execDraft: number[] = []; // Executives ticked in the open dropdown, not applied yet

  openDropdown: 'addedBy' | 'tl' | 'exec' | null = null;
  dropdownSearch = '';

  searchQuery: string = '';
  search: string = '';
  selectedClient: string = '';
  selectedTaskStatuses: string[] = [];
  selectedTaskCategory: string = '';
  selectedAssignedTo: string = '';
  selectedPriority: string = '';
  selectedStatus: string = '';
  statusIndex: number = 0;

  currentPage: number = 1;
  selectedTaskStatus: any;
  page: number = 0;
  recordsPerPage: number = environment.recordsPerPage;
  size: number = environment.size;

  selectedmodules: any[] = [];
  createdBy: any;

  common = new Common();
  today: Date = new Date();
  task: any = {};

  userId: any;
  isAdmin: any;

  addPer: string = 'N';
  editPer: string = 'N';
  deletePer: string = 'N';
  viewPer: string = 'N';
  approvePer: string = 'N';
  adminApprovePer: string = 'N';
  exportExcelPer = 'Y';
  moduleName: string = '';
  showHeaderBar: boolean = true;

  filterKey = SESSION_KEYS.TASK_MASTER_FILTER;

  isPanelVisible = true;
  sortColumn: string = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  financeType: number = -1;

  fromDate: Date | null = null;
  toDate: Date | null = null;

  private originalAssignedUserId = 0;

  columns: { key: string; label: string; sortable: boolean }[] = [
    { key: 'taskId', label: 'Task Id', sortable: true },
    { key: 'title', label: 'Title', sortable: true },
    { key: 'clientName', label: 'Client', sortable: true },
    { key: 'date', label: 'Start Date', sortable: true },
    { key: 'due_date', label: 'Due Date', sortable: true },
    { key: 'taskCategoryName', label: 'Task Category', sortable: true },
    { key: 'assignedbyName', label: 'Assigned By', sortable: true },
    { key: 'buddyName', label: 'Buddy', sortable: false },
    { key: 'priority', label: 'Priority', sortable: true },
    { key: 'status', label: 'Status', sortable: true },
    { key: 'assignedToName', label: 'Assigned To', sortable: true },
    { key: 'taskStatus', label: 'Update Status', sortable: true },
  ];

  constructor(
    private dataprovider: DataProviderService,
    @Inject(PLATFORM_ID)
    private platformId: Object,
    private router: Router,
    private route: ActivatedRoute,
    private sessionService: SessionStorageService,
    private datePipe: DatePipe,
  ) {}

  loginTypenew = 0;

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.userId = sessionStorage.getItem('userId');
      this.isAdmin = sessionStorage.getItem('isAdmin');
      this.loginType = sessionStorage.getItem('loginType') || 'other';
      this.isHod = sessionStorage.getItem('isHod') || 'N';

      const sub = JSON.parse(sessionStorage.getItem('subordinates') || '{}');
      this.loginTypenew = Number(sub.loginType ?? 0);
      if (this.isAdmin !== 'Y' && this.loginTypenew >= 2) {
        this.isAdmin = 'N';
      }

      this.dids = (sub.dids || []).map(Number);
      this.tlids = (sub.tlids || []).map(Number);
      this.eids = (sub.eids || []).map(Number);
      this.teamIds = [...this.dids, ...this.tlids, ...this.eids];

      const lt = Number(sub.loginType);
      this.level = (lt >= 1 && lt <= 4 ? lt : 4) as LoginLevel;
      if (this.isAdmin === 'Y') {
        this.level = 1; // Admin is treated as CGM & Admin
      }
      this.addedByIds = this.level === 1 ? this.dids : this.level === 2 ? this.tlids : this.level === 3 ? this.eids : [];

      const storedModuleDetail = sessionStorage.getItem('selectedModuleDetail');
      let moduleDetail: any = null;

      if (storedModuleDetail && storedModuleDetail !== 'null' && storedModuleDetail !== 'undefined') {
        try {
          moduleDetail = JSON.parse(storedModuleDetail);
        } catch (error) {
          console.error('Invalid selectedModuleDetail:', error);
        }
      }

      if (!moduleDetail) {
        const storedModules = sessionStorage.getItem('modules');

        if (storedModules) {
          try {
            const modules = JSON.parse(storedModules);
            moduleDetail = modules.find((module: any) => Number(module.moduleId) === 10 || module.name === 'Task');
          } catch (error) {
            console.error('Invalid modules session data:', error);
          }
        }
      }

      if (moduleDetail) {
        this.moduleName = moduleDetail.name ?? '';
        this.addPer = moduleDetail.addPer ?? 'N';
        this.editPer = moduleDetail.editPer ?? 'N';
        this.deletePer = moduleDetail.deletePer ?? 'N';
        this.viewPer = moduleDetail.viewPer ?? 'N';
        this.approvePer = moduleDetail.approvePer ?? 'N';
        this.adminApprovePer = moduleDetail.adminApprovePer ?? 'N';
        this.exportExcelPer = moduleDetail.exportExcel ?? 'N';
      }
    }

    this.sessionService.clearOtherSessions(this.filterKey);
    this.restoreFilterState();

    this.route.queryParams.subscribe((params) => {
      const saved = sessionStorage.getItem(this.filterKey);
      if (!saved) {
        if (params['statusIndex'] !== undefined) {
          this.statusIndex = Number(params['statusIndex']) || 0;
          this.selectedStatus = this.statusIndex ? String(this.statusIndex) : '';
        }

        if (params['taskStatusIds'] !== undefined) {
          this.selectedTaskStatuses = params['taskStatusIds']
            ? String(params['taskStatusIds'])
                .split(',')
                .map((x: string) => x.trim())
                .filter((x: string) => x)
            : [];
        }

        if (params['clientId'] !== undefined) {
          this.selectedClient = params['clientId'] ? String(params['clientId']) : '';
        }

        this.currentPage = 1;
        this.page = 0;
      }

      this.loadFilterData();
      // team tree first: a saved TL / Director selection needs it to build the id list
      this.loadTeamTree(() => this.getTaskDetails());
    });
  }

  private restoreFilterState(): void {
    let stateData: any = null;

    if (isPlatformBrowser(this.platformId)) {
      const saved = sessionStorage.getItem(this.filterKey);

      if (saved) {
        try {
          stateData = JSON.parse(saved);
        } catch (error) {
          console.error('Invalid task filter session:', error);
        }
      }
      this.dashboardFilter = stateData?.dashboardFilter || '';
    }

    if (!stateData) {
      this.currentPage = 1;
      this.page = 0;
      this.size = environment.size;
      this.recordsPerPage = this.size;
      this.search = '';
      this.searchQuery = '';
      this.statusIndex = 0;
      this.selectedStatus = '';
      this.selectedClient = '';
      this.selectedTaskCategory = '';
      this.selectedAssignedTo = '';
      this.selectedPriority = '';
      this.selectedTaskStatuses = [];
      this.fromDate = null;
      this.toDate = null;
      this.dashboardFilter = '';
      this.taskIdFilter = 0;
      this.taskIdQuery = '';
      this.selAddedBy = -1;
      this.selTl = -1;
      this.selExecIds = [];
      return;
    }

    this.selAddedBy = Number(stateData.selAddedBy ?? -1);
    this.selTl = Number(stateData.selTl ?? -1);
    // new format: a list. Old saved format: a single id (selExec)
    this.selExecIds = Array.isArray(stateData.selExecIds) ? stateData.selExecIds.map(Number).filter((x: number) => x > 0) : Number(stateData.selExec) > 0 ? [Number(stateData.selExec)] : [];
    this.taskIdFilter = Number(stateData.taskId) || 0;
    this.taskIdQuery = this.taskIdFilter ? String(this.taskIdFilter) : '';
    this.currentPage = Number(stateData.currentPage) || 1;
    this.page = Number(stateData.page ?? this.currentPage - 1);

    this.size = Number(stateData.size) || environment.size;
    this.recordsPerPage = this.size;

    this.search = stateData.searchText || '';
    this.searchQuery = this.search;

    this.statusIndex = Number(stateData.statusIndex) || 0;
    this.selectedStatus = this.statusIndex ? String(this.statusIndex) : '';

    this.selectedClient = stateData.clientId != null ? String(stateData.clientId) : '';
    this.selectedTaskCategory = stateData.taskCategoryId != null ? String(stateData.taskCategoryId) : '';
    this.selectedAssignedTo = stateData.assignedTo != null ? String(stateData.assignedTo) : '';
    this.selectedPriority = stateData.priority != null ? String(stateData.priority) : '';

    if (Array.isArray(stateData.taskStatusIds)) {
      this.selectedTaskStatuses = stateData.taskStatusIds.map((x: any) => String(x));
    } else if (stateData.taskStatusIds != null && stateData.taskStatusIds !== '') {
      this.selectedTaskStatuses = String(stateData.taskStatusIds)
        .split(',')
        .filter((x: string) => x !== '');
    } else {
      this.selectedTaskStatuses = [];
    }

    this.fromDate = stateData.fromDate ? new Date(stateData.fromDate + 'T00:00:00') : null;
    this.toDate = stateData.toDate ? new Date(stateData.toDate + 'T00:00:00') : null;
  }

  private saveFilterState(): void {
    const filterState = {
      currentPage: this.currentPage,
      page: this.page,
      size: this.size,
      statusIndex: this.statusIndex,
      searchText: this.search,
      clientId: this.selectedClient ? Number(this.selectedClient) : null,
      taskCategoryId: this.selectedTaskCategory ? Number(this.selectedTaskCategory) : null,
      assignedTo: this.selectedAssignedTo ? Number(this.selectedAssignedTo) : null,
      priority: this.selectedPriority ? Number(this.selectedPriority) : null,
      fromDate: this.formatDateForApi(this.fromDate),
      toDate: this.formatDateForApi(this.toDate),
      taskId: this.taskIdFilter,
      taskStatusIds: this.selectedTaskStatuses,
      dashboardFilter: this.dashboardFilter,
      assignmentFilter: this.selectedAssignmentFilter,
      selAddedBy: this.selAddedBy,
      selTl: this.selTl,
      selExecIds: this.selExecIds,
    };

    sessionStorage.setItem(SESSION_KEYS.TASK_MASTER_FILTER, JSON.stringify(filterState));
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
    this.getTaskDetails();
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

  private loadFilterData(): void {
    this.dataprovider.getTaskFilterDataForIndex(this.isAdmin, this.userId, this.loginType, this.isHod,
       this.visibilityTeamIds,
    this.level,
    ).subscribe({
      next: (response: any) => {
        this.clients = response.clients || [];
        this.filteredClients = [...this.clients];

        const selectedClientObj = this.selectedClient ? this.clients.find((c: any) => String(c.clientId) === String(this.selectedClient)) : null;
        this.clientSearchText = selectedClientObj ? selectedClientObj.name : '';

        this.filterAvailableClients();
        this.taskCategories = response.taskCategories || [];
        this.buildGroupedCategories();

        this.loadAssignedToOptions();
      },
      error: (error) => {
        console.error('Error loading task filter data:', error);
        this.clients = [];
        this.filteredClients = [];
        this.taskCategories = [];
        this.assignedToOptions = [];
        this.groupedCategories = [];
      },
    });
  }

  // ===================== ASSIGNED TO / TL / EXECUTIVES =====================
  get showAddedBy(): boolean {
    return this.level <= 3; // CGM & Admin, Director, TL
  }
  get showTl(): boolean {
    return this.level === 1; // CGM & Admin
  }
  get showExec(): boolean {
    return this.level <= 2; // CGM & Admin, Director
  }
  get showAssignedTo(): boolean {
    return this.level === 4; // Executive
  }
  get childDisabled(): boolean {
    return this.selAddedBy === -2;
  }

  private loadTeamTree(done: () => void): void {
    if (!this.teamIds.length) {
      done();
      return;
    }
    this.dataprovider.getReimbursementTeamTree(this.teamIds).subscribe({
      next: (res: any) => {
        const rows: any[] = Array.isArray(res?.data) ? res.data : [];
        this.usersById.clear();
        this.childrenOf.clear();

        rows.forEach((u) => {
          if (u?.userId == null) {
            return;
          }
          const id = Number(u.userId);
          // this.usersById.set(id, { userId: id, name: (u.name || '').trim() || `User ${id}` });
          const name = (u.name || '').trim();
          if (name) {
            this.usersById.set(id, { userId: id, name });
          }
          if (u.reportingId != null) {
            const parent = Number(u.reportingId);
            const list = this.childrenOf.get(parent) || [];
            list.push(id);
            this.childrenOf.set(parent, list);
          }
        });

        this.refreshDropdowns();
        done();
      },
      error: (error) => {
        console.error('Failed to load team tree', error);
        done();
      },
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

    // Executive list: under the selected TL, else under the Assigned To selection, else all
    let execIds = this.eids;
    const parent = this.selTl > 0 ? this.selTl : this.selAddedBy > 0 ? this.selAddedBy : 0;
    if (parent > 0) {
      const under = this.descendants(parent);
      execIds = this.eids.filter((id) => under.has(id));
    }
    this.execUsers = this.toUsers(execIds);
  }

  toggleDropdown(name: 'addedBy' | 'tl' | 'exec'): void {
    const opening = this.openDropdown !== name;
    this.openDropdown = opening ? name : null;
    this.dropdownSearch = '';

    // Executives: start the draft from the applied selection
    if (opening && name === 'exec') {
      this.execDraft = [...this.selExecIds];
    }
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

  @HostListener('document:keydown.escape')
  closeDropdowns(): void {
    this.openDropdown = null;
    this.dropdownSearch = '';
  }

  selectAddedBy(userId: number): void {
    this.closeDropdowns();
    if (userId === this.selAddedBy) {
      return;
    }
    this.selAddedBy = userId;
    this.selTl = -1;
    this.selExecIds = [];
    this.refreshDropdowns();
    this.onSearch();
  }

  selectTl(userId: number): void {
    this.closeDropdowns();
    if (userId === this.selTl) {
      return;
    }
    this.selTl = userId;
    this.selExecIds = [];
    this.refreshDropdowns();
    this.onSearch();
  }

  // ---- Executives: checkbox multi-select with search ----
  get execLabel(): string {
    const n = this.selExecIds.length;
    if (n === 0) {
      return '--All Executives--';
    }
    if (n === 1) {
      return this.execUsers.find((u) => u.userId === this.selExecIds[0])?.name ?? '1 Executive Selected';
    }
    return `${n} Executives Selected`;
  }

  isExecChecked(id: number): boolean {
    return this.selExecIds.includes(id);
  }

  toggleExec(id: number): void {
    this.selExecIds = this.selExecIds.includes(id) ? this.selExecIds.filter((x) => x !== id) : [...this.selExecIds, id];
    this.onSearch();
  }
  toggleExecDraft(id: number): void {
    this.selExecIds = this.selExecIds.includes(id) ? this.selExecIds.filter((x) => x !== id) : [...this.selExecIds, id];
    this.onSearch();
  }

  // "Select all" works on the names currently shown by the search box
  isAllExecFilteredChecked(): boolean {
    const list = this.filterUsers(this.execUsers);
    return list.length > 0 && list.every((u) => this.selExecIds.includes(u.userId));
  }

  toggleAllExecFiltered(checked: boolean): void {
    const ids = this.filterUsers(this.execUsers).map((u) => u.userId);
    this.selExecIds = checked ? Array.from(new Set([...this.selExecIds, ...ids])) : this.selExecIds.filter((x) => !ids.includes(x));
    this.onSearch();
  }

  clearExec(): void {
    this.execDraft = [];
  }

  applyExec(): void {
    this.selExecIds = [...this.execDraft];
    this.closeDropdowns();
    this.onSearch();
  }

  private getAssigneeIds(): number[] {
    const withTeam = (id: number) => [id, ...this.descendants(id)];

    // Executives ticked: send only those
    if (this.showExec && this.selExecIds.length > 0) {
      return this.selExecIds;
    }

    if (this.showTl && this.selTl > 0) {
      return withTeam(this.selTl);
    }
    if (this.showAddedBy && this.selAddedBy === -2) {
      return [Number(this.userId)];
    }
    if (this.showAddedBy && this.selAddedBy > 0) {
      return withTeam(this.selAddedBy);
    }
    return []; // no filter: the backend access control decides what he sees
  }

  // whose tasks the server may return: TL = self + executives, Director / CGM = team
  private get visibilityTeamIds(): number[] {
    if (this.level === 3) {
      return [Number(this.userId), ...this.teamIds];
    }
    return this.level <= 2 ? this.teamIds : [];
  }

  // Executive login: Assigned To list
  private loadAssignedToOptions(): void {
    if (this.showAssignedTo) {
      this.loadExecutiveAssignedToOptions();
    }
  }

  // Executive login: only users who have tasks in this executive's data
  private loadExecutiveAssignedToOptions(): void {
    this.dataprovider
      .getTaskDetails(
        0, // page
        100000, // size: all records
        0, // statusIndex
        '', // search
        0, // clientId
        0, // taskCategoryId
        -1, // assignedTo: all
        0, // priority
        '', // fromDate
        '', // toDate
        this.isAdmin,
        this.userId,
        [], // taskStatusIds
        this.loginType,
        '', // dashboardFilter
        this.isHod,
        0, // taskIdFilter
        0, // assignedToMe
        0, // assignedByMe
        [], // assignedToIds
        this.visibilityTeamIds,
        this.level,
      )
      .subscribe({
        next: (response: any) => {
          const users = new Map<number, string>();

          (response?.data || []).forEach((task: any) => {
            const id = Number(task.assignedTo);
            const name = String(task.assignedToName || '').trim();
            if (id > 0 && name && name !== '0') {
              users.set(id, name);
            }
          });

          const list = Array.from(users, ([userId, firstName]) => ({ userId, firstName }));
          this.assignedToOptions = this.sortSelfFirst(list);
        },
        error: (error) => {
          console.error('Error loading assigned users:', error);
          this.assignedToOptions = [];
        },
      });
  }

  // logged-in user on top (marked "Self"), others A-Z
  private sortSelfFirst(list: AssignedUser[]): AssignedUser[] {
    const myId = Number(this.userId);
    const others = list.filter((u) => u.userId !== myId).sort((a, b) => a.firstName.localeCompare(b.firstName));
    const self = list.filter((u) => u.userId === myId).map((u) => ({ ...u, firstName: `${u.firstName} (Self)` }));
    return [...self, ...others];
  }

  private filterAvailableClients(): void {
    const availableClientNames = new Set(this.tasks.map((task: any) => task.clientName).filter((name: string) => name));
    this.filteredClients = this.clients.filter((client: any) => {
      if (this.selectedClient && String(client.clientId) === String(this.selectedClient)) {
        return true;
      }
      return availableClientNames.has(client.name);
    });
  }

  togglePanel(): void {
    this.isPanelVisible = !this.isPanelVisible;
  }

  getTaskDetails(): void {
    const clientId = this.selectedClient ? Number(this.selectedClient) : 0;
    const taskCategoryId = this.selectedTaskCategory ? Number(this.selectedTaskCategory) : 0;
    const assignedTo = this.showAssignedTo && this.selectedAssignedTo ? Number(this.selectedAssignedTo) : -1;
    const priority = this.selectedPriority ? Number(this.selectedPriority) : 0;
    const fromDate = this.formatDateForApi(this.fromDate);
    const toDate = this.formatDateForApi(this.toDate);
    const { assignedToMe, assignedByMe } = this.getAssignmentIds();

    this.dataprovider
      .getTaskDetails(
        this.page,
        this.size,
        this.statusIndex,
        this.search,
        clientId,
        taskCategoryId,
        assignedTo,
        priority,
        fromDate,
        toDate,
        this.isAdmin,
        this.userId,
        this.selectedTaskStatuses,
        this.loginType,
        this.dashboardFilter,
        this.isHod,
        this.taskIdFilter,
        assignedToMe,
        assignedByMe,
        this.getAssigneeIds(),
        this.visibilityTeamIds,
        this.level,
      )
      .subscribe({
        next: (response: any) => {
          this.apiResponseTaskDetails = response;
          this.tasks = response.data || [];

          this.filterAvailableClients();

          if (this.selectedClient && this.clients.length > 0) {
            const selectedClientObj = this.clients.find((client: any) => String(client.clientId) === String(this.selectedClient));
            if (selectedClientObj) {
              this.clientSearchText = selectedClientObj.name;
            }
          }
        },
        error: (error) => {
          console.error('Error fetching task details:', error);
          this.apiResponseTaskDetails = { totalElements: 0 };
          this.tasks = [];
        },
      });
  }

  get paginatedTasks(): Task[] {
    return this.tasks;
  }

  // current filters, passed as router state
  private buildNavState(): any {
    return {
      currentPage: this.currentPage,
      statusIndex: this.statusIndex,
      searchText: this.search,
      size: this.size,
      clientId: this.selectedClient || null,
      taskCategoryId: this.selectedTaskCategory || null,
      assignedTo: this.selectedAssignedTo || null,
      priority: this.selectedPriority || null,
      fromDate: this.formatDateForApi(this.fromDate) || null,
      toDate: this.formatDateForApi(this.toDate) || null,
      taskStatusIds: this.selectedTaskStatuses.length > 0 ? this.selectedTaskStatuses : [],
      taskType: this.dashboardFilter || '',
    };
  }

  goToPage(pageNumber: number): void {
    if (pageNumber < 1 || pageNumber > this.totalPages) {
      return;
    }

    this.currentPage = pageNumber;
    this.page = pageNumber - 1;

    this.saveFilterState();

    this.router.navigate(['/task-index'], { replaceUrl: true, state: this.buildNavState() }).then(() => {
      this.getTaskDetails();
    });
  }

  goToFirstPage(): void {
    this.goToPage(1);
  }

  goToLastPage(): void {
    this.goToPage(this.totalPages);
  }

  onSearch(): void {
    this.search = this.searchQuery ? this.searchQuery.trim() : '';
    this.statusIndex = this.selectedStatus === '' ? 0 : Number(this.selectedStatus);
    this.currentPage = 1;
    this.page = 0;
    this.taskIdFilter = this.taskIdQuery?.trim() ? Number(this.taskIdQuery.trim()) || 0 : 0;

    this.saveFilterState();

    this.router
      .navigate(['/task-index'], {
        state: {
          ...this.buildNavState(),
          page: 0,
          taskStatusIds: this.selectedTaskStatuses.length ? this.selectedTaskStatuses.join(',') : null,
          assignmentFilter: this.selectedAssignmentFilter,
        },
        replaceUrl: true,
      })
      .then(() => {
        this.getTaskDetails();
      });
  }

  private formatDateForApi(date: Date | null): string {
    if (!date) {
      return '';
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  onChangeRecordsPerPage(): void {
    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getTaskDetails();
  }

  viewTask(taskId: number): void {
    this.saveFilterState();
    this.router.navigate(['/view-task', taskId], { state: this.buildNavState() });
  }

  editTask(taskId: number): void {
    this.saveFilterState();
    this.router.navigate(['/edit-task', taskId], {
      state: {
        ...this.buildNavState(),
        taskStatusIds: this.selectedTaskStatuses.length ? this.selectedTaskStatuses.join(',') : null,
      },
    });
  }

  addTask(): void {
    this.saveFilterState();
    this.router.navigate(['/add-task'], { state: this.buildNavState() });
  }

  pages(): number[] {
    const total = this.totalPages;
    const current = this.currentPage;
    const delta = 5;
    const start = Math.max(1, current - delta);
    const end = Math.min(total, current + delta);
    const arr: number[] = [];

    for (let i = start; i <= end; i++) {
      arr.push(i);
    }

    return arr;
  }

  get recordSummary(): string {
    const totalRecords = this.apiResponseTaskDetails?.totalElements || 0;
    const startRecord = totalRecords === 0 ? 0 : (this.currentPage - 1) * this.recordsPerPage + 1;
    const endRecord = Math.min(this.currentPage * this.recordsPerPage, totalRecords);

    return `Page ${this.currentPage} of ${this.totalPages}, (${startRecord} - ${endRecord} of ${totalRecords} record${totalRecords > 1 ? 's' : ''})`;
  }

  get totalPages(): number {
    const total = this.apiResponseTaskDetails?.totalElements || 0;
    return Math.max(1, Math.ceil(total / this.recordsPerPage));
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

    this.tasks.sort((a: any, b: any) => {
      let valA = a[column] ?? '';
      let valB = b[column] ?? '';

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

  getPriorityLabel(priority: number): string {
    switch (priority) {
      case 1:
        return 'High';
      case 2:
        return 'Medium';
      case 3:
        return 'Low';
      default:
        return '-';
    }
  }

  getPriorityClass(priority: number): string {
    switch (priority) {
      case 1:
        return 'priority-high';
      case 2:
        return 'priority-medium';
      case 3:
        return 'priority-low';
      default:
        return '';
    }
  }

  clearFilters(): void {
    this.showStatusDropdown = false;
    this.financeType = -1;
    this.searchQuery = '';
    this.search = '';
    this.selectedClient = '';
    this.clientSearchText = '';
    this.filteredClients = [...this.clients];
    this.selectedTaskCategory = '';
    this.categorySearchText = '';
    this.showTaskCategoryDropdown = false;
    this.selectedAssignedTo = '';
    this.selectedPriority = '';
    this.selectedStatus = '';
    this.selectedTaskStatuses = [];
    this.fromDate = null;
    this.toDate = null;
    this.statusIndex = 0;
    this.currentPage = 1;
    this.page = 0;
    this.sortColumn = '';
    this.sortDirection = 'asc';
    this.dashboardFilter = '';
    this.taskIdQuery = '';
    this.taskIdFilter = 0;
    this.selectedAssignmentFilter = -1;
    this.selAddedBy = -1;
    this.selTl = -1;
    this.selExecIds = [];
    this.execDraft = [];
    this.closeDropdowns();
    this.refreshDropdowns();
    this.saveFilterState();

    this.router
      .navigate(['/task-index'], {
        state: {
          currentPage: 1,
          page: 0,
          size: this.size,
          statusIndex: 0,
          searchText: '',
          clientId: null,
          taskCategoryId: null,
          assignedTo: null,
          priority: null,
          fromDate: null,
          toDate: null,
          taskStatusId: null,
        },
        replaceUrl: true,
      })
      .then(() => {
        this.getTaskDetails();
      });
  }

  onDeleteTask(taskId: number): void {
    this.task = {
      taskId: Number(taskId),
      createdBy: this.userId ? Number(this.userId) : null,
    };

    Swal.fire({
      title: 'Are you sure?',
      text: 'Do you really want to delete this task?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete it!',
      cancelButtonText: 'No, keep it',
      confirmButtonColor: '#d33',
      cancelButtonColor: '#6c757d',
      customClass: { popup: 'small-confirm-popup' },
    }).then((result) => {
      if (result.isConfirmed) {
        this.dataprovider.deleteTask(this.task).subscribe({
          next: (response: any) => {
            if (response.success) {
              Swal.fire('Deleted!', response.message, 'success');
              this.getTaskDetails();
            } else {
              Swal.fire('Error', response.message, 'error');
            }
          },
          error: (error) => {
            console.error('Error deleting task:', error);
            Swal.fire('Error', 'Something went wrong while deleting the task.', 'error');
          },
        });
      }
    });
  }

  isTaskOwner(task: any): boolean {
    return Number(task.addedBy) === Number(this.userId);
  }

  isTaskAssignedToUser(task: any): boolean {
    if (Number(task.status) === 3) {
      return false;
    }

    const userId = Number(this.userId);

    const isAdmin = this.isAdmin === 'Y';
    const isAssignedTo = Number(task.assignedTo) === userId;
    const isOwner = Number(task.addedBy) === userId;
    const isBuddy = Number(task.buddyId) === userId;

    // Reporting person of the assigned user
    const isReportingPerson = this.teamIds.includes(Number(task.assignedTo));

    return isAdmin || isAssignedTo || isOwner || isBuddy || isReportingPerson;
  }

  // isTaskAssignedToUser(task: any): boolean {
  //   if (Number(task.status) === 3) {
  //     return false;
  //   }

  //   const isAdmin = this.isAdmin === 'Y';
  //   const isAssignedOrOwner = Number(task.assignedTo) === Number(this.userId) || Number(task.addedBy) === Number(this.userId) || Number(task.buddyId) === Number(this.userId);

  //   return isAdmin || isAssignedOrOwner;
  // }

  // ===================== TASK NOTES =====================
  showTaskNotesModal = false;
  isAddingNote = false;
  selectedTask: any = null;
  taskNote = '';
  taskNotes: any[] = [];
  isSavingTaskNote = false;
  sendMail: boolean = false;

  openTaskNotes(task: any): void {
    this.selectedTask = task;
    this.isAddingNote = false;
    this.taskNote = '';
    this.showTaskNotesModal = true;

    this.loadTaskNotes(task.taskId);
  }

  loadTaskNotes(taskId: number): void {
    this.dataprovider.getTaskNotes(taskId).subscribe({
      next: (response: any[]) => {
        this.taskNotes = response || [];
      },
      error: (error) => {
        console.error('Error loading task notes:', error);
        this.taskNotes = [];
      },
    });
  }

  startAddingNote(): void {
    this.isAddingNote = true;
    this.taskNote = '';
  }

  cancelAddingNote(): void {
    this.isAddingNote = false;
    this.taskNote = '';
  }

  closeTaskNotesModal(): void {
    if (this.isSavingTaskNote) {
      return;
    }

    this.showTaskNotesModal = false;
    this.selectedTask = null;
    this.taskNote = '';
  }

  saveTaskNote(): void {
    if (!this.taskNote?.trim() || !this.selectedTask?.taskId) {
      return;
    }

    this.isSavingTaskNote = true;

    const request = {
      taskId: this.selectedTask.taskId,
      note: this.taskNote.trim(),
      userId: this.userId,
      sendMail: this.sendMail,
      isAdmin: this.isAdmin,
    };

    this.dataprovider.addTaskNote(request).subscribe({
      next: () => {
        this.taskNote = '';
        this.isAddingNote = false;
        this.sendMail = false;
        this.isSavingTaskNote = false;

        this.loadTaskNotes(this.selectedTask.taskId);
      },
      error: (error) => {
        console.error('Error saving task note', error);
        this.isSavingTaskNote = false;
      },
    });
  }

  private onNoteReceived(note: any): void {
    const exists = this.taskNotes.some((n) => n.noteId && n.noteId === note.noteId);
    if (exists) {
      return;
    }
    this.taskNotes = [note, ...this.taskNotes];
  }

  getCreatorInitial(name: string): string {
    if (!name || !name.trim()) {
      return '?';
    }
    return name.trim().charAt(0).toUpperCase();
  }

  getCreatorColor(name: string): string {
    if (!name || !name.trim()) {
      return '#64748b';
    }

    const colors = ['#2563eb', '#7c3aed', '#db2777', '#dc2626', '#ea580c', '#16a34a', '#0891b2', '#4f46e5', '#ca8a04', '#0f766e'];

    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }

    return colors[Math.abs(hash) % colors.length];
  }

  // ===================== CHANGE TASK STATUS =====================
  showChangeManagerModal = false;
  isChangingManager = false;
  taskDescription: string = '';
  descriptionValidationError = false;
  fileOne: File | null = null;
  fileOneName: string = '';
  fileTwo: File | null = null;
  fileTwoName: string = '';

  selectedTaskStatusId: number = 5;
  selectedTaskStatusIdForCondition: number = 0;

  readonly MAX_FILE_SIZE = 10 * 1024 * 1024;
  readonly ALLOWED_EXTENSIONS_FILE_ONE = ['.pdf', '.xls', '.xlsx', '.doc', '.docx', '.zip'];
  readonly ALLOWED_EXTENSIONS_FILE_TWO = ['.pdf', '.xls', '.xlsx', '.doc', '.docx'];

  openChangeManagerModal(taskObject: any): void {
    this.descriptionValidationError = false;
    this.selectedTaskStatusIdForCondition = taskObject.taskStatus;
    this.selectedTaskStatusId = 5; // reset, so a previous Re-Open is not carried over

    this.task = {
      taskId: taskObject.taskId,
      managerId: taskObject.managerId,
      addedBy: taskObject.addedBy,
      assignedTo: taskObject.assignedTo,
      taskStatus: taskObject.taskStatus,
    };

    this.taskDescription = '';
    this.fileOne = null;
    this.fileOneName = '';
    this.fileTwo = null;
    this.fileTwoName = '';
    this.showChangeManagerModal = true;

    this.selectedRating = 0;
    this.hoverRating = 0;
    this.ratingValidationError = false;
  }

  closeChangeManagerModal(): void {
    if (this.isChangingManager) {
      return;
    }
    this.selectedTaskStatusId = 5;
    this.showChangeManagerModal = false;
    this.taskDescription = '';
    this.fileOne = null;
    this.fileOneName = '';
    this.fileTwo = null;
    this.fileTwoName = '';
    this.descriptionValidationError = false;

    this.selectedRating = 0;
    this.hoverRating = 0;
    this.ratingValidationError = false;
  }

  onFileOneSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      const fileName = file.name.toLowerCase();

      if (!this.ALLOWED_EXTENSIONS_FILE_ONE.some((ext) => fileName.endsWith(ext))) {
        Swal.fire('Error', 'Only .pdf, .xls, .xlsx, .doc, .docx, .zip files are allowed.', 'error');
        input.value = '';
        this.fileOne = null;
        this.fileOneName = '';
        return;
      }

      if (file.size > this.MAX_FILE_SIZE) {
        Swal.fire('Error', 'File size must not exceed 10 MB.', 'error');
        input.value = '';
        this.fileOne = null;
        this.fileOneName = '';
        return;
      }

      this.fileOne = file;
      this.fileOneName = file.name;
    } else {
      this.fileOne = null;
      this.fileOneName = '';
    }
  }

  onFileTwoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      const fileName = file.name.toLowerCase();

      if (!this.ALLOWED_EXTENSIONS_FILE_TWO.some((ext) => fileName.endsWith(ext))) {
        Swal.fire('Error', 'Only .pdf, .xls, .xlsx, .doc, .docx files are allowed.', 'error');
        input.value = '';
        this.fileTwo = null;
        this.fileTwoName = '';
        return;
      }

      if (file.size > this.MAX_FILE_SIZE) {
        Swal.fire('Error', 'File size must not exceed 10 MB.', 'error');
        input.value = '';
        this.fileTwo = null;
        this.fileTwoName = '';
        return;
      }

      this.fileTwo = file;
      this.fileTwoName = file.name;
    } else {
      this.fileTwo = null;
      this.fileTwoName = '';
    }
  }

  removeZipFile(fileInput: HTMLInputElement): void {
    this.fileOne = null;
    this.fileOneName = '';
    fileInput.value = '';
  }

  removeNormalFile(fileInput: HTMLInputElement): void {
    this.fileTwo = null;
    this.fileTwoName = '';
    fileInput.value = '';
  }

  changeManager(): void {
    if (!this.taskDescription || !this.taskDescription.trim()) {
      this.descriptionValidationError = true;
      return;
    }

    // rating is mandatory only for Assignor Closure
    if (this.isAssignorClosureSelected && this.selectedRating <= 0) {
      this.ratingValidationError = true;
      return;
    }

    this.descriptionValidationError = false;
    this.ratingValidationError = false;
    this.isChangingManager = true;

    const formData = new FormData();

    formData.append('selectedTaskStatusId', String(this.selectedTaskStatusId));
    formData.append('taskId', String(this.task.taskId));
    formData.append('description', this.taskDescription.trim());
    formData.append('userId', this.userId);
    if (this.isAssignorClosureSelected) {
      formData.append('rating', String(this.selectedRating));
    }

    if (this.fileTwo) {
      formData.append('fileName3', this.fileTwo, this.fileTwo.name);
    }

    if (this.fileOne) {
      formData.append('fileName4', this.fileOne, this.fileOne.name);
    }

    this.dataprovider.updateTaskDetails(formData).subscribe({
      next: (response: any) => {
        this.isChangingManager = false;
        if (response.success) {
          Swal.fire('Updated!', response.message, 'success');
          this.showChangeManagerModal = false;
          this.getTaskDetails();
        } else {
          Swal.fire('Error', response.message, 'error');
        }
      },
      error: (error) => {
        this.isChangingManager = false;
        console.error('Full error:', error);
        Swal.fire('Error', error?.error?.message || 'Something went wrong while updating the task.', 'error');
      },
    });
  }

  isStatusRadioDisabled(task: any): boolean {
    return task.managerId == this.userId;
  }

  canShowAssignorClosure(): boolean {
    const isManager = this.task.managerId == this.userId;
    const isAssignor = this.task.addedBy == this.userId;
    const isSelfAssigned = this.task.addedBy == this.task.assignedTo;

    return isManager || (isAssignor && !isSelfAssigned);
  }

  canDisableChangeManager(task: any): boolean {
    if (Number(task.status) === 2 || Number(task.status) === 3) {
      return true;
    }

    const taskStatus = Number(task.taskStatus);
    if (taskStatus === 5) {
      return true;
    }

    const userId = Number(this.userId);
    const isAssignor = Number(task.addedBy) === userId;
    const isAssignee = Number(task.assignedTo) === userId;
    const isSelfAssigned = Number(task.addedBy) === Number(task.assignedTo);
    const isAssigneeClosed = taskStatus === 2 || taskStatus === 4;

    // Self-assigned and waiting for final close: the same person cannot do it
    if (isSelfAssigned && isAssignee && isAssigneeClosed) {
      return true;
    }

    if (this.isAdmin === 'Y') {
      return false;
    }

    const isManager = Number(task.managerId) === userId;
    const isTeamLead = this.level <= 3 && (this.teamIds.includes(Number(task.assignedTo)) || this.teamIds.includes(Number(task.addedBy)));

    if (taskStatus === 1 || taskStatus === 3) {
      return !isAssignee;
    }

    if (isAssigneeClosed) {
      return !(isAssignor || isManager || isTeamLead);
    }

    return true;
  }

  isExporting = false;

  exportToExcel(): void {
    const totalRecords = Number(this.apiResponseTaskDetails?.totalElements || 0);

    if (totalRecords === 0) {
      alert('No tasks available for export.');
      return;
    }

    if (this.isExporting) {
      return;
    }

    this.isExporting = true;

    // same filters as getTaskDetails(), but page 0 and size = total filtered records
    const clientId = this.selectedClient ? Number(this.selectedClient) : 0;
    const taskCategoryId = this.selectedTaskCategory ? Number(this.selectedTaskCategory) : 0;
    const assignedTo = this.showAssignedTo && this.selectedAssignedTo ? Number(this.selectedAssignedTo) : -1;
    const priority = this.selectedPriority ? Number(this.selectedPriority) : 0;
    const fromDate = this.formatDateForApi(this.fromDate);
    const toDate = this.formatDateForApi(this.toDate);
    const { assignedToMe, assignedByMe } = this.getAssignmentIds();

    this.dataprovider
      .getTaskDetails(
        0,
        totalRecords,
        this.statusIndex,
        this.search,
        clientId,
        taskCategoryId,
        assignedTo,
        priority,
        fromDate,
        toDate,
        this.isAdmin,
        this.userId,
        this.selectedTaskStatuses,
        this.loginType,
        this.dashboardFilter,
        this.isHod,
        this.taskIdFilter,
        assignedToMe,
        assignedByMe,
        this.getAssigneeIds(),
        this.visibilityTeamIds,
        this.level,
      )
      .subscribe({
        next: (response: any) => {
          this.isExporting = false;
          const allTasks: any[] = response?.data || [];

          if (allTasks.length === 0) {
            alert('No tasks available for export.');
            return;
          }

          this.downloadTasksExcel(allTasks);
        },
        error: (error) => {
          this.isExporting = false;
          console.error('Error exporting tasks:', error);
          Swal.fire('Error', 'Unable to export tasks.', 'error');
        },
      });
  }

  private downloadTasksExcel(tasks: any[]): void {
    const exportData = tasks.map((task: any, index: number) => ({
      // 'Task Id': index + 1,
      'Task Id': task.taskId || '-',
      Title: task.title || '-',
      Client: task.clientName || '-',
      Date: task.date ? this.formatExcelDate(task.date) : '-',
      'Due Date': task.dueDateTime ? this.formatExcelDate(task.dueDateTime) : '-',
      'Task Category': task.taskCategoryName || '-',
      'Assigned By': task.assignedbyName || 'System',
      Buddy: task.buddyName || '-',
      'Assigned To': !task.assignedToName || task.assignedToName === '0' ? 'Unassigned User' : task.assignedToName,
      Priority: this.getPriorityLabel(task.priority),
      'Task Status': this.common.getTaskStatusLabel(task.taskStatus),
      Status: this.common.getStatusLabel(task.status),
    }));

    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(exportData);

    worksheet['!cols'] = [{ wch: 8 }, { wch: 35 }, { wch: 25 }, { wch: 20 }, { wch: 20 }, { wch: 25 }, { wch: 25 }, { wch: 25 }, { wch: 25 }, { wch: 15 }, { wch: 20 }, { wch: 15 }];

    const workbook: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Tasks');

    XLSX.writeFile(workbook, `Tasks_${this.formatDateForApi(new Date())}.xlsx`);
  }

  private formatExcelDate(date: any): string {
    if (!date) {
      return '-';
    }

    const parsedDate = new Date(date);

    if (isNaN(parsedDate.getTime())) {
      return '-';
    }

    const day = String(parsedDate.getDate()).padStart(2, '0');
    const month = String(parsedDate.getMonth() + 1).padStart(2, '0');

    return `${day}-${month}-${parsedDate.getFullYear()}`;
  }

  // ===================== TASK STATUS FILTER =====================
  showStatusDropdown = false;

  taskStatusOptions: { id: string; label: string }[] = [
    // { id: '0', label: 'Unassigned' },
    { id: '1', label: 'Assigned' },
    { id: '2', label: 'Assignee Closure' },
    { id: '3', label: 'Re-Open' },
    { id: '4', label: 'Assignee Re-Closure' },
    { id: '5', label: 'Assignor Closure' },
  ];

  onStatusChange(event: any): void {
    const value = event.target.value;

    if (event.target.checked) {
      this.selectedTaskStatuses.push(value);
    } else {
      this.selectedTaskStatuses = this.selectedTaskStatuses.filter((x) => x !== value);
    }

    this.onSearch();
  }

  toggleTaskStatus(id: string): void {
    if (this.selectedTaskStatuses.includes(id)) {
      this.selectedTaskStatuses = this.selectedTaskStatuses.filter((x) => x !== id);
    } else {
      this.selectedTaskStatuses = [...this.selectedTaskStatuses, id];
    }

    this.onSearch();
  }

  isTaskStatusChecked(id: string): boolean {
    return this.selectedTaskStatuses.includes(id);
  }

  getSelectedTaskStatusLabel(): string {
    if (this.selectedTaskStatuses.length === 0) {
      return '--All Task Status--';
    }

    const labels = this.taskStatusOptions.filter((s) => this.selectedTaskStatuses.includes(s.id)).map((s) => s.label);

    if (labels.length > 2) {
      return `${labels.length} Statuses Selected`;
    }

    return labels.join(', ');
  }

  // ===================== DESCRIPTION MODAL =====================
  showDescriptionModal = false;
  selectedDescriptionTask: any = null;

  openDescriptionModal(task: Task): void {
    this.selectedDescriptionTask = task;
    this.showDescriptionModal = true;
  }

  closeDescriptionModal(): void {
    this.showDescriptionModal = false;
    this.selectedDescriptionTask = null;
  }

  // ===================== ASSIGN USER MODAL =====================
  private assignUsersSub?: Subscription;
  private lastAssignLoadKey = '';

  workloadList: { assignedTo: number; hours: number }[] = [];
  holidayError: string = '';
  recommendationNote: string = '';
  isLoadingUsers = true;
  showAssignUserDropdown = false;

  openAssignUserModal(task: any): void {
    this.originalAssignedUserId = Number(task.assignedTo || 0);
    this.lastAssignLoadKey = ''; // new modal session, allow a fresh load

    this.selectedAssignTask = {
      ...task,
      assignedTo: 0,
      buddyId: task.buddyId ? Number(task.buddyId) : null,
      date: task.date ? new Date(task.date) : null,
      endDate: task.dueDateTime ? new Date(task.dueDateTime) : null,
    };

    this.assignRemarks = '';
    this.holidayError = '';
    this.recommendationNote = '';
    this.users = [];
    this.workloadList = [];
    this.showAssignUserModal = true;

    const startDate = this.datePipe.transform(this.selectedAssignTask.date, 'yyyy-MM-dd');
    const endDate = this.datePipe.transform(this.selectedAssignTask.endDate, 'yyyy-MM-dd');

    this.loadAssignUsers(startDate, endDate, this.originalAssignedUserId);
  }

  private isValidTaskDateRange(): boolean {
    if (!this.selectedAssignTask?.date) {
      Swal.fire('Error', 'Start Date & Time is required.', 'error');
      return false;
    }

    if (!this.selectedAssignTask?.endDate) {
      Swal.fire('Error', 'End Date & Time is required.', 'error');
      return false;
    }

    const startDate = new Date(this.selectedAssignTask.date);
    const endDate = new Date(this.selectedAssignTask.endDate);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      Swal.fire('Error', 'Please select valid Start and End Date & Time.', 'error');
      return false;
    }

    if (endDate < startDate) {
      Swal.fire('Error', 'End Date & Time cannot be before Start Date & Time.', 'error');
      return false;
    }

    return true;
  }

  closeAssignUserModal(): void {
    this.assignUsersSub?.unsubscribe();
    this.lastAssignLoadKey = '';
    this.isLoadingAssignUsers = false;
    this.showAssignUserModal = false;
    this.selectedAssignTask = null;
    this.assignRemarks = '';
    this.users = [];
    this.workloadList = [];
    this.holidayError = '';
    this.recommendationNote = '';
  }

  // all non-HOD users, plus the current buddy if the user list does not contain them
  get buddyUsers(): any[] {
    const list = (this.users || []).filter((u: any) => String(u.isHod ?? 'N').toUpperCase() !== 'Y');
    const buddyId = Number(this.selectedAssignTask?.buddyId || 0);
    if (buddyId && !list.some((u: any) => Number(u.userId) === buddyId)) {
      list.push({ userId: buddyId, firstName: this.selectedAssignTask?.buddyName || 'Current Buddy' });
    }
    return list;
  }

  get isAssignBuddySame(): boolean {
    const assignee = Number(this.selectedAssignTask?.assignedTo || 0);
    const buddy = Number(this.selectedAssignTask?.buddyId || 0);
    return assignee > 0 && buddy > 0 && assignee === buddy;
  }

  trackByUserId(_: number, user: any): number {
    return user.userId;
  }

  onAssignModalUserChange(userId: any): void {
    this.selectedAssignTask.assignedTo = userId;
  }

  private clearAssignBuddyIfSame(): void {
    if (this.selectedAssignTask?.buddyId && Number(this.selectedAssignTask.buddyId) === Number(this.selectedAssignTask.assignedTo)) {
      this.selectedAssignTask.buddyId = null;
    }
  }

  assignUser(): void {
    if (!this.selectedAssignTask || !this.selectedAssignTask.assignedTo || this.selectedAssignTask.assignedTo == 0) {
      return;
    }

    if ((this.selectedAssignTask.taskStatus === 1 || this.selectedAssignTask.taskStatus === 3) && !this.assignRemarks?.trim()) {
      return;
    }

    if (this.isAssignBuddySame) {
      Swal.fire('Error', 'Buddy and Assignee User should not be same. Kindly change the Buddy User or Assignee User', 'error');
      return;
    }

    if (!this.isValidTaskDateRange()) {
      return;
    }

    const taskId = this.selectedAssignTask.taskId;
    const assignedTo = this.selectedAssignTask.assignedTo;
    const remarks = this.assignRemarks?.trim() || '';
    const startDate = this.formatDateTimeForApi(this.selectedAssignTask.date);
    const endDate = this.formatDateTimeForApi(this.selectedAssignTask.endDate);
    const buddyId = this.selectedAssignTask.buddyId ? Number(this.selectedAssignTask.buddyId) : null;

    this.dataprovider.updateTaskAssignedUser(taskId, assignedTo, this.userId, remarks, startDate, endDate, buddyId).subscribe({
      next: (res: any) => {
        if (res?.success) {
          const selectedUser = this.users.find((user: any) => user.userId == assignedTo);
          const taskIndex = this.paginatedTasks.findIndex((task: any) => task.taskId == taskId);

          if (taskIndex !== -1) {
            this.paginatedTasks[taskIndex].assignedTo = assignedTo;
            this.paginatedTasks[taskIndex].assignedToName = selectedUser?.firstName || 'Unassigned User';
            this.paginatedTasks[taskIndex].date = this.selectedAssignTask.date;
            this.paginatedTasks[taskIndex].endDate = this.selectedAssignTask.endDate;
          }

          this.closeAssignUserModal();
          this.loadAssignedToOptions(); // a new assignee may now have data
          this.onSearch();
        } else {
          console.error('Failed to assign user:', res?.message);
        }
      },
      error: (error: any) => {
        console.error('Error assigning user:', error);
      },
    });
  }

  onAssignStartDateChange(startDate: any): void {
    if (!startDate) {
      return;
    }
    this.selectedAssignTask.date = new Date(startDate);
  }

  private formatDateTimeForApi(date: any): string | null {
    if (!date) {
      return null;
    }

    const dateObj = date instanceof Date ? date : new Date(date);

    if (isNaN(dateObj.getTime())) {
      return null;
    }

    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');

    return `${year}-${month}-${day} ${hours}:${minutes}:00`;
  }

  onchangeloadUserDropdownData(task: any): void {
    const startDate = this.datePipe.transform(this.selectedAssignTask.date, 'yyyy-MM-dd');
    const endDate = this.datePipe.transform(this.selectedAssignTask.endDate, 'yyyy-MM-dd');

    this.loadAssignUsers(startDate, endDate, this.originalAssignedUserId);
  }

  onAssignEndDateChange(value: any): void {
    this.selectedAssignTask.endDate = value;

    const startDate = this.datePipe.transform(this.selectedAssignTask.date, 'yyyy-MM-dd') || '';
    const endDate = this.datePipe.transform(this.selectedAssignTask.endDate, 'yyyy-MM-dd') || '';

    this.loadAssignUsers(startDate, endDate, this.originalAssignedUserId);
  }

  public loadAssigneeWorkload(taskCategoryId: any, startDate: any, endDate: any): void {
    this.holidayError = '';

    const paramStartDate = this.datePipe.transform(startDate, 'yyyy-MM-dd HH:mm:ss');
    const paramEndDate = this.datePipe.transform(endDate, 'yyyy-MM-dd HH:mm:ss');

    if (!taskCategoryId || !startDate) {
      return;
    }

    if (!paramStartDate && paramEndDate) {
      return;
    }

    this.dataprovider.getAssigneeWorkload(taskCategoryId, paramStartDate, paramEndDate).subscribe({
      next: (response) => {
        if (!response.success) {
          this.holidayError = response.message || 'Unable to fetch workload';
          this.workloadList = [];
          return;
        }

        this.holidayError = '';
        this.workloadList = response.data || [];

        const assignedUserIds = new Set(this.workloadList.map((x: any) => Number(x.assignedTo)));
        this.users.forEach((user: any) => {
          user.hasWorkload = assignedUserIds.has(Number(user.userId));
        });
      },
      error: (error) => {
        console.error('Error fetching assignee workload', error);
        this.holidayError = error?.error?.message || 'Error fetching assignee workload';
        this.workloadList = [];
      },
    });
  }

  private loadAssignUsers(startDate: string | null, endDate: string | null, currentAssignedUserId: number): void {
    if (!this.selectedAssignTask || !startDate || !endDate) {
      this.assignUsersSub?.unsubscribe();
      this.users = [];
      this.isLoadingAssignUsers = false;
      return;
    }

    // full date + time for the workload API
    const workloadStart = this.datePipe.transform(this.selectedAssignTask.date, 'yyyy-MM-dd HH:mm:ss');
    const workloadEnd = this.datePipe.transform(this.selectedAssignTask.endDate, 'yyyy-MM-dd HH:mm:ss');

    // skip an identical request that was already issued
    const loadKey = [this.selectedAssignTask.taskCategoryId, workloadStart, workloadEnd, currentAssignedUserId].join('|');
    if (loadKey === this.lastAssignLoadKey) {
      return;
    }
    this.lastAssignLoadKey = loadKey;

    // cancel any older in-flight request
    this.assignUsersSub?.unsubscribe();

    this.isLoadingAssignUsers = true;
    this.users = [];
    this.holidayError = '';
    this.recommendationNote = '';

    // const usersRequest = this.dataprovider.changesCategoryIdgetUserFilterData(
    //   this.isAdmin,
    //   this.userId,
    //   this.loginType,
    //   this.selectedAssignTask.clientId,
    //   this.selectedAssignTask.taskCategoryId,
    //   Number(this.selectedAssignTask.systemFlag ?? 0),
    //   startDate,
    //   endDate,
    //   this.selectedAssignTask.userType,
    // );

    const usersRequest = this.dataprovider.changesCategoryIdgetUserFilterDataForReassign(
      this.userId,
      this.loginType,
      this.selectedAssignTask.clientId,
      this.selectedAssignTask.taskCategoryId,
      Number(this.selectedAssignTask.systemFlag ?? 0),
      startDate,
      endDate,
      this.selectedAssignTask.userType,
      currentAssignedUserId,
    );

    const workloadRequest = this.dataprovider.getAssigneeWorkload(this.selectedAssignTask.taskCategoryId, workloadStart, workloadEnd, currentAssignedUserId > 0 ? currentAssignedUserId : undefined);

    this.assignUsersSub = forkJoin({ users: usersRequest, workload: workloadRequest }).subscribe({
      next: ({ users, workload }: any) => {
        // modal was closed while the request was running
        if (!this.selectedAssignTask) {
          this.isLoadingAssignUsers = false;
          return;
        }

        const userResponse = users?.data ?? users;

        if (workload?.success === false) {
          this.holidayError = workload.message || 'Unable to validate the selected date range.';
          this.users = [];
          this.workloadList = [];
          this.isLoadingAssignUsers = false;
          return;
        }

        const workloadUsers: any[] = Array.isArray(workload) ? workload : Array.isArray(workload?.data) ? workload.data : [];
        this.workloadList = workloadUsers;

        // tolerate different key names from the backend
        const workloadUserIds = new Set(workloadUsers.map((item: any) => String(item.assignedTo ?? item.userId ?? item.assigned_to)));

        const allUsers: any[] = Array.isArray(userResponse?.assignedUsers) ? userResponse.assignedUsers : [];

        this.users = allUsers.filter((u: any) => Number(u.userId) !== Number(currentAssignedUserId)).map((u: any) => ({ ...u, hasWorkload: workloadUserIds.has(String(u.userId)) }));

        // recommended user is the current assignee, so the filter removed them
        const recommendedWasOriginal = currentAssignedUserId !== 0 && workloadUserIds.has(String(currentAssignedUserId));

        if (recommendedWasOriginal && !this.users.some((u: any) => u.hasWorkload)) {
          this.recommendationNote = 'The system-recommended employee is the current assignee.';
        }

        this.selectedAssignTask.maxHours = Number(userResponse?.maxHours || 0);

        // keep a manual choice if still available, otherwise auto-select the recommended user
        const currentSelectedId = Number(this.selectedAssignTask.assignedTo || 0);
        const stillAvailable = this.users.some((u: any) => Number(u.userId) === currentSelectedId);

        if (!currentSelectedId || !stillAvailable) {
          const recommendedUser = this.users.find((u: any) => u.hasWorkload);
          this.selectedAssignTask.assignedTo = recommendedUser ? recommendedUser.userId : 0;
        }

        this.clearAssignBuddyIfSame();
        this.isLoadingAssignUsers = false;
      },
      error: (error: any) => {
        this.lastAssignLoadKey = ''; // allow a retry after a failure

        if (!this.selectedAssignTask) {
          this.isLoadingAssignUsers = false;
          return;
        }

        console.error('Error loading assignment users:', error);
        this.users = [];
        this.workloadList = [];
        this.holidayError = error?.error?.message || 'Unable to load users or validate the selected date range.';
        this.isLoadingAssignUsers = false;
      },
    });
  }

  private normalizeClientId(value: any): string {
    if (value === null || value === undefined) return '';
    const v = String(value).trim();
    return v === '' || v === '0' || v === 'null' || v === 'undefined' ? '' : v;
  }

  getDueDateClass(dueDateTime: string): string {
    const due = new Date(dueDateTime);
    const now = new Date();

    const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate());
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (due < now) {
      return 'due-overdue';
    } else if (dueDay.getTime() === today.getTime()) {
      return 'due-today';
    }
    return 'due-upcoming';
  }

  // ===================== CLIENT SEARCH =====================
  clientSearchText: string = '';
  showClientDropdown: boolean = false;
  selectedClientId: number = 0;

  filterClients(): void {
    const search = this.clientSearchText.toLowerCase().trim();

    if (search.length < 3) {
      this.showClientDropdown = false;
      this.filteredClients = [];
      return;
    }

    this.filteredClients = this.clients.filter((client) =>
      [client.name, client.code, client.clientCode].some((value) =>
        String(value ?? '')
          .toLowerCase()
          .includes(search),
      ),
    );
    this.showClientDropdown = true;
  }

  selectClient(client: any): void {
    this.clientSearchText = client.name;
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

  // ===================== TASK CATEGORY DROPDOWN =====================
  showTaskCategoryDropdown = false;
  categorySearchText = '';
  groupedCategories: { department: string; items: TaskCategory[] }[] = [];

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement;

    if (!target.closest('.team-dropdown')) {
      this.closeDropdowns();
    }

    if (!target.closest('.status-dropdown')) {
      this.showStatusDropdown = false;
    }

    if (!target.closest('.client-dropdown-container')) {
      this.showClientDropdown = false;
    }

    if (!target.closest('.task-category-dropdown')) {
      this.showTaskCategoryDropdown = false;
      this.categorySearchText = '';
    }
  }

  private buildGroupedCategories(): void {
    const opts = { numeric: true, sensitivity: 'base' } as const;
    const map = new Map<string, TaskCategory[]>();

    for (const c of this.taskCategories || []) {
      const key = c.departmentName || 'Other';
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(c);
    }

    this.groupedCategories = Array.from(map, ([department, items]) => ({
      department,
      items: [...items].sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, opts)),
    })).sort((a, b) => {
      // department A-Z, "Other" always last
      if (a.department === 'Other') return 1;
      if (b.department === 'Other') return -1;
      return a.department.localeCompare(b.department, undefined, opts);
    });
  }

  get selectedTaskCategoryLabel(): string {
    if (!this.selectedTaskCategory) return '--All Task Categories--';
    const c = this.taskCategories.find((x: any) => String(x.taskcategoryId) === String(this.selectedTaskCategory));
    return c ? c.name : '--All Task Categories--';
  }

  get filteredGroupedCategories(): { department: string; items: TaskCategory[] }[] {
    const q = this.categorySearchText.trim().toLowerCase();
    if (!q) return this.groupedCategories;

    return this.groupedCategories
      .map((g) => {
        // if the department matches, keep all its categories
        if (g.department.toLowerCase().includes(q)) return g;
        return {
          department: g.department,
          items: g.items.filter((c) => (c.name || '').toLowerCase().includes(q)),
        };
      })
      .filter((g) => g.items.length > 0);
  }

  toggleTaskCategoryDropdown(): void {
    this.showTaskCategoryDropdown = !this.showTaskCategoryDropdown;
    this.categorySearchText = '';

    if (this.showTaskCategoryDropdown) {
      setTimeout(() => document.getElementById('taskCategorySearchInput')?.focus(), 0);
    }
  }

  selectTaskCategory(category: TaskCategory): void {
    this.selectedTaskCategory = String(category.taskcategoryId);
    this.showTaskCategoryDropdown = false;
    this.categorySearchText = '';
    this.onSearch();
  }

  clearTaskCategory(): void {
    this.selectedTaskCategory = '';
    this.showTaskCategoryDropdown = false;
    this.categorySearchText = '';
    this.onSearch();
  }

  // ===================== RATING (Assignor Closure) =====================
  stars: number[] = [1, 2, 3, 4, 5];
  selectedRating = 0; // 0 = not rated, otherwise 0.5 - 5
  hoverRating = 0;
  ratingValidationError = false;

  get isAssignorClosureSelected(): boolean {
    return (this.task?.taskStatus == 2 || this.task?.taskStatus == 4) && Number(this.selectedTaskStatusId) === 5;
  }

  get displayRating(): number {
    return this.hoverRating || this.selectedRating;
  }

  getStarIcon(star: number): string {
    const value = this.displayRating;
    if (value >= star) return 'star';
    if (value >= star - 0.5) return 'star_half';
    return 'star_border';
  }

  setRating(value: number): void {
    if (this.isChangingManager) return;
    this.selectedRating = value;
    this.ratingValidationError = false;
  }

  clearRating(): void {
    this.selectedRating = 0;
    this.hoverRating = 0;
  }

  getRatingText(): string {
    const v = this.displayRating;
    if (v === 0) return 'Not rated';
    if (v <= 1) return 'Poor';
    if (v <= 2) return 'Fair';
    if (v <= 3) return 'Good';
    if (v <= 4) return 'Very Good';
    return 'Excellent';
  }

  // ===================== BUDDY =====================
  showBuddyModal = false;
  selectedBuddyTask: any = null;
  buddyOptions: any[] = [];
  selectedBuddyId: number | null = null;
  isLoadingBuddyUsers = false;
  isSavingBuddy = false;

  buddyStartDate: Date | null = null;
  buddyEndDate: Date | null = null;
  buddyRemarks = '';
  buddyHolidayError = '';
  private buddyUsersSub?: Subscription;
  private lastBuddyLoadKey = '';

  openBuddyModal(task: any): void {
    this.selectedBuddyTask = task;
    this.selectedBuddyId = null;
    this.buddyOptions = [];
    this.buddyRemarks = '';
    this.buddyHolidayError = '';
    this.lastBuddyLoadKey = '';
    this.buddyStartDate = task.date ? new Date(task.date) : null;
    this.buddyEndDate = task.dueDateTime ? new Date(task.dueDateTime) : null;
    this.showBuddyModal = true;

    this.loadBuddyUsers();
  }

  onBuddyEndDateChange(value: any): void {
    this.buddyEndDate = value;
    this.loadBuddyUsers();
  }

  private loadBuddyUsers(): void {
    const task = this.selectedBuddyTask;
    const startDate = this.datePipe.transform(this.buddyStartDate, 'yyyy-MM-dd');
    const endDate = this.datePipe.transform(this.buddyEndDate, 'yyyy-MM-dd');

    if (!task || !startDate || !endDate) {
      this.buddyUsersSub?.unsubscribe();
      this.buddyOptions = [];
      this.isLoadingBuddyUsers = false;
      return;
    }

    const workloadStart = this.datePipe.transform(this.buddyStartDate, 'yyyy-MM-dd HH:mm:ss');
    const workloadEnd = this.datePipe.transform(this.buddyEndDate, 'yyyy-MM-dd HH:mm:ss');

    const loadKey = [task.taskCategoryId, workloadStart, workloadEnd].join('|');
    if (loadKey === this.lastBuddyLoadKey) {
      return;
    }
    this.lastBuddyLoadKey = loadKey;

    this.buddyUsersSub?.unsubscribe();
    this.isLoadingBuddyUsers = true;
    this.buddyOptions = [];
    this.buddyHolidayError = '';

    // const usersRequest = this.dataprovider.changesCategoryIdgetUserFilterData(
    //   this.isAdmin,
    //   this.userId,
    //   this.loginType,
    //   task.clientId,
    //   task.taskCategoryId,
    //   Number(task.systemFlag ?? 0),
    //   startDate,
    //   endDate,
    //   task.userType,
    // );

    const usersRequest = this.dataprovider.changesCategoryIdgetUserFilterDataForReassign(
      this.userId,
      this.loginType,
      task.clientId,
      task.taskCategoryId,
      Number(task.systemFlag ?? 0),
      startDate,
      endDate,
      task.userType,
      Number(task.assignedTo || 0), // current assignee
    );

    // used only for holiday / date-range validation, same API as the assign modal
    const workloadRequest = this.dataprovider.getAssigneeWorkload(task.taskCategoryId, workloadStart, workloadEnd);

    this.buddyUsersSub = forkJoin({ users: usersRequest, workload: workloadRequest }).subscribe({
      next: ({ users, workload }: any) => {
        if (!this.selectedBuddyTask) {
          this.isLoadingBuddyUsers = false;
          return;
        }

        if (workload?.success === false) {
          this.buddyHolidayError = workload.message || 'Unable to validate the selected date range.';
          this.buddyOptions = [];
          this.isLoadingBuddyUsers = false;
          return;
        }

        const data = users?.data ?? users;
        const all: any[] = Array.isArray(data?.assignedUsers) ? data.assignedUsers : [];
        const assigneeId = Number(task.assignedTo || 0);
        const currentBuddyId = Number(task.buddyId || 0);

        // Add: exclude assignee. Change: exclude assignee and the current buddy.
        this.buddyOptions = all.filter((u: any) => Number(u.userId) !== assigneeId && (!currentBuddyId || Number(u.userId) !== currentBuddyId) && String(u.isHod ?? 'N').toUpperCase() !== 'Y');

        if (this.selectedBuddyId && !this.buddyOptions.some((u: any) => Number(u.userId) === Number(this.selectedBuddyId))) {
          this.selectedBuddyId = null;
        }
        this.isLoadingBuddyUsers = false;
      },
      error: (error: any) => {
        this.lastBuddyLoadKey = '';
        if (!this.selectedBuddyTask) {
          this.isLoadingBuddyUsers = false;
          return;
        }
        this.buddyOptions = [];
        this.buddyHolidayError = error?.error?.message || 'Unable to load users or validate the selected date range.';
        this.isLoadingBuddyUsers = false;
      },
    });
  }

  closeBuddyModal(): void {
    if (this.isSavingBuddy) return;
    this.buddyUsersSub?.unsubscribe();
    this.lastBuddyLoadKey = '';
    this.isLoadingBuddyUsers = false;
    this.showBuddyModal = false;
    this.selectedBuddyTask = null;
    this.selectedBuddyId = null;
    this.buddyOptions = [];
    this.buddyRemarks = '';
    this.buddyHolidayError = '';
  }

  saveBuddy(): void {
    if (!this.selectedBuddyTask || !this.selectedBuddyId) return;

    const isChange = !!this.selectedBuddyTask.buddyId;

    if (isChange && !this.buddyRemarks.trim()) return;

    if (!this.buddyStartDate || !this.buddyEndDate) {
      Swal.fire('Error', 'Start and End Date & Time are required.', 'error');
      return;
    }
    if (new Date(this.buddyEndDate) < new Date(this.buddyStartDate)) {
      Swal.fire('Error', 'End Date & Time cannot be before Start Date & Time.', 'error');
      return;
    }

    this.isSavingBuddy = true;

    this.dataprovider
      .updateTaskBuddy(
        this.selectedBuddyTask.taskId,
        this.selectedBuddyId,
        this.userId,
        isChange,
        this.buddyRemarks.trim(),
        this.formatDateTimeForApi(this.buddyStartDate),
        this.formatDateTimeForApi(this.buddyEndDate),
      )
      .subscribe({
        next: (res: any) => {
          this.isSavingBuddy = false;
          if (res?.success) {
            this.showBuddyModal = false;
            this.selectedBuddyTask = null;
            Swal.fire('Done', res.message || (isChange ? 'Buddy changed.' : 'Buddy added.'), 'success');
            this.getTaskDetails();
          } else {
            Swal.fire('Error', res?.message || 'Unable to update buddy.', 'error');
          }
        },
        error: (error: any) => {
          this.isSavingBuddy = false;
          Swal.fire('Error', error?.error?.message || 'Something went wrong while updating the buddy.', 'error');
        },
      });
  }

  canManageBuddy(task: any): boolean {
    if (Number(task.status) !== 1) return false; // Active only
    if (!task.assignedToName || task.assignedToName === '0') return false;

    // locked: Assignee Closure, Assignee Re-Closure, Assignor Closure
    if (this.buddyLockedStatuses.includes(Number(task.taskStatus))) return false;

    const uid = Number(this.userId);

    return this.isAdmin === 'Y' || Number(task.addedBy) === uid || Number(task.assignedTo) === uid;
  }

  onTaskIdInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitsOnly = input.value.replace(/\D/g, '');

    if (input.value !== digitsOnly) {
      input.value = digitsOnly;
    }
    this.taskIdQuery = digitsOnly;
  }

  // Hide Assign / Re-assign when the logged-in user is the buddy of this task
  // canAssignUser(task: any): boolean {
  //   return Number(task.buddyId) !== Number(this.userId);
  // }
  canAssignUser(task: any): boolean {
    const userId = Number(this.userId);

    const isSameAssignorAndBuddy = Number(task.addedBy) === userId && Number(task.buddyId) === userId;

    return isSameAssignorAndBuddy || Number(task.buddyId) !== userId;
  }

  // 2 = Assignee Closure, 4 = Assignee Re-Closure, 5 = Assignor Closure
  private readonly buddyLockedStatuses = [2, 4, 5];

  getSortIcon(column: string): string {
    if (this.sortColumn !== column) return 'fa-sort';
    return this.sortDirection === 'asc' ? 'fa-sort-up' : 'fa-sort-down';
  }

  // ===================== TASK ASSIGNMENT FILTER =====================
  AssignuserId = sessionStorage.getItem('userId');

  assignStatusList = [
    { id: 1, name: 'Assign to me' },
    { id: 2, name: 'Assign by me' },
  ];

  selectedAssignmentFilter: number = -1;

  onAssignmentFilterChange(value: number): void {
    this.selectedAssignmentFilter = value;
    this.onSearch();
  }

  // 0 = no filter. The logged-in user's id is sent only for the matching option.
  private getAssignmentIds(): { assignedToMe: number; assignedByMe: number } {
    const uid = Number(this.userId) || 0;
    return {
      assignedToMe: this.selectedAssignmentFilter === 1 ? uid : 0,
      assignedByMe: this.selectedAssignmentFilter === 2 ? uid : 0,
    };
  }

  //New added
  // Admin, Assigned By, or a reporting person of the assignee
  private isAdminAssignorOrReporting(task: any): boolean {
    const isAssignor = Number(task.addedBy) === Number(this.userId);
    const isReportingPerson = this.teamIds.includes(Number(task.assignedTo));

    return this.isAdmin === 'Y' || isAssignor || isReportingPerson;
  }

  // Re-assign: Admin, Assigned By, Assigned To, Reporting Person
  // canReassignTask(task: any): boolean {
  //   const isAssigned = !!task.assignedToName && task.assignedToName !== '0';
  //   const isOpen = Number(task.status) === 1 && [1, 3].includes(Number(task.taskStatus));

  //   if (!isAssigned || !isOpen || Number(task.taskCategoryId) === 1) {
  //     return false;
  //   }

  //   if (this.isAdminAssignorOrReporting(task)) {
  //     return true;
  //   }

  //   // Assignee: not allowed for userType 2 tasks (your existing restriction)
  //   return Number(task.assignedTo) === Number(this.userId) && Number(task.userType) !== 2;
  // }

  // Re-assign: Admin, Assigned By, Assigned To, Reporting Person
  canReassignTask(task: any): boolean {
    const userId = Number(this.userId);

    const isAssigned = Number(task.assignedTo) > 0 && !!task.assignedToName && task.assignedToName !== '0';

    const isOpen = Number(task.status) === 1 && [1, 3].includes(Number(task.taskStatus));

    // Keep existing task restrictions
    if (!isAssigned || !isOpen || Number(task.taskCategoryId) === 1) {
      return false;
    }

    const isAssignedBy = Number(task.addedBy) === userId;
    const isAssignedTo = Number(task.assignedTo) === userId;
    const isReportingPerson = this.teamIds.includes(Number(task.assignedTo));

    return this.isAdmin === 'Y' || isAssignedBy || isAssignedTo || isReportingPerson;
  }

  // Add / Change buddy: Admin, Assigned By, Reporting Person
  // canBuddyUser(task: any): boolean {
  //   if (Number(task.status) !== 1 || this.buddyLockedStatuses.includes(Number(task.taskStatus))) {
  //     return false;
  //   }

  //   return this.isAdminAssignorOrReporting(task);
  // }

  // Add / Change Buddy:
  // Admin, Assigned By, Assigned To, Reporting Person
  canBuddyUser(task: any): boolean {
    if (Number(task.status) !== 1 || this.buddyLockedStatuses.includes(Number(task.taskStatus))) {
      return false;
    }

    const userId = Number(this.userId);

    const isAssignedBy = Number(task.addedBy) === userId;
    const isAssignedTo = Number(task.assignedTo) === userId;
    const isReportingPerson = this.teamIds.includes(Number(task.assignedTo));

    return this.isAdmin === 'Y' || isAssignedBy || isAssignedTo || isReportingPerson;
  }

  // Status button: a buddy stays blocked, except for final closure by Admin / reporting person
  canOpenStatus(task: any): boolean {
    if (this.canAssignUser(task)) {
      return true;
    }

    // 2 = Assignee Closure, 4 = Assignee Re-Closure (waiting for final close)
    const awaitingFinalClose = [2, 4].includes(Number(task.taskStatus));

    const isReportingPerson = this.teamIds.includes(Number(task.assignedTo)) || Number(task.managerId) === Number(this.userId);

    return awaitingFinalClose && (this.isAdmin === 'Y' || isReportingPerson);
  }
}
