import { Component, Inject, PLATFORM_ID, OnInit, HostListener } from '@angular/core';

import { isPlatformBrowser, CommonModule } from '@angular/common';

import { FormsModule } from '@angular/forms';

import { Router } from '@angular/router';

import { DataProviderService, DepartmentDTO, DesignationDTO, Role, RoleFilterState, RoleListResponse, TaskCategoryDTO } from '../../../service/data-provider.service';

import { MatIconModule, MatIcon } from '@angular/material/icon';
import Swal from 'sweetalert2';
import { environment } from '../../../../environments/environment';
import { SESSION_KEYS } from '../../../service/session-storage.keys';
import { SessionStorageService } from '../../../service/session-storage.service';
import { MatDivider } from '@angular/material/divider';

@Component({
  selector: 'app-role-index-component',
  imports: [CommonModule, FormsModule, MatIconModule, MatDivider],
  templateUrl: './role-index-component.html',
  styleUrl: './role-index-component.scss',
})
export class RoleIndexComponent implements OnInit {
  roles: Role[] = [];

  searchQuery = '';
  search = '';
  selectedStatus = '';
  statusIndex = 0;

  currentPage = 1;
  size: number = environment.size;
  totalRecords = 0;
  totalPages = 1;

  isPanelVisible = true;
  isLoading = false;

  addPer = 'N';
  editPer = 'N';
  deletePer = 'N';
  viewPer = 'N';
  moduleName = '';

  filterKey = SESSION_KEYS.ROLE_MODULE_FILTER;

  constructor(
    private dataprovider: DataProviderService,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
    private sessionService: SessionStorageService,
  ) {}
  userId: any;
  ngOnInit(): void {
    this.sessionService.clearOtherSessions(this.filterKey);
    const storedUserId = sessionStorage.getItem('userId');
    if (storedUserId) {
      this.userId = Number(storedUserId);
    }
    this.restoreFilterState();
    this.loadPermissions();
    this.getRoles();
  }

  private loadPermissions(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const stored = sessionStorage.getItem('selectedModuleDetail');
    if (!stored) return;

    try {
      const parsed = JSON.parse(stored);
      this.moduleName = parsed.name ?? '';
      this.addPer = parsed.addPer ?? 'N';
      this.editPer = parsed.editPer ?? 'N';
      this.deletePer = parsed.deletePer ?? 'N';
      this.viewPer = parsed.viewPer ?? 'N';
    } catch (error) {
      console.error('Error parsing selectedModuleDetail:', error);
    }
  }

  // ================= LIST =================

  getRoles(): void {
    this.isLoading = true;

    // backend page is 0-based
    this.dataprovider.getRoles(this.currentPage - 1, this.size, this.statusIndex, this.search).subscribe({
      next: (res: RoleListResponse) => {
        this.roles = res.data ?? [];
        this.totalRecords = res.totalElements ?? 0;
        this.totalPages = Math.max(1, Math.ceil(this.totalRecords / this.size));

        // current page no longer exists (e.g. after delete): go to the last one
        if (this.currentPage > this.totalPages) {
          this.currentPage = this.totalPages;
          this.getRoles();
          return;
        }
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load roles', err);
        this.roles = [];
        this.totalRecords = 0;
        this.totalPages = 1;
        this.isLoading = false;
      },
    });
  }

  // ================= SEARCH / FILTER =================

  onSearch(): void {
    this.search = this.searchQuery.trim();
    this.statusIndex = this.selectedStatus === '' ? 0 : Number(this.selectedStatus);
    this.currentPage = 1;
    this.saveFilterState();
    this.getRoles();
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.search = '';
    this.selectedStatus = '';
    this.statusIndex = 0;
    this.currentPage = 1;
    this.saveFilterState();
    this.getRoles();
  }

  togglePanel(): void {
    this.isPanelVisible = !this.isPanelVisible;
  }

  // ================= PAGINATION =================

  goToPage(pageNumber: number): void {
    if (pageNumber < 1 || pageNumber > this.totalPages || pageNumber === this.currentPage) return;
    this.currentPage = pageNumber;
    this.saveFilterState();
    this.getRoles();
  }

  goToFirstPage(): void {
    this.goToPage(1);
  }
  goToPreviousPage(): void {
    this.goToPage(this.currentPage - 1);
  }
  goToNextPage(): void {
    this.goToPage(this.currentPage + 1);
  }
  goToLastPage(): void {
    this.goToPage(this.totalPages);
  }

  pages(): number[] {
    const pages: number[] = [];
    if (this.totalPages <= 0) return pages;

    let start = Math.max(1, this.currentPage - 2);
    const end = Math.min(this.totalPages, start + 4);
    start = Math.max(1, end - 4);

    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  get recordSummary(): string {
    if (this.totalRecords === 0) return 'Page 0 of 0, (0 - 0 of 0 records)';

    const start = (this.currentPage - 1) * this.size + 1;
    const end = Math.min(this.currentPage * this.size, this.totalRecords);
    return `Page ${this.currentPage} of ${this.totalPages}, (${start} - ${end} of ${this.totalRecords} records)`;
  }

  // ================= NAVIGATION =================

  addRoles(): void {
    this.router.navigate(['/add-role']);
  }

  viewRole(roleId: number): void {
    this.openRole('/view-role', roleId);
  }

  editRole(roleId: number): void {
    this.openRole('/edit-role', roleId);
  }

  private openRole(path: string, roleId: number): void {
    const state = this.getCurrentFilterState();
    this.saveFilterState();
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.setItem('userManagementReturnFromDetail', 'Y');
    }
    this.router.navigate([path, roleId], { state });
  }

  // ================= DELETE =================

  onDeleteRole(roleId: number): void {
    if (!roleId) return;

    Swal.fire({
      title: 'Are you sure?',
      text: 'You want to delete this role?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete it!',
      cancelButtonText: 'Cancel',
      customClass: { popup: 'small-confirm-popup' },
      reverseButtons: true,
    }).then((result) => {
      if (!result.isConfirmed) return;

      this.dataprovider.deleteRole(roleId, this.userId).subscribe({
        next: (response: any) => {
          if (response?.success) {
            Swal.fire({
              icon: 'success',
              title: 'Deleted!',
              text: response.data || 'Role deleted successfully.',
              timer: 1500,
              showConfirmButton: false,
            });
            this.getRoles();
          } else {
            Swal.fire({ icon: 'error', title: 'Delete Failed', text: response?.message || 'Unable to delete role.' });
          }
        },
        error: (error) => {
          Swal.fire({ icon: 'error', title: 'Error', text: error?.error?.message || 'Something went wrong while deleting the role.' });
        },
      });
    });
  }

  // ================= STATUS =================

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

  getStatusClass(status: number): string {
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

  // ================= FILTER STATE =================

  private getCurrentFilterState(): RoleFilterState {
    return {
      currentPage: this.currentPage,
      statusIndex: this.statusIndex,
      searchText: this.search,
      size: this.size,
    };
  }

  private saveFilterState(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    sessionStorage.setItem(this.filterKey, JSON.stringify(this.getCurrentFilterState()));
  }

  private restoreFilterState(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const stored = sessionStorage.getItem(this.filterKey);
    if (!stored) return;

    try {
      const s: Partial<RoleFilterState> = JSON.parse(stored);

      const page = Number(s.currentPage);
      this.currentPage = Number.isFinite(page) && page >= 1 ? page : 1;

      const status = Number(s.statusIndex);
      this.statusIndex = Number.isFinite(status) ? status : 0;
      this.selectedStatus = this.statusIndex > 0 ? String(this.statusIndex) : '';

      this.search = s.searchText ?? '';
      this.searchQuery = this.search;

      const size = Number(s.size);
      if (Number.isFinite(size) && size > 0) this.size = size;
    } catch (error) {
      console.error('Error restoring filter state:', error);
      sessionStorage.removeItem(this.filterKey);
    }
  }
}
