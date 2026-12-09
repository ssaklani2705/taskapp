import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, Inject, PLATFORM_ID } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatListModule } from '@angular/material/list';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, Router } from '@angular/router';
import { DataProviderService } from '../../../service/data-provider.service';
import { Common } from '../../../classes/common';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-view-client',
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule, MatTableModule, MatSortModule, MatListModule],
  templateUrl: './view-client.html',
  styleUrl: './view-client.scss',
})
export class ViewClient {
  clientId!: number;
  userId!: number;

  client: any = {};

  transactionHistory: any[] = [];
  common = new Common();

  // Team user lists
  crmTlUsers: any[] = [];
  crmExecutiveUsers: any[] = [];
  accountsTlUsers: any[] = [];
  accountsExecutiveUsers: any[] = [];

  currentPage = 1;
  searchText = '';
  statusIndex = 0;
  page = 0;
  size = 5;

  stateId = 0;
  managerId = 0;
  planId = 0;

  gstFlag: number | null = null;
  taxFlag: number | null = null;

  fromDate: Date | null = null;
  toDate: Date | null = null;

  showChangeOutstandingModal = false;
  newOutstanding: number | null = null;
  isChangingOutstanding = false;
  outstandingValidationError = false;

  // Permissions
  addPer = 'N';
  editPer = 'N';
  deletePer = 'N';
  viewPer = 'N';
  exportExcel = 'N';
  moduleName = '';

  // Change Team Assignment
  showChangeTeamModal = false;
  isChangingTeam = false;
  teamValidationError = false;

  selectedTeamType: 'crmTl' | 'crmExecutive' | 'accTl' | 'accExecutive' | null = null;
  selectedTeamLabel = '';
  selectedTeamUserId: number | null = null;
  selectedTeamUsers: any[] = [];

  currentTeamUserName = '';

  constructor(
    private route: ActivatedRoute,
    private dataprovider: DataProviderService,
    private router: Router,
    @Inject(PLATFORM_ID)
    private platformId: Object,
  ) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      const storedUserId = sessionStorage.getItem('userId');

      if (storedUserId) {
        this.userId = Number(storedUserId);
      }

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

    this.clientId = +this.route.snapshot.paramMap.get('clientId')!;

    this.loadTeamUsers();
    this.getClientDetails();
  }

  // loadTeamUsers(): void {
  //   this.dataprovider.getCrmTlUsers().subscribe({
  //     next: (response: any) => {
  //       this.crmTlUsers = this.extractUsers(response);
  //     },
  //     error: (error) => {
  //       console.error('Error loading CRM TL users:', error);
  //       this.crmTlUsers = [];
  //     },
  //   });

  //   this.dataprovider.getCrmExecutiveUsers().subscribe({
  //     next: (response: any) => {
  //       this.crmExecutiveUsers = this.extractUsers(response);
  //     },
  //     error: (error) => {
  //       console.error('Error loading CRM Executive users:', error);
  //       this.crmExecutiveUsers = [];
  //     },
  //   });

  //   this.dataprovider.getAccountsTlUsers().subscribe({
  //     next: (response: any) => {
  //       this.accountsTlUsers = this.extractUsers(response);
  //     },
  //     error: (error) => {
  //       console.error('Error loading Accounts TL users:', error);
  //       this.accountsTlUsers = [];
  //     },
  //   });

  //   this.dataprovider.getAccountsExecutiveUsers().subscribe({
  //     next: (response: any) => {
  //       this.accountsExecutiveUsers = this.extractUsers(response);
  //     },
  //     error: (error) => {
  //       console.error('Error loading Accounts Executive users:', error);
  //       this.accountsExecutiveUsers = [];
  //     },
  //   });
  // }

  // Load TL users first. Executive users are loaded after client details.
  loadTeamUsers(): void {
    this.dataprovider.getCrmTlUsers().subscribe({
      next: (response: any) => {
        this.crmTlUsers = this.sortUsers(this.extractUsers(response));
      },
      error: (error) => {
        console.error('Error loading CRM TL users:', error);
        this.crmTlUsers = [];
      },
    });

    this.dataprovider.getAccountsTlUsers().subscribe({
      next: (response: any) => {
        this.accountsTlUsers = this.sortUsers(this.extractUsers(response));
      },
      error: (error) => {
        console.error('Error loading Accounts TL users:', error);
        this.accountsTlUsers = [];
      },
    });
  }

  private extractUsers(response: any): any[] {
    const users = response?.data ?? response ?? [];
    return Array.isArray(users) ? users : [];
  }

  private sortUsers(users: any[]): any[] {
    return [...users].sort((a, b) => (a.firstName ?? '').localeCompare(b.firstName ?? '', undefined, { sensitivity: 'base' }));
  }

  loadCrmExecutiveUsers(crmTlId: number): void {
    this.crmExecutiveUsers = [];

    if (!crmTlId) {
      return;
    }

    this.dataprovider.getCrmExecutiveUsers(crmTlId).subscribe({
      next: (response: any) => {
        this.crmExecutiveUsers = this.sortUsers(this.extractUsers(response));
      },
      error: (error) => {
        console.error('Error loading CRM Executive users:', error);
        this.crmExecutiveUsers = [];
      },
    });
  }

  loadAccountsExecutiveUsers(accountsTlId: number): void {
    this.accountsExecutiveUsers = [];

    if (!accountsTlId) {
      return;
    }

    this.dataprovider.getAccountsExecutiveUsers(accountsTlId).subscribe({
      next: (response: any) => {
        this.accountsExecutiveUsers = this.sortUsers(this.extractUsers(response));
      },
      error: (error) => {
        console.error('Error loading Accounts Executive users:', error);
        this.accountsExecutiveUsers = [];
      },
    });
  }

  // private extractUsers(response: any): any[] {
  //   const users = response?.data ?? response ?? [];
  //   return Array.isArray(users) ? users : [];
  // }

  private getTeamUserName(userId: number | string | null | undefined, users: any[]): string {
    if (userId === null || userId === undefined || userId === '') {
      return '-';
    }

    const user = users.find((item: any) => Number(item.userId ?? item.id) === Number(userId));

    if (!user) {
      return '-';
    }

    const firstName = user.firstName ?? '';
    const lastName = user.lastName ?? '';
    const fullName = `${firstName} ${lastName}`.trim();

    return fullName || user.name || user.username || '-';
  }

  get crmTlName(): string {
    return this.getTeamUserName(this.client?.crmTl, this.crmTlUsers);
  }

  get crmExecutiveName(): string {
    return this.getTeamUserName(this.client?.crmExecutive, this.crmExecutiveUsers);
  }

  get accountsTlName(): string {
    return this.getTeamUserName(this.client?.accTl, this.accountsTlUsers);
  }

  get accountsExecutiveName(): string {
    return this.getTeamUserName(this.client?.accExecutive, this.accountsExecutiveUsers);
  }

  // getClientDetails(): void {
  //   this.dataprovider.getClientDetailsByClientId(this.clientId).subscribe({
  //     next: (response: any) => {
  //       console.log('Client Details:', response);

  //       this.client = response || {};

  //       this.transactionHistory = Array.isArray(response?.transactionHistory) ? response.transactionHistory : [];
  //     },

  //     error: (error) => {
  //       console.error('Error fetching client details:', error);

  //       this.client = {};
  //       this.transactionHistory = [];
  //     },
  //   });
  // }

  getClientDetails(): void {
    this.dataprovider.getClientDetailsByClientId(this.clientId).subscribe({
      next: (response: any) => {
        console.log('Client Details:', response);

        this.client = response || {};

        this.transactionHistory = Array.isArray(response?.transactionHistory) ? response.transactionHistory : [];

        // Load executives based on the assigned TLs
        if (this.client.crmTl) {
          this.loadCrmExecutiveUsers(Number(this.client.crmTl));
        } else {
          this.crmExecutiveUsers = [];
        }

        if (this.client.accTl) {
          this.loadAccountsExecutiveUsers(Number(this.client.accTl));
        } else {
          this.accountsExecutiveUsers = [];
        }
      },

      error: (error) => {
        console.error('Error fetching client details:', error);

        this.client = {};
        this.transactionHistory = [];
        this.crmExecutiveUsers = [];
        this.accountsExecutiveUsers = [];
      },
    });
  }

  openChangeOutstandingModal(): void {
    this.newOutstanding = this.client?.outstanding !== null && this.client?.outstanding !== undefined ? Number(this.client.outstanding) : 0;

    this.outstandingValidationError = false;
    this.showChangeOutstandingModal = true;
  }

  closeChangeOutstandingModal(): void {
    if (this.isChangingOutstanding) {
      return;
    }

    this.showChangeOutstandingModal = false;
    this.outstandingValidationError = false;
    this.newOutstanding = null;
  }

  updateOutstanding(): void {
    this.outstandingValidationError = false;

    if (this.newOutstanding === null || this.newOutstanding === undefined || Number.isNaN(Number(this.newOutstanding)) || Number(this.newOutstanding) < 0) {
      this.outstandingValidationError = true;
      return;
    }

    if (!this.client?.clientId) {
      return;
    }

    this.isChangingOutstanding = true;

    const outstanding = Number(this.newOutstanding);
    const userId = Number(this.userId);

    console.log('Updating outstanding:', {
      clientId: this.client.clientId,
      outstanding,
      userId,
    });

    this.dataprovider.updateClientOutstanding(this.client.clientId, outstanding, userId).subscribe({
      next: (response: any) => {
        console.log('Update Outstanding Response:', response);

        this.isChangingOutstanding = false;

        if (response?.success === true) {
          this.client.outstanding = outstanding;

          Swal.fire({
            icon: 'success',
            title: 'Updated',
            text: response.message || 'Outstanding updated successfully.',
            timer: 1500,
            showConfirmButton: false,
          }).then(() => {
            this.closeChangeOutstandingModal();
            this.getClientDetails();
          });
        } else {
          Swal.fire({
            icon: 'error',
            title: 'Unable to Update',
            text: response?.message || 'Failed to update outstanding.',
            confirmButtonText: 'OK',
          });
        }
      },

      error: (error) => {
        console.error('Error updating outstanding:', error);

        this.isChangingOutstanding = false;

        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: error?.error?.message || error?.error || 'Something went wrong while updating outstanding.',
          confirmButtonText: 'OK',
        });
      },
    });
  }

  get hasTransactionHistory(): boolean {
    return Array.isArray(this.transactionHistory) && this.transactionHistory.length > 0;
  }

  backToIndexPage(): void {
    this.router.navigate(['/client-index']);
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

  getStatusClass(status: number | string): string {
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

  getStatusLabel(status: number | string): string {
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

  openChangeTeamModal(type: 'crmTl' | 'crmExecutive' | 'accTl' | 'accExecutive'): void {
    this.selectedTeamType = type;
    this.teamValidationError = false;

    switch (type) {
      case 'crmTl':
        this.selectedTeamLabel = 'CRM - TL';
        this.selectedTeamUsers = this.crmTlUsers;
        this.selectedTeamUserId = null;
        this.currentTeamUserName = this.crmTlName;
        break;

      case 'crmExecutive':
        this.selectedTeamLabel = 'CRM - Executive';
        this.selectedTeamUsers = this.crmExecutiveUsers;
        this.selectedTeamUserId = null;
        this.currentTeamUserName = this.crmExecutiveName;
        break;

      case 'accTl':
        this.selectedTeamLabel = 'Accounts - TL';
        this.selectedTeamUsers = this.accountsTlUsers;
        this.selectedTeamUserId = null;
        this.currentTeamUserName = this.accountsTlName;
        break;

      case 'accExecutive':
        this.selectedTeamLabel = 'Accounts - Executive';
        this.selectedTeamUsers = this.accountsExecutiveUsers;
        this.selectedTeamUserId = null;
        this.currentTeamUserName = this.accountsExecutiveName;
        break;
    }

    this.showChangeTeamModal = true;
  }

  getTeamUserId(user: any): number {
    return Number(user.userId ?? user.id);
  }

  getTeamUserLabel(user: any): string {
    const firstName = user.firstName ?? '';
    const lastName = user.lastName ?? '';

    return `${firstName} ${lastName}`.trim() || user.name || user.username || '-';
  }

  closeChangeTeamModal(): void {
    if (this.isChangingTeam) {
      return;
    }

    this.showChangeTeamModal = false;
    this.teamValidationError = false;
    this.selectedTeamType = null;
    this.selectedTeamUserId = null;
    this.selectedTeamUsers = [];
    this.selectedTeamLabel = '';
    this.currentTeamUserName = '';
  }

  updateTeamAssignment(): void {
    this.teamValidationError = false;

    if (this.selectedTeamUserId === null || this.selectedTeamUserId === undefined || !this.selectedTeamType) {
      this.teamValidationError = true;
      return;
    }

    if (!this.client?.clientId) {
      return;
    }

    const clientId = Number(this.client.clientId);
    const assignedUserId = Number(this.selectedTeamUserId);
    const userId = Number(this.userId);
    const teamType = this.selectedTeamType;

    // Avoid unnecessary API calls
    if (Number(this.client[teamType]) === assignedUserId) {
      Swal.fire({
        icon: 'info',
        title: 'No Changes',
        text: 'The selected user is already assigned.',
        confirmButtonText: 'OK',
      });
      return;
    }

    this.isChangingTeam = true;

    const request = {
      clientId: clientId,
      teamType: teamType,
      assignedUserId: assignedUserId,
      userId: userId,
    };

    console.log('Updating team assignment:', request);

    this.dataprovider.updateClientTeamAssignment(clientId, teamType, assignedUserId, userId).subscribe({
      next: (response: any) => {
        this.isChangingTeam = false;

        if (response?.success === true) {
          Swal.fire({
            icon: 'success',
            title: 'Updated',
            text: response.message || `${this.selectedTeamLabel} updated successfully.`,
            timer: 1500,
            showConfirmButton: false,
          }).then(() => {
            this.closeChangeTeamModal();
            this.getClientDetails();
          });
        } else {
          Swal.fire({
            icon: 'error',
            title: 'Unable to Update',
            text: response?.message || 'Failed to update team assignment.',
            confirmButtonText: 'OK',
          });
        }
      },

      error: (error) => {
        console.error('Error updating team assignment:', error);

        this.isChangingTeam = false;

        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: error?.error?.message || error?.error || 'Something went wrong while updating team assignment.',
          confirmButtonText: 'OK',
        });
      },
    });
  }

  getCurrentTeamUserId(): number | null {
    if (!this.client) {
      return null;
    }

    switch (this.selectedTeamType) {
      case 'crmTl':
        return this.client.crmTl;

      case 'crmExecutive':
        return this.client.crmExecutive;

      case 'accTl':
        return this.client.accTl;

      case 'accExecutive':
        return this.client.accExecutive;

      default:
        return null;
    }
  }
}
