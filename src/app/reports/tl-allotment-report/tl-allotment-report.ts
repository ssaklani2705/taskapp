import { CommonModule, isPlatformBrowser } from '@angular/common';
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

export interface UserClientCount {
  serviceName: string;
  userName: string;
  crmClientCount: number;
  accClientCount: number;
}

interface NamedUser {
  userId: number;
  name: string;
}

@Component({
  selector: 'app-tl-allotment-report',
  imports: [CommonModule, FormsModule, RouterModule, MatCardModule, MatIconModule, MatDividerModule],
  templateUrl: './tl-allotment-report.html',
  styleUrl: './tl-allotment-report.scss',
})
export class TlAllotmentReport implements OnInit {
  userCounts: UserClientCount[] = [];
  apiResponse: any = {};
  serviceList: any[] = [];

  searchQuery = '';
  search = '';
  serviceId: number | null = null;

  currentPage = 1;
  page = 0;
  size: number = environment.size;
  recordsPerPage: number = environment.recordsPerPage;

  isPanelVisible = true;
  isLoading = false;

  filterKey = SESSION_KEYS.TL_ALLotment_REPORT_FILTER;

  filteredUsers: UserClientCount[] = [];
  showUserDropdown = false;

  // Logged-in user hierarchy
  loginTypenew = 4;
  private dids: number[] = [];
  private tlids: number[] = [];
  private eids: number[] = [];

  // Director / TL / Executive filters
  selDirector = -1;
  selTl = -1;
  selExec = -1;

  directorUsers: NamedUser[] = [];
  tlUsers: NamedUser[] = [];
  execUsers: NamedUser[] = [];

  openDropdown: 'director' | 'tl' | 'exec' | null = null;
  dropdownSearch = '';

  private usersById = new Map<number, NamedUser>();
  private childrenOf = new Map<number, number[]>();

  constructor(
    private dataprovider: DataProviderService,
    private sessionService: SessionStorageService,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {}

  ngOnInit(): void {
    this.sessionService.clearOtherSessions(this.filterKey);

    const filterState = this.sessionService.getItem(this.filterKey);

    if (isPlatformBrowser(this.platformId)) {
      const sub = JSON.parse(sessionStorage.getItem('subordinates') || '{}');

      this.loginTypenew = sessionStorage.getItem('isAdmin') === 'Y' ? 1 : Number(sub.loginType ?? 4);

      if (this.loginTypenew < 1 || this.loginTypenew > 4) {
        this.loginTypenew = 4;
      }

      this.dids = (sub.dids || []).map(Number);
      this.tlids = (sub.tlids || []).map(Number);
      this.eids = (sub.eids || []).map(Number);
    }

    if (filterState) {
      this.currentPage = filterState.currentPage ?? 1;
      this.page = filterState.page ?? this.currentPage - 1;
      this.size = filterState.size ?? environment.size;
      this.recordsPerPage = this.size;

      this.search = filterState.searchText ?? '';
      this.searchQuery = this.search;
      this.serviceId = filterState.serviceId ?? null;
      this.selDirector = Number(filterState.directorId ?? -1);
      this.selTl = Number(filterState.tlId ?? -1);
      this.selExec = Number(filterState.execId ?? -1);
    }

    this.loadServices();
    this.loadTeamTree(); // loads the report once the tree is ready
  }

  // ===================== HIERARCHY FILTERS =====================

  get showDirector(): boolean {
    return this.loginTypenew === 1;
  }

  get showTl(): boolean {
    return this.loginTypenew <= 2;
  }

  get showExec(): boolean {
    return this.loginTypenew <= 3;
  }

  private loadTeamTree(): void {
    const teamIds = [...new Set([...this.dids, ...this.tlids, ...this.eids])];

    if (!teamIds.length) {
      this.getUserClientCounts();
      return;
    }

    this.dataprovider.getReimbursementTeamTree(teamIds).subscribe({
      next: (res: any) => {
        const rows: any[] = Array.isArray(res?.data) ? res.data : [];

        this.usersById.clear();
        this.childrenOf.clear();

        rows.forEach((u: any) => {
          if (u?.userId == null) {
            return;
          }

          const id = Number(u.userId);

          this.usersById.set(id, { userId: id, name: (u.name || '').trim() || `User ${id}` });

          if (u.reportingId != null) {
            const parent = Number(u.reportingId);
            this.childrenOf.set(parent, [...(this.childrenOf.get(parent) || []), id]);
          }
        });

        this.refreshDropdowns();
        this.getUserClientCounts();
      },
      error: (error: any) => {
        console.error('Failed to load TL allotment report team tree:', error);
        this.getUserClientCounts();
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
      .map((id) => this.usersById.get(id))
      .filter((u): u is NamedUser => !!u)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private refreshDropdowns(): void {
    this.directorUsers = this.toUsers(this.dids);

    let tlIds = this.tlids;

    if (this.showDirector && this.selDirector > 0) {
      const underDirector = this.descendants(this.selDirector);
      tlIds = tlIds.filter((id) => underDirector.has(id));
    }

    this.tlUsers = this.showTl ? this.toUsers(tlIds) : [];

    const rootId = this.selTl > 0 ? this.selTl : this.showDirector ? this.selDirector : -1;
    let execIds = this.eids;

    if (rootId > 0) {
      const underRoot = this.descendants(rootId);
      execIds = execIds.filter((id) => underRoot.has(id));
    }

    this.execUsers = this.showExec ? this.toUsers(execIds) : [];
  }

  toggleHierarchyDropdown(type: 'director' | 'tl' | 'exec'): void {
    this.openDropdown = this.openDropdown === type ? null : type;
    this.dropdownSearch = '';
  }

  filterHierarchyUsers(users: NamedUser[]): NamedUser[] {
    const search = this.dropdownSearch.trim().toLowerCase();

    return search ? users.filter((u) => u.name.toLowerCase().includes(search)) : users;
  }

  selectedHierarchyName(users: NamedUser[], selectedId: number, defaultLabel: string): string {
    return users.find((u) => u.userId === selectedId)?.name ?? defaultLabel;
  }

  selectDirector(userId: number): void {
    this.openDropdown = null;

    if (userId !== this.selDirector) {
      this.selDirector = userId;
      this.selTl = -1;
      this.selExec = -1;
      this.refreshDropdowns();
      this.onSearch();
    }
  }

  selectTl(userId: number): void {
    this.openDropdown = null;

    if (userId !== this.selTl) {
      this.selTl = userId;
      this.selExec = -1;
      this.refreshDropdowns();
      this.onSearch();
    }
  }

  selectExec(userId: number): void {
    this.openDropdown = null;

    if (userId !== this.selExec) {
      this.selExec = userId;
      this.onSearch();
    }
  }

  // null = nothing selected; the backend applies role-based access
  private buildScopeIds(): number[] | null {
    if (this.showExec && this.selExec > 0) {
      return [this.selExec];
    }

    const rootId = this.showTl && this.selTl > 0 ? this.selTl : this.showDirector ? this.selDirector : -1;

    return rootId > 0 ? [...new Set([rootId, ...this.descendants(rootId)])] : null;
  }

  @HostListener('document:click', ['$event'])
  closeHierarchyDropdowns(event: MouseEvent): void {
    if (!(event.target as HTMLElement).closest('.hierarchy-dropdown')) {
      this.openDropdown = null;
      this.dropdownSearch = '';
    }
  }

  saveFilterState(): void {
    const filterState = {
      currentPage: this.currentPage,
      searchText: this.search.trim(),
      serviceId: this.serviceId,
      directorId: this.selDirector,
      tlId: this.selTl,
      execId: this.selExec,
      page: this.page,
      size: this.size,
    };

    this.sessionService.setItem(this.filterKey, filterState);
  }

  togglePanel(): void {
    this.isPanelVisible = !this.isPanelVisible;
  }

  getUserClientCounts(): void {
    this.isLoading = true;

    this.dataprovider.getUserClientCounts(this.page, this.size, this.search, this.serviceId, this.buildScopeIds()).subscribe({
      next: (res: any) => {
        this.apiResponse = res;

        this.userCounts = res.content || [];

        this.recordsPerPage = res.size || this.size;
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error fetching user client counts:', error);

        this.userCounts = [];
        this.apiResponse = {};
        this.isLoading = false;
      },
    });
  }

  loadServices(): void {
    this.dataprovider.getActiveServicesForRecurring().subscribe({
      next: (response: any) => {
        const list = Array.isArray(response) ? response : (response?.data ?? []);
        this.serviceList = [...list];
      },
      error: (error) => {
        console.error('Error loading services', error);
        this.serviceList = [];
      },
    });
  }

  onServiceChange(): void {
    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getUserClientCounts();
  }

  get paginatedLogs(): UserClientCount[] {
    return this.userCounts;
  }

  goToPage(pageNumber: number): void {
    if (pageNumber < 1 || pageNumber > this.totalPages) {
      return;
    }

    this.currentPage = pageNumber;
    this.page = pageNumber - 1;

    this.saveFilterState();
    this.getUserClientCounts();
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
    for (let i = start; i <= end; i++) {
      arr.push(i);
    }
    return arr;
  }

  onSearch(): void {
    this.search = this.searchQuery.trim();
    this.currentPage = 1;
    this.page = 0;

    this.showUserDropdown = false;
    this.filteredUsers = [];

    this.saveFilterState();
    this.getUserClientCounts();
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.search = '';
    this.serviceId = null;

    this.selDirector = -1;
    this.selTl = -1;
    this.selExec = -1;
    this.openDropdown = null;
    this.dropdownSearch = '';
    this.refreshDropdowns();

    this.showUserDropdown = false;
    this.filteredUsers = [];

    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getUserClientCounts();
  }

  get totalRecords(): number {
    return this.apiResponse?.totalElements || 0;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalRecords / this.recordsPerPage));
  }

  get recordSummary(): string {
    const total = this.totalRecords;

    const startRecord = total === 0 ? 0 : (this.currentPage - 1) * this.recordsPerPage + 1;
    const endRecord = Math.min(this.currentPage * this.recordsPerPage, total);

    return `Page ${this.currentPage} of ${this.totalPages}, (${startRecord} - ${endRecord} of ${total} record${total > 1 ? 's' : ''})`;
  }

  getClientCount(log: UserClientCount): number {
    if (log.serviceName?.trim().toLowerCase() === 'crm') {
      return log.crmClientCount ?? 0;
    }

    if (log.serviceName?.trim().toLowerCase() === 'accounts') {
      return log.accClientCount ?? 0;
    }

    return 0;
  }

  sortColumn: string = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  // columns: {
  //   key: string;
  //   label: string;
  //   sortable: boolean;
  // }[] = [
  //   {
  //     key: 'serviceName',
  //     label: 'Service Name',
  //     sortable: true,
  //   },
  //   {
  //     key: 'userName',
  //     label: 'User Name',
  //     sortable: true,
  //   },
  //   {
  //     key: 'crmClientCount',
  //     label: 'CRM Client Count',
  //     sortable: true,
  //   },
  //   {
  //     key: 'accClientCount',
  //     label: 'Accounts Client Count',
  //     sortable: true,
  //   },
  // ];

  columns: {
    key: string;
    label: string;
    sortable: boolean;
  }[] = [
    {
      key: 'serviceName',
      label: 'Service Name',
      sortable: true,
    },
    {
      key: 'userName',
      label: 'User Name',
      sortable: true,
    },
    {
      key: 'clientCount',
      label: 'No. of Client',
      sortable: true,
    },
  ];

  // sortData(column: string): void {
  //   if (!column) {
  //     return;
  //   }

  //   if (this.sortColumn === column) {
  //     this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
  //   } else {
  //     this.sortColumn = column;
  //     this.sortDirection = 'asc';
  //   }

  //   this.paginatedLogs.sort((a: any, b: any) => {
  //     let valA = a[column];
  //     let valB = b[column];

  //     valA = valA ?? '';
  //     valB = valB ?? '';

  //     if (!isNaN(valA) && !isNaN(valB)) {
  //       valA = Number(valA);
  //       valB = Number(valB);
  //     } else {
  //       valA = valA.toString().toLowerCase();
  //       valB = valB.toString().toLowerCase();
  //     }

  //     if (valA < valB) {
  //       return this.sortDirection === 'asc' ? -1 : 1;
  //     }

  //     if (valA > valB) {
  //       return this.sortDirection === 'asc' ? 1 : -1;
  //     }

  //     return 0;
  //   });
  // }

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

    this.userCounts.sort((a: any, b: any) => {
      let valA = column === 'clientCount' ? this.getClientCount(a) : a[column];

      let valB = column === 'clientCount' ? this.getClientCount(b) : b[column];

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

  filterUsers(): void {
    const search = this.searchQuery.toLowerCase().trim();

    if (search.length < 3) {
      this.showUserDropdown = false;
      this.filteredUsers = [];
      return;
    }

    this.filteredUsers = this.userCounts.filter((user) => user.userName && user.userName.toLowerCase().includes(search));

    this.showUserDropdown = true;
  }

  selectUser(user: UserClientCount): void {
    this.searchQuery = user.userName;
    this.showUserDropdown = false;
    this.filteredUsers = [];

    this.onSearch();
  }

  clearUserSearch(): void {
    this.searchQuery = '';
    this.search = '';
    this.filteredUsers = [];
    this.showUserDropdown = false;

    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getUserClientCounts();
  }
}
