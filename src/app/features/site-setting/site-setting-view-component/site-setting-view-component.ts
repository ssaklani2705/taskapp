import { Component, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ActivatedRoute, Router } from "@angular/router";
import { MatCardModule } from "@angular/material/card";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatDividerModule } from "@angular/material/divider";
import { forkJoin } from "rxjs";

import { DataProviderService } from "../../../service/data-provider.service";
import { SESSION_KEYS } from "../../../service/session-storage.keys";

@Component({
  selector: "app-site-setting-view-component",
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
  ],
  templateUrl: "./site-setting-view-component.html",
  styleUrl: "./site-setting-view-component.scss",
})
export class SiteSettingViewComponent implements OnInit {
  siteSettingId = 0;
  siteSetting: {
    name: string;
    sequence: number | null;
    status: number | null;
    isAdmin: boolean;
  } = { name: "", sequence: null, status: null, isAdmin: false };

  // filter state, passed back to the index page
  currentPage = 1;
  searchText = "";
  statusIndex = 0;
  size = 10;

  permissions: { [moduleName: string]: any } = {};
  permissionGroups: { name: string; modules: string[] }[] = [];
  transactionhistory: any[] = [];
  private groupNames: { [type: number]: string } = {
    1: "Masters",
    2: "Activity",
    3: "Reports",
  };
  get hasTransactionHistory(): boolean {
    return (
      Array.isArray(this.transactionhistory) &&
      this.transactionhistory.length > 0
    );
  }
  constructor(
    private route: ActivatedRoute,
    private dataprovider: DataProviderService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.siteSettingId = Number(
      this.route.snapshot.paramMap.get("siteSettingId"),
    );
    if (!this.siteSettingId) {
      this.backToIndexPage();
      return;
    }

    this.readFilterState();
    this.getSiteSettingDetails();
  }

  // ================= LOAD =================

  private getSiteSettingDetails(): void {
    // forkJoin({
    //   modules: this.dataprovider.getSiteSettingManagementDetailsById(0), // names + types
    //   // siteSetting: this.dataprovider.getSiteSettingById(this.siteSettingId), // saved Y/N values
    // }).subscribe({
    //   next: ({ modules, siteSetting }) => {
    //     const data = siteSetting?.data;
    //     if (!data) {
    //       this.backToIndexPage();
    //       return;
    //     }
    //     this.siteSetting = {
    //       name: data.name || "NA",
    //       sequence: data.sequence || "-",
    //       status: data.status,
    //       isAdmin: data.admin === "Y",
    //     };
    //     this.transactionhistory = data.transactionHistory ?? [];
    //     const saved = new Map<number, any>(
    //       (data.module ?? []).map((m: any) => [Number(m.moduleId), m]),
    //     );
    //     // only modules that have a saved permission row
    //     const rows = (modules?.module ?? [])
    //       .filter((m: any) => saved.has(Number(m.moduleId)))
    //       .map((m: any) => ({
    //         ...m,
    //         ...saved.get(Number(m.moduleId)),
    //         name: m.name,
    //         type: m.type,
    //       }));
    //     this.buildPermissions(rows);
    //   },
    //   error: (err) => {
    //     console.error("Failed to fetch site setting details:", err);
    //     this.backToIndexPage();
    //   },
    // });
  }

  private buildPermissions(rows: any[]): void {
    this.permissions = {};
    const groups: { [type: number]: string[] } = {};

    rows.forEach((m) => {
      const name = String(m.name || "").trim();
      if (!name) return;

      this.permissions[name] = {
        addPer: m.addPer === "Y",
        editPer: m.editPer === "Y",
        deletePer: m.deletePer === "Y",
        approvePer: m.approvePer === "Y",
        adminApprovePer: m.adminApprovePer === "Y",
        viewPer: m.viewPer === "Y",
        exportExcel: m.exportExcel === "Y",
      };

      (groups[Number(m.type)] ??= []).push(name);
    });

    this.permissionGroups = Object.keys(groups)
      .map(Number)
      .sort((a, b) => a - b)
      .map((type) => ({
        name: this.groupNames[type] ?? "Other",
        modules: groups[type],
      }));
  }

  // ================= STATUS =================

  getStatusText(status: number | null): string {
    switch (Number(status)) {
      case 1:
        return "Active";
      case 2:
        return "Inactive";
      case 3:
        return "Deleted";
      default:
        return "Unknown";
    }
  }

  getStatusClass(status: number | null): string {
    switch (Number(status)) {
      case 1:
        return "status-active";
      case 2:
        return "status-inactive";
      case 3:
        return "status-deleted";
      default:
        return "";
    }
  }

  // ================= NAVIGATION =================

  private readFilterState(): void {
    let stateData: any = this.router.getCurrentNavigation()?.extras?.state;

    if (!stateData) {
      const saved = sessionStorage.getItem(SESSION_KEYS.SITE_SETTING_FILTER);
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
      this.searchText = stateData.searchText ?? "";
      this.size = stateData.size ?? 10;
    }
  }

  backToIndexPage(): void {
    const state = {
      currentPage: this.currentPage,
      statusIndex: this.statusIndex,
      searchText: this.searchText,
      size: this.size,
    };

    sessionStorage.setItem(
      SESSION_KEYS.SITE_SETTING_FILTER,
      JSON.stringify(state),
    );
    this.router.navigate(["/site-setting-index"], { state });
  }
}
