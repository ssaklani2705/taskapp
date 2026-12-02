import { AfterViewInit, Component, HostListener, Inject, OnInit, PLATFORM_ID, ViewEncapsulation } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AbstractControl, FormArray, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DATE_LOCALE, MatNativeDateModule } from '@angular/material/core';
import { DateAdapter } from '@angular/material/core';
import { DataProviderService } from '../../../service/data-provider.service';
import { MyDateAdapter } from '../../../classes/my-date-adapter';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-add-client',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatCheckboxModule,
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatIconModule,
  ],
  templateUrl: './add-client.html',
  styleUrl: './add-client.scss',
  encapsulation: ViewEncapsulation.Emulated,
  providers: [
    {
      provide: DateAdapter,
      useClass: MyDateAdapter,
    },
    {
      provide: MAT_DATE_LOCALE,
      useValue: 'en-GB',
    },
  ],
})
export class AddClient implements OnInit {
  clientForm!: FormGroup;

  isEditMode = false;
  isSubmitting = false;

  userId = 0;
  clientId = 0;

  currentPage = 1;
  searchText = '';
  statusIndex = 0;
  size = 10;

  states: any[] = [];
  plans: any[] = [];

  crmTlUsers: any[] = [];
  crmExecutiveUsers: any[] = [];
  accountsTlUsers: any[] = [];
  accountsExecutiveUsers: any[] = [];

  stateId = 0;
  managerId = 0;
  planId = 0;

  gstFlag: number | null = null;
  taxFlag: number | null = null;

  fromDate: Date | null = null;
  toDate: Date | null = null;

  minDate: Date = new Date();

  openDropdown: 'state' | 'plan' | 'crmTl' | 'crmExecutive' | 'accTl' | 'accExecutive' | null = null;
  dropdownSearch = '';

  constructor(
    private fb: FormBuilder,
    private dataProvider: DataProviderService,
    private route: ActivatedRoute,
    private router: Router,
    @Inject(PLATFORM_ID)
    private platformId: Object,
  ) {
    const today = new Date();

    today.setHours(0, 0, 0, 0);

    this.minDate = today;

    this.createForm();
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.userId = Number(sessionStorage.getItem('userId')) || 0;
    }

    this.loadStates();
    this.loadPlan();
    this.loadCrmTlUsers();
    this.loadCrmExecutiveUsers();
    this.loadAccountsTlUsers();
    this.loadAccountsExecutiveUsers();

    const id = this.route.snapshot.paramMap.get('clientId');

    if (id) {
      this.isEditMode = true;
      this.clientId = Number(id);

      this.loadClientDetails(this.clientId);
    } else {
      this.isEditMode = false;
      this.clientId = 0;

      this.setupAddMode();
    }
  }

  private filterBy(list: any[], text: string, field: string): any[] {
    const q = text.trim().toLowerCase();
    return q
      ? (list ?? []).filter((i) =>
          String(i[field] ?? '')
            .toLowerCase()
            .includes(q),
        )
      : (list ?? []);
  }

  get filteredStates(): any[] {
    return this.filterBy(this.states, this.dropdownSearch, 'name');
  }

  get filteredPlans(): any[] {
    return this.filterBy(this.plans, this.dropdownSearch, 'name');
  }

  get selectedStateName(): string {
    const id = this.clientForm.get('stateId')?.value;
    return this.states.find((s) => s.stateId === id)?.name ?? '';
  }

  get selectedPlanName(): string {
    const id = this.clientForm.get('planId')?.value;
    return this.plans.find((p) => p.planId === id)?.name ?? '';
  }

  toggleDropdown(name: 'state' | 'plan' | 'crmTl' | 'crmExecutive' | 'accTl' | 'accExecutive'): void {
    this.openDropdown = this.openDropdown === name ? null : name;
    this.dropdownSearch = '';
  }

  selectOption(controlName: 'stateId' | 'planId' | 'crmTl' | 'crmExecutive' | 'accTl' | 'accExecutive', value: number | null): void {
    const control = this.clientForm.get(controlName);

    control?.setValue(value);
    control?.markAsTouched();

    this.openDropdown = null;
    this.dropdownSearch = '';
  }

  @HostListener('document:click')
  closeDropdowns(): void {
    this.openDropdown = null;
    this.dropdownSearch = '';
  }

  private setupAddMode(): void {
    this.clientForm.reset({
      name: '',
      code: '',
      pan: '',
      tan: '',
      status: 1,

      gstFlag: false,
      gstNo: '',
      taxFlag: false,

      stateId: null,
      planId: null,

      addressLine1: '',
      addressLine2: '',
      city: '',
      pincode: '',

      location: '',
      contactName: '',
      contactEmail: '',
      contactMobile: '',
      emails: '',

      startDate: null,
      monthlyCharge: 0,
      outstanding: 0,

      userId: this.userId,

      lastElection: null,
      coopDate: null,
      nextElectionDue: null,

      societyDate: null,
      registrationNo: '',
      noOfMembers: null,

      crmTl: null,
      crmExecutive: null,
      accTl: null,
      accExecutive: null,
    });

    this.committeeMembers.reset(
      this.committeeDesignations.map(() => ({
        name: '',
        flatNo: '',
        mobile: '',
        email: '',
      })),
    );

    this.clientForm.markAsPristine();
    this.clientForm.markAsUntouched();

    this.openDropdown = null;
    this.dropdownSearch = '';

    this.isSubmitting = false;
  }

  createForm(): void {
    this.clientForm = this.fb.group(
      {
        name: ['', [Validators.required, Validators.maxLength(200)]],
        code: ['', [Validators.required, Validators.maxLength(100)]],
        pan: ['', [Validators.required, Validators.pattern(/^[A-Z]{5}[0-9]{4}[A-Z]$/)]],
        tan: ['', [Validators.required, Validators.pattern(/^[A-Z]{4}[0-9]{5}[A-Z]$/)]],
        status: [1, Validators.required],
        gstFlag: [false],
        gstNo: ['', [Validators.maxLength(15), Validators.pattern(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/)]],
        taxFlag: [false],
        stateId: [null, Validators.required],
        planId: [null, Validators.required],
        addressLine1: ['', [Validators.required, Validators.maxLength(500)]],
        addressLine2: ['', Validators.maxLength(500)],
        city: ['', [Validators.required, Validators.maxLength(100)]],
        pincode: ['', [Validators.required, Validators.pattern(/^[0-9]{6}$/)]],
        location: ['', [Validators.required, Validators.maxLength(200)]],
        contactName: ['', [Validators.required, Validators.maxLength(200)]],
        contactEmail: ['', [Validators.required, Validators.email, Validators.maxLength(200)]],
        contactMobile: ['', [Validators.required, Validators.maxLength(10), Validators.pattern(/^[0-9]{10}$/)]],
        emails: [''],
        startDate: [null, Validators.required],
        monthlyCharge: [0, [Validators.min(0)]],
        outstanding: [0, [Validators.min(0)]],

        userId: [0],
        lastElection: [null, Validators.required],
        coopDate: [null, Validators.required],
        nextElectionDue: [null, Validators.required],

        societyDate: [null, Validators.required],
        registrationNo: ['', [Validators.required, Validators.maxLength(50)]],
        noOfMembers: [null, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],

        committeeMembers: this.createCommitteeMemberArray(),

        crmTl: [null, Validators.required],
        crmExecutive: [null, Validators.required],
        accTl: [null, Validators.required],
        accExecutive: [null, Validators.required],
      },
      {
        validators: [this.coopDateValidator, this.nextElectionValidator],
      },
    );

    this.clientForm.get('gstFlag')?.valueChanges.subscribe((checked: boolean) => {
      const gstNoControl = this.clientForm.get('gstNo');

      if (checked) {
        gstNoControl?.setValidators([Validators.required, Validators.maxLength(15), Validators.pattern(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/)]);
      } else {
        gstNoControl?.setValidators([Validators.maxLength(15), Validators.pattern(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/)]);
      }

      gstNoControl?.updateValueAndValidity();
    });
  }

  onSubmit(): void {
    if (this.isSubmitting) {
      return;
    }

    this.clientForm.markAllAsTouched();

    const outstanding = Number(this.clientForm.get('outstanding')?.value);

    if (outstanding < 0) {
      Swal.fire({
        icon: 'error',
        title: 'Invalid Outstanding Amount',
        text: 'Outstanding amount cannot be negative.',
        confirmButtonText: 'OK',
        confirmButtonColor: '#d33',
      });

      return;
    }

    if (this.clientForm.invalid) {
      return;
    }

    this.isSubmitting = true;

    const formValues = this.clientForm.getRawValue();

    const payload: any = {
      clientId: this.isEditMode ? this.clientId : 0,

      name: formValues.name?.trim() || '',
      code: formValues.code?.trim() || '',
      pan: formValues.pan?.trim().toUpperCase() || '',
      tan: formValues.tan?.trim().toUpperCase() || '',
      status: Number(formValues.status),

      gstFlag: Number(formValues.gstFlag || 0),
      gstNo: formValues.gstNo?.trim() || '',

      stateId: Number(formValues.stateId || 0),

      addressLine1: formValues.addressLine1?.trim() || '',
      addressLine2: formValues.addressLine2?.trim() || '',
      city: formValues.city?.trim() || '',
      pincode: formValues.pincode?.trim() || '',

      contactName: formValues.contactName?.trim() || '',
      contactEmail: formValues.contactEmail?.trim().toLowerCase() || '',
      contactMobile: formValues.contactMobile?.trim() || '',
      emails: formValues.emails?.trim() || '',

      startDate: this.formatDateForBackend(formValues.startDate),
      monthlyCharge: Number(formValues.monthlyCharge || 0),
      outstanding: Number(formValues.outstanding || 0),

      userId: this.userId,

      taxFlag: Number(formValues.taxFlag || 0),
      location: formValues.location?.trim() || '',

      planId: Number(formValues.planId || 0),

      lastElection: this.formatDateForBackend(formValues.lastElection),
      coopDate: this.formatDateForBackend(formValues.coopDate),
      nextElectionDue: this.formatDateForBackend(formValues.nextElectionDue),

      societyDate: this.formatDateForBackend(formValues.societyDate),
      registrationNo: formValues.registrationNo?.trim() || '',
      noOfMembers: formValues.noOfMembers !== null && formValues.noOfMembers !== '' ? Number(formValues.noOfMembers) : null,

      crmTl: formValues.crmTl ? Number(formValues.crmTl) : null,
      crmExecutive: formValues.crmExecutive ? Number(formValues.crmExecutive) : null,
      accTl: formValues.accTl ? Number(formValues.accTl) : null,
      accExecutive: formValues.accExecutive ? Number(formValues.accExecutive) : null,
    };

    // Committee Member Details
    formValues.committeeMembers.forEach((member: any, index: number) => {
      const suffix = index + 1;

      payload[`contactName${suffix}`] = member.name?.trim() || '';
      payload[`contactFlat${suffix}`] = member.flatNo?.trim() || '';
      payload[`contactMobile${suffix}`] = member.mobile?.trim() || '';
      payload[`contactEmail${suffix}`] = member.email?.trim().toLowerCase() || '';
    });

    console.log('Client payload:', payload);

    this.dataProvider.saveClient(payload).subscribe({
      next: (response: any) => {
        this.isSubmitting = false;

        console.log('Save client response:', response);

        if (response?.success === false) {
          Swal.fire({
            icon: 'error',
            title: 'Operation Failed',
            text: response.message || 'Unable to save client.',
            confirmButtonText: 'OK',
            confirmButtonColor: '#d33',
          });

          return;
        }

        Swal.fire({
          icon: 'success',
          title: this.isEditMode ? 'Client Updated!' : 'Client Saved!',
          text: this.isEditMode ? 'Client updated successfully!' : 'Client saved successfully!',
          confirmButtonText: 'OK',
          confirmButtonColor: '#3085d6',
        }).then((result) => {
          if (result.isConfirmed) {
            this.backToIndexPage();
          }
        });
      },

      error: (err) => {
        this.isSubmitting = false;

        console.error('Save client error:', err);

        Swal.fire({
          icon: 'error',
          title: this.isEditMode ? 'Update Failed' : 'Save Failed',
          text: err?.error?.message || (this.isEditMode ? 'Failed to update client.' : 'Failed to save client.'),
          confirmButtonText: 'OK',
          confirmButtonColor: '#d33',
        });
      },
    });
  }

  private formatDateForBackend(date: Date | null): string | null {
    if (!date) {
      return null;
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  loadStates(): void {
    this.dataProvider.getStates().subscribe({
      next: (response: any) => {
        this.states = [...(response?.data || response || [])].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', undefined, { sensitivity: 'base' }));
      },
      error: (error) => {
        console.error('Error loading states:', error);
        this.states = [];
      },
    });
  }

  loadCrmTlUsers(): void {
    this.dataProvider.getCrmTlUsers().subscribe({
      next: (response: any) => {
        this.crmTlUsers = [...(response?.data || response || [])].sort((a, b) => (a.firstName ?? '').localeCompare(b.firstName ?? '', undefined, { sensitivity: 'base' }));
      },
      error: (error) => {
        console.error('Error loading CRM TL users:', error);
        this.crmTlUsers = [];
      },
    });
  }

  loadCrmExecutiveUsers(): void {
    this.dataProvider.getCrmExecutiveUsers().subscribe({
      next: (response: any) => {
        this.crmExecutiveUsers = [...(response?.data || response || [])].sort((a, b) => (a.firstName ?? '').localeCompare(b.firstName ?? '', undefined, { sensitivity: 'base' }));
      },
      error: (error) => {
        console.error('Error loading CRM Executive users:', error);
        this.crmExecutiveUsers = [];
      },
    });
  }

  loadAccountsTlUsers(): void {
    this.dataProvider.getAccountsTlUsers().subscribe({
      next: (response: any) => {
        this.accountsTlUsers = [...(response?.data || response || [])].sort((a, b) => (a.firstName ?? '').localeCompare(b.firstName ?? '', undefined, { sensitivity: 'base' }));
      },
      error: (error) => {
        console.error('Error loading Accounts TL users:', error);
        this.accountsTlUsers = [];
      },
    });
  }

  loadAccountsExecutiveUsers(): void {
    this.dataProvider.getAccountsExecutiveUsers().subscribe({
      next: (response: any) => {
        this.accountsExecutiveUsers = [...(response?.data || response || [])].sort((a, b) => (a.firstName ?? '').localeCompare(b.firstName ?? '', undefined, { sensitivity: 'base' }));
      },
      error: (error) => {
        console.error('Error loading Accounts Executive users:', error);
        this.accountsExecutiveUsers = [];
      },
    });
  }

  loadPlan(): void {
    this.dataProvider.getPlan().subscribe({
      next: (response: any) => {
        this.plans = [...(response?.data || response || [])].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', undefined, { sensitivity: 'base' }));
      },
      error: (error) => {
        console.error('Error loading plans:', error);
        this.plans = [];
      },
    });
  }

  allowOnlyNumbers(event: KeyboardEvent): void {
    const charCode = event.which || event.keyCode;

    if (charCode < 48 || charCode > 57) {
      event.preventDefault();
    }
  }

  loadClientDetails(clientId: number): void {
    this.dataProvider.getClientByClientId(clientId).subscribe({
      next: (response: any) => {
        console.log('Client response:', response);

        if (!response?.success || !response?.data) {
          console.error(response?.message || 'Client not found');
          return;
        }

        const client = response.data;

        this.clientForm.patchValue({
          clientId: client.clientId,

          name: client.name ?? '',
          code: client.code ?? '',
          pan: client.pan ?? '',
          tan: client.tan ?? '',
          status: client.status ?? 1,
          gstFlag: Number(client.gstFlag) === 1,
          gstNo: client.gstNo ?? '',
          taxFlag: Number(client.taxFlag) === 1,

          stateId: client.stateId ?? null,
          planId: client.planId ?? null,

          addressLine1: client.addressLine1 ?? '',
          addressLine2: client.addressLine2 ?? '',
          city: client.city ?? '',
          pincode: client.pincode ?? '',
          location: client.location ?? '',

          contactName: client.contactName ?? '',
          contactEmail: client.contactEmail ?? '',
          contactMobile: client.contactMobile ?? '',
          emails: client.emails ?? '',

          startDate: this.parseDate(client.startDate),
          monthlyCharge: client.monthlyCharge ?? 0,
          outstanding: client.outstanding ?? 0,

          name1: client.name1 ?? '',
          emailId1: client.emailId1 ?? '',

          name2: client.name2 ?? '',
          emailId2: client.emailId2 ?? '',

          name3: client.name3 ?? '',
          emailId3: client.emailId3 ?? '',

          userId: client.userId ?? 0,

          // Society Election Details
          lastElection: this.parseDate(client.lastElection),
          coopDate: this.parseDate(client.coopDate),
          nextElectionDue: this.parseDate(client.nextElectionDue),

          // Other Details
          societyDate: this.parseDate(client.societyDate),
          registrationNo: client.registrationNo ?? '',
          noOfMembers: client.noOfMembers ?? null,

          crmTl: client.crmTl ?? null,
          crmExecutive: client.crmExecutive ?? null,
          accTl: client.accTl ?? null,
          accExecutive: client.accExecutive ?? null,
        });

        // Load Committee Member Details
        this.committeeMembers.patchValue(
          this.committeeDesignations.map((_, index) => {
            const suffix = index + 1;

            return {
              name: client[`contactName${suffix}`] ?? '',
              flatNo: client[`contactFlat${suffix}`] ?? '',
              mobile: client[`contactMobile${suffix}`] ?? '',
              email: client[`contactEmail${suffix}`] ?? '',
            };
          }),
        );

        console.log('Client form after patch:', this.clientForm.value);
      },
      error: (error) => {
        console.error('Error loading client:', error);
      },
    });
  }

  parseDate(date: any): Date | null {
    if (!date) {
      return null;
    }

    if (date instanceof Date) {
      return new Date(date.getFullYear(), date.getMonth(), date.getDate());
    }

    if (typeof date === 'string') {
      if (date.includes('T')) {
        const parsedDate = new Date(date);

        return new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate());
      }

      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const [year, month, day] = date.split('-').map(Number);

        return new Date(year, month - 1, day);
      }

      if (/^\d{2}-\d{2}-\d{4}$/.test(date)) {
        const [day, month, year] = date.split('-').map(Number);

        return new Date(year, month - 1, day);
      }
    }

    return null;
  }

  onReset(): void {
    if (this.isSubmitting) {
      return;
    }

    this.openDropdown = null;
    this.dropdownSearch = '';

    if (this.isEditMode && this.clientId) {
      this.loadClientDetails(this.clientId);
      return;
    }

    this.setupAddMode();
  }

  backToIndexPage(): void {
    this.router.navigate(['/client-index'], {
      state: {
        currentPage: this.currentPage,
        statusIndex: this.statusIndex,
        searchText: this.searchText,
        size: this.size,
        stateId: this.stateId,
        planId: this.planId,
        gstFlag: this.gstFlag,
        taxFlag: this.taxFlag,
        fromDate: this.formatDate(this.fromDate),
        toDate: this.formatDate(this.toDate),
      },
    });
  }

  private formatDate(date: Date | null): string {
    if (!date) {
      return '';
    }

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();

    return `${day}-${month}-${year}`;
  }

  convertToUppercase(controlName: 'pan' | 'gstNo' | 'tan'): void {
    const control = this.clientForm.get(controlName);
    const value = control?.value;

    if (value) {
      control?.setValue(value.toUpperCase(), { emitEvent: false });
    }
  }

  // Co-op Date must be later than Society Registration Date
  private coopDateValidator = (form: AbstractControl): ValidationErrors | null => {
    const societyDate = form.get('societyDate')?.value;
    const coopDate = form.get('coopDate')?.value;

    if (!societyDate || !coopDate) {
      return null;
    }

    const registration = new Date(societyDate);
    const coop = new Date(coopDate);

    registration.setHours(0, 0, 0, 0);
    coop.setHours(0, 0, 0, 0);

    return coop > registration ? null : { coopDateAfterSocietyDate: true };
  };

  // Next Election Due Date must be later than Last Election Date
  private nextElectionValidator = (form: AbstractControl): ValidationErrors | null => {
    const lastElection = form.get('lastElection')?.value;
    const nextElection = form.get('nextElectionDue')?.value;

    if (!lastElection || !nextElection) {
      return null;
    }

    const last = new Date(lastElection);
    const next = new Date(nextElection);

    last.setHours(0, 0, 0, 0);
    next.setHours(0, 0, 0, 0);

    return next > last ? null : { nextElectionAfterLastElection: true };
  };

  committeeDesignations: string[] = ['Chairman', 'Secretary', 'Treasurer', ...Array.from({ length: 16 }, (_, i) => `Committee Member - ${i + 1}`)];

  get committeeMembers(): FormArray {
    return this.clientForm.get('committeeMembers') as FormArray;
  }

  private createCommitteeMemberGroup(): FormGroup {
    return this.fb.group({
      name: ['', Validators.maxLength(200)],
      flatNo: ['', Validators.maxLength(50)],
      // mobile: ['', Validators.maxLength(15)],
      mobile: ['', [Validators.maxLength(10), Validators.pattern(/^[0-9]{10}$/)]],
      email: ['', [Validators.email, Validators.maxLength(100)]],
    });
  }

  private createCommitteeMemberArray(): FormArray {
    return this.fb.array(this.committeeDesignations.map(() => this.createCommitteeMemberGroup()));
  }

  get selectedCrmTlName(): string {
    const id = this.clientForm.get('crmTl')?.value;
    return this.crmTlUsers.find((u) => u.userId === id)?.firstName ?? '';
  }

  get selectedCrmExecutiveName(): string {
    const id = this.clientForm.get('crmExecutive')?.value;
    return this.crmExecutiveUsers.find((u) => u.userId === id)?.firstName ?? '';
  }

  get selectedAccountsTlName(): string {
    const id = this.clientForm.get('accTl')?.value;
    return this.accountsTlUsers.find((u) => u.userId === id)?.firstName ?? '';
  }

  get selectedAccountsExecutiveName(): string {
    const id = this.clientForm.get('accExecutive')?.value;
    return this.accountsExecutiveUsers.find((u) => u.userId === id)?.firstName ?? '';
  }

  get filteredCrmTlUsers(): any[] {
    return this.filterBy(this.crmTlUsers, this.dropdownSearch, 'firstName');
  }

  get filteredCrmExecutiveUsers(): any[] {
    return this.filterBy(this.crmExecutiveUsers, this.dropdownSearch, 'firstName');
  }

  get filteredAccountsTlUsers(): any[] {
    return this.filterBy(this.accountsTlUsers, this.dropdownSearch, 'firstName');
  }

  get filteredAccountsExecutiveUsers(): any[] {
    return this.filterBy(this.accountsExecutiveUsers, this.dropdownSearch, 'firstName');
  }
}
