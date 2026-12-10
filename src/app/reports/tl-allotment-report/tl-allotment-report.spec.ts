import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TlAllotmentReport } from './tl-allotment-report';

describe('TlAllotmentReport', () => {
  let component: TlAllotmentReport;
  let fixture: ComponentFixture<TlAllotmentReport>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TlAllotmentReport],
    }).compileComponents();

    fixture = TestBed.createComponent(TlAllotmentReport);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
