// src/app/Features/Application_User/user-details/user-details.component.ts
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { finalize } from 'rxjs/operators';

import {
  ApplicationUserService,
  ApplicationUserDto
} from '../../../core/service/application-user.service';

import { RoleDto } from '../../../core/model/interfaces/role.dto';
import { FormsModule } from '@angular/forms';


const API_HOST = 'https://localhost:7286';
const UPLOADS_BASE = `${API_HOST}/uploads`;

@Component({
  standalone: true,
  selector: 'app-user-details',
  imports: [CommonModule, RouterModule,  FormsModule,],
  templateUrl: './user-details.component.html',
  styleUrls: ['./user-details.component.scss'],
})
export class UserDetailsComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApplicationUserService);

  loading = true;
  deleting = false;
  error = '';
  deleteError = '';
  confirmOpen = false;

  id!: number;
  user: ApplicationUserDto | null = null;

  // ====== Nouveau: contenu dynamique pré-calculé ======
  horoscopeMsg = '';
  wishes: string[] = [];

  /* ===== Quote (section top) ===== */
  readonly passionQuote =
    'Work with passion, or don’t ship it. Craft, test, refine — repeat until it feels inevitable.';

  ngOnInit(): void {
    this.id = Number(this.route.snapshot.paramMap.get('id'));
    this.fetch();
  }

  fetch(): void {
    this.loading = true;
    this.error = '';
    this.api.getById(this.id)
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (u) => {
          // ===== ROLES ===== tri léger pour l’affichage (DisplayName > Name)
          if (Array.isArray(u?.roles)) {
            u.roles = [...u.roles].sort((a, b) => {
              const ax = (a.displayName || a.name || '').toLowerCase();
              const bx = (b.displayName || b.name || '').toLowerCase();
              return ax.localeCompare(bx);
            });
          }

          this.user = u;

          // contenu dynamique (inchangé)
          const seed = this.makeSeedForToday();
          this.horoscopeMsg = this.pickHoroscope(seed);
          this.wishes = this.pickWishes(seed, 3);
        },
        error: (err) => (this.error = err?.error?.message || 'Failed to load user.'),
      });
  }

  askDelete(): void { this.deleteError = ''; this.confirmOpen = true; }
  cancelDelete(): void { this.confirmOpen = false; this.deleteError = ''; }

  confirmDelete(): void {
    if (!this.user) return;
    this.deleting = true;
    this.deleteError = '';
    this.api.delete(this.user.id)
      .pipe(finalize(() => (this.deleting = false)))
      .subscribe({
        next: () => this.router.navigate(['/app-users']),
        error: (err) => this.deleteError = err?.error?.message || 'Deletion failed. Please try again.',
      });
  }

  /* ===== UI helpers ===== */
  avatarUrl(): string | null {
    const f = this.user?.profileImageFileName?.trim();
    return f ? `${UPLOADS_BASE}/${encodeURIComponent(f)}` : null;
  }

  onImgError(ev: Event): void {
    const img = ev.target as HTMLImageElement | null;
    if (img) img.style.display = 'none';
  }

  initials(): string {
    const name = this.user?.fullName || this.user?.userName || '';
    const parts = name.trim().split(/\s+/).slice(0, 2);
    return parts.map(p => p[0]?.toUpperCase() || '').join('');
  }

  back(): void { this.router.navigate(['/app-users']); }

  /* ===== ROLES ===== getters utilitaires pour l’affichage ===== */
  get roles() {
    return this.user?.roles ?? [];
  }

  get rolesCount(): number {
    if (!this.user) return 0;
    if (typeof this.user.rolesCount === 'number') return this.user.rolesCount!;
    return Array.isArray(this.user.roles) ? this.user.roles.length : 0;
  }

  hasRoles(): boolean {
    return this.rolesCount > 0;
  }

  roleBadgeText(r: { displayName?: string | null; name?: string | null; code?: string | null }): string {
    return (r.displayName?.trim() || r.name?.trim() || r.code?.trim() || '').trim() || '—';
  }

  roleBadgeTitle(r: any): string {
    // tooltip friendly
    const name = r?.name ?? '';
    const code = r?.code ? ` • ${r.code}` : '';
    return `${name}${code}`;
  }

  /* ===== Birth date derived values ===== */
  private birthDate(): Date | null {
    const iso = this.user?.dateOfBirth;
    if (!iso) return null;
    const d = new Date(iso);
    return isNaN(d.getTime()) ? null : d;
  }

  age(): number | null {
    const d = this.birthDate();
    if (!d) return null;
    const today = new Date();
    let years = today.getFullYear() - d.getFullYear();
    const m = today.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < d.getDate())) years--;
    return Math.max(0, years);
  }

  zodiac(): string | null {
    const d = this.birthDate();
    if (!d) return null;
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const edges: { from: number; sign: string }[] = [
      { from: 120, sign: 'Aquarius' },
      { from: 219, sign: 'Pisces' },
      { from: 321, sign: 'Aries' },
      { from: 420, sign: 'Taurus' },
      { from: 521, sign: 'Gemini' },
      { from: 621, sign: 'Cancer' },
      { from: 723, sign: 'Leo' },
      { from: 823, sign: 'Virgo' },
      { from: 923, sign: 'Libra' },
      { from: 1023, sign: 'Scorpio' },
      { from: 1122, sign: 'Sagittarius' },
      { from: 1222, sign: 'Capricorn' },
    ];
    const mmdd = m * 100 + day;
    let sign = 'Capricorn';
    for (const e of edges) if (mmdd >= e.from) sign = e.sign;
    return sign;
  }

  /* ======= dynamique (inchangé) ======= */
  private makeSeedForToday(): number {
    const uid = this.user?.id ?? this.id ?? 0;
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const key = `${uid}-${y}${String(m).padStart(2,'0')}${String(d).padStart(2,'0')}`;
    return this.hashString32(key);
  }
  private hashString32(s: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  private rng(seedObj: {v:number}): number {
    seedObj.v = (seedObj.v * 1664525 + 1013904223) >>> 0;
    return seedObj.v / 0x100000000;
  }
  private shuffle<T>(arr: T[], seed: number): T[] {
    const a = [...arr];
    const s = { v: seed >>> 0 };
    for (let i = a.length - 1; i > 0; i--) {
      const r = this.rng(s);
      const j = Math.floor(r * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  private pickK<T>(pool: T[], k: number, seed: number): T[] {
    if (k <= 0) return [];
    if (pool.length <= k) return this.shuffle(pool, seed);
    return this.shuffle(pool, seed).slice(0, k);
  }
  private pickHoroscope(seed: number): string {
    const sign = this.zodiac();
    const generic = [
      'Share your light; today rewards small acts of focus.',
      'Protect a 90-minute deep-work block — it will pay off.',
      'A tiny improvement on a critical path beats a big detour.',
      'Tidy the edges; clarity follows clean boundaries.',
    ];
    const lines: Record<string, string[]> = {
      Aries: ['Channel your drive into one high-impact task.','A bold conversation unlocks progress.','Prototype first, debate later.'],
      Taurus: ['Stability grows from one neat checklist.','Say no once to protect your focus.','Polish a core workflow.'],
      Gemini: ['Write it down — a note becomes a roadmap.','Pair up; collaboration multiplies speed.','Ask one sharp question today.'],
      Cancer: ['Declutter your space to declutter your mind.','Nurture a key relationship.','Energy follows attention — choose carefully.'],
      Leo: ['Show your work; visibility attracts allies.','Polish one detail to make it shine.','Lead by example in one small ritual.'],
      Virgo: ['Automate a repetitive step — future-you smiles.','Checklist first, execution second.','Refactor the thing you keep postponing.'],
      Libra: ['Balance meetings with maker time — defend it.','Seek the elegant compromise.','Design for clarity, not complexity.'],
      Scorpio: ['Mute distractions — an hour of depth compounds.','Refactor something you secretly dislike.','Hard truths now, smoother road later.'],
      Sagittarius: ['Explore a new tool; curiosity sparks momentum.','Ship a tiny experiment.','Aim far, step small, repeat.'],
      Capricorn: ['Structure wins — schedule, then execute.','Move one strategic rock, not ten pebbles.','Trust the boring habits.'],
      Aquarius: ['Share a prototype; feedback will surprise you.','Reconnect with your why.','Invent the rule you wish existed.'],
      Pisces: ['Sketch the vision; clarity will follow.','Protect your energy with gentle boundaries.','Let intuition pick the first step.'],
    };
    const pool = sign ? (lines[sign] ?? generic) : generic;
    const s = { v: (seed ^ 0x9e3779b9) >>> 0 };
    const idx = Math.floor(this.rng(s) * pool.length);
    return pool[idx] ?? generic[0];
  }
  private pickWishes(seed: number, count: number): string[] {
    const name = (this.user?.fullName || this.user?.userName || '').split(/\s+/)[0] || 'friend';
    const age = this.age();
    const base: string[] = [
      `May your day feel light and kind, ${name}.`,
      `May peace settle gently in your heart, ${name}.`,
      `Today, let joy choose you as much as you choose it.`,
      `May every breath bring calm and clarity.`,
      `May an unexpected smile brighten your path.`,
      `May your steps lead you toward serenity.`,
      `Let gratitude open invisible doors.`,
      `Receive the tenderness of the present moment.`,
      `May your energy be soft yet steady.`,
      `May your spirit feel as light as air.`,
      `Let your thoughts bloom like a quiet garden.`,
      `Welcome the light—let the rest drift away.`,
      `May your morning taste like simple happiness.`,
      `May your heart remember what truly matters.`,
      `Let kindness find you and stay close.`,
      `Make space for gentle moments today.`,
      `May good luck wink at you from time to time.`,
      `Let the music of the day lift you up.`,
      `May simplicity be your sweetest richness.`,
      `One step at a time—with your whole heart.`,
      `Let your smile be your favorite amulet.`,
      `May the day pleasantly surprise you.`,
      `May inner peace be your superpower.`,
      `Breathe—you are exactly where you need to be.`,
      `May hope hold your hand all day.`,
      `Let your soul rest in the present.`,
      `May softness accompany you until night.`,
      `Today, choose what makes you feel good.`,
      `Celebrate every small win with warmth.`,
      `May the universe quietly conspire for your joy.`,
      `Let your laughter be contagious—especially to yourself.`,
      `May the morning’s light stay with you all day.`,
      `May the kindness you share echo back to you.`,
      `Let calmness build a little nest within you.`,
      `May happy memories wave hello.`,
      `Gift yourself a moment that’s just for you.`,
      `Invite your dreams into the here and now.`,
      `May the weather of your heart be clear and bright.`,
      `Let comfort wrap around you like a warm shawl.`,
      `May your joy be simple, true, and obvious.`,
      `May good fortune find you without being chased.`,
      `Today, let heavy things grow lighter.`,
      `May life surprise you with its gentleness.`,
      `Let peace feel like second nature.`,
      `May sweet synchronicities cross your path.`,
      `May your eyes catch beauty in small details.`,
      `Let your heart beat to the rhythm of joy.`,
      `May your evening be soft and restorative.`,
      `May every “little nothing” become a “quiet everything.”`,
      `Let love—of self, of others, of life—carry you.`,
      `May the light within you stay bright, no matter what.`,
      `May the day end with a calm, satisfied smile.`,
      `Let your quiet be stronger than the world’s noise.`,
      `May luck kiss you without warning.`,
      `Let the present moment be your peaceful shelter.`,
      `Today, be gentle with yourself.`,
      `May the world’s tenderness find you, ${name}.`,
      `May a joyful coincidence color your day.`,
      `Let your thoughts be clear and light.`,
      `May gratitude open windows of joy.`,
      `Let trust be your inner sunshine.`,
      `Remember: you are already enough.`,
      `May each breath bring you closer to ease.`,
      `May your heart feel spacious and free.`,
      `Let calm courage guide your choices today.`,
      `May kindness meet you at every corner.`,
      `May your rest tonight be deep and sweet.`,
    ];
    if (age !== null && age % 5 === 0) base.push(`Milestone year vibes (${age})—wishing you radiant joy!`);
    if (age !== null && age < 25) base.push('Dream boldly and protect your peace gently.');
    if (age !== null && age >= 40) base.push('May your wisdom make today feel lighter and brighter.');
    return this.pickK(base, count, seed);
  }

  manageUserClaims(): void {
    this.router.navigate(['/user', this.id, 'claims']);
  }



// ===== (dans la classe UserDetailsComponent) =====

// --- état UI pour la section "Roles of this user"
roleQ = '';                                 // filtre texte
roleSortKey: 'displayName'|'name' = 'displayName';
roleSortAsc: boolean = true;

// bouton Manage Roles (navigue vers la page de gestion)
manageUserRoles(): void {
  this.router.navigate(['/user', this.id, 'roles']);
}

// compteur pratique


// liste filtrée + triée (client-side) des rôles du user
get filteredRoles(): RoleDto[] {
  const roles = (this.user?.roles ?? []).slice();
  if (!roles.length) return roles;

  const term = this.roleQ.trim().toLowerCase();
  let arr = roles;

  if (term) {
    arr = arr.filter(r =>
      (r.displayName ?? r.name ?? '').toLowerCase().includes(term) ||
      (r.name ?? '').toLowerCase().includes(term) ||
      (r.code ?? '').toLowerCase().includes(term)
    );
  }

  const mul = this.roleSortAsc ? 1 : -1;
  arr.sort((a, b) => {
    const av = (this.roleSortKey === 'displayName'
      ? (a.displayName ?? a.name ?? '')
      : (a.name ?? a.displayName ?? '')
    ).toLowerCase();
    const bv = (this.roleSortKey === 'displayName'
      ? (b.displayName ?? b.name ?? '')
      : (b.name ?? b.displayName ?? '')
    ).toLowerCase();
    return av.localeCompare(bv) * mul;
  });

  return arr;
}

toggleRoleSort(key: 'displayName'|'name') {
  if (this.roleSortKey === key) this.roleSortAsc = !this.roleSortAsc;
  else { this.roleSortKey = key; this.roleSortAsc = true; }
}

trackByRole(_index: number, r: RoleDto) {
    return r?.id ?? r?.code ?? r?.name ?? _index;
  }

}
