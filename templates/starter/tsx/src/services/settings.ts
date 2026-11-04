import { Injectable, reactive,effect } from '@motifx/core';

/** `system` follows the operating system; the rest are the design system's themes. */
export type Theme = 'system' | 'light' | 'dark';
export type Density = 'comfortable' | 'compact';

export const THEMES: readonly Theme[] = ['system', 'light', 'dark'];
export const DENSITIES: readonly Density[] = ['comfortable', 'compact'];

const STORAGE_KEY = 'settings';

interface Stored {
  theme?: Theme;
  density?: Density;
}

function stored(): Stored {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Stored;
    return {
      theme: THEMES.includes(value.theme as Theme) ? value.theme : undefined,
      density: DENSITIES.includes(value.density as Density) ? value.density : undefined,
    };
  } catch {
    return {};
  }
}

/**
 * Theme and density. The design system reads them as attributes on `<html>`
 * (`data-theme`, `data-density`): no theme logic lives in components or CSS.
 */
@Injectable({ lifetime: 'singleton' })
export class SettingsService {
  readonly state = reactive({ theme: stored().theme ?? 'system', density: stored().density ?? 'comfortable' });

  constructor() {
    this.apply();
    effect(()=>{this.apply()})
  }

  setTheme(theme: Theme): void {
    this.state.theme = theme;
    this.save();
  }

  setDensity(density: Density): void {
    this.state.density = density;
    this.save();
  }

  private save(): void {
    this.apply();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: this.state.theme, density: this.state.density }));
    } catch {}
  }

  private apply(): void {
    const root = document.documentElement;
    if (this.state.theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = this.state.theme;
    if (this.state.density === 'comfortable') delete root.dataset.density;
    else root.dataset.density = this.state.density;
  }
}
