import { Component, Inject, PLATFORM_ID, OnInit, HostListener, ViewChild, ElementRef } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DataProviderService, DepartmentDTO, DesignationDTO } from '../../../service/data-provider.service';
import { MatIconModule } from '@angular/material/icon';
import Swal from 'sweetalert2';
import { environment } from '../../../../environments/environment';
import { SESSION_KEYS } from '../../../service/session-storage.keys';
import { SessionStorageService } from '../../../service/session-storage.service';
import * as XLSX from 'xlsx';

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
  serviceId: number;
  // Keep remaining existing properties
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
  userId!: number;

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
  exportExcel: string = 'N';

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

  showUploadModal = false;
  selectedFile: File | null = null;
  fileError = '';
  isUploading = false;

  // =========================================================
  // SORTING
  // =========================================================
  sortColumn: string = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  selectedUser: User | null = null;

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

     if (isPlatformBrowser(this.platformId)) {
      const storedUserId = sessionStorage.getItem('userId');

      if (storedUserId) {
        this.userId = Number(storedUserId);
      }
    }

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
          this.exportExcel = parsed.exportExcel ?? 'N';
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

  // onServiceChange(serviceId: number | null): void {
  //   this.selectedServiceId = serviceId;
  //   this.resetAndLoad();
  // }

  onServiceChange(serviceId: number | null): void {
  this.selectedServiceId = serviceId;

  // the previously selected reporting person may not belong to this service
  this.selectedReportingPersonId = null;
  this.loadReportingPersons();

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
  const serviceId = this.selectedServiceId;
  this.reportingPersonList = [];
  this.reportingLoading = true;

  const request$ = designationId
    ? this.dataprovider.getReportingPersons(designationId)
    : this.dataprovider.getAllReportingPersonsForIndex(serviceId);

  request$.subscribe({
    next: (res: any[]) => {
      // ignore a late reply if the designation or service has changed since
      if (designationId !== this.selectedDesignationId || serviceId !== this.selectedServiceId) {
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

// private loadReportingPersons(): void {
//   const designationId = this.selectedDesignationId;
//   this.reportingPersonList = [];
//   this.reportingLoading = true;

//   const request$ = designationId
//     ? this.dataprovider.getReportingPersons(designationId)
//     : this.dataprovider.getAllReportingPersons();

//   request$.subscribe({
//     next: (res: any[]) => {
//       // ignore a late reply for a designation that is no longer selected
//       if (designationId !== this.selectedDesignationId) {
//         return;
//       }
//       this.reportingPersonList = res ?? [];
//       this.reportingLoading = false;
//     },
//     error: (error: any) => {
//       console.error('Error loading reporting persons', error);
//       this.reportingLoading = false;
//     },
//   });
// }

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



  exportToExcel(): void {
    if (this.exportExcel !== 'Y') {
      return;
    }

    this.isLoading = true;

    this.dataprovider
      .getUserManagementDetails(
        0,
        999999,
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
          this.isLoading = false;

          const allUsers: any[] = response?.data ?? [];

          if (!allUsers.length) {
            Swal.fire({
              icon: 'info',
              title: 'No Data',
              text: 'No user data available to export.',
              confirmButtonText: 'OK',
            });
            return;
          }

          const exportData = allUsers.map((user: any, index: number) => {
            return {
              'Sr No.': index + 1,
              'User Name *': user.firstName || '',
              'User Name (Email) *': user.email || '',
              'Expiry Date *': user.expiryDate || '',
              'Mobile Number *': user.mobile || '',
              'Telephone Number': user.telephone || '',
              'greytHR - Employee ID': user.greatHrEmpId || '',
              'Department *': user.departmentName || '',
              'Role *': user.roleName || '',
              'Designation *': user.designationName || '',
              'Service *': user.serviceName || '',
              'Reporting Person *': user.reportingPersonName || '',
              'Company *': user.companyName || '',
              Shift: user.shiftName ? `${user.shiftName} (${user.fromTime || ''} - ${user.toTime || ''})` : '',
              'Weekly off': user.weeklyOffNames || '',
              Status: this.getStatusLabel(user.status),
            };
          });

          const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(exportData);

          const headers = Object.keys(exportData[0]);

          worksheet['!cols'] = headers.map((header) => {
            let maxLength = header.length;

            exportData.forEach((row: any) => {
              const value = row[header];

              if (value !== null && value !== undefined) {
                maxLength = Math.max(maxLength, String(value).length);
              }
            });

            return {
              wch: Math.min(Math.max(maxLength + 2, 12), 40),
            };
          });

          worksheet['!freeze'] = {
            xSplit: 0,
            ySplit: 1,
          };

          const workbook: XLSX.WorkBook = XLSX.utils.book_new();

          XLSX.utils.book_append_sheet(workbook, worksheet, 'Users');

          const date = new Date().toISOString().slice(0, 10);

          const fileName = `Users_All_${date}.xlsx`;

          XLSX.writeFile(workbook, fileName);

          Swal.fire({
            icon: 'success',
            title: 'Export Successful',
            text: `${allUsers.length} user(s) exported successfully.`,
            confirmButtonText: 'OK',
          });
        },

        error: (error: any) => {
          this.isLoading = false;

          console.error('Failed to fetch user data for export:', error);

          Swal.fire({
            icon: 'error',
            title: 'Export Failed',
            text: 'Unable to export user data. Please try again.',
            confirmButtonText: 'OK',
            confirmButtonColor: '#d33',
          });
        },
      });
  }

  openUploadModal(): void {
    this.selectedFile = null;
    this.fileError = '';
    this.isUploading = false;
    this.showUploadModal = true;
  }

  closeUploadModal(): void {
    if (this.isUploading) {
      return;
    }

    this.showUploadModal = false;
    this.selectedFile = null;
    this.fileError = '';
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    this.fileError = '';
    this.selectedFile = null;

    if (!input.files || input.files.length === 0) {
      this.fileError = 'Please select an Excel file.';
      return;
    }

    const file = input.files[0];

    const validExtensions = ['xls', 'xlsx'];

    const extension = file.name.split('.').pop()?.toLowerCase();

    if (!extension || !validExtensions.includes(extension)) {
      this.fileError = 'Invalid file type. Only .xls or .xlsx files are allowed.';

      input.value = '';

      return;
    }

    this.selectedFile = file;
  }

  @ViewChild('excelFileInput') excelFileInput!: ElementRef<HTMLInputElement>;
  removeSelectedFile(): void {
    this.selectedFile = null;
    this.fileError = '';

    if (this.excelFileInput) {
      this.excelFileInput.nativeElement.value = '';
    }
  }

  submitUpload(): void {
    if (!this.selectedFile) {
      this.fileError = 'Excel file is required';
      return;
    }

    const userId = this.userId;

    if (!userId) {
      Swal.fire({
        icon: 'error',
        title: 'Upload Failed',
        text: 'User information is missing. Please login again.',
        confirmButtonColor: '#d33',
      });

      return;
    }

    const formData = new FormData();
    formData.append('file', this.selectedFile, this.selectedFile.name);
    formData.append('userId', String(userId));

    this.isUploading = true;
    this.fileError = '';

    this.dataprovider.uploadUsersExcel(formData).subscribe({
      next: (res: any) => {
        this.isUploading = false;

        console.log('User Excel Upload Response:', res);

        if (!res?.success) {
          Swal.fire({
            icon: 'error',
            title: 'Upload Failed',
            text: res?.message || 'Something went wrong during user upload.',
            confirmButtonColor: '#d33',
          });
          return;
        }

        this.showUploadModal = false;
        this.selectedFile = null;

        if (res.downloadFilePath) {
          const url = res.downloadFilePath;

          Swal.fire({
            icon: 'warning',
            title: 'Partial Upload',
            html: `
            <p>${res.message || 'Some users could not be uploaded.'}</p>
            <p>
              Failed records have been exported. Please refer to the last column of the downloaded file for the failure reasons.
            </p>
            <a href="${url}" target="_blank" rel="noopener noreferrer">
              Download Failed Records
            </a>
          `,
            confirmButtonText: 'OK',
          }).then(() => {
            this.getUserDetails();
          });
        } else {
          Swal.fire({
            icon: 'success',
            title: 'Upload Successful',
            text: res.message || 'Users uploaded successfully!',
            confirmButtonText: 'OK',
            confirmButtonColor: '#3085d6',
          }).then(() => {
            this.getUserDetails();
          });
        }
      },

      error: (error) => {
        console.error('User Excel Upload Error:', error);

        this.isUploading = false;

        Swal.fire({
          icon: 'error',
          title: 'Upload Error',
          text: error?.error?.message || 'Upload failed. Please check your Excel file and try again.',
          confirmButtonColor: '#d33',
          confirmButtonText: 'OK',
        });
      },
    });
  }



  // ===================== DELETE + REASSIGN =====================
// ===================== DELETE + REASSIGN =====================
showReassignModal = false;
deleteInfo: any = null;
newUserId: number | null = null;
isDeleting = false;
private deleteInfoLoading = false;

onDeleteUser(user: User): void {
  if (!user.userId || this.deleteInfoLoading) {
    return;
  }

  if (!this.userId) {
    Swal.fire({
      icon: 'error',
      title: 'Session Expired',
      text: 'Unable to identify the logged-in user.',
    });
    return;
  }

  this.selectedUser = user;
  this.deleteInfoLoading = true;

  this.dataprovider.getUserDeleteInfo(user.userId).subscribe({
    next: (info: any) => {
      this.deleteInfo = {
        ...info,
        userId: info?.userId ?? user.userId,
        clientCount: Number(info?.clientCount) || 0,
        taskCount: Number(info?.taskCount) || 0,
        userCount: Number(info?.userCount) || 0,
        candidates: info?.candidates ?? [],
      };

      this.refreshSubordinates(() => {
        this.deleteInfoLoading = false;
        this.newUserId = null;
        this.showReassignModal = true;
      });
    },
    error: (error: any) => {
      this.deleteInfoLoading = false;
      this.selectedUser = null;

      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: error?.error?.message || 'Unable to check user data.',
      });
    },
  });
}

private refreshSubordinates(done: () => void): void {
  this.dataprovider.getSubordinates(Number(this.userId)).subscribe({
    next: (sub) => {
      sessionStorage.setItem('subordinates', JSON.stringify(sub));
      done();
    },
    error: (error) => {
      console.error('Error refreshing subordinates:', error);
      done();
    },
  });
}

// onDeleteUser(user: User): void {
//   if (!user.userId || this.deleteInfoLoading) {
//     return;
//   }

//   if (!this.userId) {
//     Swal.fire({
//       icon: 'error',
//       title: 'Session Expired',
//       text: 'Unable to identify the logged-in user.',
//     });
//     return;
//   }

//   this.selectedUser = user;
//   this.deleteInfoLoading = true;

//   this.dataprovider.getUserDeleteInfo(user.userId).subscribe({
//     next: (info: any) => {
//       this.deleteInfoLoading = false;

//       this.deleteInfo = {
//         ...info,
//         userId: info?.userId ?? user.userId,
//         clientCount: Number(info?.clientCount) || 0,
//         taskCount: Number(info?.taskCount) || 0,
//         userCount: Number(info?.userCount) || 0,
//         candidates: info?.candidates ?? [],
//       };

//       this.newUserId = null;
//       this.showReassignModal = true;
//     },
//     error: (error: any) => {
//       this.deleteInfoLoading = false;
//       this.selectedUser = null;

//       Swal.fire({
//         icon: 'error',
//         title: 'Error',
//         text: error?.error?.message || 'Unable to check user data.',
//       });
//     },
//   });
// }

private escapeHtml(value: any): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

private confirmDelete(info: any): void {
  Swal.fire({
    title: 'Are you sure?',
    html: `<div class="delete-confirm-text">
             You want to delete <strong>${this.escapeHtml(info.userName)}</strong>?
           </div>`,
    icon: 'warning',
    width: 440,
    showCancelButton: true,
    confirmButtonText: 'Yes, delete it!',
    customClass: { popup: 'small-confirm-popup' },
    reverseButtons: true,
  }).then((result) => {
    if (result.isConfirmed) {
      this.performDelete(info.userId, null);
    }
  });
}

resetReassign(): void {
  this.newUserId = null;
}

closeReassignModal(): void {
  if (this.isDeleting) {
    return;
  }
  this.showReassignModal = false;
  this.deleteInfo = null;
  this.newUserId = null;
}

private performDelete(userId: number, newUserId: number | null): void {
  this.isDeleting = true;

  this.dataprovider.deleteUserWithReassign(userId, this.userId, newUserId).subscribe({
    next: (response: any) => {
      this.isDeleting = false;
      this.closeReassignModal();
      Swal.fire({
        icon: 'success',
        title: 'Deleted!',
        text: response.message,
        timer: 1500,
        showConfirmButton: false,
      });
      this.getUserDetails();
      this.loadReportingPersons();
    },
    error: (error: any) => {
      this.isDeleting = false;
      Swal.fire({
        icon: 'error',
        title: 'Delete Failed',
        text: error?.error?.message || 'Unable to delete user.',
      });
    },
  });
}

submitReassign(): void {
  if (this.isDeleting || !this.deleteInfo) {
    return;
  }

  if (!this.hasWork) {
    this.confirmDelete(this.deleteInfo); // nothing to transfer
    return;
  }

  if (!this.newUserId) {
    return;
  }

  const userId = this.deleteInfo.userId;
  const newUserId = this.newUserId;
  const newUserName = this.deleteInfo.candidates?.find(
    (c: any) => c.userId === newUserId,
  )?.firstName;

  Swal.fire({
    title: 'Are you sure?',
    html: `Transfer work to <b>${this.escapeHtml(newUserName)}</b><br>and delete <b>${this.escapeHtml(this.deleteInfo.userName)}</b>?`,
    icon: 'warning',
    width: 440,
    showCancelButton: true,
    confirmButtonText: 'Yes, transfer and delete',
    cancelButtonText: 'Cancel',
    confirmButtonColor: '#dc2626',
    customClass: { popup: 'transfer-confirm-popup' },
    reverseButtons: true,
  }).then((result) => {
    if (result.isConfirmed) {
      this.performDelete(userId, newUserId);
    }
  });
}

// Hides the delete icon for System Admin, CGM and Director (designation IDs 1, 2 and 3).
private readonly noDeleteDesignationIds = [1, 2, 3];

canDelete(user: User): boolean {
  if (!user.designationName) {
    return true;
  }
  const id = this.designationList.find((d) => d.name === user.designationName)?.desigmationId;
  return id != null && !this.noDeleteDesignationIds.includes(Number(id));
}

private readonly noReportingUsersDesignationIds = [5, 7, 9, 11];

canShowReportingUsers(user: User): boolean {
  const id = this.designationList.find(
    d => d.name === user.designationName
  )?.desigmationId;

  return id == null || !this.noReportingUsersDesignationIds.includes(Number(id));
}


// if user is executive or TL of taxation or sales service then no need to display client count.
// private readonly noClientCountDesignationIds = [4, 5, 10, 11];

// private readonly noClientCountDesignationIds = [4, 5, 7, 9, 10, 11];
private readonly noClientCountDesignationIds = [4, 5, 10, 11];
private readonly noClientCountServiceIds = [1]; // Sales, Taxation

// private readonly noClientCountServiceIds = [1, 4]; // Sales, Taxation

canShowClientCount(user: User): boolean {
  const designationId = this.designationList.find(
    d => d.name === user.designationName
  )?.desigmationId;

  const serviceId = Number(user.serviceId);
  // alert(serviceId);

  return !(
    // this.noClientCountServiceIds.includes(serviceId) &&
    this.noClientCountDesignationIds.includes(Number(designationId))
  );
}
get hasWork(): boolean {
  return !!this.deleteInfo &&
    (this.deleteInfo.clientCount > 0 ||
      this.deleteInfo.taskCount > 0 ||
      this.deleteInfo.userCount > 0);
}
}