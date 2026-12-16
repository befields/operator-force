/**
 * Which edition this build is. `vite build` makes the Red Hat edition; `vite build --mode open`
 * makes the general edition: no Red Hat logo and no product logos. Product names in the copy stay,
 * because they are facts about those products. The Fedora fighters and the fedora glyphs are
 * original art and stay in both. Vite replaces import.meta.env.MODE at build time, so the other
 * edition's code and the logo files are left out of the bundle.
 */
export const OPEN_EDITION = import.meta.env.MODE === 'open';
