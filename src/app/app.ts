import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Preferences } from './core/preferences';
import { Brand } from './ui/brand';

@Component({
  imports: [RouterOutlet, Brand],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected showIntro = false;

  protected finishIntro(event: AnimationEvent) {
    if (event.target === event.currentTarget) this.showIntro = false;
  }

  constructor() {
    const preferences = inject(Preferences);
    if (
      preferences.settings().reduceMotion ||
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    )
      return;
    try {
      this.showIntro = !sessionStorage.getItem('rupaid.intro');
      sessionStorage.setItem('rupaid.intro', '1');
    } catch {
      // Storage may be disabled in private browsing.
    }
  }
}
