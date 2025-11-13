// src/app/shared/sidebar/sidebar.component.ts
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

type NavLink = { path: string; label: string; icon: string; color: string };

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss'
})
export class SidebarComponent {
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
}