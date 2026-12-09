import { Component, OnInit, HostListener, PLATFORM_ID, Inject } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DATE_FORMATS, DateAdapter, MAT_DATE_LOCALE } from '@angular/material/core';
import { MomentDateAdapter, MAT_MOMENT_DATE_ADAPTER_OPTIONS } from '@angular/material-moment-adapter';
import moment, { Moment } from 'moment';
import { DataProviderService } from '../../service/data-provider.service';
import { environment } from '../../../environments/environment';
import { SESSION_KEYS } from '../../service/session-storage.keys';
import { SessionStorageService } from '../../service/session-storage.service';
import * as XLSX from 'xlsx';
import { forkJoin, Observable } from 'rxjs';
import { map } from 'rxjs/operators';

interface UserAccessLog {
  name: string;
  totalTasks: number;
  ratedTasks: number;
  avgRating: number | null;
}

interface Department {
  departmentId: number;
  name: string;
}

export const MY_DATE_FORMATS = {
  parse: {
    dateInput: 'DD-MM-YYYY',
  },
  display: {
    dateInput: 'DD-MM-YYYY',
    monthYearLabel: 'MMM YYYY',
    dateA11yLabel: 'DD-MM-YYYY',
    monthYearA11yLabel: 'MMMM YYYY',
  },
};

@Component({
  selector: 'app-rating-report',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatDividerModule, MatDatepickerModule],
  providers: [
    {
      provide: DateAdapter,
      useClass: MomentDateAdapter,
      deps: [MAT_DATE_LOCALE, MAT_MOMENT_DATE_ADAPTER_OPTIONS],
    },
    { provide: MAT_DATE_FORMATS, useValue: MY_DATE_FORMATS },
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' },
    {
      provide: MAT_MOMENT_DATE_ADAPTER_OPTIONS,
      useValue: { useUtc: false },
    },
  ],
  templateUrl: './rating-report.html',
  styleUrl: './rating-report.scss',
})
export class RatingReport implements OnInit {
  fromDate: Moment | null = null;
  toDate: Moment | null = null;

  searchQuery = '';
  search = '';

  currentPage = 1;
  page = 0;
  size: number = environment.size;
  recordsPerPage: number = environment.recordsPerPage;

  financeType = -1;

  apiResponse: any = {};
  accessLogs: UserAccessLog[] = [];

  departments: Department[] = [];
  selectedDepartmentIds: number[] = [];
  showDepartmentDropdown = false;

  filterKey = SESSION_KEYS.RATING_REPORT_FILTER;

  // Permissions
  addPer = 'N';
  editPer = 'N';
  deletePer = 'N';
  viewPer = 'N';
  exportExcel = 'N';
  moduleName = '';

  constructor(
    private reportService: DataProviderService,
    private sessionService: SessionStorageService,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {}

  ngOnInit(): void {
    this.sessionService.clearOtherSessions(this.filterKey);

    const filterState = this.sessionService.getItem(this.filterKey);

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
    }

    if (filterState) {
      this.currentPage = filterState.currentPage ?? 1;
      this.page = filterState.page ?? this.currentPage - 1;
      this.size = filterState.size ?? environment.size;
      this.recordsPerPage = this.size;
      this.search = filterState.searchText ?? '';
      this.searchQuery = this.search;
      this.fromDate = filterState.fromDate ? moment(filterState.fromDate, 'YYYY-MM-DD', true) : null;
      this.toDate = filterState.toDate ? moment(filterState.toDate, 'YYYY-MM-DD', true) : null;
      this.selectedDepartmentIds = Array.isArray(filterState.departmentIds) ? filterState.departmentIds.map((id: unknown) => Number(id)).filter((id: number) => Number.isInteger(id) && id > 0) : [];
    }

    this.getRatingDetails();
    this.loadDepartments();
  }

  isPanelVisible = true;
  togglePanel() {
    this.isPanelVisible = !this.isPanelVisible;
  }

  private formatDate(date: Moment | null): string | null {
    if (!date || !date.isValid()) {
      return null;
    }

    return date.format('YYYY-MM-DD');
  }

  getRatingDetails(): void {
    const fromDate = this.formatDate(this.fromDate);
    const toDate = this.formatDate(this.toDate);

    this.reportService.getTaskRatingSummary(fromDate, toDate, this.search, this.selectedDepartmentIds, this.page, this.size).subscribe({
      next: (response) => {
        this.apiResponse = response;
        this.accessLogs = response?.content ?? [];

        this.currentPage = this.page + 1;
        this.recordsPerPage = this.size;
      },
      error: (error) => {
        console.error('Error fetching task rating summary:', error);
        this.apiResponse = {};
        this.accessLogs = [];
      },
    });
  }

  onSearch(): void {
    this.search = this.searchQuery.trim();
    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getRatingDetails();
    this.loadDepartments();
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
    this.getRatingDetails();
  }

  private getFromDateToDate(type: number): [Moment, Moment] {
    const now = moment();

    // Determine the current financial year's starting year.
    const financialYearStart = now.month() >= 3 ? now.year() : now.year() - 1;

    let startDate: Moment;
    let endDate: Moment;

    switch (type) {
      // Finance Year: April to March
      case 1:
        startDate = moment([financialYearStart, 3, 1]);
        endDate = moment([financialYearStart + 1, 2, 31]);
        break;

      // Quarter-1: April to June
      case 2:
        startDate = moment([financialYearStart, 3, 1]);
        endDate = moment([financialYearStart, 5, 30]);
        break;

      // Quarter-2: July to September
      case 3:
        startDate = moment([financialYearStart, 6, 1]);
        endDate = moment([financialYearStart, 8, 30]);
        break;

      // Quarter-3: October to December
      case 4:
        startDate = moment([financialYearStart, 9, 1]);
        endDate = moment([financialYearStart, 11, 31]);
        break;

      // Quarter-4: January to March
      case 5:
        startDate = moment([financialYearStart + 1, 0, 1]);
        endDate = moment([financialYearStart + 1, 2, 31]);
        break;

      default:
        startDate = moment().startOf('day');
        endDate = moment().endOf('day');
        break;
    }

    return [startDate, endDate];
  }

  clearFilters(): void {
    this.fromDate = null;
    this.toDate = null;
    this.financeType = -1;

    this.searchQuery = '';
    this.search = '';
    this.selectedDepartmentIds = [];
    this.showDepartmentDropdown = false;
    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getRatingDetails();
    this.loadDepartments();
  }

  saveFilterState(): void {
    const filterState = {
      currentPage: this.currentPage,
      searchText: this.search,
      fromDate: this.formatDate(this.fromDate),
      toDate: this.formatDate(this.toDate),
      departmentIds: [...this.selectedDepartmentIds],
      page: this.page,
      size: this.size,
    };

    this.sessionService.setItem(this.filterKey, filterState);
  }

  goToPage(pageNumber: number): void {
    if (pageNumber < 1 || pageNumber > this.totalPages) {
      return;
    }

    this.currentPage = pageNumber;
    this.page = pageNumber - 1;

    this.saveFilterState();
    this.getRatingDetails();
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

    const result: number[] = [];

    for (let i = start; i <= end; i++) {
      result.push(i);
    }

    return result;
  }

  get totalRecords(): number {
    return this.apiResponse?.totalElements ?? 0;
  }

  get totalPages(): number {
    return Math.max(1, this.apiResponse?.totalPages ?? Math.ceil(this.totalRecords / this.recordsPerPage));
  }

  get recordSummary(): string {
    const total = this.totalRecords;

    const startRecord = total === 0 ? 0 : (this.currentPage - 1) * this.recordsPerPage + 1;

    const endRecord = Math.min(this.currentPage * this.recordsPerPage, total);

    return `Page ${this.currentPage} of ${this.totalPages}, (${startRecord} - ${endRecord} of ${total} record${total !== 1 ? 's' : ''})`;
  }

  get paginatedLogs(): UserAccessLog[] {
    return this.accessLogs;
  }

  exportingExcel = false;

  exportToExcel(): void {
    if (this.exportingExcel) {
      return;
    }

    this.exportingExcel = true;

    const fromDate = this.formatDate(this.fromDate);
    const toDate = this.formatDate(this.toDate);

    this.reportService.getTaskRatingSummary(fromDate, toDate, this.search, this.selectedDepartmentIds, 0, this.size).subscribe({
      next: (response: any) => {
        const totalPages = response?.totalPages ?? 0;
        const firstPageData: UserAccessLog[] = response?.content ?? [];

        if (totalPages <= 1) {
          this.downloadExcel(firstPageData);
          return;
        }

        const requests: Observable<any>[] = [];

        for (let pageIndex = 1; pageIndex < totalPages; pageIndex++) {
          requests.push(this.reportService.getTaskRatingSummary(fromDate, toDate, this.search, this.selectedDepartmentIds, pageIndex, this.size));
        }

        forkJoin(requests).subscribe({
          next: (responses: any[]) => {
            const allRows = [...firstPageData, ...responses.flatMap((pageResponse) => pageResponse?.content ?? [])];

            this.downloadExcel(allRows);
          },
          error: (error) => {
            console.error('Error exporting rating report:', error);
            alert('Unable to export the rating report. Please try again.');
            this.exportingExcel = false;
          },
        });
      },
      error: (error) => {
        console.error('Error fetching rating report for export:', error);
        alert('Unable to export the rating report. Please try again.');
        this.exportingExcel = false;
      },
    });
  }

  private downloadExcel(data: UserAccessLog[]): void {
    try {
      const rows = data.map((log, index) => ({
        '#': index + 1,
        'User Name': log.name ?? '',
        'Total Task': log.totalTasks ?? 0,
        'Rated Task': log.ratedTasks ?? 0,
        'Average Rating': log.avgRating ?? 0,
      }));

      const worksheet = XLSX.utils.json_to_sheet(rows);

      data.forEach((_, index) => {
        const cellAddress = XLSX.utils.encode_cell({ r: index + 1, c: 4 });
        if (worksheet[cellAddress]) {
          worksheet[cellAddress].z = '0.00';
        }
      });

      worksheet['!cols'] = [{ wch: 10 }, { wch: 30 }, { wch: 15 }, { wch: 15 }, { wch: 18 }];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Rating Report');

      const filename = `Rating_Report_${moment().format('YYYYMMDD_HHmmss')}.xlsx`;

      XLSX.writeFile(workbook, filename);
    } catch (error) {
      console.error('Error creating Excel file:', error);
      alert('Unable to create the Excel file. Please try again.');
    } finally {
      this.exportingExcel = false;
    }
  }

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
    this.getRatingDetails();
  }

  clearDepartments(): void {
    this.selectedDepartmentIds = [];
    this.currentPage = 1;
    this.page = 0;

    this.saveFilterState();
    this.getRatingDetails();
  }

  loadDepartments(): void {
    this.reportService.getRatingReportDepartments(this.search).subscribe({
      next: (response: any[]) => {
        this.departments = (response ?? [])
          .map((item: any) => ({
            departmentId: Number(item.departmentId),
            name: item.name,
          }))
          .filter((department: Department) => Number.isInteger(department.departmentId) && department.departmentId > 0)
          .sort((a: Department, b: Department) => a.name.localeCompare(b.name));

        const availableIds = new Set(this.departments.map((department) => department.departmentId));

        this.selectedDepartmentIds = this.selectedDepartmentIds.filter((id) => availableIds.has(id));

        this.saveFilterState();
      },
      error: (error) => {
        console.error('Error loading rating report departments:', error);
        this.departments = [];
      },
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    if (!target.closest('.department-dropdown')) {
      this.showDepartmentDropdown = false;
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
      key: 'name',
      label: 'User Name',
      sortable: true,
    },
    {
      key: 'totalTasks',
      label: 'Total Task',
      sortable: true,
    },
    {
      key: 'ratedTasks',
      label: 'Rated Task',
      sortable: true,
    },
    {
      key: 'avgRating',
      label: 'Average Rating',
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

    this.paginatedLogs.sort((a: any, b: any) => {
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
}
