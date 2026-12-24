import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, HostListener, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DataProviderService } from '../../../service/data-provider.service';
import Swal from 'sweetalert2';
import { SESSION_KEYS } from '../../../service/session-storage.keys';
import { MatIconModule } from '@angular/material/icon';

interface Client {
  clientId: number;
  name: string;
  code?: string | number;
}

interface TaskCategory {
  taskcategoryId: number;
  name: string;
  departmentName?: string;
}

@Component({
  selector: 'app-add-recurring',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatIconModule],
  templateUrl: './add-recurring.html',
  styleUrl: './add-recurring.scss',
})
export class AddRecurring implements OnInit {
  recurringForm!: FormGroup;

  clients: Client[] = [];
  taskCategories: TaskCategory[] = [];

  dates: number[] = Array.from({ length: 28 }, (_, i) => i + 1);
  monthlyDates: number[] = Array.from({ length: 28 }, (_, i) => i + 1);

  isEditMode = false;
  recurringId: number | null = null;

  isSubmitting = false;
  isLoading = false;

  filterKey = SESSION_KEYS.RECURRING_FILTER;
  clientSearchText: string = '';
  showClientDropdown: boolean = false;
  filteredClients: Client[] = [];

  constructor(
    private fb: FormBuilder,
    private dataprovider: DataProviderService,
    private router: Router,
    private route: ActivatedRoute,
    @Inject(PLATFORM_ID)
    private platformId: Object,
  ) {}

  loginType = '';
  isAdmin: any;
  isHod = '';
  userId: any;

  categoryIds: number[] = [];
  designationId: number | null = null;
  serviceId: number | null = null;

  showRecurringGst = false;

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.isAdmin = sessionStorage.getItem('isAdmin');
      this.loginType = sessionStorage.getItem('loginType') || 'other';
      this.isHod = sessionStorage.getItem('isHod') || 'N';
      this.userId = sessionStorage.getItem('userId');
      this.designationId = Number(sessionStorage.getItem('designationId')) || null;
      this.serviceId = Number(sessionStorage.getItem('serviceId')) || null;
      this.showRecurringGst = this.designationId === 10 || this.designationId === 11 ? this.serviceId === 4 : false;

      console.log({
        designationId: this.designationId,
        serviceId: this.serviceId,
        showRecurringGst: this.showRecurringGst,
      });

      try {
        const saved = sessionStorage.getItem('categoryIds');
        this.categoryIds = saved ? JSON.parse(saved).map((id: any) => Number(id)) : [];
      } catch {
        this.categoryIds = [];
      }
    }

    this.initializeForm();
    this.getUserId();

    this.recurringForm.get('clientId')?.valueChanges.subscribe((clientId) => {
      this.onClientChange(clientId);
    });

    this.checkEditMode();
    this.loadClients();

    this.loadTaskCategories(null);
  }

  private onClientChange(clientId: number | null): void {
    this.recurringForm.patchValue(
      {
        taskCatId: null,
      },
      { emitEvent: false },
    );

    this.taskCategories = [];
    this.showTaskCategoryDropdown = false;
    this.categorySearchText = '';

    this.loadTaskCategories(clientId || null);
  }

  private initializeForm(): void {
    this.recurringForm = this.fb.group({
      recurringId: [null],
      clientId: [null, Validators.required],
      recurringGst: [false],
      title: ['', [Validators.required, Validators.maxLength(500)]],
      description: ['', Validators.maxLength(5000)],
      type: [1, Validators.required],
      day: [null],
      date: [null],
      month: [null],
      time: [null, Validators.required],
      taskCatId: [null, Validators.required],
      priority: [null, Validators.required],
      status: [1],
    });

    this.updateTypeValidators(1);
  }

  private getUserId(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const storedUserId = sessionStorage.getItem('userId');

    if (storedUserId) {
      this.userId = Number(storedUserId);
    }
  }

  private checkEditMode(): void {
    const id = this.route.snapshot.paramMap.get('recurringId');

    if (id) {
      this.recurringId = Number(id);

      if (this.recurringId > 0) {
        this.isEditMode = true;

        this.getRecurringById(this.recurringId);
      }
    }
  }

  onRecurringGstChange(): void {
    this.recurringForm.patchValue({
      clientId: null,
      taskCatId: null,
    });

    this.clientSearchText = '';
    this.filteredClients = [];
    this.showClientDropdown = false;

    this.taskCategories = [];
    this.categorySearchText = '';
    this.showTaskCategoryDropdown = false;

    this.loadClients();
  }

  private loadClients(): void {
    const recurringGst = this.showRecurringGst ? !!this.recurringForm.get('recurringGst')?.value : false;

    this.dataprovider.getRecurringClients(this.userId, this.isAdmin, this.loginType, this.isHod, recurringGst).subscribe({
      next: (response: any) => {
        this.clients = response || [];
        this.filteredClients = [...this.clients];

        const selectedClientId = this.recurringForm.get('clientId')?.value;

        if (selectedClientId) {
          const client = this.clients.find((x) => x.clientId == selectedClientId);

          if (client) {
            this.clientSearchText = client.name;
          } else {
            this.clientSearchText = '';
          }
        }
      },

      error: (error) => {
        console.error('Error fetching recurring clients:', error);
        this.clients = [];
        this.filteredClients = [];
      },
    });
  }

  private loadTaskCategories(clientId: number | null): void {
    const recurringGst = this.showRecurringGst ? !!this.recurringForm.get('recurringGst')?.value : false;

    this.dataprovider.getActiveTaskCategoriesForRecurring(this.userId, this.isAdmin, this.loginType, this.isHod, clientId, recurringGst).subscribe({
      next: (response: any) => {
        this.taskCategories = response || [];

        this.autoSelectSingleCategory();
      },

      error: (error) => {
        console.error('Error fetching task categories:', error);

        this.taskCategories = [];
      },
    });
  }

  get filteredTaskCategories(): TaskCategory[] {
    const q = this.categorySearchText.trim().toLowerCase();

    if (!q) {
      return this.taskCategories;
    }

    return this.taskCategories.filter((category) => (category.name || '').toLowerCase().includes(q));
  }

  private autoSelectSingleCategory(): void {
    const isAdminOrManager = String(this.isAdmin).toUpperCase() === 'Y' || String(this.loginType).toLowerCase() === 'manager';

    if (isAdminOrManager || this.isEditMode || this.recurringForm.get('taskCatId')?.value) {
      return;
    }

    const matched = this.categoryIds.length ? this.taskCategories.filter((c) => this.categoryIds.includes(Number(c.taskcategoryId))) : this.taskCategories;

    if (matched.length === 1) {
      this.recurringForm.patchValue({ taskCatId: matched[0].taskcategoryId });
    }
  }

  private getRecurringById(recurringId: number): void {
    this.isLoading = true;

    this.dataprovider.getRecurringById(recurringId, this.userId).subscribe({
      next: (response: any) => {
        console.log('Recurring Details:', response);

        const recurring = response?.data;

        if (!recurring) {
          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: 'Recurring record not found.',
          });

          this.backToIndexPage();

          return;
        }

        this.recurringForm.patchValue({
          recurringId: recurring.recurringId,
          clientId: recurring.clientId,
          recurringGst: Number(recurring.recurringGst) === 1,
          title: recurring.title || '',
          description: recurring.description || '',
          type: Number(recurring.type),
          day: recurring.day !== null && recurring.day !== undefined ? Number(recurring.day) : null,
          date: recurring.date !== null && recurring.date !== undefined ? Number(recurring.date) : null,
          month: recurring.month !== null && recurring.month !== undefined ? Number(recurring.month) : null,
          taskCatId: recurring.taskCatId,
          priority: recurring.priority !== null && recurring.priority !== undefined ? Number(recurring.priority) : null,
          status: recurring.status !== null && recurring.status !== undefined ? Number(recurring.status) : 1,
          time: this.toTimeInput(recurring.time),
        });

        const client = this.clients.find((x) => x.clientId == recurring.clientId);

        if (client) {
          this.clientSearchText = client.name;
        }

        this.updateTypeValidators(Number(recurring.type));

        if (Number(recurring.type) === 4) {
          this.onYearlyMonthChange();
        }

        this.isLoading = false;
      },

      error: (error) => {
        console.error('Error fetching recurring:', error);

        this.isLoading = false;

        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: error?.error || 'Unable to load recurring details.',
        });

        this.backToIndexPage();
      },
    });
  }

  private toTimeInput(value: string | null | undefined): string | null {
    if (!value) {
      return null;
    }

    const parts = value.split(':');
    const hh = (parts[0] || '00').padStart(2, '0');
    const mm = (parts[1] || '00').substring(0, 2).padStart(2, '0');

    return `${hh}:${mm}`;
  }

  private toApiTime(value: string | null | undefined): string | null {
    const t = this.toTimeInput(value);
    return t ? `${t}:00` : null;
  }

  onTypeChange(): void {
    const type = Number(this.recurringForm.get('type')?.value);

    this.updateTypeValidators(type);
  }

  private updateTypeValidators(type: number): void {
    const dayControl = this.recurringForm.get('day');
    const dateControl = this.recurringForm.get('date');
    const monthControl = this.recurringForm.get('month');
    dayControl?.clearValidators();
    dateControl?.clearValidators();
    monthControl?.clearValidators();
    // Make sure date is enabled by default
    dateControl?.enable({ emitEvent: false });
    if (type === 1) {
      dayControl?.setValue(null);
      dateControl?.setValue(null);
      monthControl?.setValue(null);
      this.dates = [];
    } else if (type === 2) {
      dayControl?.setValidators(Validators.required);
      dateControl?.setValue(null);
      monthControl?.setValue(null);
      this.dates = [];
    } else if (type === 3) {
      dateControl?.setValidators(Validators.required);
      dayControl?.setValue(null);
      monthControl?.setValue(null);
      this.dates = Array.from({ length: 28 }, (_, i) => i + 1);
    } else if (type === 4) {
      dateControl?.setValidators(Validators.required);
      monthControl?.setValidators(Validators.required);
      dayControl?.setValue(null);
      const monthValue = monthControl?.value;
      // Yearly: Date remains disabled until Month is selected
      if (monthValue === null || monthValue === undefined || monthValue === '') {
        dateControl?.setValue(null);
        dateControl?.disable({ emitEvent: false });
        this.dates = [];
      } else {
        dateControl?.enable({ emitEvent: false });
      }
    } else if (type === 5) {
      dayControl?.setValue(null);
      dateControl?.setValue(null);
      monthControl?.setValue(null);
      this.dates = [];
    }
    dayControl?.updateValueAndValidity();
    dateControl?.updateValueAndValidity();
    monthControl?.updateValueAndValidity();
  }

  onSubmit(): void {
    if (this.isSubmitting) {
      return;
    }

    const type = Number(this.recurringForm.get('type')?.value);

    this.updateTypeValidators(type);

    this.recurringForm.markAllAsTouched();

    if (this.recurringForm.invalid) {
      return;
    }

    const formValue = this.recurringForm.getRawValue();

    const requestData: any = {
      recurringId: this.isEditMode ? this.recurringId : null,
      clientId: Number(formValue.clientId),
      title: formValue.title?.trim(),
      description: formValue.description?.trim() || null,
      type: Number(formValue.type),
      day: formValue.day !== null && formValue.day !== '' ? Number(formValue.day) : null,
      date: formValue.date !== null && formValue.date !== '' ? Number(formValue.date) : null,
      month: formValue.month !== null && formValue.month !== '' ? Number(formValue.month) : null,
      taskCatId: Number(formValue.taskCatId),
      priority: Number(formValue.priority),
      status: this.isEditMode ? Number(formValue.status) : 1,
      time: this.toApiTime(formValue.time),
      userId: this.userId,
      recurringGst: formValue.recurringGst ? 1 : 0,
    };

    console.log('Recurring Request:', requestData);

    this.isSubmitting = true;

    this.dataprovider.addOrUpdateRecurring(requestData, this.userId).subscribe({
      next: (response: any) => {
        this.isSubmitting = false;

        if (response?.success) {
          Swal.fire({
            icon: 'success',
            title: 'Success',
            text: response.message || (this.isEditMode ? 'Recurring updated successfully.' : 'Recurring added successfully.'),
            timer: 1500,
            showConfirmButton: false,
          }).then(() => this.backToIndexPage());
        } else {
          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: this.getApiErrorMessage(response),
          });
        }
      },

      error: (error) => {
        console.error('Error saving recurring:', error);
        this.isSubmitting = false;

        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: this.getApiErrorMessage(error?.error),
        });
      },
    });
  }

  private getApiErrorMessage(body: any, fallback = 'Unable to save recurring.'): string {
    if (typeof body === 'string') {
      return body;
    }

    if (typeof body?.data === 'string' && body.data.trim()) {
      return body.data;
    }

    return body?.message || fallback;
  }

  onReset(): void {
    if (this.isEditMode) {
      if (this.recurringId) {
        this.getRecurringById(this.recurringId);
      }

      return;
    }

    this.recurringForm.reset({
      recurringId: null,
      clientId: null,
      recurringGst: false,
      title: '',
      description: '',
      type: 1,
      day: null,
      date: null,
      month: null,
      taskCatId: null,
      priority: null,
      status: 1,
      time: null,
    });

    this.showTaskCategoryDropdown = false;
    this.categorySearchText = '';

    this.updateTypeValidators(1);

    this.recurringForm.markAsPristine();
    this.recurringForm.markAsUntouched();
  }

  onYearlyMonthChange(): void {
    const monthValue = this.recurringForm.get('month')?.value;
    const dateControl = this.recurringForm.get('date');
    // No month selected
    if (monthValue === null || monthValue === undefined || monthValue === '') {
      dateControl?.setValue(null);
      dateControl?.disable({ emitEvent: false });
      this.dates = [];
      return;
    }
    // Month selected → enable Date
    dateControl?.enable({ emitEvent: false });
    const month = Number(monthValue);
    let maxDays = 28;
    if ([1, 3, 5, 7, 8, 10, 12].includes(month)) {
      maxDays = 31;
    } else if ([4, 6, 9, 11].includes(month)) {
      maxDays = 30;
    }
    this.dates = Array.from({ length: maxDays }, (_, i) => i + 1);
    const selectedDate = dateControl?.value;

    if (selectedDate !== null && selectedDate !== undefined && Number(selectedDate) > maxDays) {
      dateControl?.setValue(null);
    }
    dateControl?.updateValueAndValidity();
  }

  backToIndexPage(): void {
    if (isPlatformBrowser(this.platformId)) {
      const stored = sessionStorage.getItem(this.filterKey);

      if (stored) {
        const filterState = JSON.parse(stored);

        this.router.navigate(['/recurring-index'], {
          state: filterState,
        });

        return;
      }
    }

    this.router.navigate(['/recurring-index']);
  }

  filterClients(): void {
    // If the text no longer matches the selected client, deselect it
    const selectedId = this.recurringForm.get('clientId')?.value;

    if (selectedId) {
      const selected = this.clients.find((c) => Number(c.clientId) === Number(selectedId));

      if (selected && selected.name !== this.clientSearchText) {
        this.recurringForm.patchValue({ clientId: null });
      }
    }

    const search = this.clientSearchText.trim().toLowerCase();

    if (search.length < 3) {
      this.filteredClients = [];
      this.showClientDropdown = false;
      return;
    }

    this.filteredClients = this.clients.filter(
      (client) =>
        (client.name ?? '').toLowerCase().includes(search) ||
        String(client.code ?? '')
          .toLowerCase()
          .includes(search),
    );

    this.showClientDropdown = true;
  }

  selectClient(client: Client): void {
    this.clientSearchText = client.name;

    this.recurringForm.patchValue({
      clientId: client.clientId,
    });

    this.showClientDropdown = false;
  }

  clearClientSelection(): void {
    this.clientSearchText = '';

    this.recurringForm.patchValue({
      clientId: null,
    });

    this.filteredClients = [];

    this.showClientDropdown = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement;

    if (!target.closest('.client-dropdown-container')) {
      this.showClientDropdown = false;
    }

    if (this.showTaskCategoryDropdown && !target.closest('.task-category-dropdown')) {
      this.showTaskCategoryDropdown = false;
      this.categorySearchText = '';
      this.recurringForm.get('taskCatId')?.markAsTouched();
    }
  }

  showTaskCategoryDropdown = false;
  categorySearchText = '';

  get selectedTaskCategoryName(): string {
    const id = this.recurringForm?.get('taskCatId')?.value;
    if (id === null || id === undefined || id === '') return '';
    const c = this.taskCategories.find((x) => Number(x.taskcategoryId) === Number(id));
    return c ? c.name : '';
  }

  toggleTaskCategoryDropdown(): void {
    this.showTaskCategoryDropdown = !this.showTaskCategoryDropdown;
    this.categorySearchText = '';

    if (this.showTaskCategoryDropdown) {
      setTimeout(() => document.getElementById('addRecurringCategorySearchInput')?.focus(), 0);
    } else {
      this.recurringForm.get('taskCatId')?.markAsTouched();
    }
  }

  selectTaskCategory(category: TaskCategory): void {
    const control = this.recurringForm.get('taskCatId');

    control?.setValue(category.taskcategoryId);
    control?.markAsDirty();
    control?.markAsTouched();

    this.showTaskCategoryDropdown = false;
    this.categorySearchText = '';
  }
}
