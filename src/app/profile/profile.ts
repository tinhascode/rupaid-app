import { Component, inject } from '@angular/core';
import {
  LucideEyeOff,
  LucideLogOut,
  LucideMoon,
  LucideSparkles,
  LucideUserRound,
} from '@lucide/angular';
import { Preferences } from '../core/preferences';
import { Session } from '../core/session';

@Component({
  imports: [LucideEyeOff, LucideLogOut, LucideMoon, LucideSparkles, LucideUserRound],
  template: `
    <div class="stack">
      <h1>Meu perfil</h1>
      <div class="profile-grid">
        <section class="card account">
          <div class="row">
            <div class="avatar" aria-hidden="true">
              @if (session.email) {
                {{ session.email.charAt(0).toUpperCase() }}
              } @else {
                <svg lucideUserRound />
              }
            </div>
            <div class="grow">
              <h2>Conta pessoal</h2>
              @if (session.email) {
                <small>{{ session.email }}</small>
              }
            </div>
          </div>
          <button class="link" (click)="session.logout()">
            <svg lucideLogOut /> Sair da conta
          </button>
        </section>
        <section class="card">
          <h2>Preferências do app</h2>
          <p class="muted">As alterações são salvas neste navegador.</p>
          @for (item of options; track item.key) {
            <button
              class="list-item"
              role="switch"
              [attr.aria-checked]="preferences.settings()[item.key]"
              [attr.aria-label]="item.label"
              [attr.aria-describedby]="item.key"
              (click)="preferences.toggle(item.key)"
            >
              <span class="symbol">
                @switch (item.key) {
                  @case ('dark') {
                    <svg lucideMoon />
                  }
                  @case ('hideAmounts') {
                    <svg lucideEyeOff />
                  }
                  @case ('reduceMotion') {
                    <svg lucideSparkles />
                  }
                }
              </span>
              <span class="grow">
                <strong>{{ item.label }}</strong>
                <small [id]="item.key">{{ item.description }}</small>
              </span>
              <span class="switch" aria-hidden="true"></span>
            </button>
          }
        </section>
      </div>
    </div>
  `,
  styleUrl: './profile.scss',
})
export class Profile {
  protected readonly preferences = inject(Preferences);
  protected readonly session = inject(Session);
  protected readonly options = [
    { key: 'dark', label: 'Modo escuro', description: 'Usar o tema escuro em todas as telas.' },
    {
      key: 'hideAmounts',
      label: 'Ocultar valores no resumo',
      description: 'Esconder os valores em reais na tela inicial.',
    },
    {
      key: 'reduceMotion',
      label: 'Reduzir animações',
      description: 'Pular a abertura e reduzir as transições entre telas.',
    },
  ] as const;
}
