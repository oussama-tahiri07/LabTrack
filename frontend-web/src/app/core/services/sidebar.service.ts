import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class SidebarService {
  readonly isOpen = signal<boolean>(false);
  readonly isCollapsed = signal<boolean>(false);

  toggle(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 1024) {
      this.isOpen.update((v) => !v);
    } else {
      this.isCollapsed.update((v) => !v);
    }
  }

  open(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 1024) {
      this.isOpen.set(true);
    } else {
      this.isCollapsed.set(false);
    }
  }

  close(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 1024) {
      this.isOpen.set(false);
    } else {
      this.isCollapsed.set(true);
    }
  }
}

