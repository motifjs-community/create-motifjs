import { Injectable, reactive, effect } from '@motifx/core';

/** `system` follows the operating system; the rest are the design system's themes. */

export const THEMES = ['system', 'light', 'dark'];
export const DENSITIES = ['comfortable', 'compact'];

const STORAGE_KEY = 'settings';

function stored() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return {
      theme: THEMES.includes(value.theme) ? value.theme : undefined,
      density: DENSITIES.includes(value.density) ? value.density : undefined,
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
  state = reactive({ theme: stored().theme ?? 'system', density: stored().density ?? 'comfortable' });

  constructor() {
    this.apply();
    effect(() => {
      this.apply();
    });
  }

  setTheme(theme) {
    this.state.theme = theme;
    this.save();
  }

  setDensity(density) {
    this.state.density = density;
    this.save();
  }

  save() {
    this.apply();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: this.state.theme, density: this.state.density }));
    } catch {}
  }

  apply() {
    const root = document.documentElement;
    if (this.state.theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = this.state.theme;
    if (this.state.density === 'comfortable') delete root.dataset.density;
    else root.dataset.density = this.state.density;
  }
}
