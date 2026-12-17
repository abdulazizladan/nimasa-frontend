import { Component, ElementRef, AfterViewInit, OnDestroy, input, output, viewChild, HostListener } from '@angular/core';
import { NgIf } from '@angular/common';

/**
 * Modal "Are you sure?" dialog. Focuses Cancel first (the safe choice) and keeps Tab between its
 * two buttons, which are the only way to close it. Focus returns to where it was afterwards.
 *
 *   <app-confirm-dialog *ngIf="confirming" title="Log out?" message="..." confirmLabel="Log out"
 *     (confirmed)="..." (cancelled)="confirming = false"></app-confirm-dialog>
 */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [NgIf],
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
})
export class ConfirmDialog implements AfterViewInit, OnDestroy {
  private opener = document.activeElement;

  title = input('Are you sure?');
  message = input('');
  confirmLabel = input('Confirm');
  cancelLabel = input('Cancel');

  confirmed = output<void>();
  cancelled = output<void>();

  private cancelButton = viewChild<ElementRef<HTMLButtonElement>>('cancelButton');
  private confirmButton = viewChild<ElementRef<HTMLButtonElement>>('confirmButton');

  ngAfterViewInit(): void {
    this.cancelButton()?.nativeElement.focus();
  }

  ngOnDestroy(): void {
    if (this.opener instanceof HTMLElement && document.contains(this.opener)) this.opener.focus();
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const cancel = this.cancelButton()?.nativeElement;
    const confirm = this.confirmButton()?.nativeElement;
    (document.activeElement === cancel ? confirm : cancel)?.focus();
  }
}
