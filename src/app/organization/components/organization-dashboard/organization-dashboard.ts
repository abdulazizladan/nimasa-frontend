import { Component, OnInit, inject, computed, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { OrganizationStore } from '../../store/organization.store';
import {
  CreateDepartmentPayload, CreateOrganizationPayload, Department, Organization
} from '../../services/organization.service';
import { AllDeliverablesService } from '../../../strategic-deliverables/services/all-deliverables.service';
import { ToastService } from '../../../core/services/toast.service';

const emptyAgency = (): CreateOrganizationPayload => ({ code: '', name: '', motto: '', logo: '', isActive: true });
const emptyDepartment = (organizationCode: string): CreateDepartmentPayload =>
  ({ code: '', name: '', description: '', head: '', directorEmail: '', contactPhone: '', organizationCode });

type DepartmentSortKey = 'name' | 'code' | 'head';

/** Ways to arrange the department table. `default` keeps the order the API returns. */
const DEPARTMENT_SORTS: { value: string; label: string; key?: DepartmentSortKey; descending?: boolean }[] = [
  { value: 'default', label: 'Default order' },
  { value: 'name-asc', label: 'Name (A–Z)', key: 'name' },
  { value: 'name-desc', label: 'Name (Z–A)', key: 'name', descending: true },
  { value: 'code-asc', label: 'Code (A–Z)', key: 'code' },
  { value: 'code-desc', label: 'Code (Z–A)', key: 'code', descending: true },
  { value: 'head-asc', label: 'Head (A–Z)', key: 'head' },
  { value: 'head-desc', label: 'Head (Z–A)', key: 'head', descending: true },
];

/** Agencies and departments: the agency card, a searchable, sortable department table, and the two edit forms. */
@Component({
  selector: 'app-organization-dashboard',
  standalone: false,
  templateUrl: './organization-dashboard.html',
  styleUrl: './organization-dashboard.css',
})
export class OrganizationDashboard implements OnInit {
  store = inject(OrganizationStore);
  private toast = inject(ToastService);
  private allDeliverables = inject(AllDeliverablesService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  searchText = signal('');
  readonly sortOptions = DEPARTMENT_SORTS;
  sortBy = signal('default');

  /** Open agency form (null = closed) */
  agencyForm = signal<{ editing: boolean; form: CreateOrganizationPayload } | null>(null);
  /** Open department form (null = closed) */
  deptForm = signal<{ id: string | null; form: CreateDepartmentPayload } | null>(null);

  /** Department awaiting delete confirmation */
  deletingDept = signal<Department | null>(null);

  /** The one agency the system manages */
  agency = computed<Organization | null>(() => this.store.agencies()[0] ?? null);

  filteredDepartments = computed(() => {
    const query = this.searchText().trim().toLowerCase();
    const list = this.store.departments();
    if (!query) return list;
    return list.filter(d =>
      d.name.toLowerCase().includes(query) || d.code.toLowerCase().includes(query) || (d.head || '').toLowerCase().includes(query)
    );
  });

  /** The departments matching the search, in the chosen order. Blank values always go last. */
  visibleDepartments = computed(() => {
    const list = this.filteredDepartments();
    const sort = DEPARTMENT_SORTS.find(s => s.value === this.sortBy());
    const key = sort?.key;
    if (!key) return list;
    const direction = sort.descending ? -1 : 1;
    return [...list].sort((a, b) => {
      const x = (a[key] || '').trim();
      const y = (b[key] || '').trim();
      if (!x || !y) return Number(!x) - Number(!y);
      return direction * x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' });
    });
  });

  ngOnInit(): void {
    this.store.load();
  }

  /** Opens the department's page listing every deliverable assigned to it. */
  openDepartment(dept: Department): void {
    this.router.navigate(['departments', dept.code], { relativeTo: this.route });
  }

  trackDept(_: number, d: Department): string {
    return d.id;
  }

  // ── Agency form ──

  editAgency(agency: Organization): void {
    this.store.clearError();
    this.agencyForm.set({
      editing: true,
      form: { code: agency.code, name: agency.name, motto: agency.motto || '', logo: agency.logo || '', isActive: agency.isActive }
    });
  }

  addAgency(): void {
    this.store.clearError();
    this.agencyForm.set({ editing: false, form: emptyAgency() });
  }

  submitAgency(): void {
    const state = this.agencyForm();
    if (!state || !state.form.code || !state.form.name) return;
    const onSuccess = () => {
      this.agencyForm.set(null);
      this.toast.success(state.editing ? 'Agency saved.' : 'Agency created.');
    };
    if (state.editing) {
      const { code, ...payload } = state.form;
      this.store.updateAgency({ code, payload, onSuccess });
    } else {
      this.store.createAgency({ payload: state.form, onSuccess });
    }
  }

  // ── Department form ──

  addDepartment(): void {
    this.store.clearError();
    this.deptForm.set({ id: null, form: emptyDepartment(this.agency()?.code || '') });
  }

  editDepartment(dept: Department): void {
    this.store.clearError();
    this.deptForm.set({
      id: dept.id,
      form: {
        code: dept.code, name: dept.name, description: dept.description || '', head: dept.head,
        directorEmail: dept.directorEmail || '', contactPhone: dept.contactPhone || '',
        organizationCode: dept.organization?.code || this.agency()?.code || ''
      }
    });
  }

  submitDepartment(): void {
    const state = this.deptForm();
    if (!state) return;
    const f = state.form;
    if (!f.code.trim() || !f.name.trim() || !f.head.trim() || !f.organizationCode) return;

    const required = { code: f.code.trim(), name: f.name.trim(), head: f.head.trim(), organizationCode: f.organizationCode };
    const description = f.description?.trim();
    const directorEmail = f.directorEmail?.trim();
    const contactPhone = f.contactPhone?.trim();

    const onSuccess = () => {
      this.deptForm.set(null);
      this.toast.success(state.id !== null ? 'Department saved.' : 'Department created.');
      // A rename also changes the deliverables assigned to the department, so reload any already fetched
      if (state.id !== null && this.allDeliverables.loaded()) this.allDeliverables.refresh();
    };
    if (state.id !== null) {
      // A blank optional field is sent as null, which clears it; leaving it out would keep the old value
      const payload = {
        ...required, description: description || null, directorEmail: directorEmail || null, contactPhone: contactPhone || null
      };
      this.store.updateDepartment({ id: state.id, payload, onSuccess });
    } else {
      const payload: CreateDepartmentPayload = {
        ...required, ...(description && { description }), ...(directorEmail && { directorEmail }), ...(contactPhone && { contactPhone })
      };
      this.store.createDepartment({ payload, onSuccess });
    }
  }

  confirmDeleteDepartment(): void {
    const dept = this.deletingDept();
    if (!dept) return;
    this.deletingDept.set(null);
    this.store.deleteDepartment({ id: dept.id, onSuccess: () => this.toast.success(`${dept.name} deleted.`) });
  }

  closeForms(): void {
    this.agencyForm.set(null);
    this.deptForm.set(null);
    this.store.clearError();
  }
}
