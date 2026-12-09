import { AfterViewInit, Component, ElementRef, HostListener, Inject, OnInit, PLATFORM_ID, ViewChild, ViewEncapsulation } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AbstractControl, AsyncValidatorFn, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DATE_LOCALE, MatNativeDateModule, DateAdapter } from '@angular/material/core';
import { DataProviderService, DepartmentDTO, DesignationDTO } from '../../../service/data-provider.service';
import { MyDateAdapter } from '../../../classes/my-date-adapter';
import { catchError, map, of, switchMap, timer } from 'rxjs';

declare var $: any;

export interface RoleResponse {
  roleId: number;
  name: string;
}

@Component({
  selector: 'app-add-team',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatNativeDateModule,
  ],
  templateUrl: './add-team.html',
  styleUrl: './add-team.scss',
  encapsulation: ViewEncapsulation.Emulated,
  providers: [
    { provide: DateAdapter, useClass: MyDateAdapter },
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' },
  ],
})
export class AddTeam implements OnInit, AfterViewInit {
  userForm!: FormGroup;

  isEditMode = false;
  userId = 0;
  createdBy: any;
  isSubmitting = false;

  currentPage = 1;
  searchText = '';
  statusIndex = 0;
  size = 10;

  minDate: Date = new Date();

  weeklyOffOptions = [
    { id: 1, label: 'Sunday' },
    { id: 2, label: 'Monday' },
    { id: 3, label: 'Tuesday' },
    { id: 4, label: 'Wednesday' },
    { id: 5, label: 'Thursday' },
    { id: 6, label: 'Friday' },
    { id: 7, label: 'Saturday' },
  ];

  // ---------- Dropdown data ----------
  departmentList: DepartmentDTO[] = [];
  designationList: DesignationDTO[] = [];
  roleList: RoleResponse[] = [];
  services: any[] = [];
  companies: any[] = [];
  companyShifts: any[] = [];
  shiftsLoading = false;

  // ---------- Single department (searchable) ----------
  departmentSearch = '';
  showDepartmentDropdown = false;

  // ---------- Designation (searchable, kept from previous version) ----------
  designationSearch = '';
  showDesignationDropdown = false;

  @ViewChild('departmentDropdown') departmentDropdown?: ElementRef;
  @ViewChild('designationDropdown') designationDropdown?: ElementRef;

  constructor(
    private fb: FormBuilder,
    private dataProvider: DataProviderService,
    private route: ActivatedRoute,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    this.minDate = today;
    this.createForm();
  }

  private isPatchingUser = false;
  private createForm(): void {
    this.userForm = this.fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      expiryDate: [null, Validators.required],
      // password: [''],
      mobile: ['', [Validators.required, Validators.pattern(/^[0-9]{10}$/)]],
      telephone: [''],
      status: [1, Validators.required],
      weeklyOff: [null],
      roleId: [null, Validators.required],
      departmentId: [null, Validators.required],
      serviceId: [null, Validators.required],
      companyId: [null, Validators.required],
      shiftId: [null],
      desigmationId: [null, Validators.required],
      reportingPersonId: [null],
      greatHrEmpId: ['', [Validators.maxLength(50)], [this.greatHrUniqueValidator()]],   // <-- add

    });
    this.userForm.get('desigmationId')?.valueChanges.subscribe(() => {
       this.syncServiceVisibility();      // <-- add, runs even while patching
  if (this.isPatchingUser) {
    return; // edit load handles reporting person itself
  }
  this.onDesignationChange();
});
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.createdBy = sessionStorage.getItem('userId');
    }

    this.readFilterState();

    this.loadActiveCompany();
    this.loadDepartments();
    this.loadDesignations();
    this.loadRoles();
    this.getServices();

    const id = this.route.snapshot.paramMap.get('userId');

    if (id) {
      this.isEditMode = true;
      this.userId = Number(id);
      this.loadUserDetails();
    } else {
      this.isEditMode = false;
      this.userId = 0;
      this.setupAddMode();
    }
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      if ($('#fromDatePicker').length) {
        $('#fromDatePicker')
          .datepicker({
            format: 'dd-mm-yyyy',
            autoclose: true,
            startDate: this.minDate,
          })
          .on('changeDate', (e: any) => {
            this.userForm.get('expiryDate')?.setValue(e.format('dd-mm-yyyy'));
            this.userForm.get('expiryDate')?.markAsDirty();
          });
      }
    }, 100);
  }

  // private setupAddMode(): void {
  //   this.userForm.get('password')?.setValidators([Validators.required, Validators.minLength(6)]);
  //   this.userForm.get('password')?.updateValueAndValidity();

  //   const defaultDate = new Date(2050, 11, 31);
  //   defaultDate.setHours(0, 0, 0, 0);

  //   this.userForm.patchValue({
  //     status: 1,
  //     expiryDate: defaultDate,
  //   });
  // }
private setupAddMode(): void {
  // this.userForm.get('password')?.setValidators([Validators.required, Validators.minLength(6)]);
  // this.userForm.get('password')?.updateValueAndValidity();

  const defaultDate = new Date(2050, 11, 31);
  defaultDate.setHours(0, 0, 0, 0);

  this.userForm.patchValue({
    status: 1,
    expiryDate: defaultDate,
  });

  this.syncReportingValidator();   // <-- add
}
  // ===================== PARSERS =====================
  private parseFirstId(value: any): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    if (Array.isArray(value)) {
      return value.length ? this.parseFirstId(value[0]) : null;
    }

    if (typeof value === 'string') {
      const id = Number(value.split(',')[0].trim());
      return isNaN(id) ? null : id;
    }

    const id = Number(value);
    return isNaN(id) ? null : id;
  }

  private parseWeeklyOff(value: any): number | null {
    return this.parseFirstId(value);
  }

  // ===================== LOAD USER (EDIT) =====================
//   private loadUserDetails(): void {
//     this.dataProvider.getUserManagementDetailsById(this.userId).subscribe({
//       next: (response: any) => {
//         if (!response) {
//           alert('User details not found.');
//           this.backToIndexPage();
//           return;
//         }

//         this.userForm.get('password')?.clearValidators();
//         this.userForm.get('password')?.updateValueAndValidity();

//         this.userForm.patchValue({
//           name: response.firstName || '',
//           email: response.email || '',
//           mobile: response.mobileNo || '',
//           telephone: response.telephone && response.telephone !== 'NA' ? response.telephone : '',
//           expiryDate: this.parseExpiryDate(response.expiryDate),
//           status: Number(response.status) || 1,
//           weeklyOff: this.parseWeeklyOff(response.weeklyOffIds ?? response.weeklyOff),
//           roleId: response.roleId ?? null,
//           departmentId: this.parseFirstId(response.departmentIds ?? response.departmentId),
//           serviceId: response.serviceId ?? null,
//           desigmationId: response.designationId || null,
//           companyId: response.companyId ?? null,
//           greatHrEmpId: response.greatHrEmpId || null
         
//         });
// this.isPatchingUser = false;
//         this.syncReportingValidator();

// if (this.showReportingPerson) {
//   this.loadReportingPersons(() => {
//     this.userForm.get('reportingPersonId')?.setValue(response.reportingPersonId ?? null);
//   });
// }

//         if (response.companyId) {
//           this.loadShifts(Number(response.companyId), () => {
//             this.userForm.get('shiftId')?.setValue(response.shiftId ?? null);
//           });
//         }
//       },

//       error: (err) => {
//         console.error('Failed to fetch user details', err);
//         alert('Failed to load user details.');
//         this.backToIndexPage();
//       },
//     });
//   }
private loadUserDetails(): void {
  this.dataProvider.getUserManagementDetailsById(this.userId).subscribe({
    next: (response: any) => {
      if (!response) {
        alert('User details not found.');
        this.backToIndexPage();
        return;
      }

      // this.userForm.get('password')?.clearValidators();
      // this.userForm.get('password')?.updateValueAndValidity();

      // set BEFORE patchValue so the validator can skip the unchanged value
      this.originalGreatHrEmpId = response.greatHrEmpId ? String(response.greatHrEmpId).trim() : null;

      this.isPatchingUser = true;   // <-- add: stops onDesignationChange from wiping reportingPersonId

      this.userForm.patchValue({
        name: response.firstName || '',
        email: response.email || '',
        mobile: response.mobileNo || '',
        telephone: response.telephone && response.telephone !== 'NA' ? response.telephone : '',
        expiryDate: this.parseExpiryDate(response.expiryDate),
        status: Number(response.status) || 1,
        weeklyOff: this.parseWeeklyOff(response.weeklyOffIds ?? response.weeklyOff),
        roleId: response.roleId ?? null,
        departmentId: this.parseFirstId(response.departmentIds ?? response.departmentId),
        serviceId: response.serviceId ?? null,
        desigmationId: response.designationId || null,
        companyId: response.companyId ?? null,
        greatHrEmpId: response.greatHrEmpId ?? '',
      });

      this.isPatchingUser = false;
      this.syncServiceVisibility();
      this.syncReportingValidator();


      if (this.showReportingPerson) {
        this.loadReportingPersons(() => {
          this.userForm.get('reportingPersonId')?.setValue(response.reportingPersonId ?? null);
        });
      }

      if (response.companyId) {
        this.loadShifts(Number(response.companyId), () => {
          this.userForm.get('shiftId')?.setValue(response.shiftId ?? null);
        });
      }
    },

    error: (err) => {
      console.error('Failed to fetch user details', err);
      alert('Failed to load user details.');
      this.backToIndexPage();
    },
  });
}

  // ===================== SUBMIT =====================
  onSubmit(): void {
    if (this.isSubmitting) {
      return;
    }

    this.userForm.markAllAsTouched();

    if (this.userForm.invalid) {
      console.error('FORM IS INVALID - API WILL NOT BE CALLED');
      return;
    }

    if (!this.validateExpiryDate()) {
      return;
    }

    this.isSubmitting = true;

    const formValues = this.userForm.value;
    const formattedExpiryDate = this.formatDateForApi(formValues.expiryDate);

    const payload: any = {
      userId: this.isEditMode ? this.userId : 0,
      firstName: formValues.name ? formValues.name.trim() : '',
      mobileNo: formValues.mobile || '',
      email: formValues.email ? formValues.email.trim().toLowerCase() : '',
      expiryDate: formattedExpiryDate,
      roleId: Number(formValues.roleId),
      departmentId: Number(formValues.departmentId),
      departmentIds: [Number(formValues.departmentId)], // kept for existing backend contract
      // serviceId: Number(formValues.serviceId),
      serviceId: this.showService && formValues.serviceId ? Number(formValues.serviceId) : null,
      status: Number(formValues.status),
      designationId: Number(formValues.desigmationId),
      qcFlag: 0,
      telephone: formValues.telephone || '',
      createdBy: this.createdBy,
      weeklyOff: formValues.weeklyOff ? Number(formValues.weeklyOff) : null,
      companyId: formValues.companyId ? Number(formValues.companyId) : null,
      shiftId: formValues.shiftId ? Number(formValues.shiftId) : null,
      reportingPersonId: this.showReportingPerson && formValues.reportingPersonId ? Number(formValues.reportingPersonId) : null,
      greatHrEmpId: formValues.greatHrEmpId ? formValues.greatHrEmpId.trim() : null,   // <-- add

    };

    // if (formValues.password && formValues.password.trim()) {
    //   payload.password = formValues.password.trim();
    // }

    console.log('FINAL USER PAYLOAD:', JSON.stringify(payload, null, 2));

    this.dataProvider.saveUserManagementDetailsDetail(payload).subscribe({
      next: (response: any) => {
        this.isSubmitting = false;

        if (response?.success === false) {
          alert(response.message || 'Operation failed.');
          return;
        }

        alert(this.isEditMode ? 'User updated successfully!' : 'User saved successfully!');

        this.backToIndexPage();
      },

      error: (err) => {
        this.isSubmitting = false;

        console.error('Save user error:', err);

        alert(err?.error?.message || (this.isEditMode ? 'Failed to update user.' : 'Failed to save user.'));
      },
    });
  }

  // ===================== RESET / NAVIGATION =====================
  onReset(): void {
    if (this.isEditMode) {
      this.loadUserDetails();
      return;
    }

    this.userForm.reset({
      name: '',
      email: '',
      expiryDate: new Date(2050, 11, 31),
      // password: '',
      mobile: '',
      telephone: '',
      status: 1,
      weeklyOff: null,
      roleId: null,
      departmentId: null,
      serviceId: null,
      desigmationId: null,
      companyId: null,
      shiftId: null,
    });

    this.showDepartmentDropdown = false;
    this.departmentSearch = '';
    this.companyShifts = [];
    this.reportingPersons = [];
this.syncReportingValidator();
  }

  backToIndexPage(): void {
    this.router.navigate(['/user-management-index'], {
      state: {
        currentPage: this.currentPage,
        statusIndex: this.statusIndex,
        searchText: this.searchText,
        size: this.size,
      },
    });
  }

  private readFilterState(): void {
    let stateData: any = null;

    const navigation = this.router.getCurrentNavigation();

    stateData = navigation?.extras?.state;

    if (!stateData && isPlatformBrowser(this.platformId)) {
      const saved = sessionStorage.getItem('userFilters');

      if (saved) {
        try {
          stateData = JSON.parse(saved);
        } catch {
          stateData = null;
        }
      }
    }

    if (stateData) {
      this.currentPage = stateData.currentPage ?? 1;
      this.statusIndex = stateData.statusIndex ?? 0;
      this.searchText = stateData.searchText ?? '';
      this.size = stateData.size ?? 10;
    }
  }

  // ===================== DATE HELPERS =====================
  validateExpiryDate(): boolean {
    const control = this.userForm.get('expiryDate');
    const value = control?.value;

    if (!value) {
      console.error('Expiry Date is empty');
      return false;
    }

    if (!(value instanceof Date)) {
      console.error('Expiry Date is not a Date object:', value);
      return false;
    }

    if (isNaN(value.getTime())) {
      console.error('Expiry Date is invalid:', value);
      return false;
    }

    const selectedDate = new Date(value);
    selectedDate.setHours(0, 0, 0, 0);

    const minimumDate = new Date(this.minDate);
    minimumDate.setHours(0, 0, 0, 0);

    if (selectedDate < minimumDate) {
      control?.setErrors({
        ...(control.errors || {}),
        matDatepickerMin: true,
      });

      alert('Expiry Date cannot be a past date.');
      return false;
    }

    return true;
  }

  private formatDateForApi(date: Date | null): string {
    if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
      console.error('Invalid expiry date:', date);
      return '';
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private parseExpiryDate(value: any): Date | null {
    if (!value) {
      return null;
    }

    if (value instanceof Date) {
      const date = new Date(value);
      date.setHours(0, 0, 0, 0);
      return date;
    }

    const dateString = String(value).trim();

    const yyyyMatch = dateString.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (yyyyMatch) {
      const date = new Date(Number(yyyyMatch[1]), Number(yyyyMatch[2]) - 1, Number(yyyyMatch[3]));
      date.setHours(0, 0, 0, 0);
      return date;
    }

    const ddMatch = dateString.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (ddMatch) {
      const date = new Date(Number(ddMatch[3]), Number(ddMatch[2]) - 1, Number(ddMatch[1]));
      date.setHours(0, 0, 0, 0);
      return date;
    }

    const slashMatch = dateString.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
    if (slashMatch) {
      const date = new Date(Number(slashMatch[1]), Number(slashMatch[2]) - 1, Number(slashMatch[3]));
      date.setHours(0, 0, 0, 0);
      return date;
    }

    const normalized = dateString.replace(' IST ', ' GMT+0530 ');
    const parsed = new Date(normalized);

    if (!isNaN(parsed.getTime())) {
      parsed.setHours(0, 0, 0, 0);
      return parsed;
    }

    console.error('Unable to parse expiry date:', value);
    return null;
  }

  // ===================== KEY FILTERS =====================
  allowOnlyLetters(event: KeyboardEvent): void {
    if (!/^[a-zA-Z\s]$/.test(event.key)) {
      event.preventDefault();
    }
  }

  allowOnlyNumbers(event: KeyboardEvent): void {
    const charCode = event.which || event.keyCode;

    if (charCode < 48 || charCode > 57) {
      event.preventDefault();
    }
  }

  allowOnlyDateChars(event: KeyboardEvent): void {
    const char = event.key;

    if (!/[0-9\-\/]/.test(char) && char !== 'Backspace' && char !== 'Delete' && char !== 'Tab' && !event.ctrlKey && !event.metaKey && !['ArrowLeft', 'ArrowRight'].includes(char)) {
      event.preventDefault();
    }
  }

  getStatusLabel(status: number): string {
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

  // ===================== LOAD DROPDOWNS =====================
  loadDepartments(): void {
    this.dataProvider.getActiveDepartments().subscribe({
      next: (response: DepartmentDTO[]) => {
        this.departmentList = response;
      },
      error: (error) => {
        console.error('Error loading departments', error);
      },
    });
  }

loadDesignations(): void {
  this.dataProvider.getActiveDesigmations().subscribe({
    next: (response: DesignationDTO[]) => {
      this.designationList = [...(response ?? [])];
    },
    error: (error) => {
      console.error('Error loading designations', error);
    },
  });
}

  loadRoles(): void {
    this.dataProvider.getActiveRoles().subscribe({
      next: (response: any) => {
        this.roleList = Array.isArray(response) ? response : (response?.data ?? []);
      },
      error: (error) => {
        console.error('Error loading roles:', error);
        this.roleList = [];
      },
    });
  }

  getServices(): void {
    this.dataProvider.getActiveServices().subscribe({
      next: (response: any) => {
        if (Array.isArray(response)) {
          this.services = response;
        } else if (response && Array.isArray(response.data)) {
          this.services = response.data;
        } else {
          this.services = [];
        }
      },
      error: (error) => {
        console.error('Error loading services:', error);
        this.services = [];
      },
    });
  }

  loadActiveCompany(): void {
    this.dataProvider.activeCompanyList().subscribe({
      next: (res: any) => {
        this.companies = Array.isArray(res) ? res : (res?.data ?? res?.content ?? []);
      },
      error: (err) => console.error('Error loading companies:', err),
    });
  }

  // user changes the company dropdown
  onCompanyChange(): void {
    this.userForm.get('shiftId')?.setValue(null);
    this.companyShifts = [];

    const companyId = Number(this.userForm.get('companyId')?.value);
    if (companyId) {
      this.loadShifts(companyId);
    }
  }

  private loadShifts(companyId: number, afterLoad?: () => void): void {
    this.shiftsLoading = true;

    this.dataProvider.findActiveCompanyShift(companyId).subscribe({
      next: (res: any) => {
        this.companyShifts = Array.isArray(res) ? res : (res?.data ?? res?.content ?? []);
        this.shiftsLoading = false;
        afterLoad?.();
      },
      error: (err) => {
        console.error('Error loading company shifts:', err);
        this.companyShifts = [];
        this.shiftsLoading = false;
      },
    });
  }

  // ===================== SINGLE DEPARTMENT DROPDOWN =====================
  private filterByName<T extends { name?: string }>(list: T[], text: string): T[] {
    const q = text.trim().toLowerCase();
    return q ? (list ?? []).filter((i) => (i.name ?? '').toLowerCase().includes(q)) : (list ?? []);
  }

  get filteredDepartments(): DepartmentDTO[] {
    return this.filterByName(this.departmentList, this.departmentSearch);
  }

  get singleDepartmentId(): number | null {
    return this.userForm.get('departmentId')?.value ?? null;
  }

  get singleDepartmentName(): string {
    return this.departmentList.find((d) => d.departmentId === this.singleDepartmentId)?.name ?? '';
  }

  toggleDepartmentDropdown(): void {
    this.showDepartmentDropdown = !this.showDepartmentDropdown;
    this.departmentSearch = '';
    this.showDesignationDropdown = false;
  }

  selectDepartment(id: number | null): void {
    const control = this.userForm.get('departmentId');
    control?.setValue(id !== null ? Number(id) : null);
    control?.markAsTouched();
    control?.markAsDirty();
    this.showDepartmentDropdown = false;
    this.departmentSearch = '';
  }

  // ===================== DESIGNATION (searchable helpers) =====================
  get filteredDesignations(): DesignationDTO[] {
    return this.filterByName(this.designationList, this.designationSearch);
  }

  get selectedDesignationName(): string {
    const id = this.userForm.get('desigmationId')?.value;
    return this.designationList.find((d) => d.desigmationId === id)?.name ?? '';
  }

  toggleDesignationDropdown(): void {
    this.showDesignationDropdown = !this.showDesignationDropdown;
    this.designationSearch = '';
    this.showDepartmentDropdown = false;
  }

  selectDesignation(id: number | null): void {
    const control = this.userForm.get('desigmationId');
    control?.setValue(id);
    control?.markAsTouched();
    this.showDesignationDropdown = false;
    this.designationSearch = '';
  }

  // ===================== OUTSIDE CLICK =====================
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as Node;

    if (this.showDepartmentDropdown && this.departmentDropdown && !this.departmentDropdown.nativeElement.contains(target)) {
      this.showDepartmentDropdown = false;
      this.departmentSearch = '';
    }

    if (this.showDesignationDropdown && this.designationDropdown && !this.designationDropdown.nativeElement.contains(target)) {
      this.showDesignationDropdown = false;
      this.designationSearch = '';
    }
  }

  reportingPersons: any[] = [];
reportingLoading = false;
readonly noReportingDesignationIds = [1, 2]; // System Admin, CGM

// get showReportingPerson(): boolean {
//   const id = Number(this.userForm.get('desigmationId')?.value);
//   return !!id && !this.noReportingDesignationIds.includes(id);
// }

// user changed the Designation dropdown
onDesignationChange(): void {
  this.userForm.get('reportingPersonId')?.setValue(null);
  this.reportingPersons = [];
  this.syncReportingValidator();

  if (this.showReportingPerson) {
    this.loadReportingPersons();
  }
}

private syncReportingValidator(): void {
  const control = this.userForm.get('reportingPersonId');

  if (this.showReportingPerson) {
    control?.setValidators([Validators.required]);
  } else {
    control?.clearValidators();
    control?.setValue(null);
  }

  control?.updateValueAndValidity();
}

private loadReportingPersons(afterLoad?: () => void): void {
  const designationId = Number(this.userForm.get('desigmationId')?.value);

  if (!designationId) {
    return;
  }

  this.reportingLoading = true;

  this.dataProvider.getReportingPersons(designationId, this.userId).subscribe({
    next: (res: any) => {
      this.reportingPersons = Array.isArray(res) ? res : (res?.data ?? []);
      this.reportingLoading = false;
      afterLoad?.();
    },
    error: (err) => {
      console.error('Error loading reporting persons:', err);
      this.reportingPersons = [];
      this.reportingLoading = false;
    },
  });
}

private originalGreatHrEmpId: string | null = null;

private greatHrUniqueValidator(): AsyncValidatorFn {
  return (control: AbstractControl) => {
    const val = (control.value || '').trim();
    if (!val) return of(null);

    // unchanged from what is saved for this user -> not a duplicate
    if (this.isEditMode && this.originalGreatHrEmpId &&
        val.toLowerCase() === this.originalGreatHrEmpId.toLowerCase()) {
      return of(null);
    }

    return timer(400).pipe(
      switchMap(() => this.dataProvider.checkGreatHr(val, this.isEditMode ? this.userId : undefined)),
      map((exists: boolean) => (exists ? { duplicate: true } : null)),
      catchError(() => of(null))
    );
  };
}
// greatHrUniqueValidator(): AsyncValidatorFn {
//   return (control: AbstractControl) => {
//     const val = (control.value || '').trim();
//     if (!val) return of(null);
//     return timer(400).pipe(
//       switchMap(() => this.dataProvider.checkGreatHr(val, this.userId)),
//       map(exists => (exists ? { duplicate: true } : null)),
//       catchError(() => of(null))
//     );
//   };
// }


showService = true;
private readonly NO_SERVICE_DESIGNATION_IDS = [1, 2]; // System Admin, CGM

private syncServiceVisibility(): void {
  const desigId = Number(this.userForm.get('desigmationId')?.value);
  const ctrl = this.userForm.get('serviceId');

  this.showService = !this.NO_SERVICE_DESIGNATION_IDS.includes(desigId);

  if (this.showService) {
    ctrl?.setValidators(Validators.required);
  } else {
    ctrl?.clearValidators();
    ctrl?.setValue(null);
  }
  ctrl?.updateValueAndValidity({ emitEvent: false });
}

get hasDesignation(): boolean {
  return !!Number(this.userForm.get('desigmationId')?.value);
}

get showReportingPerson(): boolean {
  const id = Number(this.userForm.get('desigmationId')?.value);
  return !this.noReportingDesignationIds.includes(id);   // no designation yet -> shown
}
}