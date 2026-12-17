import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { OrganizationModule } from '../../organization-module';
import { OrganizationDashboard } from './organization-dashboard';

const dept = (id: string, code: string, name: string, head: string) => ({
  id, code, name, head, description: 'Old text', directorEmail: 'a@b.ng', contactPhone: '+23400000000',
  organization: { code: 'NIMASA', name: 'NIMASA' }
});

describe('OrganizationDashboard', () => {
  let component: OrganizationDashboard;
  let fixture: ComponentFixture<OrganizationDashboard>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrganizationModule],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(OrganizationDashboard);
    component = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/agencies')).flush([{ code: 'NIMASA', name: 'NIMASA', isActive: true }]);
    http.expectOne(r => r.url.endsWith('/departments')).flush([
      dept('1', 'OPS', 'Operations', ''), dept('2', 'FIN', 'finance', 'Zed'), dept('3', 'CAP', 'Cabotage', 'Ann')
    ]);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const codes = () => component.visibleDepartments().map(d => d.code);

  it('sorts departments, with blank values last in both directions', () => {
    expect(codes()).toEqual(['OPS', 'FIN', 'CAP']);
    component.sortBy.set('name-asc');
    expect(codes()).toEqual(['CAP', 'FIN', 'OPS']);
    component.sortBy.set('head-asc');
    expect(codes()).toEqual(['CAP', 'FIN', 'OPS']);
    component.sortBy.set('head-desc');
    expect(codes()).toEqual(['FIN', 'CAP', 'OPS']);
  });

  it('sends null for optional fields that were cleared', () => {
    component.editDepartment(component.store.departments()[1]);
    Object.assign(component.deptForm()!.form, { name: 'Finance', description: '', directorEmail: ' ', contactPhone: '' });
    component.submitDepartment();
    const req = http.expectOne(r => r.method === 'PATCH' && r.url.endsWith('/departments/2'));
    expect(req.request.body).toEqual({
      code: 'FIN', name: 'Finance', head: 'Zed', organizationCode: 'NIMASA', description: null, directorEmail: null, contactPhone: null
    });
    req.flush({ ...dept('2', 'FIN', 'Finance', 'Zed'), description: null });
    expect(component.deptForm()).toBeNull();
    expect(component.store.departments()[1].name).toBe('Finance');
  });

  it('deletes a department only after confirmation', () => {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[aria-label="Delete Operations"]')!.click();
    fixture.detectChanges();
    http.expectNone(r => r.method === 'DELETE');
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.btn-confirm')!.click();
    http.expectOne(r => r.method === 'DELETE' && r.url.endsWith('/departments/1')).flush(null);
    expect(codes()).toEqual(['FIN', 'CAP']);
  });
});
