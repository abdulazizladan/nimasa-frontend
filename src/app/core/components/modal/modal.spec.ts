import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Modal } from './modal';

@Component({
  imports: [Modal],
  template: `<app-modal #modal title="Edit" [busy]="busy" (closed)="closed = closed + 1">
    <button type="button" class="cancel" (click)="modal.requestClose()">Cancel</button></app-modal>`,
})
class Host { busy = false; closed = 0; }

describe('Modal', () => {
  let fixture: ComponentFixture<Host>;
  const el = () => fixture.nativeElement as HTMLElement;
  const click = (selector: string) => {
    el().querySelector<HTMLElement>(selector)!.click();
    fixture.detectChanges();
  };
  const asking = () => !!el().querySelector('app-confirm-dialog');

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  it('ignores clicks outside and Escape, for the dialog and its confirmation', () => {
    const tryToLeave = (overlay: string) => {
      click(overlay);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
    };
    tryToLeave('.modal-overlay');
    expect(asking()).toBe(false);
    click('.cancel');
    tryToLeave('.confirm-overlay');
    expect(asking()).toBe(true);
    expect(fixture.componentInstance.closed).toBe(0);
  });

  for (const button of ['.cancel', '[aria-label="Close"]']) {
    it(`closes from ${button} only once confirmed`, () => {
      click(button);
      click('.btn-cancel');
      expect(asking()).toBe(false);
      expect(fixture.componentInstance.closed).toBe(0);
      click(button);
      click('.btn-confirm');
      expect(fixture.componentInstance.closed).toBe(1);
    });
  }
});

describe('Modal while saving', () => {
  it('cannot be closed', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.busy = true;
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.cancel')!.click();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-confirm-dialog')).toBeNull();
  });
});
