import { Component, ElementRef, Inject, OnInit, PLATFORM_ID, ViewChild } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DATE_LOCALE, MatNativeDateModule, DateAdapter } from '@angular/material/core';
import { DataProviderService } from '../../../service/data-provider.service';
import { MyDateAdapter } from '../../../classes/my-date-adapter';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-reimbursement-add',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatDatepickerModule,
    MatNativeDateModule,
  ],
  templateUrl: './add-reimbursement.html',
  styleUrl: './add-reimbursement.scss',
  providers: [
    { provide: DateAdapter, useClass: MyDateAdapter },
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' },
  ],
})
export class ReimbursementAdd implements OnInit {
  form!: FormGroup;

  // one component, two modes
  isEditMode = false;
  reimbursementId = 0;

  isSubmitting = false;
  addedBy: any;

  maxDate: Date = new Date();

  // file
  selectedFile: File | null = null;
  fileError = '';
  existingFileName: string | null = null;
  readonly allowedExt = ['pdf', 'jpg', 'jpeg', 'png'];
  readonly maxFileSize = 5 * 1024 * 1024; // 5 MB

  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;

  constructor(
    private fb: FormBuilder,
    private dataProvider: DataProviderService,
    private route: ActivatedRoute,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {
    this.maxDate.setHours(0, 0, 0, 0);
    this.createForm();
  }

  private createForm(): void {
    this.form = this.fb.group({
      date: [new Date(), Validators.required],
      // amount: ['', [Validators.required, Validators.pattern(/^\d{1,4}(\.\d{1,2})?$/), Validators.min(0.01), Validators.max(9999.99)]],
      amount: ['', [
  Validators.required,
  Validators.min(0.01),
  // Validators.max(9999.99)
]],
      remarks: ['', Validators.maxLength(500)],
      status: [1, Validators.required],   // <-- add
    });
  }

  private readSubordinates() {
  const fallback = { loginType: 4, dids: [] as number[], tlids: [] as number[], eids: [] as number[] };
  try {
    const raw = sessionStorage.getItem('subordinates');
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      loginType: parsed?.loginType ?? fallback.loginType,
      dids: parsed?.dids ?? [],
      tlids: parsed?.tlids ?? [],
      eids: parsed?.eids ?? [],
    };
  } catch {
    return fallback;
  }
}
teamIds: number[] = [];
loginType = 4;
  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.addedBy = sessionStorage.getItem('userId');
     const sub = JSON.parse(sessionStorage.getItem('subordinates') || '{}');
         this.loginType = Number(sub.loginType ?? 4);

    this.teamIds = [...(sub.dids || []), ...(sub.tlids || []), ...(sub.eids || [])];
    }

    // edit-reimbursement/:reimbursementId  -> update mode
    // add-reimbursement                    -> add mode
    const id = this.route.snapshot.paramMap.get('reimbursementId');

    if (id && Number(id) > 0) {
      this.isEditMode = true;
      this.reimbursementId = Number(id);
      this.loadReimbursement();
    } else {
      this.isEditMode = false;
      this.reimbursementId = 0;
    }
  }

  // ===================== LOAD (UPDATE MODE) =====================
  private loadReimbursement(): void {
    this.dataProvider.getReimbursementById(this.reimbursementId).subscribe({
      next: (res: any) => {
        const r = res?.data;

        if (!res?.success || !r) {
          alert(res?.message || 'Reimbursement not found.');
          this.backToIndexPage();
          return;
        }

        if (r.approvalStatus !== 0) {
          alert('Approved or rejected reimbursement cannot be edited.');
          this.backToIndexPage();
          return;
        }

        this.existingFileName = r.fileName || null;

        this.form.patchValue({
          date: this.parseDate(r.date),
          amount: r.amount !== null && r.amount !== undefined ? String(r.amount) : '',
          remarks: r.remarks || '',
          status: Number(r.status) === 2 ? 2 : 1,   // <-- add
        });
      },
      error: (err) => {
        console.error('Failed to load reimbursement', err);
        alert(err?.error?.message || 'Failed to load reimbursement.');
        this.backToIndexPage();
      },
    });
  }

  // ===================== FILE =====================
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files.length ? input.files[0] : null;

    this.fileError = '';
    this.selectedFile = null;

    if (!file) {
      return;
    }

    const ext = (file.name.split('.').pop() || '').toLowerCase();

    if (!this.allowedExt.includes(ext)) {
      this.fileError = 'Only pdf, jpg, jpeg and png files are allowed';
      input.value = '';
      return;
    }

    if (file.size > this.maxFileSize) {
      this.fileError = 'File size cannot be more than 5 MB';
      input.value = '';
      return;
    }

    this.selectedFile = file;
  }

  removeSelectedFile(): void {
    this.selectedFile = null;
    this.fileError = '';
    if (this.fileInput) {
      this.fileInput.nativeElement.value = '';
    }
  }

  viewExistingFile(): void {
    this.dataProvider.getReimbursementFile(this.reimbursementId).subscribe({
      next: (blob: Blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: () => alert('Unable to open the file.'),
    });
  }

  formatSize(bytes: number): string {
    return bytes < 1024 * 1024 ? (bytes / 1024).toFixed(1) + ' KB' : (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  // ===================== SUBMIT (ADD + UPDATE) =====================
//   onSubmit(): void {
//     if (this.isSubmitting) {
//       return;
//     }

//     this.form.markAllAsTouched();

//     // file is mandatory only when adding; on update it is optional (keeps the current file)
//     this.fileError = '';
//     if (!this.isEditMode && !this.selectedFile) {
//       this.fileError = 'Attachment (pdf or image) is required';
//     }

//     if (this.form.invalid || this.fileError) {
//       return;
//     }

//     this.isSubmitting = true;

//     const v = this.form.value;
//     const formData = new FormData();


//     if (this.isEditMode) {
//       formData.append('reimbursementId', String(this.reimbursementId)); // presence = update
//     }
//     formData.append('amount', String(v.amount).trim());
//     formData.append('date', this.formatDateForApi(v.date));
//     formData.append('remarks', (v.remarks || '').trim());
//     formData.append('addedBy', String(this.addedBy));
//     formData.append('loginType', String(this.loginType));

//     // Send loginType to backend
//   // formData.append('loginType', String(loginType));

//     if (this.selectedFile) {
//       formData.append('file', this.selectedFile);
//     }

//     if (this.isEditMode) {
//       formData.append('status', String(v.status));   // <-- add: edit only
//     }

//     // this.dataProvider.saveReimbursement(formData).subscribe({
//     //   next: (res: any) => {
//     //     this.isSubmitting = false;

//     //     if (res?.success === false) {
//     //       alert(res.message || 'Operation failed.');
//     //       return;
//     //     }

//     //     alert(this.isEditMode ? 'Reimbursement updated successfully!' : 'Reimbursement saved successfully!');
//     //     this.backToIndexPage();
//     //   },
//     //   error: (err) => {
//     //     this.isSubmitting = false;
//     //     console.error('Save reimbursement error:', err);
//     //     alert(err?.error?.message || (this.isEditMode ? 'Failed to update reimbursement.' : 'Failed to save reimbursement.'));
//     //   },
//     // });
//   this.dataProvider.saveReimbursement(formData).subscribe({
//   next: (res: any) => {
//     this.isSubmitting = false;

//     if (res?.success === false) {
//       Swal.fire('Error', res.message || 'Operation failed.', 'error');
//       return;
//     }

//     Swal.fire(
//       'Success',
//       res?.message || (this.isEditMode ? 'Reimbursement updated successfully!' : 'Reimbursement saved successfully!'),
//       'success',
//     );
//     this.backToIndexPage();
//   },
//   error: (err) => {
//     this.isSubmitting = false;
//     console.error('Save reimbursement error:', err);
//     Swal.fire(
//       'Error',
//       err?.error?.message || (this.isEditMode ? 'Failed to update reimbursement.' : 'Failed to save reimbursement.'),
//       'error',
//     );
//   },
// });
//   }

onSubmit(): void {
  if (this.isSubmitting) {
    return;
  }

  this.form.markAllAsTouched();

  // file is mandatory only when adding; on update it is optional (keeps the current file)
  this.fileError = '';
  if (!this.isEditMode && !this.selectedFile) {
    this.fileError = 'Attachment (pdf or image) is required';
  }

  if (this.form.invalid || this.fileError) {
    return;
  }

  this.isSubmitting = true;

  const v = this.form.value;
  const formData = new FormData();

  if (this.isEditMode) {
    formData.append('reimbursementId', String(this.reimbursementId)); // presence = update
  }
  formData.append('amount', String(v.amount).trim());
  formData.append('date', this.formatDateForApi(v.date));
  formData.append('remarks', (v.remarks || '').trim());
  formData.append('addedBy', String(this.addedBy));
  formData.append('loginType', String(this.loginType));

  if (this.selectedFile) {
    formData.append('file', this.selectedFile);
  }

  if (this.isEditMode) {
    formData.append('status', String(v.status)); // edit only
  }

  this.dataProvider.saveReimbursement(formData).subscribe({
    next: (res: any) => {
      this.isSubmitting = false;

      if (res?.success === false) {
        Swal.fire('Error', res.message || 'Operation failed.', 'error');
        return;
      }

      Swal.fire(
        'Success',
        res?.message || (this.isEditMode ? 'Reimbursement updated successfully!' : 'Reimbursement saved successfully!'),
        'success',
      );
      this.backToIndexPage();
    },
    error: (err) => {
      this.isSubmitting = false;
      console.error('Save reimbursement error:', err);
      Swal.fire(
        'Error',
        err?.error?.message || (this.isEditMode ? 'Failed to update reimbursement.' : 'Failed to save reimbursement.'),
        'error',
      );
    },
  });
}

  // ===================== RESET / NAVIGATION =====================
  onReset(): void {
    this.removeSelectedFile();

    if (this.isEditMode) {
      this.loadReimbursement(); // back to the saved values
      return;
    }

    this.form.reset({ date: new Date(), amount: '', remarks: '' });
  }

  backToIndexPage(): void {
    this.router.navigate(['/reimbursement-index']);
  }

  // ===================== HELPERS =====================
  allowOnlyAmountChars(event: KeyboardEvent): void {
    const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight'];

    if (allowed.includes(event.key) || event.ctrlKey || event.metaKey) {
      return;
    }

    const input = event.target as HTMLInputElement;

    if (!/^[0-9.]$/.test(event.key) || (event.key === '.' && input.value.includes('.'))) {
      event.preventDefault();
    }
  }

  private formatDateForApi(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private parseDate(value: any): Date | null {
    if (!value) {
      return null;
    }
    const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }
}