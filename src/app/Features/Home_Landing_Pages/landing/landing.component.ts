// src/app/Features/landing/landing.component.ts
import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { trigger, transition, style, animate, query, stagger, keyframes } from '@angular/animations';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss'],
  animations: [
    trigger('floatAnimation', [
      transition('* => *', [
        query('.float-item', [
          style({ opacity: 0, transform: 'translateY(50px)' }),
          stagger('100ms', [
            animate('800ms ease-out', 
              keyframes([
                style({ opacity: 0, transform: 'translateY(50px)', offset: 0 }),
                style({ opacity: 1, transform: 'translateY(-10px)', offset: 0.7 }),
                style({ opacity: 1, transform: 'translateY(0)', offset: 1 })
              ])
            )
          ])
        ], { optional: true })
      ])
    ]),
    trigger('slideIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateX(-50px)' }),
        animate('600ms ease-out', style({ opacity: 1, transform: 'translateX(0)' }))
      ])
    ])
  ]
})
export class LandingComponent implements OnInit, OnDestroy {
  private router = inject(Router);

  currentSlide = signal(0);
  autoRotateInterval: any;

  // Floating images with random positions
  floatingImages = signal([
    { src: 'assets/images/coficab-factory-1.jpg', x: 10, y: 20, delay: 0 },
    { src: 'assets/images/coficab-production-1.png', x: 70, y: 15, delay: 1 },
    { src: 'assets/images/coficab-cables-1.jpg', x: 25, y: 60, delay: 2 },
    { src: 'assets/images/coficab-quality-1.jpg', x: 80, y: 55, delay: 3 },
    { src: 'assets/images/coficab-innovation-1.jpg', x: 45, y: 35, delay: 4 }
  ]);

  // Coficab History
  historyTimeline = signal([
    { year: '1992', title: 'Foundation', description: 'Coficab established in Tunisia' },
    { year: '1995', title: 'European Expansion', description: 'First manufacturing plant in Europe' },
    { year: '2000', title: 'Global Leader', description: 'Became world leader in automotive cables' },
    { year: '2010', title: 'Innovation Era', description: 'Launch of high-performance cables' },
    { year: '2020', title: 'Sustainability', description: 'Strong commitment to green manufacturing' },
    { year: '2023', title: 'Digital Transformation', description: 'MES system implementation' }
  ]);

  // MES Features inspired by SAP PP
  mesFeatures = signal([
    {
      icon: 'fa-solid fa-chart-line',
      title: 'Production Planning',
      description: 'Advanced resource optimization and production scheduling',
      benefits: ['Reduced downtime', 'Better machine utilization', 'Realistic scheduling']
    },
    {
      icon: 'fa-solid fa-gears',
      title: 'Real-Time Control',
      description: 'Live monitoring of production progress and performance',
      benefits: ['Immediate anomaly detection', 'Rapid decision making', 'Complete traceability']
    },
    {
      icon: 'fa-solid fa-clipboard-check',
      title: 'Quality Management',
      description: 'Integrated quality control throughout the manufacturing process',
      benefits: ['Reduced defects', 'Standards compliance', 'Continuous improvement']
    },
    {
      icon: 'fa-solid fa-boxes-stacked',
      title: 'Inventory Management',
      description: 'Optimized stock levels and raw materials management',
      benefits: ['Lower storage costs', 'Stockout prevention', 'Optimal rotation']
    },
    {
      icon: 'fa-solid fa-robot',
      title: 'Predictive Maintenance',
      description: 'Failure anticipation and maintenance planning',
      benefits: ['Increased availability', 'Reduced maintenance costs', 'Downtime prevention']
    },
    {
      icon: 'fa-solid fa-bolt',
      title: 'OEE Performance',
      description: 'Automatic calculation of Overall Equipment Effectiveness',
      benefits: ['Accurate performance measurement', 'Bottleneck identification', 'Continuous improvement']
    }
  ]);

  // Impressive statistics
  stats = signal([
    { number: '25+', label: 'Years of Experience', icon: 'fa-solid fa-calendar' },
    { number: '15', label: 'Factories Worldwide', icon: 'fa-solid fa-industry' },
    { number: '5000+', label: 'Employees', icon: 'fa-solid fa-users' },
    { number: '95%', label: 'Quality Rate', icon: 'fa-solid fa-award' }
  ]);

  ngOnInit() {
    this.startAutoRotate();
  }

  ngOnDestroy() {
    if (this.autoRotateInterval) {
      clearInterval(this.autoRotateInterval);
    }
  }

  startAutoRotate() {
    this.autoRotateInterval = setInterval(() => {
      this.currentSlide.set((this.currentSlide() + 1) % this.mesFeatures().length);
    }, 1000);
  }

  goToSlide(index: number) {
    this.currentSlide.set(index);
    if (this.autoRotateInterval) {
      clearInterval(this.autoRotateInterval);
    }
    this.startAutoRotate();
  }

  navigateToSignUp() {
    this.router.navigate(['/sign-up']);
  }

  navigateToSignIn() {
    this.router.navigate(['/sign-in']);
  }
}