// shared/toast-container/toast-container.component.ts
import { Component, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription, timer } from 'rxjs';
import { ToastService, Toast } from '../../core/ui/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './toast-container.component.html',
  styleUrls: ['./toast-container.component.scss']
})
export class ToastContainerComponent implements OnDestroy {
  toasts = signal<Toast[]>([]);
  private sub: Subscription;

  constructor(private bus: ToastService) {
    this.sub = this.bus.events$.subscribe(t => {
      this.toasts.update(list => [...list, t]);
      timer(t.timeout ?? 3500).subscribe(() => this.dismiss(t.id));
    });
  }
  dismiss(id:number){ this.toasts.update(list => list.filter(x => x.id !== id)); }
  ngOnDestroy(){ this.sub.unsubscribe(); }
}
