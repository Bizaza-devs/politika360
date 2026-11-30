/** Prefix a /public path with the deploy base path (GitHub Pages serves under /politika360). */
export const asset = (path: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;
