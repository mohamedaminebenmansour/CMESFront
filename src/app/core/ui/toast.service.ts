// core/ui/toast.service.ts
import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

export type ToastLevel = 'success'|'error'|'info'|'warning';
export interface Toast { id:number; level:ToastLevel; message:string; timeout?:number; }

@Injectable({ providedIn: 'root' })
export class ToastService {
  private _events = new Subject<Toast>();
  events$ = this._events.asObservable();
  private _id = 0;

  show(level:ToastLevel, message:string, timeout=10000) {
    this._events.next({ id: ++this._id, level, message, timeout });
  }
  success(m:string,t?:number){ this.show('success', m, t); }
  error(m:string,t?:number){ this.show('error', m, t); }
  info(m:string,t?:number){ this.show('info', m, t); }
  warning(m:string,t?:number){ this.show('warning', m, t); }
}
