/**
 * The one place the @motifx version lives. Templates write it as the
 * {{motifxVersion}} token; tests enforce that no template pins its own copy.
 *
 * Pinned exactly, so a new project gets the version the templates were tested
 * with. To move to another release, change this line only.
 */
export const MOTIFX_VERSION = '2.0.0';
