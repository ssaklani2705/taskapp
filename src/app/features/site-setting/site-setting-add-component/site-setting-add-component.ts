import { Component, Inject, OnInit, PLATFORM_ID, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import Swal from 'sweetalert2';

import { DataProviderService, ServiceWithCategories, SiteSettingSelection } from '../../../service/data-provider.service';

@Component({
  selector: 'app-site-setting-add-component',
  imports: [CommonModule, MatCheckboxModule, MatIconModule],
  templateUrl: './site-setting-add-component.html',
  styleUrl: './site-setting-add-component.scss',
  encapsulation: ViewEncapsulation.Emulated,
})
export class SiteSettingAddComponent implements OnInit {
  serviceId: any;
  // single settings record, always id 1
  readonly siteSettingId = 1;
  isEditMode = true;
  isSubmitting = false;

  services: ServiceWithCategories[] = [];
  selected: { [serviceId: number]: number[] } = {};

  constructor(
    private dataProvider: DataProviderService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    const raw = sessionStorage.getItem('serviceId');
    const serviceId = raw && raw !== 'null' && raw !== 'undefined' ? Number(raw) : 0;
    this.loadServices(serviceId);
  }

  // ================= LOAD =================

  private loadServices(serviceId: any): void {
    this.dataProvider.getServiceCategoryList(serviceId).subscribe({
      next: (res) => {
        this.services = res.data ?? [];
        this.loadSelections(); // tick the saved checkboxes
      },
      error: (err) => {
        console.error('Failed to load services', err);
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: err?.error?.message || 'Failed to load services.',
        });
      },
    });
  }

  private loadSelections(): void {
    this.dataProvider.getSiteSettingSelections(this.siteSettingId).subscribe({
      next: (res) => {
        const next: { [serviceId: number]: number[] } = {};
        (res.data ?? []).forEach((s) => {
          next[s.serviceId] = s.categories.map((c) => c.taskcategoryId);
        });
        this.selected = next;
      },
      error: (err) => {
        // nothing saved yet or load failed: stay on the page with empty boxes
        console.error('Failed to load selections', err);
        this.selected = {};
      },
    });
  }

  // ================= CHECKBOX LOGIC =================

  isCategorySelected(serviceId: number, categoryId: number): boolean {
    return (this.selected[serviceId] ?? []).includes(categoryId);
  }

  isServiceAllSelected(s: ServiceWithCategories): boolean {
    const count = this.selected[s.serviceId]?.length ?? 0;
    return s.categories.length > 0 && count === s.categories.length;
  }

  isServicePartiallySelected(s: ServiceWithCategories): boolean {
    const count = this.selected[s.serviceId]?.length ?? 0;
    return count > 0 && count < s.categories.length;
  }

  toggleService(s: ServiceWithCategories, checked: boolean): void {
    this.selected[s.serviceId] = checked ? s.categories.map((c) => c.taskcategoryId) : [];
  }

  toggleCategory(serviceId: number, categoryId: number, checked: boolean): void {
    const list = this.selected[serviceId] ?? [];
    this.selected[serviceId] = checked ? (list.includes(categoryId) ? list : [...list, categoryId]) : list.filter((id) => id !== categoryId);
  }

  // ================= SUBMIT =================

  onSubmit(): void {
    const selections: SiteSettingSelection[] = Object.keys(this.selected)
      .filter((sid) => this.selected[+sid].length > 0)
      .map((sid) => ({
        serviceId: +sid,
        categoryIds: this.selected[+sid].join(','),
      }));

    if (selections.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Select category',
        text: 'Select at least one service and category.',
      });
      return;
    }

    this.isSubmitting = true;
    this.dataProvider.saveSiteSetting({ siteSettingId: this.siteSettingId, selections }).subscribe({
      next: (res) => {
        this.isSubmitting = false;
        Swal.fire({
          icon: 'success',
          title: 'Success',
          text: res?.message || 'Site setting saved successfully.',
          timer: 1500,
          showConfirmButton: false,
        });
      },
      error: (err) => {
        this.isSubmitting = false;
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: err?.error?.message || 'Unable to save site setting.',
        });
      },
    });
  }

  // ================= RESET =================

  onReset(): void {
    this.loadSelections(); // back to the last saved state
  }
}
