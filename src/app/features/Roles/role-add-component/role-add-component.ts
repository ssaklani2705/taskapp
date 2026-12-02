import { Component, Inject, OnInit, PLATFORM_ID, ViewEncapsulation } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { DataProviderService } from '../../../service/data-provider.service';
import { SESSION_KEYS } from '../../../service/session-storage.keys';

@Component({
  selector: 'app-role-add-component',
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatCheckboxModule, MatIconModule],
  templateUrl: './role-add-component.html',
  styleUrl: './role-add-component.scss',
  encapsulation: ViewEncapsulation.Emulated,
})
export class RoleAddComponent implements OnInit {
  roleForm!: FormGroup;

  isEditMode = false;
  roleId = 0;
  createdBy = 1;
  isSubmitting = false;

  // filter state, passed back to the index page
  currentPage = 1;
  searchText = '';
  statusIndex = 0;
  size = 10;

  permissionActions: string[] = ['Add', 'Edit', 'Delete', 'Approve', 'Admin Approval', 'View Only', 'Export Excel'];

  permissionApiMap: { [key: string]: string } = {
    Add: 'addPer',
    Edit: 'editPer',
    Delete: 'deletePer',
    Approve: 'approvePer',
    'Admin Approval': 'adminApprovePer',
    'View Only': 'viewPer',
    'Export Excel': 'exportExcel',
  };

  dependentActions = ['Add', 'Edit', 'Delete', 'Approve', 'Admin Approval', 'Export Excel'];

  typeGroupMap: { [key: number]: string } = { 1: 'Masters', 2: 'Activity', 3: 'Reports' };

  groupedModules: { type: number; modules: any[] }[] = [];
  permissions: any = {};
  selectAllRows: any = {};
  originalPermissions: any = {};
  originalSelectAllRows: any = {};

  constructor(
    private fb: FormBuilder,
    private dataProvider: DataProviderService,
    private route: ActivatedRoute,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {
    this.createForm();
  }

  private createForm(): void {
    this.roleForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      sequence: ['', [Validators.required, Validators.pattern(/^[0-9]+$/), Validators.maxLength(100)]],
      status: [1],
      isAdmin: [false],
    });

    this.roleForm.get('isAdmin')?.valueChanges.subscribe((isAdmin: boolean) => {
      if (isAdmin) this.clearAllPermissions();
    });
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.createdBy = Number(sessionStorage.getItem('roleId')) || 1;
    }

    this.readFilterState();

    const id = this.route.snapshot.paramMap.get('roleId');
    if (id) {
      this.isEditMode = true;
      this.roleId = Number(id);
      this.loadRoleDetails();
    } else {
      this.loadPermissionModules();
    }
  }

  // ================= LOAD =================

  /** Add mode: only the module list, all boxes empty */
  private loadPermissionModules(): void {
    this.dataProvider.getRoleManagementDetailsById(0).subscribe({
      next: (res: any) => {
        if (res?.module) this.buildPermissionGroups(res.module);
      },
      error: (err) => console.error('Failed to load modules', err),
    });
  }

  /** Edit mode: module list + saved role, merged by moduleId */
  private loadRoleDetails(): void {
    forkJoin({
      modules: this.dataProvider.getRoleManagementDetailsById(0),
      role: this.dataProvider.getRoleById(this.roleId),
    }).subscribe({
      next: ({ modules, role }) => {
        const roleData = role?.data;
        //  alert(JSON.stringify(roleData));
        if (!roleData) {
          Swal.fire({ icon: 'error', title: 'Not found', text: 'Role details not found.' });
          this.backToIndexPage();
          return;
        }

        const saved = new Map<number, any>((roleData.module ?? []).map((m: any) => [Number(m.moduleId), m]));

        const merged = (modules?.module ?? []).map((m: any) => {
          const s = saved.get(Number(m.moduleId));
          return s
            ? {
                ...m,
                addPer: s.addPer,
                editPer: s.editPer,
                deletePer: s.deletePer,
                approvePer: s.approvePer,
                adminApprovePer: s.adminApprovePer,
                viewPer: s.viewPer,
                exportExcel: s.exportExcel,
              }
            : m;
        });

        // emitEvent:false so the isAdmin listener doesn't wipe permissions
        this.roleForm.patchValue(
          {
            name: roleData.name,
            sequence: roleData.sequence,
            status: roleData.status,
            isAdmin: roleData.admin === 'Y',
          },
          { emitEvent: false },
        );

        this.buildPermissionGroups(merged);
      },
      error: (err) => {
        console.error('Failed to load role', err);
        Swal.fire({ icon: 'error', title: 'Error', text: 'Failed to load role details.' });
        this.backToIndexPage();
      },
    });
  }

  // ================= PERMISSION GRID =================

  private buildPermissionGroups(modules: any[]): void {
    const sorted = [...modules].sort((a, b) => a.type - b.type);

    const grouped: { [key: number]: any[] } = {};
    sorted.forEach((m) => {
      (grouped[m.type] ??= []).push(m);
    });

    this.groupedModules = Object.keys(grouped).map((type) => ({
      type: Number(type),
      modules: grouped[Number(type)],
    }));

    this.permissions = {};
    this.selectAllRows = {};

    this.groupedModules.forEach((group) => {
      const groupName = this.typeGroupMap[group.type];
      this.selectAllRows[groupName] = {};
      this.permissionActions.forEach((a) => (this.selectAllRows[groupName][a] = false));

      group.modules.forEach((m) => {
        const key = m.name.trim();
        this.permissions[key] = {};
        this.permissionActions.forEach((a) => {
          this.permissions[key][a] = m[this.permissionApiMap[a]] === 'Y';
        });
      });
    });

    this.initializeSelectAllRows();

    this.originalPermissions = JSON.parse(JSON.stringify(this.permissions));
    this.originalSelectAllRows = JSON.parse(JSON.stringify(this.selectAllRows));
  }

  private initializeSelectAllRows(): void {
    this.groupedModules.forEach((group) => {
      const groupName = this.typeGroupMap[group.type];
      this.permissionActions.forEach((action) => {
        this.selectAllRows[groupName][action] = group.modules.length > 0 && group.modules.every((m) => this.permissions[m.name.trim()]?.[action] === true);
      });
    });
  }

  toggleGroupSelectAll(groupName: string, action: string): void {
    const group = this.groupedModules.find((g) => this.typeGroupMap[g.type] === groupName);
    if (!group) return;

    const newValue = this.selectAllRows[groupName][action];

    group.modules.forEach((m) => {
      const key = m.name.trim();
      if (!this.permissions[key]) return;

      this.permissions[key][action] = newValue;

      if (this.dependentActions.includes(action) && newValue) {
        this.permissions[key]['View Only'] = true;
      }

      if (this.dependentActions.includes(action) && !newValue) {
        const hasOther = this.dependentActions.some((a) => this.permissions[key][a]);
        if (!hasOther) this.permissions[key]['View Only'] = false;
      }
    });

    this.initializeSelectAllRows();
  }

  onPermissionChange(moduleName: string, action: string): void {
    const key = moduleName.trim();

    if (action === 'View Only' && this.permissions[key]['View Only']) {
      this.dependentActions.forEach((a) => (this.permissions[key][a] = false));
    }

    if (this.dependentActions.includes(action) && this.permissions[key][action]) {
      this.permissions[key]['View Only'] = true;
    }

    this.initializeSelectAllRows();
  }

  private clearAllPermissions(): void {
    Object.keys(this.permissions).forEach((key) => {
      this.permissionActions.forEach((a) => (this.permissions[key][a] = false));
    });
    Object.keys(this.selectAllRows).forEach((g) => {
      this.permissionActions.forEach((a) => (this.selectAllRows[g][a] = false));
    });
  }

  // ================= SUBMIT =================

  onSubmit(): void {
    if (this.roleForm.invalid) {
      this.roleForm.markAllAsTouched();
      return;
    }

    const f = this.roleForm.value;
    const isAdmin = !!f.isAdmin;

    const payload = {
      roleId: this.isEditMode ? this.roleId : 0,
      name: f.name.trim(),
      sequence: f.sequence,
      admin: isAdmin ? 'Y' : 'N',
      status: Number(f.status),
      createdBy: this.createdBy,
      module: isAdmin ? [] : this.buildModulePermissions(),
    };

    this.isSubmitting = true;
    this.dataProvider.saveRole(payload).subscribe({
      next: (res: any) => {
        this.isSubmitting = false;
        Swal.fire({
          icon: 'success',
          title: 'Success',
          text: res?.data || 'Role saved successfully.',
          timer: 1500,
          showConfirmButton: false,
        });
        this.backToIndexPage();
      },
      error: (err) => {
        this.isSubmitting = false;
        Swal.fire({ icon: 'error', title: 'Error', text: err?.error?.message || 'Unable to save role.' });
      },
    });
  }

  private buildModulePermissions(): any[] {
    return this.groupedModules.flatMap((group) =>
      group.modules.map((m) => {
        const p = this.permissions[m.name.trim()] || {};
        return {
          moduleId: m.moduleId,
          addPer: p['Add'] ? 'Y' : 'N',
          editPer: p['Edit'] ? 'Y' : 'N',
          deletePer: p['Delete'] ? 'Y' : 'N',
          approvePer: p['Approve'] ? 'Y' : 'N',
          adminApprovePer: p['Admin Approval'] ? 'Y' : 'N',
          viewPer: p['View Only'] ? 'Y' : 'N',
          exportExcel: p['Export Excel'] ? 'Y' : 'N',
        };
      }),
    );
  }

  // ================= RESET / BACK =================

  onReset(): void {
    if (this.isEditMode) {
      this.loadRoleDetails(); // reload saved values
      return;
    }

    this.roleForm.reset({ name: '', sequence: '', status: 1, isAdmin: false });
    this.permissions = JSON.parse(JSON.stringify(this.originalPermissions));
    this.selectAllRows = JSON.parse(JSON.stringify(this.originalSelectAllRows));
  }

  backToIndexPage(): void {
    this.router.navigate(['/role-index'], {
      state: {
        currentPage: this.currentPage,
        statusIndex: this.statusIndex,
        searchText: this.searchText,
        size: this.size,
      },
    });
  }

  private readFilterState(): void {
    let stateData: any = this.router.getCurrentNavigation()?.extras?.state;

    if (!stateData && isPlatformBrowser(this.platformId)) {
      const saved = sessionStorage.getItem(SESSION_KEYS.ROLE_MODULE_FILTER);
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

  onlyNumber(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cleaned = input.value.replace(/[^0-9]/g, '');

    if (input.value !== cleaned) {
      input.value = cleaned;
      this.roleForm.get('sequence')?.setValue(cleaned);
    }
  }
}
