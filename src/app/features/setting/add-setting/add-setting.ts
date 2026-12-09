import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import Swal from 'sweetalert2';
import { DataProviderService } from '../../../service/data-provider.service';

@Component({
  selector: 'app-add-setting',
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './add-setting.html',
  styleUrl: './add-setting.scss',
})
export class AddSettingComponent implements OnInit {
  // ADJUST: rename the labels to match login types 1 to 4
  amountFields = [
    { key: 'amount1', label: 'CGM' },
    { key: 'amount2', label: 'Director' },
    { key: 'amount3', label: 'Team Leader' },
    { key: 'amount4', label: 'Executive' },
  ];

  setting: any = this.emptySetting();
  originalSetting: any = null;
  list: any[] = [];
  userId: number | null = null;
  isEditMode = false;
  loading = true;
  loadFailed = false;
  saving = false;

  constructor(
    private dataProvider: DataProviderService,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.userId = Number(sessionStorage.getItem('userId')) || null;
      this.loadList();
    }
  }

  // add form only when there is no record; otherwise only while editing
  get showForm(): boolean {
    return !this.loading && !this.loadFailed && (this.isEditMode || this.list.length === 0);
  }

  loadList(): void {
    this.loading = true;
    this.loadFailed = false;
    this.dataProvider.getSettingList().subscribe({
      next: (res: any) => {
        this.list = res?.data ?? [];
        this.loading = false;
      },
      error: (err) => {
        console.error('Failed to load settings', err);
        this.loading = false;
        this.loadFailed = true;
      },
    });
  }

  onSubmit(form: NgForm): void {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }
    if (this.saving) {
      return;
    }
    this.saving = true;

    const payload: any = {
      settingId: this.isEditMode ? this.setting.settingId : null,
      status: Number(this.setting.status),
       emailIds: this.setting.emailIds
    .split(',')
    .map((email: string) => email.trim())
    .filter((email: string) => email !== '')
    .join(','),
    };
    this.amountFields.forEach((f) => (payload[f.key] = Number(this.setting[f.key])));

    this.dataProvider.saveSetting(payload, this.userId).subscribe({
      next: (res: any) => {
        this.saving = false;
        if (!res?.success) {
          Swal.fire('Error', res?.message || 'Save failed.', 'error');
          return;
        }
        Swal.fire('Success', res.message, 'success');
        this.resetToAdd();
        this.loadList();
      },
      error: (err) => {
        this.saving = false;
        Swal.fire('Error', err?.error?.message || 'Save failed.', 'error');
      },
    });
  }

  edit(row: any): void {
    this.isEditMode = true;
    this.originalSetting = { ...row };
    this.setting = { ...row };
  }

  remove(row: any): void {
    Swal.fire({
      title: 'Are you sure?',
      text: 'Do you want to delete this setting?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete',
    }).then((result) => {
      if (!result.isConfirmed) {
        return;
      }
      this.dataProvider.deleteSetting(row.settingId, this.userId).subscribe({
        next: (res: any) => {
          if (!res?.success) {
            Swal.fire('Error', res?.message || 'Delete failed.', 'error');
            return;
          }
          Swal.fire('Success', res.message, 'success');
          this.resetToAdd();
          this.loadList();
        },
        error: (err) => Swal.fire('Error', err?.error?.message || 'Delete failed.', 'error'),
      });
    });
  }

  onReset(): void {
    this.setting = this.isEditMode ? { ...this.originalSetting } : this.emptySetting();
  }

  cancelEdit(): void {
    this.resetToAdd();
  }

  private resetToAdd(): void {
    this.isEditMode = false;
    this.originalSetting = null;
    this.setting = this.emptySetting();
  }

  private emptySetting(): any {
    return { settingId: null, amount1: null, amount2: null, amount3: null, amount4: null,emailIds: '', status: 1 };
  }
}