import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, ElementRef, HostListener, Inject, OnInit, PLATFORM_ID, ViewChild, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router } from '@angular/router';
import { DataProviderService } from '../../../service/data-provider.service';
import Swal from 'sweetalert2';
import { MatIconModule } from '@angular/material/icon';
import { OwlDateTimeModule, OWL_DATE_TIME_FORMATS, OWL_DATE_TIME_LOCALE } from '@danielmoncada/angular-datetime-picker';
import { OwlMomentDateTimeModule } from '@danielmoncada/angular-datetime-picker-moment-adapter';
import moment from 'moment';
import { SESSION_KEYS } from '../../../service/session-storage.keys';

export const MY_DATE_TIME_FORMATS = {
  parseInput: 'DD-MM-YYYY HH:mm',
  fullPickerInput: 'DD-MM-YYYY HH:mm',
  datePickerInput: 'DD-MM-YYYY',
  timePickerInput: 'HH:mm',
  monthYearLabel: 'MMM YYYY',
  dateA11yLabel: 'LL',
  monthYearA11yLabel: 'MMMM YYYY',
};

@Component({
  selector: 'app-add-task',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatNativeDateModule,
    MatSelectModule,
    MatIconModule,
    OwlDateTimeModule,
    OwlMomentDateTimeModule,
  ],
  templateUrl: './add-index.html',
  styleUrl: './add-index.scss',
  encapsulation: ViewEncapsulation.Emulated,
  providers: [DatePipe, { provide: OWL_DATE_TIME_LOCALE, useValue: 'en-GB' }, { provide: OWL_DATE_TIME_FORMATS, useValue: MY_DATE_TIME_FORMATS }],
})
export class AddIndexComponent implements OnInit {
  @ViewChild('pdfInput') pdfInput!: ElementRef<HTMLInputElement>;
  @ViewChild('zipInput') zipInput!: ElementRef<HTMLInputElement>;

  today: Date = new Date();
  task: any = {};
  originalTask: any = {};
  clients: any[] = [];
  taskCategories: any[] = [];
  users: any[] = [];
  pdfFile: File | null = null;
  zipFile: File | null = null;
  pdfFileName: string = '';
  zipFileName: string = '';
  pdfError: string = '';
  zipError: string = '';
  userId: any;
  isAdmin: any;
  loginType: any = '';
  isEditMode: boolean = false;
  currentPage: number = 1;
  searchText: string = '';
  statusIndex: number = 0;
  page: number = 0;
  size: number = 5;
  taskStatusIds: string = '';
  clientId: string = '';
  taskCategoryId: string = '';
  assignedTo: string = '';
  priority: string = '';
  fromDate: string = '';
  toDate: string = '';
  isHod = '';
  dashboardFilter: string = '';
  categoryIds: number[] = [];

  // Max characters allowed in Description (keep in sync with DB column / backend validation)
  readonly descriptionMaxLength = 2000;

  constructor(
    private route: ActivatedRoute,
    private dataprovider: DataProviderService,
    @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router,
    private datePipe: DatePipe,
    private cdr: ChangeDetectorRef,
  ) {}

  serviceId = 0;
  executiveId: number | null = null;
  executiveName = '';
  private userRequestSeq = 0;
  ngOnInit(): void {
    const savedFilter = sessionStorage.getItem(SESSION_KEYS.TASK_MASTER_FILTER);

    if (savedFilter) {
      const state = JSON.parse(savedFilter);
      this.currentPage = state.currentPage || 1;
      this.searchText = state.searchText || '';
      this.statusIndex = state.statusIndex || 0;
      this.size = state.size || 5;
      this.clientId = state.clientId || '';
      this.taskCategoryId = state.taskCategoryId || '';
      this.assignedTo = state.assignedTo || '';
      this.priority = state.priority || '';
      this.fromDate = state.fromDate || '';
      this.toDate = state.toDate || '';
      this.taskStatusIds = Array.isArray(state.taskStatusIds) ? state.taskStatusIds.join(',') : state.taskStatusIds || '';
      this.dashboardFilter = state.taskType || '';
      this.page = this.currentPage - 1;
    }

    if (isPlatformBrowser(this.platformId)) {
      this.userId = sessionStorage.getItem('userId');
      this.isAdmin = sessionStorage.getItem('isAdmin');
      this.loginType = sessionStorage.getItem('loginType') || 'other';
      this.isHod = sessionStorage.getItem('isHod') || 'N';
      this.serviceId = Number(sessionStorage.getItem('serviceId') ?? 0); // set at login

      const savedCategoryIds = sessionStorage.getItem('categoryIds');
      try {
        this.categoryIds = savedCategoryIds ? JSON.parse(savedCategoryIds).map((id: any) => Number(id)) : [];
      } catch {
        this.categoryIds = [];
      }
    }

    this.loadDropdownData();

    const taskId = this.route.snapshot.params['taskId'];

    if (taskId) {
      this.isEditMode = true;
      this.loadTask(taskId);
    } else {
      this.isEditMode = false;

      this.task = {
        taskId: null,
        userType: 2, // 1 = Employee, 2 = Manager
        title: '',
        clientId: null,
        date: null,
        taskCategoryId: null,
        description: '',
        assignedTo: null,
        buddyId: null,
        priority: null,
        status: 1,
        addedBy: null,
        fileName1: null,
        fileName2: null,
        taskStatusId: null,
        startDate: null,
        endDate: null,
      };

      // Task Category no longer depends on Client: load the list on page load
      this.onchangeloadDropdownData();
    }
  }

  private loadExecutive(clientId: number | null): void {
    this.executiveId = null;
    this.executiveName = '';

    // only External tasks (userType 2) with a client, and only services 2 / 3
    if (!clientId || Number(this.task.userType) !== 2 || (this.serviceId !== 2 && this.serviceId !== 3)) {
      return;
    }

    this.dataprovider.getExecutive(Number(clientId), this.serviceId).subscribe({
      next: (res) => {
        // ignore a late response if the client changed meanwhile
        if (Number(this.task.clientId) !== Number(clientId)) return;

        this.executiveId = res.executiveId ?? null;
        this.executiveName = res.executiveName ?? '';
        // this.applyDefaultExecutive();
        if (this.task.taskCategoryId) {
          this.applyDefaultExecutive(); // list already loaded by the client change
        } else {
          this.onchangeloadUserDropdownData(); // no category yet: load with category 0
        }
      },
      error: (err) => {
        console.error('Failed to get executive', err);
      },
    });
  }

  // Select the executive by default when it is valid.
  // No category yet -> list is empty, so select it; otherwise it must be in the list.
  private applyDefaultExecutive(): void {
    if (!this.executiveId || this.task.assignedTo) return;

    const inList = this.users.some((u: any) => Number(u.userId) === Number(this.executiveId));
    if (inList || !this.task.taskCategoryId) {
      this.task.assignedTo = this.executiveId;
      this.clearBuddyIfSameAsAssignee();
    }
  }

  // ============================================================
  // LOAD TASK
  // ============================================================

  loadTask(taskId: any): void {
    this.dataprovider.getTaskById(taskId).subscribe({
      next: (res: any) => {
        if (res && res.data) {
          this.task = { ...res.data };

          // API may return userType as a string
          this.task.userType = this.task.userType != null ? Number(this.task.userType) : null;

          this.originalTask = { ...this.task };

          if (this.task.startDate) {
            this.task.startDate = new Date(this.task.startDate);
          }
          if (this.task.endDate) {
            this.task.endDate = new Date(this.task.endDate);
          }

          // Load categories even if the task has no client (client is optional for some categories)
          this.onchangeloadDropdownData();

          if (this.task.taskCategoryId) {
            this.onchangeloadUserDropdownData();
          }

          if (this.clients?.length) {
            const selectedClient = this.clients.find((x: any) => Number(x.clientId) === Number(this.task.clientId));
            if (selectedClient) {
              this.clientSearchText = selectedClient.name;
            }
          }
        }
      },
      error: (error: any) => {
        console.error('Error fetching task:', error);
        Swal.fire('Error', 'Unable to load task details.', 'error');
      },
    });
  }

  // ============================================================
  // FILES
  // ============================================================

  readonly MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
  readonly ALLOWED_EXTENSIONS_FILE_ONE = ['.pdf', '.xls', '.xlsx', '.doc', '.docx'];
  readonly ALLOWED_EXTENSIONS_FILE_TWO = ['.pdf', '.xls', '.xlsx', '.doc', '.docx', '.zip'];

  onPdfSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    this.pdfError = '';
    this.pdfFile = null;
    this.pdfFileName = '';

    if (!file) {
      return;
    }

    const fileName = file.name.toLowerCase();
    const isAllowedType = this.ALLOWED_EXTENSIONS_FILE_ONE.some((ext) => fileName.endsWith(ext));

    if (!isAllowedType) {
      this.pdfError = 'Only .pdf, .xls, .xlsx, .doc, .docx files are allowed.';
      input.value = '';
      return;
    }

    if (file.size > this.MAX_FILE_SIZE) {
      this.pdfError = 'File size must not exceed 10 MB.';
      input.value = '';
      return;
    }

    this.pdfFile = file;
    this.pdfFileName = file.name;
    this.pdfError = '';
  }

  onZipSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    this.zipError = '';
    this.zipFile = null;
    this.zipFileName = '';

    if (!file) {
      return;
    }

    const fileName = file.name.toLowerCase();
    const isAllowedType = this.ALLOWED_EXTENSIONS_FILE_TWO.some((ext) => fileName.endsWith(ext));

    if (!isAllowedType) {
      this.zipError = 'Only .pdf, .xls, .xlsx, .doc, .docx, .zip files are allowed.';
      input.value = '';
      return;
    }

    if (file.size > this.MAX_FILE_SIZE) {
      this.zipError = 'File size must not exceed 10 MB.';
      input.value = '';
      return;
    }

    this.zipFile = file;
    this.zipFileName = file.name;
    this.zipError = '';
  }

  removePdfFile(): void {
    this.pdfFile = null;
    this.pdfFileName = '';
    this.pdfError = '';
    if (this.pdfInput) {
      this.pdfInput.nativeElement.value = '';
    }
  }

  removeZipFile(): void {
    this.zipFile = null;
    this.zipFileName = '';
    this.zipError = '';
    if (this.zipInput) {
      this.zipInput.nativeElement.value = '';
    }
  }

  // ============================================================
  // SUBMIT
  // ============================================================
  isSaving = false;
  onSubmit(form: any): void {
    if (this.isSaving) {
      return; // a save is already in progress
    }
    if (form.invalid || this.pdfError || this.zipError) {
      form.control.markAllAsTouched();
      return;
    }

    if (this.checkingTaskCategoryEmployee) {
      Swal.fire('Please wait', 'Checking employee availability for the selected category...', 'info');
      return;
    }

    this.task.addedBy = this.userId ? Number(this.userId) : null;

    // Buddy must not be the same person as Assigned To
    if (this.task.buddyId && Number(this.task.buddyId) === Number(this.task.assignedTo)) {
      this.task.buddyId = null;
    }

    // Non-manager login: client search box is empty, so no client may be sent
    if (this.loginType !== 'manager' && !(this.clientSearchText || '').trim()) {
      this.task.clientId = null;
    }

    const formData = new FormData();

    // Client is optional for some categories: send it only when selected
    if (this.task.clientId) {
      formData.append('clientId', String(Number(this.task.clientId)));
    }

    formData.append('startDate', this.formatDateTimeForApi(this.task.startDate) ?? '');
    formData.append('endDate', this.formatDateTimeForApi(this.task.endDate) ?? '');
    formData.append('taskCategoryId', String(Number(this.task.taskCategoryId)));
    formData.append('description', this.task.description || '');
    formData.append('assignedTo', String(Number(this.task.assignedTo)));

    if (this.task.buddyId) {
      formData.append('buddyId', String(Number(this.task.buddyId)));
    }

    formData.append('priority', String(Number(this.task.priority)));
    formData.append('title', this.task.title || '');
    formData.append('addedBy', String(Number(this.task.addedBy)));
    formData.append('userType', String(Number(this.task.userType)));

    // Used by the backend to check who is allowed to add a task
    formData.append('loginType', this.loginType || '');

    if (this.isEditMode) {
      formData.append('taskId', String(Number(this.task.taskId)));

      if (this.task.status !== null && this.task.status !== undefined) {
        formData.append('status', String(Number(this.task.status)));
      }
    }

    if (this.pdfFile) {
      formData.append('fileName1', this.pdfFile);
    }

    if (this.zipFile) {
      formData.append('fileName2', this.zipFile);
    }
    this.isSaving = true;

    this.dataprovider.saveTask(formData).subscribe({
      next: (response: any) => {
        if (response && response.success) {
          Swal.fire('Success', response.message, 'success');
          this.backToIndexPage();
        } else {
          this.isSaving = false;
          Swal.fire('Error', response?.message || 'Unable to save task.', 'error');
        }
      },
      error: (error: any) => {
        this.isSaving = false;
        console.error('Error saving task:', error);
        Swal.fire('Error', error?.error?.message || 'Something went wrong.', 'error');
      },
    });
  }

  private formatDateTimeForApi(date: any): string | null {
    if (!date) {
      return null;
    }

    let dateObj: Date;

    if (moment.isMoment(date)) {
      dateObj = date.toDate();
    } else if (date instanceof Date) {
      dateObj = date;
    } else {
      console.error('Unsupported dueDateTime value:', date);
      return null;
    }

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

  // ============================================================
  // RESET
  // ============================================================

  onReset(): void {
    if (this.isEditMode) {
      this.task = { ...this.originalTask };

      if (this.task.startDate) {
        this.task.startDate = new Date(this.task.startDate);
      }
      if (this.task.endDate) {
        this.task.endDate = new Date(this.task.endDate);
      }

      // Restore the client name in the search box
      const originalClient = this.clients.find((c: any) => Number(c.clientId) === Number(this.task.clientId));
      this.clientSearchText = originalClient ? originalClient.name : '';
      this.filteredClients = [];
      this.showClientDropdown = false;
      this.clientTouched = false;
    } else {
      this.task = {
        taskId: null,
        userType: 1,
        title: '',
        clientId: null,
        startDate: null,
        endDate: null,
        taskCategoryId: null,
        description: '',
        assignedTo: null,
        buddyId: null,
        priority: null,
        status: 1,
        addedBy: null,
        fileName1: null,
        fileName2: null,
      };

      this.selectedTaskCategoryName = '';
      this.showCategoryDropdown = false;
      this.categorySearchText = '';
      this.clientSearchText = '';
      this.clientTouched = false;
      this.filteredClients = [];
      this.showClientDropdown = false;
      this.users = [];
      this.noEmployeeError = '';
      this.holidayError = '';
      this.endDateError = '';
      this.taskCategoryEmployeeError = false;
      this.executiveId = null;
      this.executiveName = '';

      // The category list was loaded for the previous type / client
      this.onchangeloadDropdownData();
    }

    this.pdfFile = null;
    this.zipFile = null;
    this.pdfFileName = '';
    this.zipFileName = '';
    this.pdfError = '';
    this.zipError = '';

    if (this.pdfInput) {
      this.pdfInput.nativeElement.value = '';
    }
    if (this.zipInput) {
      this.zipInput.nativeElement.value = '';
    }
  }

  backToIndexPage(): void {
    this.router.navigate(['/task-index']);
  }

  // ============================================================
  // DROPDOWN DATA
  // ============================================================

  onchangeloadDropdownData(): void {
    const typeAtRequest = Number(this.task.userType);

    // Task Category does not depend on Client: pass 0
    this.dataprovider.changesClientIdgetTaskFilterData(this.isAdmin, this.userId, this.loginType, 0, this.isHod, this.task.userType).subscribe({
      next: (res: any) => {
        // Ignore the response if the user already switched Type
        if (typeAtRequest !== Number(this.task.userType)) {
          return;
        }

        const data = res?.data || res;
        this.taskCategories = data?.taskCategories || [];
        this.buildGroupedCategories();

        const selected = this.taskCategories.find((x: any) => Number(x.taskcategoryId ?? x.taskCategoryId) === Number(this.task.taskCategoryId));

        if (selected) {
          this.task.taskCategoryId = selected.taskcategoryId ?? selected.taskCategoryId;
          this.selectedTaskCategoryName = selected.name;

          // Refresh the employee dropdown after the category data is loaded
          if (this.task.taskCategoryId) {
            this.onchangeloadUserDropdownData();
          }
        } else {
          this.task.taskCategoryId = null;
          this.selectedTaskCategoryName = '';
          this.task.assignedTo = null;
          this.task.buddyId = null;
          this.users = [];
        }

        // Categories that belong to the logged-in user's session (categoryIds from login)
        const sessionCategories = this.categoryIds.length ? this.taskCategories.filter((c: any) => this.categoryIds.includes(Number(c.taskcategoryId ?? c.taskCategoryId))) : this.taskCategories;

        // No auto-select for admin or manager
        const isAdminOrManager = String(this.isAdmin).toUpperCase() === 'Y' || String(this.loginType).toLowerCase() === 'manager';

        // Auto-select when exactly one category matches and none is chosen yet
        if (!isAdminOrManager && sessionCategories.length === 1 && !this.task.taskCategoryId) {
          this.selectTaskCategory(sessionCategories[0]);
          this.cdr.detectChanges();
        }
      },
      error: (error: any) => {
        console.error('Error loading task dropdown data:', error);
        this.taskCategories = [];
        this.groupedCategories = [];
        this.selectedTaskCategoryName = '';
      },
    });
  }

  // Assigned To list: depends on Task Category and Start/End date (weekly off).
  // Employee workload is NOT checked any more.
  onchangeloadUserDropdownData(onLoaded?: () => void): void {
    // first line of the method
    const seq = ++this.userRequestSeq;

    const categoryId = Number(this.task.taskCategoryId || 0);

    // no category and no default executive: nothing to load yet
    if (!categoryId && !this.executiveId) {
      this.users = [];
      this.task.assignedTo = null;
      return;
    }

    const userType = Number(this.task.userType);
    const startDate = this.task.startDate ? this.datePipe.transform(this.task.startDate, 'yyyy-MM-dd') : null;
    const endDate = this.task.endDate ? this.datePipe.transform(this.task.endDate, 'yyyy-MM-dd') : null;
    const clientId = userType === 1 ? 0 : Number(this.task.clientId || 0);

    this.dataprovider.changesCategoryIdgetUserFilterData(this.isAdmin, this.userId, this.loginType, clientId, categoryId, 0, startDate, endDate, userType).subscribe({
      next: (res: any) => {
        // first line inside both next: and error:
        if (seq !== this.userRequestSeq) return;
        const data = res?.data || res;
        this.users = data?.assignedUsers || [];
        this.userLevels = res.levels ?? {};

        // no category yet: make sure the executive is in the list
        const hasExec = this.users.some((u: any) => Number(u.userId) === Number(this.executiveId));
        if (!categoryId && this.executiveId && this.executiveName && !hasExec) {
          this.users = [{ userId: this.executiveId, firstName: this.executiveName }, ...this.users];
        }

        if (this.task.assignedTo && !this.users.some((u: any) => Number(u.userId) === Number(this.task.assignedTo))) {
          this.task.assignedTo = null;
        }

        this.applyDefaultExecutive();
        this.clearBuddyIfSameAsAssignee();
        this.noEmployeeError = this.users.length === 0 ? 'No employee available for the selected category.' : '';
        onLoaded?.();
      },
      error: (error: any) => {
        // first line inside both next: and error:
        if (seq !== this.userRequestSeq) return;
        console.error('Error loading assigned users:', error);
        this.users = [];
      },
    });
  }

  loadDropdownData(): void {
    this.dataprovider.getTaskFilterData(this.isAdmin, this.userId, this.loginType, this.isHod).subscribe({
      next: (res: any) => {
        const data = res?.data || res;
        this.clients = data?.clients || [];
        this.filteredClients = [...this.clients];

        if (this.task.clientId) {
          const selectedClient = this.clients.find((x: any) => Number(x.clientId) === Number(this.task.clientId));
          if (selectedClient) {
            this.clientSearchText = selectedClient.name;
          }
        }
      },
      error: (error: any) => {
        console.error('Error loading task dropdown data:', error);
        this.clients = [];
        // Swal.fire('Error', 'Unable to load task dropdown data.', 'error');
      },
    });
  }

  // ============================================================
  // CLIENT
  // ============================================================

  noEmployeeError = '';
  clientSearchText = '';
  filteredClients: any[] = [];
  showClientDropdown = false;
  clientTouched = false;

  // onClientChange(clientId: number | null): void {
  //   this.task.clientId = clientId;
  //     this.loadExecutive(this.task.clientId);
  //   this.refreshAssigneesForClient();
  // }
  onClientChange(clientId: number | null): void {
    this.task.clientId = clientId;
    this.refreshAssigneesForClient(); // clears assignee first
    this.loadExecutive(clientId); // then sets the default
  }
  // onManagerClientChange(clientId: number | null): void {
  //   this.task.clientId = clientId;
  //   this.refreshAssigneesForClient();
  // }

  onManagerClientChange(clientId: number | null): void {
    this.task.clientId = clientId;
    this.refreshAssigneesForClient();
    this.loadExecutive(clientId); // was missing here
  }

  // Task Category, dates and category list do not depend on Client.
  // Only the Manager-type assignee list uses the client (client's manager).
  private refreshAssigneesForClient(): void {
    if (Number(this.task.userType) !== 2) {
      return; // Employee list ignores the client
    }

    this.userRequestSeq++;
    this.task.assignedTo = null;
    this.task.buddyId = null;
    this.users = [];
    this.noEmployeeError = '';

    if (this.task.taskCategoryId) {
      this.onchangeloadUserDropdownData();
    }
  }

  filterClients(): void {
    this.clientTouched = true;

    // The text was edited: if it no longer matches the selected client, deselect it
    if (this.task.clientId) {
      const selected = this.clients.find((c: any) => Number(c.clientId) === Number(this.task.clientId));

      if (!selected || selected.name !== this.clientSearchText) {
        this.onClientChange(null);
      }
    }

    const search = (this.clientSearchText || '').trim().toLowerCase();

    if (search.length < 3) {
      this.showClientDropdown = false;
      this.filteredClients = [];
      return;
    }

    this.filteredClients = this.clients.filter(
      (client: any) =>
        (client.name ?? '').toLowerCase().includes(search) ||
        String(client.code ?? '')
          .toLowerCase()
          .includes(search),
    );

    this.showClientDropdown = true;
  }

  selectClient(client: any): void {
    if (Number(this.task.clientId) !== Number(client.clientId)) {
      this.onClientChange(client.clientId);
    }

    this.clientSearchText = client.name;
    this.showClientDropdown = false;
  }

  clearClientSelection(): void {
    this.clientTouched = true;
    this.clientSearchText = '';
    this.filteredClients = [];
    this.showClientDropdown = false;
    this.onClientChange(null);
  }

  // ============================================================
  // DATES
  // ============================================================

  onEndDateChange(value: any): void {
    this.task.endDate = value;
    this.validateDates();
    this.checkHoliday();
    this.onchangeloadUserDropdownData();
  }

  onStartDateChange(value: any): void {
    this.task.startDate = value;
    this.calculateEndDate();
    this.validateDates();
    this.checkHoliday();
    this.onchangeloadUserDropdownData();
  }

  private calculateEndDate(): void {
    if (!this.task.taskCategoryId) {
      return;
    }

    const selectedCategory = this.taskCategories.find((x: any) => Number(x.taskcategoryId) === Number(this.task.taskCategoryId));

    if (!selectedCategory) {
      return;
    }

    const dueHours = Number(selectedCategory.dueDateTime || selectedCategory.dueTime || selectedCategory.ts_duetime || selectedCategory.duedatetime || 0);

    // Use the start date picked by the user; default to now only if empty
    let startDate: Date;
    const picked = this.task.startDate;

    if (picked) {
      startDate = moment.isMoment(picked) ? picked.toDate() : new Date(picked);
    } else {
      startDate = new Date();
    }

    if (isNaN(startDate.getTime())) {
      startDate = new Date();
    }

    const endDate = new Date(startDate.getTime());
    endDate.setHours(endDate.getHours() + dueHours);

    this.task.startDate = startDate;
    this.task.endDate = endDate;
  }

  endDateError = '';

  // Earliest date the end picker allows
  get endMinDate(): Date {
    return this.toDate_(this.task.startDate) || this.today;
  }

  private toDate_(value: any): Date | null {
    if (!value) return null;
    const d = moment.isMoment(value) ? value.toDate() : new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }

  private validateDates(): void {
    this.endDateError = '';

    const start = this.toDate_(this.task.startDate);
    const end = this.toDate_(this.task.endDate);

    if (start && end && end.getTime() <= start.getTime()) {
      this.endDateError = 'End date & time cannot be earlier than start date & time.';
      this.task.endDate = null; // clear the invalid value
    }
  }

  // ============================================================
  // HOLIDAY CHECK (employee workload is not checked any more)
  // ============================================================

  private checkHoliday(): void {
    this.holidayError = '';

    if (!this.task.taskCategoryId || !this.task.startDate || !this.task.endDate) {
      return;
    }

    const startDateParam = this.datePipe.transform(this.task.startDate, 'yyyy-MM-dd HH:mm:ss');
    const endDateParam = this.datePipe.transform(this.task.endDate, 'yyyy-MM-dd HH:mm:ss');

    if (!startDateParam || !endDateParam) {
      return;
    }

    this.dataprovider.getAssigneeWorkload(this.task.taskCategoryId, startDateParam, endDateParam).subscribe({
      next: (response) => {
        this.holidayError = response.success ? '' : response.message || 'Unable to check holiday';
      },
      error: (error) => {
        console.error('Error checking holiday', error);
        this.holidayError = error?.error?.message || 'Error checking holiday';
      },
    });
  }

  readonly MAX_TASK_HOURS = 8;

  get durationExceedsLimit(): boolean {
    const start = this.toDate_(this.task.startDate);
    const end = this.toDate_(this.task.endDate);

    if (!start || !end) {
      return false;
    }

    const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
    return hours > this.MAX_TASK_HOURS;
  }

  taskCategoryEmployeeError = false;
  checkingTaskCategoryEmployee = false;

  onTaskCategoryChange(): void {
    this.calculateEndDate();
    this.checkHoliday();

    // Load employees immediately, even when dates are empty
    this.onchangeloadUserDropdownData();

    const taskCategoryId = this.task.taskCategoryId;
    this.taskCategoryEmployeeError = false;

    if (!taskCategoryId) {
      this.checkingTaskCategoryEmployee = false;
      return;
    }

    this.checkingTaskCategoryEmployee = true;

    this.dataprovider.isEmployeeAvailableForTaskCategoryForTask(Number(taskCategoryId)).subscribe({
      next: (available: boolean) => {
        this.checkingTaskCategoryEmployee = false;
        this.taskCategoryEmployeeError = !available;
      },
      error: (error: any) => {
        console.error('Error checking employee availability:', error);
        this.checkingTaskCategoryEmployee = false;
        this.taskCategoryEmployeeError = false;
      },
    });
  }

  holidayError: string = '';

  // ============================================================
  // TASK CATEGORY DROPDOWN
  // ============================================================

  showCategoryDropdown = false;
  selectedTaskCategoryName = '';

  // Departments for which Client is not mandatory (non-manager logins only)
  readonly CLIENT_OPTIONAL_DEPARTMENTS = [2, 3, 4, 5];

  private getSelectedCategory(): any {
    return this.taskCategories.find((x: any) => Number(x.taskcategoryId ?? x.taskCategoryId) === Number(this.task.taskCategoryId));
  }

  // get isClientOptional(): boolean {
  //   const category = this.getSelectedCategory();
  //   if (!category) return false; // no category selected yet: Client stays mandatory
  //   return this.CLIENT_OPTIONAL_DEPARTMENTS.includes(Number(category.departmentId));
  // }
  get isClientOptional(): boolean {
    // Internal task: Client is never required (non-manager login)
    if (this.loginType !== 'manager' && Number(this.task.userType) === 1) {
      return true;
    }

    const category = this.getSelectedCategory();
    if (!category) return false; // no category selected yet: Client stays mandatory
    return this.CLIENT_OPTIONAL_DEPARTMENTS.includes(Number(category.departmentId));
  }

  selectTaskCategory(category: any): void {
    this.task.taskCategoryId = category.taskcategoryId ?? category.taskCategoryId;
    this.selectedTaskCategoryName = category.name;
    this.showCategoryDropdown = false;
    this.categorySearchText = '';

    this.onTaskCategoryChange();
  }

  // @HostListener('document:click', ['$event'])
  // onDocumentClick(event: MouseEvent): void {
  //   const target = event.target as HTMLElement;
  //   if (!target.closest('.category-dropdown-container')) {
  //     this.showCategoryDropdown = false;
  //     this.categorySearchText = '';
  //   }
  // }

  groupedCategories: { department: string; items: any[] }[] = [];

  private buildGroupedCategories(): void {
    const map = new Map<string, any[]>();

    for (const c of this.taskCategories || []) {
      const key = c.departmentName || 'Other';
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(c);
    }

    this.groupedCategories = Array.from(map, ([department, items]) => ({
      department,
      items: [...items],
    }));
  }

  onUserTypeChange(type: number): void {
    this.task.userType = type;

    // Client, assignee and category belonged to the previous type
    this.resetClient();

    this.task.assignedTo = null;
    this.task.buddyId = null;
    this.users = [];
    this.noEmployeeError = '';
    this.holidayError = '';
    this.taskCategoryEmployeeError = false;

    // Clear Start and End Date & Time
    this.task.startDate = null;
    this.task.endDate = null;

    this.task.taskCategoryId = null;
    this.selectedTaskCategoryName = '';
    this.showCategoryDropdown = false;
    this.categorySearchText = '';

    // Reload categories for the new type
    this.onchangeloadDropdownData();
  }

  // Clears Client (manager dropdown and search input) and the assignee list
  private resetClient(): void {
    this.task.clientId = null;
    this.clientSearchText = '';
    this.filteredClients = [];
    this.showClientDropdown = false;

    this.task.assignedTo = null;
    this.task.buddyId = null;
    this.users = [];
    this.noEmployeeError = '';
    this.executiveId = null;
    this.executiveName = '';
  }

  // Called only when the user clicks a category in the dropdown
  onCategoryPicked(category: any): void {
    const newId = Number(category.taskcategoryId ?? category.taskCategoryId);

    // Client stays as selected. Only the assignee belonged to the previous category.
    if (Number(this.task.taskCategoryId) !== newId) {
      this.task.assignedTo = null;
      this.task.buddyId = null;
      this.users = [];
      this.noEmployeeError = '';
      this.holidayError = '';
    }

    this.selectTaskCategory(category);
  }

  categorySearchText = '';

  get filteredGroupedCategories(): { department: string; items: any[] }[] {
    const q = this.categorySearchText.trim().toLowerCase();
    if (!q) return this.groupedCategories;

    return this.groupedCategories
      .map((g) => {
        // department name matches: keep all its categories
        if (g.department.toLowerCase().includes(q)) return g;
        return {
          department: g.department,
          items: g.items.filter((c: any) =>
            String(c.name || '')
              .toLowerCase()
              .includes(q),
          ),
        };
      })
      .filter((g) => g.items.length > 0);
  }

  toggleCategoryDropdown(): void {
    this.showCategoryDropdown = !this.showCategoryDropdown;
    this.categorySearchText = '';

    if (this.showCategoryDropdown) {
      setTimeout(() => {
        document.getElementById('addTaskCategorySearchInput')?.focus();
      }, 0);
    }
  }

  get isEmployeeType(): boolean {
    return Number(this.task.userType) === 1;
  }

  // Same list as Assigned To, minus the selected assignee
  // get buddyUsers(): any[] {
  //   return (this.users || []).filter((u: any) => Number(u.userId) !== Number(this.task.assignedTo));
  // }

//   get buddyUsers(): any[] {
//   const list = this.users || [];
//   const selectedId = Number(this.task.assignedTo);

//   if (!selectedId) {
//     return [];
//   }

//   const selectedIndex = list.findIndex(
//     (u: any) => Number(u.userId) === selectedId
//   );

//   if (selectedIndex === -1) {
//     return [];
//   }

//   const selectedLevel = Number(this.userLevels[selectedId] ?? 0);

//   // If an executive is selected, find their immediate TL.
//   // If a TL is selected, use that TL as the group root.
//   let rootIndex = selectedIndex;

//   if (selectedLevel > 1) {
//     for (let i = selectedIndex - 1; i >= 0; i--) {
//       const level = Number(this.userLevels[list[i].userId] ?? 0);

//       if (level === selectedLevel - 1) {
//         rootIndex = i;
//         break;
//       }
//     }
//   }

//   const rootLevel = Number(
//     this.userLevels[list[rootIndex].userId] ?? 0
//   );

//   // Include the TL and their executives only.
//   const group: any[] = [];

//   for (let i = rootIndex; i < list.length; i++) {
//     const level = Number(this.userLevels[list[i].userId] ?? 0);

//     if (i > rootIndex && level <= rootLevel) {
//       break;
//     }

//     group.push(list[i]);
//   }

//   // Buddy cannot be the same person as Assigned To.
//   return group.filter(
//     (u: any) => Number(u.userId) !== selectedId
//   );
// }

  onAssignedToChange(userId: any): void {
    this.task.assignedTo = userId;
    this.clearBuddyIfSameAsAssignee();
  }

  private clearBuddyIfSameAsAssignee(): void {
    if (this.task.buddyId && Number(this.task.buddyId) === Number(this.task.assignedTo)) {
      this.task.buddyId = null;
    }
  }

  get filteredCategories(): any[] {
    const q = this.categorySearchText.trim().toLowerCase();
    const list = this.taskCategories || [];
    if (!q) return list;
    return list.filter((c: any) =>
      String(c.name || '')
        .toLowerCase()
        .includes(q),
    );
  }

  assigneeOpen = false;

  // getAssigneeName(user: any): string {
  //   return this.loginType !== 'manager' && user.userId == this.userId ? 'Self' : user.firstName;
  // }
  getAssigneeName(user: any): string {
    const isExecutive = !!this.executiveId && Number(user.userId) === Number(this.executiveId);
    return this.loginType !== 'manager' && user.userId == this.userId && !isExecutive ? 'Self' : user.firstName;
  }

  // get selectedAssigneeName(): string {
  //   const user = this.users.find((u: any) => u.userId === this.task.assignedTo);
  //   return user ? this.getAssigneeName(user) : 'Select User';
  // }

  get selectedAssigneeName(): string {
    const user = this.users.find((u: any) => u.userId === this.task.assignedTo);
    if (user) return this.getAssigneeName(user);

    // default executive, before the category list is loaded
    if (this.task.assignedTo && Number(this.task.assignedTo) === Number(this.executiveId) && this.executiveName) {
      return this.executiveName;
    }
    return 'Select User';
  }

  selectAssignee(userId: number): void {
    this.task.assignedTo = userId;
    this.assigneeOpen = false;
    this.onAssignedToChange(userId);
  }

  // @HostListener('document:click')
  // closeAssignee(): void {
  //   this.assigneeOpen = false;
  // }

  userLevels: Record<number, number> = {};

  // getAssigneeLabel(user: any): string {
  //   const level = this.userLevels[user.userId] ?? 0;
  //   const indent = '\u00A0'.repeat(level * 4) + (level > 0 ? '└ ' : '');
  //   const name = this.loginType !== 'manager' && user.userId == this.userId ? 'Self' : user.firstName;
  //   return indent + name;
  // }
  getAssigneeLabel(user: any): string {
    const level = this.userLevels[user.userId] ?? 0;
    const indent = '\u00A0'.repeat(level * 4) + (level > 0 ? '└ ' : '');
    return indent + this.getAssigneeName(user);
  }

  isTeamLead(index: number): boolean {
    const next = this.users[index + 1];
    return !!next && (this.userLevels[next.userId] ?? 0) > (this.userLevels[this.users[index].userId] ?? 0);
  }

  buddyOpen = false;

  toggleBuddy(): void {
    this.assigneeOpen = false;
    this.buddyOpen = !this.buddyOpen;
  }

  selectBuddy(userId: number | null): void {
    this.task.buddyId = userId;
    this.buddyOpen = false;
  }

  get selectedBuddyName(): string {
    const user = this.users.find((u: any) => Number(u.userId) === Number(this.task.buddyId));
    return user ? this.getAssigneeName(user) : 'Select Buddy';
  }

  @HostListener('document:click')
  closeAssignee(): void {
    this.assigneeOpen = false;
    this.buddyOpen = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;

  if (!target.closest('.category-dropdown-container')) {
    this.showCategoryDropdown = false;
    this.categorySearchText = '';
  }
  if (!target.closest('.assignee-dropdown')) {
    this.assigneeOpen = false;
  }
  if (!target.closest('.buddy-dropdown')) {
    this.buddyOpen = false;
  }
  if (!target.closest('.client-dropdown-container')) {
    this.showClientDropdown = false;
  }
}

//New changes
get buddyUsers(): any[] {
  const list = this.users || [];
  const selectedId = Number(this.task.assignedTo);
  const selectedIndex = list.findIndex((u: any) => Number(u.userId) === selectedId);

  if (!selectedId || selectedIndex === -1) {
    return [];
  }

  const levelOf = (i: number) => Number(this.userLevels[list[i].userId] ?? 0);
  let rootIndex = selectedIndex;

  // No one under the selected user (executive): start the group from their TL
  if (!this.isTeamLead(selectedIndex)) {
    for (let i = selectedIndex - 1; i >= 0; i--) {
      if (levelOf(i) < levelOf(selectedIndex)) {
        rootIndex = i;
        break;
      }
    }
  }

  // Root (TL) and everyone under them
  const group = [list[rootIndex]];
  for (let i = rootIndex + 1; i < list.length && levelOf(i) > levelOf(rootIndex); i++) {
    group.push(list[i]);
  }

  // Buddy cannot be the Assigned To user
  return group.filter((u: any) => Number(u.userId) !== selectedId);
}
}
