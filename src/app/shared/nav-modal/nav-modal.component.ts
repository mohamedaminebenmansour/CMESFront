// nav-modal.component.ts
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

type NavLink = { path: string; label: string; icon: string; color: string };

@Component({
  standalone: true,
  selector: 'app-nav-modal',
  imports: [CommonModule, RouterModule],
  templateUrl: './nav-modal.component.html',
  styleUrls: ['./nav-modal.component.scss']
})
export class NavModalComponent {
  @Input() title = 'Navigate';

  private _open = false;
  @Input() get open() { return this._open; }
  set open(v: boolean) { this._open = !!v; }
  @Output() openChange = new EventEmitter<boolean>();
  @Output() closed = new EventEmitter<void>();

  links: NavLink[] = [
    { path: '/materials',           label: 'Materials',           icon: 'fa-boxes-stacked',     color: '#22c55e' }, // green
    { path: '/bom-headers',         label: 'BOM Headers',         icon: 'fa-diagram-project',   color: '#8b5cf6' }, // violet
    { path: '/bom-components',      label: 'BOM Components',      icon: 'fa-cubes',             color: '#06b6d4' }, // cyan
    { path: '/work-centers',        label: 'Work Centers',        icon: 'fa-microchip',         color: '#f59e0b' }, // amber (🔁 machine)
    { path: '/plants',              label: 'Plants',              icon: 'fa-industry',          color: '#f43f5e' }, // ✅ factory
    { path: '/routings',            label: 'Routings',            icon: 'fa-route',             color: '#0ea5e9' }, // sky
    { path: '/routing-operations',  label: 'Routing Operations',  icon: 'fa-screwdriver-wrench',color: '#ef4444' }, // red
    { path: '/processes',           label: 'Processes',           icon: 'fa-gears',             color: '#6366f1' }, // indigo
    { path: '/production-versions', label: 'Production Versions', icon: 'fa-layer-group', color: '#22c55e' },
    { path: '/production-orders',   label: 'Production Orders',   icon: 'fa-clipboard-list',     color: '#c8e40dff' },
    { path: '/classifications',           label: 'Classifications',           icon: 'fa-tags',            color: '#14b8a6' }, // teal
    { path: '/characteristics',     label: 'Characteristics',     icon: 'fa-sliders',            color: '#22d3ee' }, // cyan

    { path: '/classification-characteristics',     label: 'Class ↔ Char Links',        icon: 'fa-link',            color: '#eab308' }, // yellow
    { path: '/material-classifications',  label: 'Material Class Memberships',  icon: 'fa-diagram-next',    color: '#fb7185' }, // rose


    { path: '/app-users',          label: 'Users',  icon: 'fa-users',         color: '#10b981' },   // ✅ users
    { path: '/roles',              label: 'Roles',  icon: 'fa-shield-halved', color: '#3b82f6' },


  ];

  close() {
    this._open = false;
    this.openChange.emit(false);
    this.closed.emit();
  }

  onOverlayClick(e: MouseEvent) {
    if ((e.target as HTMLElement).classList.contains('gmod__scrim')) this.close();
  }
  onKeyDown(e: KeyboardEvent) { if (e.key === 'Escape') this.close(); }
}
