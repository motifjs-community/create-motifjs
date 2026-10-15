/**
 * npm package name rules for new packages: lowercase, URL-safe, no leading
 * dot or underscore, at most 214 characters, optional @scope/ prefix.
 * Returns an error message, or undefined when the name is valid.
 */
export function validateProjectName(name: string): string | undefined {
  if (!name) return 'Project name is required.';
  if (name.length > 214) return 'Project name must be at most 214 characters.';
  if (name !== name.toLowerCase()) return 'Project name must be lowercase.';
  if (name !== name.trim()) return 'Project name must not start or end with spaces.';
  if (/[~'!()*\s]/.test(name)) return "Project name must not contain spaces or ~ ' ! ( ) *.";
  if (name !== encodeURIComponent(name).replace(/%40/g, '@').replace(/%2F/gi, '/')) {
    return 'Project name must contain only URL-safe characters.';
  }
  const scoped = /^@([^/]+)\/([^/]+)$/.exec(name);
  const scope = scoped?.[1];
  const bare = scoped ? scoped[2] : name;
  if (scoped === null && name.includes('/')) return 'Only @scope/name may contain a slash.';
  if (scope !== undefined && (scope === '' || scope.startsWith('.') || scope.startsWith('_'))) {
    return 'The scope must not be empty or start with . or _';
  }
  if (bare === '' || bare.startsWith('.') || bare.startsWith('_')) {
    return 'Project name must not be empty or start with . or _';
  }
  if (bare === 'node_modules' || bare === 'favicon.ico') return `"${bare}" is not a valid package name.`;
  return undefined;
}

/** The directory a project named `name` is created in: scoped names drop the scope. */
export function directoryFor(name: string): string {
  return name.startsWith('@') ? name.split('/')[1] : name;
}
