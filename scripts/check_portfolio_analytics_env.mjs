// Prints configuration status only. Never prints secret values or database URLs.
const required = ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'JWT_SECRET', 'ADMIN_PASSWORD'];
let valid = true;
for (const name of required) {
  const present = Boolean(process.env[name]?.trim());
  console.log(`${name}: ${present ? 'configured' : 'MISSING'}`);
  if (!present) valid = false;
}
if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
  let urlValid = false;
  try { urlValid = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).protocol === 'https:'; } catch {}
  console.log(`SUPABASE_URL_FORMAT: ${urlValid ? 'valid HTTPS URL' : 'INVALID'}`);
  valid &&= urlValid;
}
if (process.env.SUPABASE_SERVICE_ROLE_KEY?.startsWith('sb_publishable_')) {
  console.log('SUPABASE_SERVICE_ROLE_KEY: INVALID (a public key was configured in the server-only slot)');
  valid = false;
}
console.log('Production environment values must be checked on the hosting provider separately.');
process.exitCode = valid ? 0 : 1;
