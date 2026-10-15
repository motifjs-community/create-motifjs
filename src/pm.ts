export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun';

export const PACKAGE_MANAGERS: readonly PackageManager[] = ['npm', 'pnpm', 'yarn', 'bun'];

/**
 * Detects the package manager that launched us from npm_config_user_agent
 * (set by `npm create`, `pnpm create`, `yarn create` and `bun create` alike,
 * e.g. "pnpm/9.12.0 npm/? node/v22.12.0 win32 x64"). Falls back to npm.
 */
export function detectPackageManager(
  userAgent: string | undefined = process.env.npm_config_user_agent,
): PackageManager {
  if (!userAgent) return 'npm';
  const name = userAgent.split('/')[0];
  return (PACKAGE_MANAGERS as readonly string[]).includes(name) ? (name as PackageManager) : 'npm';
}

/** `npm run dev` vs `pnpm dev` vs `yarn dev` vs `bun run dev`. */
export function runCommand(pm: PackageManager): string {
  switch (pm) {
    case 'npm':
      return 'npm run';
    case 'bun':
      // `bun test` would invoke bun's own runner instead of the script, so always go through `bun run`.
      return 'bun run';
    default:
      return pm;
  }
}

/** `npm install` vs `pnpm install` vs `yarn` vs `bun install`. */
export function installCommand(pm: PackageManager): string {
  return pm === 'yarn' ? 'yarn' : `${pm} install`;
}
