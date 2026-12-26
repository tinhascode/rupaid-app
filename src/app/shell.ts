import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideChartLine,
  LucideLayoutDashboard,
  LucideMoon,
  LucidePlus,
  LucideReceiptText,
  LucideShapes,
  LucideSun,
  LucideUserRound,
} from '@lucide/angular';
import { Preferences } from './core/preferences';
import { Brand } from './ui/brand';
import { ExpenseEditor } from './expenses/expense-editor';

@Component({
  imports: [
    Brand,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ExpenseEditor,
    LucideChartLine,
    LucideLayoutDashboard,
    LucideMoon,
    LucideSun,
    LucideUserRound,
    LucidePlus,
    LucideReceiptText,
    LucideShapes,
  ],
  template: `
    <header>
      <a routerLink="/resumo" aria-label="Rupaid — resumo"><app-brand /></a>
      <nav aria-label="Principal">
        <a routerLink="/resumo" routerLinkActive="active" ariaCurrentWhenActive="page">
          <svg lucideLayoutDashboard /> Resumo
        </a>
        <a routerLink="/gastos" routerLinkActive="active" ariaCurrentWhenActive="page">
          <svg lucideReceiptText /> Gastos
        </a>
        <a routerLink="/investimentos" routerLinkActive="active" ariaCurrentWhenActive="page">
          <svg lucideChartLine /> Investir
        </a>
        <a routerLink="/categorias" routerLinkActive="active" ariaCurrentWhenActive="page">
          <svg lucideShapes /> Categorias
        </a>
        <button class="btn" (click)="creating.set(true)"><svg lucidePlus /> Novo gasto</button>
      </nav>
      <div class="account">
        @let dark = preferences.settings().dark;
        <button
          class="theme"
          [attr.aria-label]="dark ? 'Ativar modo claro' : 'Ativar modo escuro'"
          [title]="dark ? 'Ativar modo claro' : 'Ativar modo escuro'"
          (click)="preferences.toggle('dark')"
        >
          @if (dark) {
            <svg lucideSun />
          } @else {
            <svg lucideMoon />
          }
          <span>{{ dark ? 'Modo claro' : 'Modo escuro' }}</span>
        </button>
        <a routerLink="/perfil" routerLinkActive="active" ariaCurrentWhenActive="page">
          <svg lucideUserRound /> Perfil
        </a>
      </div>
    </header>
    <main><router-outlet /></main>
    @if (creating()) {
      <app-expense-editor (closed)="creating.set(false)" />
    }
  `,
  styles: `
    header,
    nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: var(--papel);
    }
    header {
      padding: 12px 5vw;
      border-bottom: 1px solid var(--linha);
    }
    app-brand {
      width: 126px;
    }
    nav {
      position: fixed;
      inset: auto 0 0;
      z-index: 2;
      border-top: 1px solid var(--linha);
      padding: 8px 2vw calc(8px + env(safe-area-inset-bottom));
      gap: 3px;
    }
    nav a,
    nav button {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
      font-size: clamp(0.62rem, 2.75vw, 0.78rem);
      font-weight: 600;
      border-radius: 13px;
      padding: 8px 2px;
      white-space: nowrap;
    }
    nav a {
      color: var(--suave);
    }
    .account {
      display: flex;
      gap: 6px;
    }
    .account > * {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      border-radius: 13px;
      min-height: 44px;
      min-width: 44px;
      font-size: 0.86rem;
      font-weight: 600;
    }
    .theme span {
      display: none;
    }
    .account a {
      padding-inline: 12px;
      background: var(--fundo);
    }
    .account > :hover,
    .account a.active,
    nav a.active,
    nav a:hover {
      background: var(--menta);
      color: var(--destaque);
    }
    nav button {
      background: var(--broto);
      color: var(--mata);
      padding-inline: 6px;
    }
    nav button:hover {
      background: #b9e955;
    }
    main {
      max-width: 1200px;
      margin: auto;
      padding: 24px 4vw calc(110px + env(safe-area-inset-bottom));
    }
    @media (min-width: 850px) {
      :host {
        padding-left: 232px;
      }
      header {
        width: 232px;
        position: fixed;
        inset: 0 auto 0 0;
        flex-direction: column;
        align-items: stretch;
        padding: 42px 22px 26px;
        border-right: 1px solid var(--linha);
        overflow-y: auto;
      }
      app-brand {
        margin-left: 12px;
        width: 150px;
      }
      nav {
        position: static;
        flex-direction: column;
        align-items: stretch;
        gap: 8px;
        padding: 0;
        margin: 54px 0 auto;
        border: 0;
      }
      nav a,
      nav button {
        flex-direction: row;
        font-size: 0.9rem;
        padding: 14px 16px;
        gap: 12px;
      }
      nav button {
        margin-top: 20px;
      }
      .account {
        flex-direction: column;
        padding-top: 16px;
        margin-top: 28px;
        border-top: 1px solid var(--linha);
      }
      .account > * {
        justify-content: flex-start;
        padding-left: 16px;
        gap: 12px;
      }
      .theme span {
        display: inline;
      }
      main {
        padding-block: 44px;
      }
    }
  `,
})
export class Shell {
  protected readonly preferences = inject(Preferences);
  protected readonly creating = signal(false);
}
