import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../database/db.js';
import { runMigrations } from '../database/migrate.js';
import { generateSecureToken, hashPassword } from '../utils/crypto.js';

async function main() {
  const [, , identifierArg, fullNameArg, mobileArg] = process.argv;
  if (!identifierArg) {
    console.log('Usage: npm run create-admin -- <email-or-mobile> [fullName] [mobileNumber]');
    console.log('Creates or promotes an account to administrator (signs in with Email or WhatsApp code, no password needed).');
    process.exit(1);
  }

  const db = getDb();
  await runMigrations(db);
  const now = new Date().toISOString();
  const raw = identifierArg.trim();
  const isEmail = raw.includes('@');
  const email = isEmail ? raw.toLowerCase() : `${raw.replace(/[^0-9]/g, '')}@tharoo.shop`;
  const mobile = isEmail ? (mobileArg || `9999${Math.floor(100000 + Math.random() * 900000)}`) : raw.replace(/[\s\-]/g, '');

  let user = await db.get<{ id: string; full_name: string }>(
    'SELECT id, full_name FROM users WHERE email = ? OR mobile_number = ?',
    [email, mobile]
  );

  if (!user) {
    const id = uuidv4();
    const passwordHash = await hashPassword(generateSecureToken(24));
    const fullName = fullNameArg || 'THAROO Administrator';

    await db.run(
      `INSERT INTO users (id, full_name, mobile_number, email, password_hash, email_verified, mobile_verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?)`,
      [id, fullName, mobile, email, passwordHash, now, now]
    );
    await db.run(
      `INSERT INTO user_addresses (id, user_id, full_address, pin_code, district, state, is_primary, created_at, updated_at)
       VALUES (?, ?, 'THAROO HQ', '682001', 'Ernakulam', 'Kerala', 1, ?, ?)`,
      [uuidv4(), id, now, now]
    );
    await db.run('INSERT INTO notification_preferences (id, user_id, updated_at) VALUES (?, ?, ?)', [uuidv4(), id, now]);
    user = { id, full_name: fullName };
  }

  const existingAdmin = await db.get('SELECT id FROM admin_users WHERE user_id = ?', [user.id]);
  if (!existingAdmin) {
    await db.run(
      `INSERT INTO admin_users (id, user_id, role, is_active, created_at, updated_at)
       VALUES (?, ?, 'super_admin', 1, ?, ?)`,
      [uuidv4(), user.id, now, now]
    );
  } else {
    await db.run('UPDATE admin_users SET is_active = 1, updated_at = ? WHERE user_id = ?', [now, user.id]);
  }

  console.log(`Administrator access granted to ${raw} (${user.full_name})`);
  await db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
