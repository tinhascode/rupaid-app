import { DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';

interface Settings {
  dark: boolean;
  hideAmounts: boolean;
  reduceMotion: boolean;
}

const key = 'rupaid.preferences';

function loadSettings(): Settings {
  const defaults = { dark: false, hideAmounts: false, reduceMotion: false };
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    return {
      dark: saved?.dark === true,
      hideAmounts: saved?.hideAmounts === true,
      reduceMotion: saved?.reduceMotion === true,
    };
  } catch {
    return defaults;
  }
}

@Injectable({ providedIn: 'root' })
export class Preferences {
  private readonly state = signal(loadSettings());
  readonly settings = this.state.asReadonly();

  constructor() {
    const root = inject(DOCUMENT).documentElement;
    effect(() => {
      const { dark, reduceMotion } = this.settings();
      root.dataset['theme'] = dark ? 'dark' : 'light';
      root.classList.toggle('reduce-motion', reduceMotion);
    });
  }

  toggle(option: keyof Settings) {
    this.state.update((current) => ({ ...current, [option]: !current[option] }));
    try {
      localStorage.setItem(key, JSON.stringify(this.settings()));
    } catch {
      // Keep preferences in memory when browser storage is unavailable.
    }
  }
}
