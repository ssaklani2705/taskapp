import { Component, HostListener, Inject, OnInit, PLATFORM_ID, ViewEncapsulation } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import Swal from 'sweetalert2';
import { DataProviderService, ServiceWithCategories, SiteSettingSelection } from '../../../service/data-provider.service';
interface Client {
  clientId: number;
  name: string;
  code?: string;
  clientCode?: string;
}
@Component({
  selector: 'app-site-setting-add-component',
  imports: [CommonModule, FormsModule, MatCheckboxModule, MatIconModule],
  templateUrl: './site-setting-add-component.html',
  styleUrl: './site-setting-add-component.scss',
  encapsulation: ViewEncapsulation.Emulated,
})
export class SiteSettingAddComponent implements OnInit {
  selExecIds: number[] = []; // applied
  execDraft: number[] = [];
  serviceId: any = 0;
  readonly siteSettingId = 1;
  isEditMode = true;
  isSubmitting = false;

  services: ServiceWithCategories[] = [];
  selected: { [serviceId: number]: number[] } = {};
  clients: Client[] = [];
  filteredClients: Client[] = [];
  clientSearchText = '';
  showClientDropdown = false;
  selectedClientId = 0;
  readonly accessOptions = [
    { id: 1, label: 'Chairman' },
    { id: 2, label: 'Secretary' },
    { id: 3, label: 'Treasurer' },
  ];
  selectedAccess: number[] = [];

  constructor(
    private dataProvider: DataProviderService,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const raw = sessionStorage.getItem('serviceId');
    this.serviceId = raw && raw !== 'null' && raw !== 'undefined' ? Number(raw) : 0;
    this.loadClients();
  }
  private loadClients(): void {
    this.dataProvider.findByActiveClient().subscribe({
      next: (response: any) => {
        this.clients = response || [];
        this.filteredClients = [];
      },
      error: (err) => {
        console.error('Failed to load clients', err);
        this.clients = [];
        this.filteredClients = [];
      },
    });
  }

  filterClients(): void {
    const search = this.clientSearchText.toLowerCase().trim();

    // text erased by hand: clear the selected client and its form too
    if (!search && this.selectedClientId) {
      this.clearClientSearch();
      return;
    }

    if (search.length < 3) {
      this.showClientDropdown = false;
      this.filteredClients = [];
      return;
    }

    this.filteredClients = this.clients.filter((c) =>
      [c.name, c.code, c.clientCode].some((value) =>
        String(value ?? '')
          .toLowerCase()
          .includes(search),
      ),
    );
    this.showClientDropdown = true;
  }

  selectClient(client: Client): void {
    this.clientSearchText = client.name;
    this.selectedClientId = Number(client.clientId);
    this.showClientDropdown = false;
    this.onClientChanged();
  }

  clearClientSearch(): void {
    this.clientSearchText = '';
    this.selectedClientId = 0;
    this.filteredClients = [];
    this.showClientDropdown = false;
    this.services = [];
    this.selected = {};
    this.selectedAccess = [];
  }

  // new client: clear the old ticks, then load this client's services, categories and saved values
  private onClientChanged(): void {
    this.services = [];
    this.selected = {};
    this.selectedAccess = [];
    this.loadServices();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.client-dropdown-container')) {
      this.showClientDropdown = false;
    }
  }

  // ================= LOAD =================

  private loadServices(): void {
    const clientId = this.selectedClientId;

    this.dataProvider.getServiceCategoryList(clientId).subscribe({
      next: (res) => {
        // ignore a late response if another client was picked meanwhile
        if (clientId !== this.selectedClientId) {
          return;
        }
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
    const clientId = this.selectedClientId;

    this.dataProvider.getSiteSettingSelections(clientId).subscribe({
      next: (res: any) => {
        if (clientId !== this.selectedClientId) {
          return;
        }

        // saved categories -> tick them
        const next: { [serviceId: number]: number[] } = {};
        (res.data?.services ?? []).forEach((s: any) => {
          next[s.serviceId] = s.categories.map((c: any) => c.taskcategoryId);
        });
        this.selected = next;

        // "1,2,3" -> [1, 2, 3] -> tick Chairman, Security, Team
        this.selectedAccess = String(res.data?.accessTypes ?? '')
          .split(',')
          .map((x) => Number(x.trim()))
          .filter((x) => x > 0);
      },
      error: (err) => {
        console.error('Failed to load selections', err);
        this.selected = {};
        this.selectedAccess = [];
      },
    });
  }

  // ================= ACCESS CHECKBOXES =================

  isAccessSelected(id: number): boolean {
    return this.selectedAccess.includes(id);
  }

  toggleAccess(id: number, checked: boolean): void {
    this.selectedAccess = checked ? (this.selectedAccess.includes(id) ? this.selectedAccess : [...this.selectedAccess, id]) : this.selectedAccess.filter((x) => x !== id);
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
    if (!this.selectedClientId) {
      Swal.fire({
        icon: 'warning',
        title: 'Select client',
        text: 'Select a client first.',
      });
      return;
    }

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

    // Chairman = 1, Security = 2, Team = 3, sent as "1,2,3"
    const accessTypes = [...this.selectedAccess].sort((a, b) => a - b).join(',');
    if (accessTypes.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Select Email Send To',
        text: 'Select at least one Email Send To.',
      });
      return;
    }
    this.isSubmitting = true;
    this.dataProvider
      .saveSiteSetting({
        siteSettingId: this.siteSettingId,
        clientId: this.selectedClientId,
        accessTypes,
        selections,
      })
      .subscribe({
        next: (res) => {
          this.isSubmitting = false;
          Swal.fire({
            icon: 'success',
            title: 'Success',
            text: res?.message || 'Mail to Society Office Bearers saved successfully.',
            timer: 1500,
            showConfirmButton: false,
          });
        },
        error: (err) => {
          this.isSubmitting = false;
          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: err?.error?.message || 'Unable to save Mail to Society Office Bearers.',
          });
        },
      });
  }

  // ================= RESET =================

  onReset(): void {
    if (!this.selectedClientId) {
      return;
    }
    this.loadSelections(); // back to the last saved state for this client
  }
}
