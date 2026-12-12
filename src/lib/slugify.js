/**
 * Converts a project title into a clean URL slug.
 * e.g. "My Awesome Project! v2" → "my-awesome-project-v2"
 */
export function slugify(title = "") {
  return title
    .toLowerCase()
    .trim()
    .replace(/['']/g, "")           // remove apostrophes
    .replace(/[^a-z0-9\s-]/g, " ") // replace special chars with space
    .replace(/\s+/g, "-")           // spaces → hyphens
    .replace(/-+/g, "-")            // collapse multiple hyphens
    .replace(/^-|-$/g, "");         // trim leading/trailing hyphens
}
