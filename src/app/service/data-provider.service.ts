import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
// import { ApiResponse } from '../classes/ApiResponse';
import { ResponseApi } from '../classes/response-api.model';
import { Service } from '../features/service/add-service/add-service';
import { RoleResponse } from '../features/myteam/add-team/add-team';

export interface Feedback {
  clientId: number;
  remarks: string;
  userId: number;
  date: string; // formatted as 'dd-MM-yyyy HH:mm'
}

export interface UserActiveDTO {
  userId: number;
  firstName: string;
}

export interface ExecutiveRequest {
  clientId: number;
  serviceId: number;
}

export interface ExecutiveResponse {
  clientId: number;
  serviceId: number;
  executiveId: number | null;
  executiveName?: string | null;
}
export interface StateDTO {
  stateId: number;
  stateName: string;
  stateCode: number;
}

export interface CountryDTO {
  countryId: number;
  name: string;
  code1: number;
  code2: number;
}

interface ApiResponseQuotation<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface DepartmentDTO {
  departmentId: number;
  name?: string;
  sequence?: number;
  status?: number;
  userId?: number;
  regdate?: string;
  moddate?: string;
}

export interface DesignationDTO {
  desigmationId?: number;
  name?: string;
}

export interface TaskCategoryDTO {
  taskcategoryId: number;
  name: string;
}

// ---- Company Shift ----

export interface CompanyShift {
  shiftId?: number;
  shiftName: string;
  fromTime: string; // "HH:mm"
  toTime: string; // "HH:mm"
  status?: number;
  companyId: number;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
}

export interface Role {
  roleId: number;
  name: string;
  admin: string;
  status: number;
  sequence: number | null;
}

export interface RoleListResponse {
  data: Role[];
  totalElements: number;
}

export interface RoleFilterState {
  currentPage: number;
  statusIndex: number;
  searchText: string;
  size: number;
}

export interface SiteSetting {
  siteSettingId: number;
  name: string;
  sequence: number;
  status: number;
  // add any other fields your list API returns
}

export interface SiteSettingFilterState {
  currentPage: number;
  statusIndex: number;
  searchText: string;
  size: number;
}

export interface SiteSettingListResponse {
  data: SiteSetting[];
  totalElements: number;
  // keep any other fields that RoleListResponse has
}

export interface CategoryItem {
  taskcategoryId: number;
  name: string;
}

export interface ServiceWithCategories {
  serviceId: number;
  serviceName: string;
  categories: CategoryItem[];
}

export interface SiteSettingSelection {
  serviceId: number;
  categoryIds: string; // "16,17,18"
}

export interface SiteSettingRequest {
  siteSettingId: number; // 0 = add, otherwise update
  selections: SiteSettingSelection[];
  clientId: any;
  accessTypes: any;
}

@Injectable({
  providedIn: 'root',
})
export class DataProviderService {
  constructor(private http: HttpClient) {}

  checkClientAssignment(managerId: number): Observable<{ assigned: boolean; message: string }> {
    return this.http.get<{ assigned: boolean; message: string }>(`${environment.apiBaseUrl}admin/dashboard/client/check-assignment/${managerId}`);
  }

  // getUserManagementDetails(
  //   page: any,
  //   size: any,
  //   statusIndex: any,
  //   search: any,
  //   departmentId: number | null,
  //   designationId: number | null,
  //   selectedCategoryId: any,
  //   weeklyOff: any,
  //   companyId: any,
  //   shiftId: any,

  // ): Observable<any> {
  //   return this.http.get(
  //     `${environment.apiBaseUrl}admin/getUserManagementDetails` +
  //       `?page=${page}` +
  //       `&size=${size}` +
  //       `&statusIndex=${statusIndex}` +
  //       `&search=${encodeURIComponent(search || '')}` +
  //       `&departmentId=${departmentId ?? '0'}` +
  //       `&designationId=${designationId ?? '0'}` +
  //       `&weeklyOff=${weeklyOff ?? '0'}` +
  //       `&selectedCategoryId=${selectedCategoryId ?? '0'}` +
  //       `&companyId=${companyId ?? '0'}` +
  //       `&shiftId=${shiftId ?? '0'}`,
  //   );
  // }

  getUserManagementDetails(
    page: number,
    size: number,
    statusIndex: number,
    search: string,
    departmentId: number | null,
    designationId: number | null,
    weeklyOff: number | null,
    companyId: number | null,
    shiftId: number | null,
    roleId: number | null,
    serviceId: number | null,
    reportingPersonId: number | null,
  ): Observable<any> {
    const params = new HttpParams()
      .set('page', page)
      .set('size', size)
      .set('statusIndex', statusIndex)
      .set('search', search ?? '')
      .set('departmentId', departmentId ?? 0)
      .set('designationId', designationId ?? 0)
      .set('weeklyOff', weeklyOff ?? 0)
      .set('companyId', companyId ?? 0)
      .set('shiftId', shiftId ?? 0)
      .set('roleId', roleId ?? 0)
      .set('serviceId', serviceId ?? 0)
      .set('reportingPersonId', reportingPersonId ?? 0);

    return this.http.get<any>(`${environment.apiBaseUrl}admin/get-list`, {
      params,
    });
  }

  getAllReportingPersons() {
    return this.http.get<any[]>(`${environment.apiBaseUrl}admin/allReportingPersons`);
  }

  getAllReportingPersonsForIndex(serviceId: number | null = null): Observable<any[]> {
    const params = new HttpParams().set('serviceId', serviceId ?? 0);
    return this.http.get<any[]>(`${environment.apiBaseUrl}admin/allReportingPersonsforIndex`, { params });
  }

  getReportingPersonsforUser(designationId: number) {
    return this.http.get<any[]>(`${environment.apiBaseUrl}admin/reportingPersons`, {
      params: { designationId },
    });
  }

  getUserManagementDetailsById(id: any): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/getUserManagementDetails/${id}`);
  }

  saveUserManagementDetailsDetail(userRequest: any) {
    return this.http.post<ResponseApi>(`${environment.apiBaseUrl}admin/saveUserDetail`, userRequest, {
      headers: new HttpHeaders({
        'Content-Type': 'application/json',
      }),
    });
  }

  deleteUserManagement(id: number, createdBy: string): Observable<any> {
    const params = { userId: id, createdBy: createdBy };
    return this.http.post(`${environment.apiBaseUrl}admin/deleteUser`, null, {
      params,
    });
  }

  getActiveUsers(): Observable<UserActiveDTO[]> {
    return this.http.get<UserActiveDTO[]>(`${environment.apiBaseUrl}admin/active`);
  }

  getActiveStates(): Observable<StateDTO[]> {
    return this.http.get<StateDTO[]>(`${environment.apiBaseUrl}admin/state/active`);
  }

  getCity(): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/getCity`);
  }

  getActiveClient(): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/getActiveClient`);
  }

  //Reports mail
  getMailLogDetails(page: any, size: any, search: any): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}mailLog/getMailLogDetails?page=${page}&size=${size}&search=${search}`);
  }

  // data-provider.service.ts
  getMailLogHtml(mailLogId: number): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}mailLog/getMailLogHtml?mailLogId=${mailLogId}`);
  }

  getUserAccessDetails(page: any, size: any, search: any): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}useraccesslog/getUserAccessDetails?page=${page}&size=${size}&search=${search}`);
  }

  deleteUser(id: number, createdBy: string): Observable<any> {
    const params = { userId: id, createdBy: createdBy };
    return this.http.post(`${environment.apiBaseUrl}api/deleteUser`, null, {
      params,
    });
  }

  saveUserDetail(userRequest: any) {
    return this.http.post<ResponseApi>(`${environment.apiBaseUrl}api/saveUserDetail`, userRequest, {
      headers: new HttpHeaders({
        'Content-Type': 'application/json',
      }),
    });
  }

  getStats(fromDate?: string, toDate?: string): Observable<any> {
    let url = `${environment.apiBaseUrl}quotation/stats?`;

    if (fromDate) {
      url += `&startDate=${encodeURIComponent(fromDate)}`;
    }

    if (toDate) {
      url += `&endDate=${encodeURIComponent(toDate)}`;
    }

    return this.http.get(url);
  }

  getAllClient(search: string, userId: number, isAdmin: string): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/getAllClient?search=${search}&userId=${userId}&isAdmin=${isAdmin}`);
  }

  getDepartmentDetails(page: number, size: number, statusIndex: number, search: string): Observable<any> {
    const params = {
      page: page.toString(),
      size: size.toString(),
      statusIndex: statusIndex.toString(),
      search: search || '',
    };

    return this.http.get(`${environment.apiBaseUrl}admin/department/getDepartmentDetails`, {
      params,
    });
  }

  saveDepartment(department: any): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/department/saveDepartment`, department);
  }

  getDepartmentById(departmentId: any): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/department/${departmentId}`);
  }

  deleteDepartment(department: any): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/department/deleteDepartment`, department);
  }

  getDesigmationDetails(page: any, size: any, statusIndex: any, search: any): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/designation/getDesignationDetails?page=${page}&size=${size}&statusIndex=${statusIndex}&search=${search}`);
  }

  getDesigmationById(designationId: any): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/designation/${designationId}`);
  }

  saveDesigmation(desigmation: any): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/designation/saveDesignation`, desigmation);
  }

  deleteDesigmation(desigmation: any): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/designation/deleteDesignation`, desigmation);
  }

  getActiveDesigmations(): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/designation/active`);
  }

  getCategoriesByDepartmentId(departmentId: any): Observable<TaskCategoryDTO[]> {
    return this.http.get<TaskCategoryDTO[]>(`${environment.apiBaseUrl}admin/taskcategory/department/${departmentId}`);
  }

  getCategoriesByDepartmentIds(departmentIds: number[]): Observable<TaskCategoryDTO[]> {
    return this.http.get<TaskCategoryDTO[]>(`${environment.apiBaseUrl}admin/taskcategory/departments`, { params: { departmentIds: departmentIds.join(',') } });
  }

  //Task Category
  getTaskCategoryDetails(page: any, size: any, statusIndex: any, search: any, serviceId: any, userType: number = 0): Observable<any> {
    return this.http.get(
      `${environment.apiBaseUrl}admin/taskcategory/getTaskCategoryDetails` +
        `?page=${page}` +
        `&size=${size}` +
        `&statusIndex=${statusIndex}` +
        `&search=${encodeURIComponent(search || '')}` +
        // `&departmentId=${departmentId || 0}` +
        `&serviceId=${serviceId || 0}` +
        `&userType=${userType || 0}`,
    );
  }

  getTaskCategoryById(taskcategoryId: number): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/taskcategory/${taskcategoryId}`);
  }
  saveTaskCategory(taskCategory: any): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/taskcategory/saveTaskCategory`, taskCategory);
  }
  deleteTaskCategory(taskCategory: any): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/taskcategory/deleteTaskCategory`, taskCategory);
  }
  getActiveTaskCategories(): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/taskcategory/active`);
  }

  getActiveDepartments(): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/department/active`);
  }

  getClientDetails(
    page: any,
    size: any,
    status: any,
    stateId: any,
    gstFlag: any,
    taxFlag: any,
    planId: any,
    tlId: any,
    executiveId: any,
    fromDate: any,
    toDate: any,
    clientName: any,
    clientCode: any,
    contactName: any,
    contactEmail: any,
    search: any,
    sortColumn: string,
    sortDirection: string,
  ): Observable<any> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('status', status.toString())
      .set('stateId', stateId.toString())
      .set('planId', planId?.toString())
      .set('tlId', (tlId || 0).toString())
      .set('executiveId', (executiveId || 0).toString())
      .set('sortColumn', sortColumn)
      .set('sortDirection', sortDirection);
    if (clientName && clientName.trim() !== '') {
      params = params.set('clientName', clientName.trim());
    }
    if (clientCode && clientCode.trim() !== '') {
      params = params.set('clientCode', clientCode.trim());
    }
    if (contactName && contactName.trim() !== '') {
      params = params.set('contactName', contactName.trim());
    }
    if (contactEmail && contactEmail.trim() !== '') {
      params = params.set('contactEmail', contactEmail.trim());
    }
    if (search && search.trim() !== '') {
      params = params.set('search', search.trim());
    }

    if (gstFlag !== null && gstFlag !== undefined) {
      params = params.set('gstFlag', gstFlag.toString());
    }

    if (taxFlag !== null && taxFlag !== undefined) {
      params = params.set('taxFlag', taxFlag.toString());
    }

    if (fromDate && fromDate.trim() !== '') {
      params = params.set('fromDate', fromDate.trim());
    }

    if (toDate && toDate.trim() !== '') {
      params = params.set('toDate', toDate.trim());
    }
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getClientDetails`, { params });
  }

  saveClient(client: any): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/addOrUpdateClient`, client);
  }

  getClientByClientId(clientId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getClient/${clientId}`);
  }

  getStates(): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/state/getStates`);
  }

  getManagers(): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/active`);
  }

  getClientDetailsByClientId(clientId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/clientDetails/${clientId}`);
  }

  deleteClient(clientId: number, userId: number): Observable<any> {
    const params = new HttpParams().set('clientId', clientId.toString()).set('userId', userId.toString());

    return this.http.post(`${environment.apiBaseUrl}admin/deleteClient`, null, {
      params,
    });
  }

  uploadClientsExcel(file: File, userId: number): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('userId', userId.toString());
    return this.http.post<any>(`${environment.apiBaseUrl}admin/uploadClientsExcel`, formData);
  }

  saveState(state: any): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${environment.apiBaseUrl}admin/state/addOrUpdate`, state);
  }

  getStateList(page: any, size: any, statusIndex: any, search: any): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/state/getStateList?page=${page}&size=${size}&statusIndex=${statusIndex}&search=${search}`);
  }

  getStateById(stateId: number): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/state/getById/${stateId}`);
  }

  // Delete State
  deleteState(state: any): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/state/delete`, state);
  }

  savePlan(plan: any): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${environment.apiBaseUrl}admin/plan/add_or_Update`, plan);
  }

  getPlanList(page: any, size: any, statusIndex: any, search: any): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/plan/plan_list?page=${page}&size=${size}&statusIndex=${statusIndex}&search=${search}`);
  }

  getPlanById(planId: number): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/plan/get_by_Id/${planId}`);
  }

  // Delete State
  deletePlan(plan: any): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/plan/delete`, plan);
  }
  //sunil
  getTaskFilterData(isAdmin: string, userId: number, loginType: string, isHod: any): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/task/getTaskFilterData`, {
      params: {
        isAdmin: isAdmin.toString(),
        userId: userId.toString(),
        loginType: loginType.toString(),
        isHod: isHod.toString(),
      },
    });
  }

  getTaskFilterDataForIndex(isAdmin: string, userId: number, loginType: string, isHod: any, teamIds: number[] = [], loginLevel: number = 0): Observable<any> {
    let params = new HttpParams()
      .set('isAdmin', isAdmin || '')
      .set('userId', String(userId || 0))
      .set('loginType', loginType || '')
      .set('isHod', isHod || '')
      .set('loginLevel', String(loginLevel));

    if (teamIds.length > 0) {
      params = params.set('teamIds', teamIds.join(','));
    }

    return this.http.get<any>(`${environment.apiBaseUrl}admin/task/getTaskFilterDataForIndex`, { params });
  }

  // getTaskFilterDataForIndex(isAdmin: string, userId: number, loginType: string, isHod: any): Observable<any> {
  //   return this.http.get<any>(`${environment.apiBaseUrl}admin/task/getTaskFilterDataForIndex`, {
  //     params: {
  //       isAdmin: isAdmin.toString(),
  //       userId: userId.toString(),
  //       loginType: loginType.toString(),
  //       isHod: isHod.toString(),
  //       // clientId: clientId ?? ''
  //     },
  //   });
  // }

  changesClientIdgetTaskFilterData(isAdmin: string, userId: number, loginType: string, clientId: number, isHod: string, userType?: number | null): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/task/getTaskFilterDataOnChange`, {
      params: {
        isAdmin: isAdmin.toString(),
        userId: userId.toString(),
        loginType: loginType.toString(),
        clientId: clientId ?? '',
        isHod: isHod.toString(),
        ...(userType != null ? { userType: userType.toString() } : {}),
      },
    });
  }

  changesCategoryIdgetUserFilterData(
    isAdmin: string,
    userId: number,
    loginType: string,
    clientId: number,
    categoryId: number,
    systemFlag: number,
    startDate: string | null,
    endDate: string | null,
    userType?: number,
  ): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/task/changesCategoryIdgetUserFilterData`, {
      params: {
        isAdmin: isAdmin.toString(),
        userId: userId.toString(),
        loginType: loginType.toString(),
        clientId: clientId ?? '',
        categoryId: categoryId ?? '',
        systemFlag: (systemFlag ?? 0).toString(),
        startDate: startDate?.toString() || '',
        endDate: endDate?.toString() || '',
        userType: userType ?? '',
      },
    });
  }

  // getTaskDetails(
  //   page: number,
  //   size: number,
  //   statusIndex: number,
  //   search: string,
  //   clientId: number,
  //   taskCategoryId: number,
  //   assignedTo: number,
  //   priority: number,
  //   fromDate: string,
  //   toDate: string,
  //   isAdmin: string,
  //   userId: any,
  //   taskStatusIds: string[],
  //   loginType: string,
  //   dashboardFilter: string,
  //   isHod: any,
  //   taskId: number = 0,
  //   assignedToMe: number = 0,
  //   assignedByMe: number = 0,
  //   assignedToIds: number[] = [],
  //   teamIds: number[] = [],
  // ): Observable<any> {
  //   let params = new HttpParams()
  //     .set('page', page.toString())
  //     .set('size', size.toString())
  //     .set('statusIndex', statusIndex.toString())
  //     .set('search', search || '')
  //     .set('clientId', (clientId || 0).toString())
  //     .set('taskCategoryId', (taskCategoryId || 0).toString())
  //     .set('assignedTo', (assignedTo || 0).toString())
  //     .set('priority', (priority || 0).toString())
  //     .set('fromDate', fromDate || '')
  //     .set('toDate', toDate || '')
  //     .set('isAdmin', isAdmin || '')
  //     .set('userId', userId ? userId.toString() : '0')
  //     .set('loginType', loginType || '')
  //     .set('dashboardFilter', dashboardFilter || '')
  //     .set('isHod', isHod || '')
  //     .set('taskId', String(taskId))
  //     .set('assignedToMe', assignedToMe)
  //     .set('assignedByMe', assignedByMe);

  //   if (taskStatusIds && taskStatusIds.length > 0) {
  //     params = params.set('taskStatusIds', taskStatusIds.join(','));
  //   }

  //   if (assignedToIds && assignedToIds.length > 0) {
  //     params = params.set('assignedToIds', assignedToIds.join(','));
  //   }

  //   if (teamIds && teamIds.length > 0) {
  //     params = params.set('teamIds', teamIds.join(','));
  //   }

  //   return this.http.get<any>(`${environment.apiBaseUrl}admin/task/getTaskDetails`, { params });
  // }

  // data-provider.service.ts : replace the existing getTaskDetails()
  getTaskDetails(
    page: number,
    size: number,
    statusIndex: number,
    search: string,
    clientId: number,
    taskCategoryId: number,
    assignedTo: number,
    priority: number,
    fromDate: string,
    toDate: string,
    isAdmin: string,
    userId: any,
    taskStatusIds: string[],
    loginType: string,
    dashboardFilter: string,
    isHod: any,
    taskId: number = 0,
    assignedToMe: number = 0,
    assignedByMe: number = 0,
    assignedToIds: number[] = [],
    teamIds: number[] = [],
    loginLevel: number = 0,
  ): Observable<any> {
    let params = new HttpParams()

      .set('page', page.toString())
      .set('size', size.toString())
      .set('statusIndex', statusIndex.toString())
      .set('search', search || '')
      .set('clientId', (clientId || 0).toString())
      .set('taskCategoryId', (taskCategoryId || 0).toString())
      .set('assignedTo', (assignedTo || 0).toString())
      .set('priority', (priority || 0).toString())
      .set('fromDate', fromDate || '')
      .set('toDate', toDate || '')
      .set('isAdmin', isAdmin || '')
      .set('userId', userId ? userId.toString() : '0')
      .set('loginType', loginType || '')
      .set('dashboardFilter', dashboardFilter || '')
      .set('isHod', isHod || '')
      .set('taskId', String(taskId))
      .set('assignedToMe', assignedToMe)
      .set('assignedByMe', assignedByMe)
      .set('loginLevel', String(loginLevel));

    if (taskStatusIds && taskStatusIds.length > 0) {
      params = params.set('taskStatusIds', taskStatusIds.join(','));
    }

    if (assignedToIds && assignedToIds.length > 0) {
      params = params.set('assignedToIds', assignedToIds.join(','));
    }

    if (teamIds && teamIds.length > 0) {
      params = params.set('teamIds', teamIds.join(','));
    }

    return this.http.get<any>(`${environment.apiBaseUrl}admin/task/getTaskDetails`, { params });
  }

  saveTask(formData: FormData) {
    return this.http.post<any>(`${environment.apiBaseUrl}admin/task/saveTask`, formData);
  }

  getTaskById(taskId: number) {
    return this.http.get(`${environment.apiBaseUrl}admin/task/getTaskDetailsById?taskId=${taskId}`);
  }

  changeClientManager(clientId: number, managerId: number, userId: number) {
    return this.http.put<any>(`${environment.apiBaseUrl}admin/client/${clientId}/manager`, {
      managerId: managerId,
      userId: userId,
    });
  }

  deleteTask(task: any) {
    const params = {
      taskId: task.taskId,
      createdBy: task.createdBy,
    };

    return this.http.post<any>(`${environment.apiBaseUrl}admin/task/deleteTask`, null, { params });
  }

  getPlan(): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/plan/getPlan`);
  }

  addTaskNote(request: any): Observable<any> {
    return this.http.post<any>(`${environment.apiBaseUrl}admin/taskNote/add`, request);
  }

  getTaskNotes(taskId: number): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/taskNote/getByTaskId/${taskId}`);
  }

  updateTaskDetails(formData: FormData): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/task/update_task_status`, formData);
  }

  getRecurringClients(userId: number, isAdmin: string, loginType: string, isHod: any, recurringGst: any) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getRecurringClients`, {
      params: {
        userId: userId,
        isAdmin: isAdmin,
        loginType: loginType,
        isHod: isHod,
        recurringGst: recurringGst,
      },
    });
  }

  // getRecurringClientsForIndex(userId: number, isAdmin: string, loginType: string) {
  //   return this.http.get<any>(`${environment.apiBaseUrl}admin/getRecurringClientsForIndex`, {
  //     params: {
  //       userId: userId,
  //       isAdmin: isAdmin,
  //       loginType: loginType,
  //     },
  //   });
  // }

  addOrUpdateRecurring(data: any, userId: number) {
    return this.http.post<any>(`${environment.apiBaseUrl}admin/addOrUpdateRecurring`, data, {
      params: {
        userId: userId,
      },
    });
  }

  getRecurringById(recurringId: number, userId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getRecurringById/${recurringId}`, {
      params: {
        userId: userId,
      },
    });
  }

  getRecurringDetails(
    page: number,
    size: number,
    status: number = 0,
    search: string = '',
    clientId: number = 0,
    type: number = 0,
    taskCatId: number = 0,
    priority: number = 0,
    sortColumn: string = 'title',
    sortDirection: string = 'asc',
    userId: number,
    isAdmin: string,
    loginType: string,
    serviceId: number = 0,
  ) {
    const params: any = {
      page: page,
      size: size,
      status: status,
      clientId: clientId,
      type: type,
      taskCatId: taskCatId,
      priority: priority,
      sortColumn: sortColumn,
      sortDirection: sortDirection,
      userId: userId,
      isAdmin: isAdmin,
      loginType: loginType,
      serviceId: serviceId,
    };

    if (search && search.trim() !== '') {
      params.search = search.trim();
    }

    return this.http.get<any>(`${environment.apiBaseUrl}admin/getRecurringDetails`, { params });
  }

  deleteRecurring(recurringId: number, userId: number) {
    return this.http.post<any>(`${environment.apiBaseUrl}admin/deleteRecurring`, null, {
      params: {
        recurringId: recurringId,
        userId: userId,
      },
    });
  }

  getTaskCategories(serviceId: number | null = null) {
    const params: Record<string, number> = {};
    if (serviceId) {
      params['serviceId'] = serviceId;
    }
    return this.http.get<any>(`${environment.apiBaseUrl}admin/taskcategory/active`, { params });
  }

  // getActiveTaskCategoriesForRecurring(userId: any, isAdmin: any, loginType: any, isHod: any, clientId: any,recurringGst: any) {
  //   return this.http.get<any>(`${environment.apiBaseUrl}admin/taskcategory/recurring/active`, {
  //     params: {
  //       userId: userId,
  //       isAdmin: isAdmin,
  //       loginType: loginType,
  //       isHod: isHod,
  //       clientId: clientId,
  //       recurringGst: String(recurringGst),//New
  //     },
  //   });
  // }

  getActiveTaskCategoriesForRecurring(userId: any, isAdmin: any, loginType: any, isHod: any, clientId: any, recurringGst: boolean = false) {
    const params: any = {
      userId: userId,
      isAdmin: isAdmin || 'N',
      loginType: loginType || 'other',
      isHod: isHod || 'N',
      recurringGst: String(recurringGst),
    };
    if (clientId !== null && clientId !== undefined && Number(clientId) > 0) {
      params.clientId = clientId;
    }
    return this.http.get<any>(`${environment.apiBaseUrl}admin/taskcategory/recurring/active`, { params });
  }

  getActiveTaskCategoriesForGeneric(userId: any, isAdmin: any, loginType: any, isHod: any) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/taskcategory/generic/active`, {
      params: {
        userId: userId,
        isAdmin: isAdmin,
        loginType: loginType,
        isHod: isHod,
      },
    });
  }

  getActiveTaskCategoriesForRecurringForIndex(userId: any, isAdmin: any, loginType: any) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/taskcategory/recurringForindex/active`, {
      params: {
        userId: userId,
        isAdmin: isAdmin,
        loginType: loginType,
      },
    });
  }

  getRecurringDetailsById(recurringId: number, userId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/recurringDetails/${recurringId}`, {
      params: {
        userId: userId,
      },
    });
  }

  updateClientOutstanding(clientId: number, outstanding: number, userId: number) {
    return this.http.post<any>(
      `${environment.apiBaseUrl}admin/updateClientOutstanding`,
      {
        clientId: clientId,
        outstanding: outstanding,
        userId: userId,
      },
      {
        // params: {
        //   managerId: managerId,
        // },
      },
    );
  }
  //Employee Dashboard
  getDashboard(userId: number, isAdmin: any, selectedClientId: any, isHod: any): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/dashboard?userId=${userId}&isAdmin=${isAdmin}&selectedClientId=${selectedClientId}&isHod=${isHod}`);
  }

  //New
  getTasksByStatus(page: number, size: number, clientId: number, userId: number): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/getTasksByStatus`, {
      params: {
        page,
        size,
        clientId,
        userId,
      },
    });
  }

  countOfActiveTask(clientId: any, userId: any): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/countOfActiveTask`, {
      params: {
        clientId: clientId,
        userId: userId,
      },
    });
  }

  countOfCompletedTask(clientId: any, userId: any): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/countOfCompletedTask`, {
      params: {
        clientId: clientId,
        userId: userId,
      },
    });
  }

  countOfPendingTask(clientId: any, userId: any): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/countOfPendingTask`, {
      params: {
        clientId: clientId,
        userId: userId,
      },
    });
  }

  countOfAssignedTask(clientId: any, userId: any): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/countOfAssignedTask`, {
      params: {
        clientId: clientId,
        userId: userId,
      },
    });
  }

  countOfAssigneeClosureTask(clientId: any, userId: any): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/countOfAssigneeClosureTask`, {
      params: {
        clientId: clientId,
        userId: userId,
      },
    });
  }

  countOfReOpenTask(clientId: any, userId: any): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/countOfReOpenTask`, {
      params: {
        clientId: clientId,
        userId: userId,
      },
    });
  }

  countOfAssigneeReClosureTask(clientId: any, userId: any): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/countOfAssigneeReClosureTask`, {
      params: {
        clientId: clientId,
        userId: userId,
      },
    });
  }

  countOfUnAssigneeTask(clientId: any, userId: any): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/countOfUnAssigneeTask`, {
      params: {
        clientId: clientId,
        userId: userId,
      },
    });
  }

  getTaskClient(userId: number): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/getTaskClient`, {
      params: {
        userId,
      },
    });
  }

  // Dashboard Clients
  getDashboardClients(userId: any, isAdmin: string, loginType: string, selectedClientId: any): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/dashboard/dashboard-clients?userId=${userId}&isAdmin=${isAdmin}&loginType=${loginType}&selectedClientId=${selectedClientId}`);
  }

  updateTaskAssignedUser(taskId: any, assignedTo: any, userId: any, remarks: string, date: string | null, endDate: string | null, buddyId: number | null = null): Observable<any> {
    return this.http.put(`${environment.apiBaseUrl}admin/task/updateAssignedUser`, {
      taskId: taskId,
      assignedTo: assignedTo,
      userId: userId,
      remarks: remarks,
      date: date,
      endDate: endDate,
      buddyId: buddyId,
    });
  }

  // ============================================================
  // HOLIDAY
  // ============================================================

  uploadHolidayExcel(file: File, userId: number): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('userId', userId.toString());
    return this.http.post<any>(`${environment.apiBaseUrl}admin/holiday/uploadHolidayExcel`, formData);
  }

  deleteHoliday(holiday: any): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/holiday/deleteHoliday`, holiday);
  }

  saveHoliday(holiday: any): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}admin/holiday/saveHoliday`, holiday);
  }

  private formatDateForApi(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  getHolidayDetails(page: number, size: number, statusIndex: number, search: string, fromDate?: Date | null, toDate?: Date | null): Observable<any> {
    const params: { [key: string]: string } = {
      page: page.toString(),
      size: size.toString(),
      statusIndex: statusIndex.toString(),
      search: search || '',
    };
    if (fromDate) {
      params['fromDate'] = this.formatDateForApi(fromDate);
    }
    if (toDate) {
      params['toDate'] = this.formatDateForApi(toDate);
    }
    return this.http.get(`${environment.apiBaseUrl}admin/holiday/getHolidayDetails`, {
      params,
    });
  }

  getHolidayById(holidayId: number): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/holiday/${holidayId}`);
  }

  getActiveHolidays(): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/holiday/active`);
  }

  downloadFile(type: string, fileName: string): Observable<Blob> {
    return this.http.get(`${environment.apiBaseUrl}file/download`, {
      params: { type, fileName },
      responseType: 'blob', // binary-safe, prevents corrupted Word/Excel files
    });
  }

  // getAssigneeWorkload(taskCatId: number, startDate: string | null, endDate: string | null): Observable<any> {
  //   return this.http.get(`${environment.apiBaseUrl}admin/task/assignee_workload`, {
  //     params: {
  //       taskCatId: taskCatId.toString(),
  //       startDate: startDate || '',
  //       endDate: endDate || '',

  //     },
  //   });
  // }

  getAssigneeWorkload(taskCatId: number, startDate: string | null, endDate: string | null, excludeUserId?: number): Observable<any> {
    const params: { [key: string]: string } = {
      taskCatId: taskCatId.toString(),
      startDate: startDate || '',
      endDate: endDate || '',
    };

    // only sent when re-assigning (the task's current assignee is excluded from the recommendation)
    if (excludeUserId && excludeUserId > 0) {
      params['excludeUserId'] = excludeUserId.toString();
    }

    return this.http.get(`${environment.apiBaseUrl}admin/task/assignee_workload`, { params });
  }

  isEmployeeAvailableForTaskCategory(taskCategoryId: number) {
    return this.http.get<boolean>(`${environment.apiBaseUrl}admin/taskcategory/recurring/category/employee-available`, {
      params: {
        taskCategoryId: taskCategoryId.toString(),
      },
    });
  }

  isEmployeeAvailableForTaskCategoryForTask(taskCategoryId: number) {
    return this.http.get<boolean>(`${environment.apiBaseUrl}admin/taskcategory/task/category/employee-available`, {
      params: {
        taskCategoryId: taskCategoryId.toString(),
      },
    });
  }

  updatePassword(request: any) {
    return this.http.post<any>(`${environment.apiBaseUrl}auth/change_password`, request);
  }

  //    getWorkload(
  //   from: string,
  //   to: string,
  //   departmentIds: number[] = [],
  //   categoryIds: number[] = [],
  // ) {
  //   const params: { [key: string]: string } = { from, to };

  //   // Send a filter only when something is selected (empty = All)
  //   if (departmentIds.length) params['departmentIds'] = departmentIds.join(',');
  //   if (categoryIds.length) params['categoryIds'] = categoryIds.join(',');

  //   return this.http.get<{ success: boolean; message: string; data: any[] }>(
  //     `${environment.apiBaseUrl}admin/report/workload`,
  //     { params },
  //   );
  // }

  getWorkload(from: string, to: string, departmentIds: number[] = [], categoryIds: number[] = []) {
    const params: { [key: string]: string } = { from, to };

    // Send a filter only when something is selected (empty = All)
    if (departmentIds.length) params['departmentIds'] = departmentIds.join(',');
    if (categoryIds.length) params['categoryIds'] = categoryIds.join(',');

    return this.http.get<{ success: boolean; message: string; data: any[] }>(`${environment.apiBaseUrl}admin/report/workload`, { params });
  }

  saveCompany(payload: any) {
    return this.http.post(`${environment.apiBaseUrl}admin/company/add_or_update`, payload);
  }

  getCompanyById(companyId: number) {
    return this.http.get(`${environment.apiBaseUrl}admin/company/find_by_id/${companyId}`);
  }

  getCompanyList(page: number, size: number, statusIndex: number, search: string, stateId: any, companySiteOffice: number = 0, workingDays: string = '') {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('statusIndex', statusIndex.toString())
      .set('search', search)
      .set('stateId', stateId.toString())
      .set('companySiteOffice', companySiteOffice.toString())
      .set('workingDays', workingDays);

    return this.http.get(`${environment.apiBaseUrl}admin/company/company_list`, { params });
  }

  deleteCompany(companyId: number, userId: number) {
    return this.http.post(`${environment.apiBaseUrl}admin/company/delete_company`, { companyId, userId });
  }

  getServiceList(page: number, size: number, statusIndex: number, search: string) {
    const params = new HttpParams().set('page', page).set('size', size).set('statusIndex', statusIndex).set('search', search);

    return this.http.get(`${environment.apiBaseUrl}admin/service/list`, {
      params,
    });
  }

  deleteService(payload: { serviceId: number; userId: number | null }) {
    return this.http.post(`${environment.apiBaseUrl}admin/service/delete`, payload);
  }

  // Get Service By ID
  getServiceById(serviceId: number): Observable<ApiResponse<Service>> {
    return this.http.get<ApiResponse<Service>>(`${environment.apiBaseUrl}admin/service/get_by_Id/${serviceId}`);
  }

  // getActiveServices(): Observable<ApiResponse<Service>> {
  //     return this.http.get<ApiResponse<Service>>(`${environment.apiBaseUrl}admin/service/active`);
  //   }

  getActiveServices(): Observable<ApiResponse<Service[]>> {
    return this.http.get<ApiResponse<Service[]>>(`${environment.apiBaseUrl}admin/service/active`);
  }

  // // Add or Update Service
  saveService(payload: Service): Observable<ApiResponse<Service>> {
    return this.http.post<ApiResponse<Service>>(`${environment.apiBaseUrl}admin/service/add_or_Update`, payload);
  }

  // ============================================================
  // Generic Recurring
  // ============================================================
  // For AddOrUpdate
  addOrUpdateGenericRecurring(data: any, userId: number) {
    return this.http.post<any>(`${environment.apiBaseUrl}admin/addOrUpdateGenericRecurring`, data, {
      params: {
        userId: userId,
      },
    });
  }
  // For Edit
  getGenericRecurringById(genericRecurringId: number, userId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getGenericRecurringById/${genericRecurringId}`, {
      params: {
        userId: userId,
      },
    });
  }
  // For Index
  getGenericRecurringDetails(
    page: number,
    size: number,
    status: number = 0,
    search: string = '',
    type: number = 0,
    taskCatId: number = 0,
    forValue: number = 0,
    priority: number = 0,
    sortColumn: string = 'title',
    sortDirection: string = 'asc',
    userId: number,
    isAdmin: string,
    loginType: string,
    serviceId: number = 0,
  ) {
    const params: any = {
      page: page,
      size: size,
      status: status,
      type: type,
      taskCatId: taskCatId,
      forValue,
      priority: priority,
      sortColumn: sortColumn,
      sortDirection: sortDirection,
      userId: userId,
      isAdmin: isAdmin,
      loginType: loginType,
      serviceId: serviceId,
    };
    if (search && search.trim() !== '') {
      params.search = search.trim();
    }
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getGenericRecurringDetails`, { params });
  }
  // For View
  getViewGenericRecurringById(genericRecurringId: number, userId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/genricRecurringDetails/${genericRecurringId}`, {
      params: {
        userId: userId,
      },
    });
  }
  // For Delete
  deleteGenericRecurring(genericRecurringId: number, userId: number) {
    return this.http.post<any>(`${environment.apiBaseUrl}admin/deleteGenericRecurring`, null, {
      params: {
        genericRecurringId: genericRecurringId,
        userId: userId,
      },
    });
  }

  // getTaskCategoriesUsedInGenericRecurring() {
  //   return this.http.get<any[]>(`${environment.apiBaseUrl}admin/generic-recurring/task-categories`);
  // }

  getTaskCategoriesUsedInGenericRecurring(userId: number, loginType: string, isAdmin: string, isHod: string) {
    return this.http.get<any[]>(`${environment.apiBaseUrl}admin/generic-recurring/task-categories`, {
      params: {
        userId: userId.toString(),
        loginType: loginType,
        isAdmin: isAdmin,
        isHod: isHod,
      },
    });
  }

  // getTaskRatingSummary(fromDate?: string | null, toDate?: string | null, username?: string | null, departmentIds: number[] = [], page: number = 0, size: number = 10): Observable<any> {
  //   let params = new HttpParams().set('page', page.toString()).set('size', size.toString());
  //   if (fromDate) {
  //     params = params.set('fromDate', fromDate);
  //   }
  //   if (toDate) {
  //     params = params.set('toDate', toDate);
  //   }
  //   if (username?.trim()) {
  //     params = params.set('username', username.trim());
  //   }
  //   departmentIds.forEach((id) => {
  //     params = params.append('departmentIds', id.toString());
  //   });
  //   return this.http.get<any>(`${environment.apiBaseUrl}admin/task/rating-summary`, { params });
  // }

  getTaskRatingSummary(
    fromDate?: string | null,
    toDate?: string | null,
    username?: string | null,
    departmentIds: number[] = [],
    page: number = 0,
    size: number = 10,
    addedByIds: number[] | null = null,
    includeTeam: boolean = false,
  ): Observable<any> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('userId', (Number(sessionStorage.getItem('userId')) || 0).toString())
      .set('loginLevel', this.getLoginType().toString())
      .set('includeTeam', includeTeam.toString());

    if (fromDate) {
      params = params.set('fromDate', fromDate);
    }

    if (toDate) {
      params = params.set('toDate', toDate);
    }

    if (username?.trim()) {
      params = params.set('username', username.trim());
    }

    departmentIds.forEach((id) => {
      params = params.append('departmentIds', id.toString());
    });

    if (addedByIds !== null) {
      addedByIds.forEach((id) => {
        params = params.append('addedByIds', id.toString());
      });
    }

    return this.http.get<any>(`${environment.apiBaseUrl}admin/task/rating-summary`, { params });
  }

  getRatingReportDepartments(username?: string | null): Observable<any[]> {
    let params = new HttpParams();
    if (username?.trim()) {
      params = params.set('username', username.trim());
    }
    return this.http.get<any[]>(`${environment.apiBaseUrl}admin/task/rating-summary/departments`, { params });
  }

  // getTaskReassignReport(
  //   page: number,
  //   size: number,
  //   search: string,
  //   fromDate: string,
  //   toDate: string,
  //   taskCategoryId: number,
  //   clientId: number,
  //   userId: number,
  //   departmentIds: string,
  // ): Observable<any> {
  //   let params = new HttpParams()
  //     .set('page', page)
  //     .set('size', size)
  //     .set('search', search ?? '')
  //     .set('taskCategoryId', taskCategoryId)
  //     .set('clientId', clientId)
  //     .set('userId', userId)
  //     .set('departmentIds', departmentIds);

  //   if (fromDate) params = params.set('fromDate', fromDate);
  //   if (toDate) params = params.set('toDate', toDate);

  //   return this.http.get<any>(`${environment.apiBaseUrl}admin/task_reassign/report`, { params });
  // }

  getTaskReassignReport(
    page: number,
    size: number,
    search: string,
    fromDate: string,
    toDate: string,
    taskCategoryId: number,
    clientId: number,
    userId: number,
    departmentIds: string,
    userIds: string = '',
  ): Observable<any> {
    let params = new HttpParams()
      .set('page', page)
      .set('size', size)
      .set('search', search ?? '')
      .set('taskCategoryId', taskCategoryId)
      .set('clientId', clientId)
      .set('userId', userId) // selected user filter (unchanged)
      .set('departmentIds', departmentIds)
      .set('loginUserId', Number(sessionStorage.getItem('userId')) || 0)
      .set('loginLevel', this.getLoginType());

    if (fromDate) params = params.set('fromDate', fromDate);
    if (toDate) params = params.set('toDate', toDate);
    if (userIds) params = params.set('userIds', userIds);

    return this.http.get<any>(`${environment.apiBaseUrl}admin/task_reassign/report`, { params });
  }

  getallUsers(): Observable<any[]> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/active_users`);
  }
  findByActiveClient(serviceId: number | null = null) {
    const params: Record<string, number> = {};
    if (serviceId) params['serviceId'] = serviceId;
    // if (loginUserId) params['loginUserId'] = loginUserId;

    return this.http.get<any>(`${environment.apiBaseUrl}admin/active_clients`, { params });
  }

  activeCompanyList() {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/company/active_company`);
  }

  //Shift
  getCompanyShifts(companyId: number): Observable<ApiResponse<CompanyShift[]>> {
    return this.http.get<ApiResponse<CompanyShift[]>>(`${environment.apiBaseUrl}admin/companyShift/viewList/${companyId}`);
  }

  getCompanyShiftById(shiftId: number): Observable<ApiResponse<CompanyShift>> {
    return this.http.get<ApiResponse<CompanyShift>>(`${environment.apiBaseUrl}admin/companyShift/viewById/${shiftId}`);
  }

  addCompanyShift(body: CompanyShift): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(`${environment.apiBaseUrl}admin/companyShift/add`, body);
  }

  updateCompanyShift(body: CompanyShift): Observable<ApiResponse<null>> {
    return this.http.put<ApiResponse<null>>(`${environment.apiBaseUrl}admin/companyShift/update`, body);
  }

  deleteCompanyShift(shiftId: number, userId: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${environment.apiBaseUrl}admin/companyShift/delete/${shiftId}/${userId}`);
  }

  findActiveCompanyShift(companyId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/company/company_shift/${companyId}`);
  }

  getActiveDepartmentsList() {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/department/active_department_list`);
  }

  //buddy
  updateTaskBuddy(taskId: number, buddyId: number, userId: any, isChange: boolean, remarks: string, startDate: string | null, endDate: string | null) {
    return this.http.put<any>(`${environment.apiBaseUrl}admin/task/updateTaskBuddy`, {
      taskId,
      buddyId,
      userId,
      isChange,
      remarks,
      startDate,
      endDate,
    });
  }

  getReassignSummaryReportDepartments(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiBaseUrl}admin/task_reassign/reassign-summary/departments`);
  }

  // getOldUserTaskCount(page: number, size: number, fromDate?: string, toDate?: string, search?: string, departmentIds?: number[]) {
  //   let params = new HttpParams().set('page', page.toString()).set('size', size.toString());

  //   if (fromDate) {
  //     params = params.set('fromDate', fromDate);
  //   }

  //   if (toDate) {
  //     params = params.set('toDate', toDate);
  //   }

  //   if (search && search.trim()) {
  //     params = params.set('search', search.trim());
  //   }

  //   if (departmentIds && departmentIds.length > 0) {
  //     params = params.set('departmentIds', departmentIds.join(','));
  //   }

  //   return this.http.get<any>(`${environment.apiBaseUrl}admin/task_reassign/old-user-task-count`, { params });
  // }

  getOldUserTaskCount(page: number, size: number, fromDate?: string, toDate?: string, search?: string, departmentIds?: number[], userIds: string = '') {
    // NEW: Director / TL / Executive selection

    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('userId', (Number(sessionStorage.getItem('userId')) || 0).toString())
      .set('loginLevel', this.getLoginType().toString());

    if (fromDate) {
      params = params.set('fromDate', fromDate);
    }

    if (toDate) {
      params = params.set('toDate', toDate);
    }

    if (search && search.trim()) {
      params = params.set('search', search.trim());
    }

    if (departmentIds && departmentIds.length > 0) {
      params = params.set('departmentIds', departmentIds.join(','));
    }

    if (userIds) params = params.set('userIds', userIds); // NEW

    return this.http.get<any>(`${environment.apiBaseUrl}admin/task_reassign/old-user-task-count`, { params });
  }

  getTransactionHistory(page: number, size: number, search?: string, moduleId?: number, userId?: number, fromDate?: string, toDate?: string, userIds?: number[] | null) {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('search', search || '')
      .set('moduleId', (moduleId || 0).toString())
      .set('userId', (userId || 0).toString());

    if (fromDate) {
      params = params.set('fromDate', fromDate);
    }

    if (toDate) {
      params = params.set('toDate', toDate);
    }

    if (userIds?.length) {
      params = params.set('userIds', userIds.join(','));
    }

    return this.http.get<any>(`${environment.apiBaseUrl}admin/transaction/transaction-history`, { params });
  }

  getActiveModules() {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/transaction/getActiveModules`);
  }

  getTransactionActionUsers() {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/transaction/getTransactionActionUsers`);
  }

  // getReopenReport(page: number, size: number, search?: string, fromDate?: string, toDate?: string, assignedToId?: number | null, reopenById?: number | null) {
  //   let params = new HttpParams().set('page', page.toString()).set('size', size.toString());

  //   if (search) {
  //     params = params.set('search', search);
  //   }

  //   if (fromDate) {
  //     params = params.set('fromDate', fromDate);
  //   }

  //   if (toDate) {
  //     params = params.set('toDate', toDate);
  //   }

  //   if (reopenById != null && reopenById !== 0) {
  //     params = params.set('reopenById', reopenById.toString());
  //   }

  //   return this.http.get<any>(`${environment.apiBaseUrl}admin/reopen-report`, {
  //     params,
  //   });
  // }

  getReopenReportAssignedUsers() {
    return this.http.get<any[]>(`${environment.apiBaseUrl}admin/reopen-report/assigned-users`);
  }

  getReopenReportReopenedByUsers(serviceId: number | null, userId: number, loginLevel: number, teamIds: number[]) {
    const params: Record<string, string | number> = { userId, loginLevel };

    if (serviceId) {
      params['serviceId'] = serviceId;
    }
    if (teamIds.length) {
      params['teamIds'] = teamIds.join(',');
    }

    // keep the URL your current method already uses
    return this.http.get<any>(`${environment.apiBaseUrl}admin/reopen-report/reopened-by-users`, { params });
  }

  getReopenCountByAssignedUser(page: number, size: number, search: string, fromDate: string, toDate: string, departmentIds: number[], userIds: number[] | null = null) {
    const userId = Number(sessionStorage.getItem('userId')) || 0;
    const loginLevel = this.getLoginType();

    let params = new HttpParams().set('page', page.toString()).set('size', size.toString()).set('userId', userId.toString()).set('loginLevel', loginLevel.toString());

    if (search?.trim()) {
      params = params.set('search', search.trim());
    }

    if (fromDate) {
      params = params.set('fromDate', fromDate);
    }

    if (toDate) {
      params = params.set('toDate', toDate);
    }

    if (departmentIds?.length) {
      params = params.set('departmentIds', departmentIds.join(','));
    }

    if (userIds?.length) {
      params = params.set('userIds', userIds.join(','));
    }

    return this.http.get<any>(`${environment.apiBaseUrl}admin/reopen-report/assigned-user-count`, { params });
  }

  /** 1 = Admin/CGM/others, 2 = Director, 3 = TL, 4 = Executive (from login subordinates.loginType) */
  getLoginType(): number {
    const direct = Number(sessionStorage.getItem('loginLevel'));
    if (direct) return direct;
    try {
      return Number(JSON.parse(sessionStorage.getItem('subordinates') || '{}').loginType) || 1;
    } catch {
      return 1;
    }
  }

  // getReopenCountByAssignedUser(page: number, size: number, search: string, fromDate: string, toDate: string, departmentIds: number[]) {
  //   let params = new HttpParams().set('page', page.toString()).set('size', size.toString());

  //   if (search?.trim()) {
  //     params = params.set('search', search.trim());
  //   }

  //   if (fromDate) {
  //     params = params.set('fromDate', fromDate);
  //   }

  //   if (toDate) {
  //     params = params.set('toDate', toDate);
  //   }

  //   if (departmentIds?.length) {
  //     params = params.set('departmentIds', departmentIds.join(','));
  //   }

  //   return this.http.get<any>(`${environment.apiBaseUrl}admin/reopen-report/assigned-user-count`, { params });
  // }

  getActiveRoles(): Observable<RoleResponse[]> {
    return this.http.get<RoleResponse[]>(`${environment.apiBaseUrl}admin/role/active`);
  }

  getReportingPersons(designationId: number, userId: number = 0): Observable<any[]> {
    const params = new HttpParams().set('designationId', designationId).set('userId', userId);
    return this.http.get<any[]>(`${environment.apiBaseUrl}admin/reportingPersons`, { params });
  }

  saveRole(payload: any): Observable<any> {
    return this.http.post<any>(`${environment.apiBaseUrl}admin/role/save-roles`, payload);
  }

  getRoles(page: number, size: number, statusIndex: number, search: string): Observable<RoleListResponse> {
    return this.http.get<RoleListResponse>(`${environment.apiBaseUrl}admin/role/list`, {
      params: { page, size, statusIndex, search },
    });
  }

  deleteRole(roleId: number, createdBy: any): Observable<any> {
    return this.http.delete<any>(`${environment.apiBaseUrl}admin/role/delete/${roleId}/${createdBy}`);
  }
  getRoleById(roleId: number): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/role/get/${roleId}`);
  }

  getRoleManagementDetailsById(id: any): Observable<any> {
    return this.http.get(`${environment.apiBaseUrl}admin/role/role-permission-details/${id}`);
  }

  checkGreatHr(empId: string, id?: number) {
    let params = new HttpParams().set('empId', empId);
    if (id) params = params.set('id', id);
    return this.http.get<boolean>(`${environment.apiBaseUrl}admin/check-greathr`, { params });
  }

  getCrmTlUsers(): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getCrmTlUsers`);
  }

  // getCrmExecutiveUsers(): Observable<any> {
  //   return this.http.get<any>(`${environment.apiBaseUrl}admin/getCrmExecutiveUsers`);
  // }

  getAccountsTlUsers(): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getAccountsTlUsers`);
  }

  saveReimbursement(formData: FormData) {
    // do NOT set Content-Type; the browser adds the multipart boundary
    return this.http.post<any>(`${environment.apiBaseUrl}admin/reimbursement/save`, formData);
  }

  getReimbursementList(p: {
    page: number;
    size: number;
    addedByIds: number[] | null;
    includeTeam: boolean;
    isAdmin: string;
    userId: number | null;
    remarks: string;
    dateFrom: string;
    dateTo: string;
    status: number | null;
    approvalStatus: number | null;
  }) {
    let params = new HttpParams().set('page', p.page).set('size', p.size).set('isAdmin', p.isAdmin);
    if (p.addedByIds && p.addedByIds.length) params = params.set('addedByIds', p.addedByIds.join(','));
    if (p.includeTeam) params = params.set('includeTeam', true);
    if (p.userId != null) params = params.set('userId', p.userId);
    if (p.remarks) params = params.set('remarks', p.remarks);
    if (p.dateFrom) params = params.set('dateFrom', p.dateFrom);
    if (p.dateTo) params = params.set('dateTo', p.dateTo);
    if (p.status !== null) params = params.set('status', p.status);
    if (p.approvalStatus !== null) params = params.set('approvalStatus', p.approvalStatus);

    return this.http.get<any>(`${environment.apiBaseUrl}admin/reimbursement/list`, { params }); // keep your existing URL
  }

  getReimbursementTeamUsers(ids: number[]) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/reimbursement/team-users`, {
      params: new HttpParams().set('ids', ids.join(',')),
    });
  }

  getReimbursementById(id: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/reimbursement/${id}`);
  }

  // updateReimbursementApproval(id: number, approvalStatus: number) {
  //   const params = new HttpParams().set('id', id).set('approvalStatus', approvalStatus);
  //   return this.http.put<any>(`${environment.apiBaseUrl}admin/reimbursement/approval`, null, { params });
  // }
  updateReimbursementApproval(id: number, status: number, remarks: string, userId: number | null) {
    return this.http.put(`${environment.apiBaseUrl}admin/reimbursement/approval/${id}`, { status, remarks, userId });
  }

  deleteReimbursement(id: number) {
    return this.http.delete<any>(`${environment.apiBaseUrl}admin/reimbursement/${id}`);
  }

  // file comes as a blob so the AuthInterceptor token is sent (a plain <a href> would not carry it)
  getReimbursementFile(id: number, download = false) {
    const params = new HttpParams().set('download', download);
    return this.http.get(`${environment.apiBaseUrl}admin/reimbursement/file/${id}`, { params, responseType: 'blob' });
  }

  updateClientTeamAssignment(clientId: number, teamType: string, assignedUserId: number, userId: number) {
    const payload = {
      clientId: clientId,
      teamType: teamType,
      assignedUserId: assignedUserId,
      userId: userId,
    };
    return this.http.post<any>(`${environment.apiBaseUrl}admin/update-team-assignment`, payload);
  }

  //Setting for Reimbursement
  getSettingList() {
    return this.http.get(`${environment.apiBaseUrl}admin/setting/list`);
  }

  saveSetting(setting: any, userId: number | null) {
    return this.http.post(`${environment.apiBaseUrl}admin/setting/save`, setting, { params: { userId: String(userId) } });
  }

  deleteSetting(id: number, userId: number | null) {
    return this.http.delete(`${environment.apiBaseUrl}admin/setting/${id}`, {
      params: { userId: String(userId) },
    });
  }

  getReimbursementSummary(p: { addedByIds: number[] | null; includeTeam: boolean; isAdmin: string; dateFrom: string; dateTo: string }) {
    let params = new HttpParams().set('includeTeam', p.includeTeam).set('isAdmin', p.isAdmin);
    (p.addedByIds ?? []).forEach((id) => (params = params.append('addedByIds', id)));
    if (p.dateFrom) params = params.set('dateFrom', p.dateFrom);
    if (p.dateTo) params = params.set('dateTo', p.dateTo);
    return this.http.get(`${environment.apiBaseUrl}admin/reimbursement/summary`, { params });
  }

  getReimbursementTeamTree(ids: number[]) {
    let params = new HttpParams();
    ids.forEach((id) => (params = params.append('ids', id)));
    return this.http.get(`${environment.apiBaseUrl}admin/reimbursement/team-tree`, { params });
  }

  getClientSummary(userId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/dashboard/client-summary`, {
      params: { userId },
    });
  }

  getCrmExecutiveUsers(crmTlId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getCrmExecutiveUsers`, { params: { crmTlId: crmTlId.toString() } });
  }

  getAccountsExecutiveUsers(accountsTlId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getAccountsExecutiveUsers`, { params: { accountsTlId: accountsTlId.toString() } });
  }

  getReportingPersonsNew(serviceId?: number | null, designationId?: number | null, excludeUserId?: number | null) {
    let params = new HttpParams();
    if (serviceId) params = params.set('serviceId', serviceId);
    if (designationId) params = params.set('designationId', designationId);
    if (excludeUserId) params = params.set('excludeUserId', excludeUserId);

    return this.http.get<any[]>(`${environment.apiBaseUrl}admin/reporting-persons`, { params });
  }

  uploadUsersExcel(formData: FormData): Observable<any> {
    return this.http.post<any>(`${environment.apiBaseUrl}admin/upload-users-excel`, formData);
  }

  // inside DataProviderService (HttpClient is already injected as this.http)

  getServiceCategoryList(clientId: any): Observable<ApiResponse<ServiceWithCategories[]>> {
    const parsed = Number(clientId);
    const id = Number.isNaN(parsed) ? 0 : parsed; // "null", "undefined", "abc" → 0

    const params = new HttpParams().set('clientId', id);

    return this.http.get<ApiResponse<ServiceWithCategories[]>>(`${environment.apiBaseUrl}admin/site-setting/service-list`, { params });
  }

  saveSiteSetting(payload: SiteSettingRequest): Observable<ApiResponse<number>> {
    return this.http.post<ApiResponse<number>>(`${environment.apiBaseUrl}admin/site-setting/save`, payload);
  }

  getSiteSettingSelections(clientId: any): Observable<ApiResponse<ServiceWithCategories[]>> {
    return this.http.get<ApiResponse<ServiceWithCategories[]>>(`${environment.apiBaseUrl}admin/site-setting/view/${clientId}`);
  }

  getUserClientCounts(page: number, size: number, search: string = '', serviceId: number | null = null, userIds: number[] | null = null) {
    const params: { [key: string]: string } = {
      page: page.toString(),
      size: size.toString(),
      search: search,
      serviceId: (serviceId ?? 0).toString(),
    };

    if (userIds?.length) {
      params['userIds'] = userIds.join(',');
    }

    return this.http.get<any>(`${environment.apiBaseUrl}admin/user-client-counts`, { params });
  }

  getReopenReport(page: number, size: number, search?: string, fromDate?: string, toDate?: string, reopenById?: number | null) {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('userId', (Number(sessionStorage.getItem('userId')) || 0).toString())
      .set('loginLevel', this.getLoginType().toString());

    if (search) params = params.set('search', search);
    if (fromDate) params = params.set('fromDate', fromDate);
    if (toDate) params = params.set('toDate', toDate);

    if (reopenById != null && reopenById !== 0) {
      params = params.set('reopenById', reopenById.toString());
    }

    return this.http.get<any>(`${environment.apiBaseUrl}admin/reopen-report`, { params });
  }

  // getReopenReport(
  //   page: number,
  //   size: number,
  //   search?: string,
  //   fromDate?: string,
  //   toDate?: string,
  //   reopenById?: number | null,
  //   scope?: { ids: number[] | null; includeTeam: boolean; isAdmin: string },
  // ) {
  //   let params = new HttpParams().set('page', page.toString()).set('size', size.toString());

  //   if (search) params = params.set('search', search);
  //   if (fromDate) params = params.set('fromDate', fromDate);
  //   if (toDate) params = params.set('toDate', toDate);

  //   if (reopenById != null && reopenById !== 0) {
  //     params = params.set('reopenById', reopenById.toString()); // old, unchanged
  //   }

  //   if (scope) {
  //     params = params.set('includeTeam', scope.includeTeam).set('isAdmin', scope.isAdmin);

  //     if (scope.ids && scope.ids.length > 0) {
  //       params = params.set('addedByIds', scope.ids.join(',')); // was 'scopeIds'
  //     }
  //   }

  //   return this.http.get<any>(`${environment.apiBaseUrl}admin/reopen-report`, { params });
  // }

  getAssignmentTeamLeaders(): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/assignment-tls`);
  }
  getAssignmentExecutives(tlId: number): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/assignment-executives`, {
      params: {
        tlId: tlId.toString(),
      },
    });
  }

  getActiveServicesForRecurring(): Observable<ApiResponse<Service[]>> {
    return this.http.get<ApiResponse<Service[]>>(`${environment.apiBaseUrl}admin/service/activeRecurring`);
  }

  //new
  getUserDeleteInfo(userId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getInfo/${userId}`);
  }

  deleteUserWithReassign(userId: number, deletedBy: number, newUserId: number | null) {
    let params = new HttpParams().set('deletedBy', deletedBy);
    if (newUserId) {
      params = params.set('newUserId', newUserId);
    }
    return this.http.post<any>(`${environment.apiBaseUrl}admin/${userId}`, null, { params });
  }

  changesCategoryIdgetUserFilterDataForReassign(
    userId: number,
    loginType: string,
    clientId: number,
    categoryId: number,
    systemFlag: number,
    startDate: string | null,
    endDate: string | null,
    userType: number | undefined,
    assignedTo: number,
  ): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/task/reassignUserFilterData`, {
      params: {
        userId: userId.toString(),
        loginType: loginType.toString(),
        clientId: clientId ?? '',
        categoryId: categoryId ?? '',
        systemFlag: (systemFlag ?? 0).toString(),
        startDate: startDate?.toString() || '',
        endDate: endDate?.toString() || '',
        userType: userType ?? '',
        assignedTo: assignedTo.toString(),
      },
    });
  }

  getRecurringClientsForIndex(userId: number, isAdmin: string): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}admin/getRecurringClientsForIndex`, {
      params: {
        userId: userId.toString(),
        isAdmin: isAdmin ?? 'N',
      },
    });
  }

  getExecutive(clientId: number, serviceId: number): Observable<ExecutiveResponse> {
    const body: ExecutiveRequest = { clientId, serviceId };
    return this.http.post<ExecutiveResponse>(`${environment.apiBaseUrl}admin/task/executive`, body);
  }

  getSubordinates(userId: number): Observable<{ loginType: number; dids: number[]; tlids: number[]; eids: number[] }> {
    return this.http.get<{ loginType: number; dids: number[]; tlids: number[]; eids: number[] }>(`${environment.apiBaseUrl}auth/getSubordinates`, { params: { userId: String(userId) } });
  }

  findByReAssignClient(serviceId: number | null = null, loginUserId: number | null = null) {
    const params: Record<string, number> = {};
    if (serviceId) params['serviceId'] = serviceId;
    if (loginUserId) params['loginUserId'] = loginUserId;
    const loginLevel = Number(this.getLoginType());
    if (loginLevel) params['loginLevel'] = loginLevel;
    // if (loginUserId) params['loginUserId'] = loginUserId;

    return this.http.get<any>(`${environment.apiBaseUrl}admin/task_reassign/reassign_clients`, { params });
  }
}
