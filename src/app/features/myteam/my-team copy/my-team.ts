import { Component, Inject, PLATFORM_ID, OnInit, HostListener } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DataProviderService, DepartmentDTO, DesignationDTO } from '../../../service/data-provider.service';
import { MatIconModule } from '@angular/material/icon';
import Swal from 'sweetalert2';
import { environment } from '../../../../environments/environment';
import { SESSION_KEYS } from '../../../service/session-storage.keys';
import { SessionStorageService } from '../../../service/session-storage.service';

interface User {
  userId: number;
  firstName: string;
  email: string;
  mobile: string;
  status: number;
  departmentName: string;
  designationName: string;
  weeklyOffNames: any;
  companyName: any;
  fromTime: any;
  toTime: any;
  shiftName: any;
  roleName: any;
  serviceName: any;
  reportingPersonName: any;
}

@Component({
  selector: 'app-my-team',
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './my-team.html',
  styleUrl: './my-team.scss',
})
export class MyTeam implements OnInit {
  // =========================================================
  // API RESPONSE
  // =========================================================
  apiResponseUserDetails: any;

  // =========================================================
  // USER DATA
  // =========================================================
  users: User[] = [];

  // =========================================================
  // SEARCH
  // =========================================================
  searchQuery: string = '';
  search: string = '';
  selectedStatus: string = '';
  statusIndex: number = 0;

  // =========================================================
  // FILTER VALUES
  // =========================================================
  departmentList: DepartmentDTO[] = [];
  designationList: DesignationDTO[] = [];
  roleList: any[] = [];
  serviceList: any[] = [];

  selectedDepartmentId: number | null = null;
  selectedDesignationId: number | null = null;
  selectComapnyId: number | null = null;
  selectedRoleId: number | null = null;
  selectedServiceId: number | null = null;

  // =========================================================
  // PAGINATION
  // =========================================================
  currentPage: number = 1;
  page: number = 0;
  recordsPerPage: number = environment.recordsPerPage;
  size: number = environment.size;
  totalRecords: number = 0;
  totalPages: number = 1;

  // =========================================================
  // SORTING
  // =========================================================
  sortColumn: string = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  // =========================================================
  // PANEL
  // =========================================================
  isPanelVisible: boolean = true;

  // =========================================================
  // PERMISSIONS
  // =========================================================
  addPer: string = 'N';
  editPer: string = 'N';
  deletePer: string = 'N';
  viewPer: string = 'N';
  approvePer: string = 'N';
  adminApprovePer: string = 'N';
  moduleName: string = '';

  // =========================================================
  // LOADING
  // =========================================================
  isLoading: boolean = false;

  // =========================================================
  // SESSION STORAGE KEY
  // =========================================================
  filterKey = SESSION_KEYS.USER_MODULE_FILTER;

  

  // =========================================================
  // TABLE COLUMNS
  // =========================================================
  columns = [
    { key: 'firstName', label: 'User Name', sortable: true },
    { key: 'email', label: 'Email Id', sortable: true },
    { key: 'mobile', label: 'Mobile No.', sortable: true },
    { key: 'companyName', label: 'Company Name', sortable: true },
    { key: 'shiftName', label: 'Shift', sortable: true },
    { key: 'roleName', label: 'Role', sortable: true },
    { key: 'departmentName', label: 'Department', sortable: true },
    { key: 'serviceName', label: 'Service', sortable: true },
    { key: 'designationName', label: 'Designation', sortable: true },
    { key: 'reportingPersonName', label: 'Reporting Person', sortable: true },
    { key: 'weeklyOffNames', label: 'Weekly Off', sortable: true },
    { key: 'status', label: 'Status', sortable: true },
  ];

  // =========================================================
  // CONSTRUCTOR
  // =========================================================
  constructor(
    private dataprovider: DataProviderService,
    private router: Router,
    @Inject(PLATFORM_ID)
    private platformId: Object,
    private sessionService: SessionStorageService,
  ) {}

  // =========================================================
  // INIT
  // =========================================================
  ngOnInit(): void {
    this.sessionService.clearOtherSessions(this.filterKey);

    this.restoreFilterState();

    this.loadDepartments();
    this.loadDesignations();
    this.loadActiveCompany();
    this.loadRoles();
    this.loadServices();
    this.loadReportingPersons();

    // restored company -> load its shifts so the Shift dropdown is populated
    if (this.selectComapnyId) {
      this.loadShifts(this.selectComapnyId);
    }

    this.getUserDetails();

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
          this.approvePer = parsed.approvePer ?? 'N';
          this.adminApprovePer = parsed.adminApprovePer ?? 'N';
        } catch (error) {
          console.error('Error parsing selectedModuleDetail:', error);
        }
      }
    }
  }

  

  // =========================================================
  // GET USERS
  // =========================================================
  getUserDetails(): void {
    this.isLoading = true;

    this.dataprovider
      .getUserManagementDetails(
        this.page,
        this.size,
        this.statusIndex,
        this.search,
        this.selectedDepartmentId,
        this.selectedDesignationId,
        this.selectedWeeklyOff,
        this.selectComapnyId,
        this.selectedShiftId,
        this.selectedRoleId,
        this.selectedServiceId,
        this.selectedReportingPersonId,
      )
      .subscribe({
        next: (response: any) => {
          this.apiResponseUserDetails = response;

          this.users = response?.data ?? [];

          this.totalRecords = Number(response?.totalElements ?? 0);

          this.totalPages = Math.ceil(this.totalRecords / this.size);

          if (this.totalPages < 1) {
            this.totalPages = 1;
          }

          if (this.currentPage > this.totalPages) {
            this.currentPage = this.totalPages;
            this.page = this.currentPage - 1;
          }

          if (isPlatformBrowser(this.platformId)) {
            sessionStorage.setItem('processList', JSON.stringify(response?.processList ?? []));
          }

          this.isLoading = false;
        },

        error: (error: any) => {
          console.error('Error fetching user details:', error);

          this.users = [];
          this.totalRecords = 0;
          this.totalPages = 1;
          this.isLoading = false;
        },
      });
  }

  // =========================================================
  // COMMON: reset to first page, save filters, reload
  // =========================================================
  private resetAndLoad(): void {
    this.currentPage = 1;
    this.page = 0;
    this.search = this.searchQuery.trim();
    this.statusIndex = this.selectedStatus === '' ? 0 : Number(this.selectedStatus);

    this.saveFilterState();
    this.getUserDetails();
  }

  // =========================================================
  // SEARCH / FILTER CHANGES
  // =========================================================
  onSearch(): void {
    this.resetAndLoad();
  }

  onStatusChange(): void {
    this.resetAndLoad();
  }

  onDepartmentChange(): void {
    this.resetAndLoad();
  }

  // onDesignationChange(): void {
  //   this.resetAndLoad();
  // }

  onWeeklyOffChange(): void {
    this.resetAndLoad();
  }

  onRoleChange(roleId: number | null): void {
    this.selectedRoleId = roleId;
    this.resetAndLoad();
  }

  onServiceChange(serviceId: number | null): void {
    this.selectedServiceId = serviceId;
    this.resetAndLoad();
  }

  // =========================================================
  // PAGE NAVIGATION
  // =========================================================
  goToPage(pageNumber: number): void {
    if (pageNumber < 1 || pageNumber > this.totalPages) {
      return;
    }

    if (pageNumber === this.currentPage) {
      return;
    }

    this.currentPage = pageNumber;
    this.page = pageNumber - 1; // backend is zero based

    this.saveFilterState();
    this.getUserDetails();
  }

  goToFirstPage(): void {
    if (this.currentPage !== 1) {
      this.goToPage(1);
    }
  }

  goToPreviousPage(): void {
    if (this.currentPage > 1) {
      this.goToPage(this.currentPage - 1);
    }
  }

  goToNextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.goToPage(this.currentPage + 1);
    }
  }

  goToLastPage(): void {
    if (this.currentPage !== this.totalPages) {
      this.goToPage(this.totalPages);
    }
  }

  pages(): number[] {
    const pages: number[] = [];

    if (this.totalPages <= 0) {
      return pages;
    }

    if (this.totalPages <= 5) {
      for (let i = 1; i <= this.totalPages; i++) {
        pages.push(i);
      }

      return pages;
    }

    let start = Math.max(1, this.currentPage - 2);
    let end = Math.min(this.totalPages, start + 4);

    if (end - start < 4) {
      start = Math.max(1, end - 4);
    }

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    return pages;
  }

  get recordSummary(): string {
    if (this.totalRecords === 0) {
      return 'Page 0 of 0, (0 - 0 of 0 records)';
    }

    const start = (this.currentPage - 1) * this.size + 1;
    const end = Math.min(this.currentPage * this.size, this.totalRecords);

    return `Page ${this.currentPage} of ${this.totalPages}, ` + `(${start} - ${end} of ${this.totalRecords} records)`;
  }

  onChangeRecordsPerPage(): void {
    this.size = Number(this.size);

    if (!this.size || this.size < 1) {
      this.size = 5;
    }

    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getUserDetails();
  }

  // =========================================================
  // SORT
  // =========================================================
  sortData(column: string): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }

    this.users = [...this.users].sort((a: any, b: any) => {
      let valueA = a[column];
      let valueB = b[column];

      if (column === 'status') {
        valueA = Number(valueA);
        valueB = Number(valueB);
      }

      if (valueA === null || valueA === undefined) {
        valueA = '';
      }

      if (valueB === null || valueB === undefined) {
        valueB = '';
      }

      if (typeof valueA === 'string' && typeof valueB === 'string') {
        valueA = valueA.toLowerCase();
        valueB = valueB.toLowerCase();
      }

      if (valueA < valueB) {
        return this.sortDirection === 'asc' ? -1 : 1;
      }

      if (valueA > valueB) {
        return this.sortDirection === 'asc' ? 1 : -1;
      }

      return 0;
    });
  }

  togglePanel(): void {
    this.isPanelVisible = !this.isPanelVisible;
  }

  // =========================================================
  // FILTER STATE (session)
  // =========================================================
  private getCurrentFilterState(): any {
    return {
      currentPage: this.currentPage,
      statusIndex: this.statusIndex,
      searchText: this.search,
      size: this.size,
      departmentId: this.selectedDepartmentId,
      designationId: this.selectedDesignationId,
      weeklyOff: this.selectedWeeklyOff,
      companyId: this.selectComapnyId,
      shiftId: this.selectedShiftId,
      roleId: this.selectedRoleId,
      serviceId: this.selectedServiceId,
      reportingPersonId: this.selectedReportingPersonId,
    };
  }

  private saveFilterState(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    sessionStorage.setItem(this.filterKey, JSON.stringify(this.getCurrentFilterState()));
  }

  private toPositiveIdOrNull(value: any): number | null {
    if (value === undefined || value === null || value === '') {
      return null;
    }

    const n = Number(value);

    return Number.isFinite(n) && n > 0 ? n : null;
  }

  private restoreFilterState(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const stored = sessionStorage.getItem(this.filterKey);

    if (!stored) {
      return;
    }

    try {
      const filterState = JSON.parse(stored);

      // PAGE
      const restoredPage = Number(filterState.currentPage);
      this.currentPage = Number.isFinite(restoredPage) && restoredPage >= 1 ? restoredPage : 1;
      this.page = this.currentPage - 1; // backend page is 0-based

      // STATUS
      const restoredStatus = Number(filterState.statusIndex);
      this.statusIndex = Number.isFinite(restoredStatus) ? restoredStatus : 0;
      this.selectedStatus = this.statusIndex > 0 ? String(this.statusIndex) : '';

      // SEARCH
      this.search = filterState.searchText != null ? String(filterState.searchText) : '';
      this.searchQuery = this.search;

      // PAGE SIZE
      const restoredSize = Number(filterState.size);
      if (Number.isFinite(restoredSize) && restoredSize > 0) {
        this.size = restoredSize;
      }

      // ID FILTERS
      this.selectedDepartmentId = this.toPositiveIdOrNull(filterState.departmentId);
      this.selectedDesignationId = this.toPositiveIdOrNull(filterState.designationId);
      this.selectComapnyId = this.toPositiveIdOrNull(filterState.companyId);
      this.selectedShiftId = this.toPositiveIdOrNull(filterState.shiftId);
      this.selectedRoleId = this.toPositiveIdOrNull(filterState.roleId);
      this.selectedServiceId = this.toPositiveIdOrNull(filterState.serviceId);
      this.selectedReportingPersonId = this.toPositiveIdOrNull(filterState.reportingPersonId);

      // WEEKLY OFF
      const w = Number(filterState.weeklyOff);
      this.selectedWeeklyOff = Number.isFinite(w) && w >= 1 && w <= 7 ? w : null;
    } catch (error) {
      console.error('Error restoring filter state:', error);

      // corrupted JSON: remove it so it doesn't keep failing
      sessionStorage.removeItem(this.filterKey);
    }
  }

  // =========================================================
  // NAVIGATION
  // =========================================================
  addUser(): void {
    const filterState = this.getCurrentFilterState();

    this.saveFilterState();
    sessionStorage.setItem('userManagementReturnFromDetail', 'Y');

    this.router.navigate(['/add-user-management'], { state: filterState });
  }

  viewUser(userId: any): void {
    const filterState = this.getCurrentFilterState();

    this.saveFilterState();
    sessionStorage.setItem('userManagementReturnFromDetail', 'Y');

    this.router.navigate(['/view-user-management', userId], { state: filterState });
  }

  editUser(userId: any): void {
    const filterState = this.getCurrentFilterState();

    this.saveFilterState();
    sessionStorage.setItem('userManagementReturnFromDetail', 'Y');

    this.router.navigate(['/edit-user-management', userId], { state: filterState });
  }

  // =========================================================
  // DELETE USER
  // =========================================================
  onDeleteUser(userId: number): void {
    const createdBy = Number(sessionStorage.getItem('userId') || 0);

    if (!userId) {
      Swal.fire({ icon: 'error', title: 'Invalid User', text: 'User ID is missing.' });
      return;
    }

    if (!createdBy) {
      Swal.fire({ icon: 'error', title: 'Session Expired', text: 'Unable to identify the logged-in user.' });
      return;
    }

    Swal.fire({
      title: 'Are you sure?',
      text: 'You want to delete this user?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete it!',
      cancelButtonText: 'Cancel',
      customClass: { popup: 'small-confirm-popup' },
      reverseButtons: true,
    }).then((result) => {
      if (!result.isConfirmed) {
        return;
      }

      this.dataprovider.deleteUserManagement(userId, String(createdBy)).subscribe({
        next: (response: any) => {
          if (response?.success) {
            Swal.fire({
              icon: 'success',
              title: 'Deleted!',
              text: response.message || 'User deleted successfully.',
              timer: 1500,
              showConfirmButton: false,
            });

            this.getUserDetails();
          } else {
            Swal.fire({ icon: 'error', title: 'Delete Failed', text: response?.message || 'Unable to delete user.' });
          }
        },

        error: (error) => {
          console.error('Delete user error:', error);

          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: error?.error?.message || 'Something went wrong while deleting the user.',
          });
        },
      });
    });
  }

  // =========================================================
  // STATUS
  // =========================================================
  getStatusLabel(status: number | string): string {
    switch (+status) {
      case 1:
        return 'Active';
      case 2:
        return 'Inactive';
      case 3:
        return 'Deleted';
      default:
        return 'Unknown';
    }
  }

  getStatusClass(status: number | string): string {
    switch (+status) {
      case 1:
        return 'status-badge active';
      case 2:
        return 'status-badge inactive';
      case 3:
        return 'status-badge deleted';
      default:
        return 'status-badge';
    }
  }

  // =========================================================
  // LOAD DROPDOWN DATA
  // =========================================================
  loadDepartments(): void {
    this.dataprovider.getActiveDepartments().subscribe({
      next: (response: DepartmentDTO[]) => {
        this.departmentList = response;
      },
      error: (error) => console.error('Error loading departments', error),
    });
  }

  // loadDesignations(): void {
  //   this.dataprovider.getActiveDesigmations().subscribe({
  //     next: (response: DesignationDTO[]) => {
  //       this.designationList = [...(response ?? [])].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', undefined, { sensitivity: 'base' }));
  //     },
  //     error: (error) => console.error('Error loading designations', error),
  //   });
  // }
  loadDesignations(): void {
  this.dataprovider.getActiveDesigmations().subscribe({
    next: (response: DesignationDTO[]) => {
      this.designationList = [...(response ?? [])];
    },
    error: (error) => console.error('Error loading designations', error),
  });
}

  loadRoles(): void {
    this.dataprovider.getActiveRoles().subscribe({
      next: (response: any) => {
        const list = Array.isArray(response) ? response : (response?.data ?? []);
        // this.roleList = [...list].sort((a: any, b: any) => (a.roleName ?? a.name ?? '').localeCompare(b.roleName ?? b.name ?? '', undefined, { sensitivity: 'base' }));
        this.roleList = [...list];
      },
      error: (error) => {
        console.error('Error loading roles', error);
        this.roleList = [];
      },
    });
  }

 loadServices(): void {
  this.dataprovider.getActiveServices().subscribe({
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


  // =========================================================
  // CLEAR FILTERS
  // =========================================================
  clearFilters(): void {
    this.searchQuery = '';
    this.search = '';

    this.selectedDepartmentId = null;
    this.selectedDesignationId = null;
    this.selectedWeeklyOff = null;
    this.selectedRoleId = null;
    this.selectedServiceId = null;

    this.selectComapnyId = null;
    this.selectedShiftId = null;
    this.companyShifts = [];

    this.selectedStatus = '';
    this.statusIndex = 0;

    this.currentPage = 1;
    this.page = 0;

    this.selectedReportingPersonId = null;
    this.reportingPersonList = [];
    this.reportingLoading = false;
this.reportingOpen = false;
this.reportingSearch = '';
this.loadReportingPersons();

    this.onSearch();
  }

  // =========================================================
  // WEEKLY OFF
  // =========================================================
  selectedWeeklyOff: number | null = null;

  weeklyOffOptions = [
    { id: 1, label: 'Sunday' },
    { id: 2, label: 'Monday' },
    { id: 3, label: 'Tuesday' },
    { id: 4, label: 'Wednesday' },
    { id: 5, label: 'Thursday' },
    { id: 6, label: 'Friday' },
    { id: 7, label: 'Saturday' },
  ];

  // ===================== SEARCHABLE DEPARTMENT DROPDOWN =====================
  deptOpen = false;
  deptSearch = '';

  get filteredDepartments(): DepartmentDTO[] {
    const q = this.deptSearch.trim().toLowerCase();
    return q ? this.departmentList.filter((d) => (d.name ?? '').toLowerCase().includes(q)) : this.departmentList;
  }

  get selectedDepartmentName(): string {
    return this.departmentList.find((d) => d.departmentId === this.selectedDepartmentId)?.name ?? '--All Departments--';
  }

 toggleDeptDropdown(): void {
  this.reportingOpen = false;
  this.deptOpen = !this.deptOpen;
  this.deptSearch = '';
}

@HostListener('document:click')
closeDropdowns(): void {
  this.deptOpen = false;
  this.reportingOpen = false;
}

  selectDepartment(id: number | null): void {
    this.selectedDepartmentId = id;
    this.deptOpen = false;
    this.deptSearch = '';
    this.onDepartmentChange();
  }

 

  // ===================== COMPANY / SHIFT =====================
  companies: any[] = [];
  companyShifts: any[] = [];
  selectedShiftId: number | null = null;
  shiftsLoading = false;

  loadActiveCompany(): void {
    this.dataprovider.activeCompanyList().subscribe({
      next: (res: any) => {
        this.companies = Array.isArray(res) ? res : (res?.data ?? res?.content ?? []);
      },
      error: (err) => console.error('Error loading companies:', err),
    });
  }

  onCompanyChange(companyId: number | null): void {
    this.selectComapnyId = companyId;
    this.companyShifts = [];
    this.selectedShiftId = null;

    if (companyId) {
      this.loadShifts(Number(companyId));
    }

    this.resetAndLoad();
  }

  onShiftChange(shiftId: number | null): void {
    this.selectedShiftId = shiftId;
    this.resetAndLoad();
  }

  private loadShifts(companyId: number, afterLoad?: () => void): void {
    this.shiftsLoading = true;

    this.dataprovider.findActiveCompanyShift(companyId).subscribe({
      next: (res: any) => {
        this.companyShifts = Array.isArray(res) ? res : (res?.data ?? res?.content ?? []);
        this.shiftsLoading = false;
        afterLoad?.();
      },
      error: (err) => {
        console.error('Error loading company shifts:', err);
        this.shiftsLoading = false;
      },
    });
  }

  //Reporting person ddl
reportingPersonList: any[] = [];
selectedReportingPersonId: number | null = null;
reportingLoading = false;
onDesignationChange(designationId: number | null): void {
  this.selectedDesignationId = designationId;

  // the old reporting person may not be valid for the new designation
  this.selectedReportingPersonId = null;
  this.loadReportingPersons();

  this.resetAndLoad();
}

onReportingPersonChange(reportingPersonId: number | null): void {
  this.selectedReportingPersonId = reportingPersonId;
  this.resetAndLoad();
}

private loadReportingPersons(): void {
  const designationId = this.selectedDesignationId;
  this.reportingPersonList = [];
  this.reportingLoading = true;

  const request$ = designationId
    ? this.dataprovider.getReportingPersonsNew(designationId)
    : this.dataprovider.getAllReportingPersons();

  request$.subscribe({
    next: (res: any[]) => {
      // ignore a late reply for a designation that is no longer selected
      if (designationId !== this.selectedDesignationId) {
        return;
      }
      this.reportingPersonList = res ?? [];
      this.reportingLoading = false;
    },
    error: (error: any) => {
      console.error('Error loading reporting persons', error);
      this.reportingLoading = false;
    },
  });
}

reportingOpen = false;
reportingSearch = '';

get filteredReportingPersons(): any[] {
  const q = this.reportingSearch.trim().toLowerCase();
  return q
    ? this.reportingPersonList.filter((p) => (p.firstName ?? '').toLowerCase().includes(q))
    : this.reportingPersonList;
}

get selectedReportingPersonName(): string {
  return this.reportingPersonList.find((p) => p.userId === this.selectedReportingPersonId)?.firstName
    ?? '--All Reporting Persons--';
}

get reportingDisabled(): boolean {
  return this.reportingLoading || this.reportingPersonList.length === 0;
}

toggleReportingDropdown(): void {
  if (this.reportingDisabled) {
    return;
  }
  this.deptOpen = false;
  this.reportingOpen = !this.reportingOpen;
  this.reportingSearch = '';
}

selectReportingPerson(id: number | null): void {
  this.reportingOpen = false;
  this.reportingSearch = '';
  this.onReportingPersonChange(id);
}


//NEW REPORTING CHanges

}