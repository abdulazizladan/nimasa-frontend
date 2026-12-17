import { Component, ElementRef, OnDestroy, HostListener, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { Icon } from '../icon/icon';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';

let nextId = 0;

/**
 * Accessible modal shell: a dialog with a titled header, a close button, a scrolling body and a
 * footer. It moves focus inside on open, keeps Tab within the dialog, and returns focus to where
 * it was when it closes.
 *
 * It only closes from its close button or a Cancel button, and both ask for confirmation first;
 * clicking outside or pressing Escape does nothing, so typing is never lost by accident. Cancel
 * buttons call `requestClose()`; `closed` fires once the user has confirmed.
 *
 *   <app-modal #modal title="Edit department" size="lg" [busy]="saving()" (closed)="close()">
 *     <form> ...body... <button type="button" (click)="modal.requestClose()">Cancel</button> </form>
 *   </app-modal>
 */
@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [Icon, ConfirmDialog],
  template: `
    <div class="modal-overlay">
      <div #box class="modal" [class.modal-sm]="size() === 'sm'" [class.modal-lg]="size() === 'lg'"
        role="dialog" aria-modal="true" [attr.aria-labelledby]="titleId">
        <div class="modal-header">
          <h2 [id]="titleId">{{ title() }}</h2>
          <button type="button" class="btn-icon" aria-label="Close" [disabled]="busy()" (click)="requestClose()">
            <app-icon name="close" />
          </button>
        </div>
        <ng-content></ng-content>
        <ng-content select="[footer]"></ng-content>
      </div>
    </div>
    @if (confirmingClose()) {
      <app-confirm-dialog title="Close without saving?" message="Anything you haven't saved will be lost."
        confirmLabel="Close" cancelLabel="Keep editing"
        (confirmed)="confirmClose()" (cancelled)="confirmingClose.set(false)"></app-confirm-dialog>
    }
  `,
})
export class Modal implements OnDestroy {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private box = viewChild.required<ElementRef<HTMLElement>>('box');
  private opener: Element | null = null;

  title = input.required<string>();
  size = input<'sm' | 'md' | 'lg'>('md');
  /** True while saving: the dialog can't be closed */
  busy = input(false);
  /** The user chose to close and confirmed it */
  closed = output<void>();

  confirmingClose = signal(false);

  readonly titleId = `modal-title-${nextId++}`;

  constructor() {
    this.opener = document.activeElement;
    // Focus once the projected content has rendered and ngModel has applied any disabled states
    // (it does that in a microtask): the first editable field, else any control, else the dialog
    afterNextRender(() => setTimeout(() => {
      const candidates = this.focusable().filter(el => !el.closest('.modal-header'));
      const first = candidates.find(el => !el.hasAttribute('readonly')) ?? candidates[0];
      const target = first ?? this.box().nativeElement;
      if (target === this.box().nativeElement) target.setAttribute('tabindex', '-1');
      target.focus();
    }, 0));
  }

  ngOnDestroy(): void {
    if (this.opener instanceof HTMLElement && document.contains(this.opener)) this.opener.focus();
  }

  /** Asks the user to confirm, then closes. Used by the close button and by Cancel buttons. */
  requestClose(): void {
    if (!this.busy()) this.confirmingClose.set(true);
  }

  confirmClose(): void {
    this.confirmingClose.set(false);
    this.closed.emit();
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    // A confirmation on top of this dialog keeps Tab to itself
    if (event.key !== 'Tab' || document.querySelector('app-confirm-dialog')) return;
    const items = this.focusable();
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !this.host.nativeElement.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private focusable(): HTMLElement[] {
    const selector = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(this.box().nativeElement.querySelectorAll<HTMLElement>(selector))
      .filter(el => el.offsetParent !== null || el === document.activeElement);
  }
}
