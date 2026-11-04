/**
 * The one place the @motifx version lives. Templates write it as the
 * {{motifxVersion}} token; tests enforce that no template pins its own copy.
 *
 * 1.2.0-rc.24 is a prerelease published under the npm tag `next`, so it is
 * pinned exactly — a ^1.2.0 range would not match it. For the final release,
 * change this line only.
 */
export const MOTIFX_VERSION = '1.2.0-rc.24';
