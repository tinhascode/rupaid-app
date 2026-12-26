import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { Session } from './core/session';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Entrar | Rupaid',
    canActivate: [() => !inject(Session).token || inject(Router).parseUrl('/resumo')],
    loadComponent: () => import('./login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivateChild: [() => !!inject(Session).token || inject(Router).parseUrl('/login')],
    loadComponent: () => import('./shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'resumo' },
      {
        path: 'resumo',
        title: 'Resumo | Rupaid',
        loadComponent: () => import('./dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'gastos',
        title: 'Gastos | Rupaid',
        loadComponent: () => import('./expenses/expenses').then((m) => m.Expenses),
      },
      {
        path: 'investimentos',
        title: 'Investimentos | Rupaid',
        loadComponent: () => import('./investments/investments').then((m) => m.Investments),
      },
      {
        path: 'categorias',
        title: 'Categorias | Rupaid',
        loadComponent: () => import('./categories/categories').then((m) => m.Categories),
      },
      {
        path: 'perfil',
        title: 'Meu perfil | Rupaid',
        loadComponent: () => import('./profile/profile').then((m) => m.Profile),
      },
    ],
  },
  { path: '**', redirectTo: 'resumo' },
];
