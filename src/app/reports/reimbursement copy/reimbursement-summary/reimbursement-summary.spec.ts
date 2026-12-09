import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReimbursementSummary } from './reimbursement-summary';

describe('ReimbursementSummary', () => {
  let component: ReimbursementSummary;
  let fixture: ComponentFixture<ReimbursementSummary>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReimbursementSummary],
    }).compileComponents();

    fixture = TestBed.createComponent(ReimbursementSummary);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
