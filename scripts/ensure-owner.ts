/**
 * Create the first owner account from ADMIN_EMAIL / ADMIN_PASSWORD.
 *
 * Runs on every start and does nothing once any account exists, so it is the
 * bridge out of the old single-credential setup rather than a standing back
 * door. Prints status only - never the password.
 *
 *   npm run db:owner
 */
import 'dotenv/config';
import { closeDb } from '../db';
import { ensureBootstrapOwner, userCount } from '../lib/data/accounts';

async function main() {
  const before = await userCount();
  const result = await ensureBootstrapOwner();

  if (result.created) {
    console.log(
      `Owner account created for ${result.email}, with access to ` +
        `${result.restaurants} restaurant${result.restaurants === 1 ? '' : 's'}.`,
    );
    console.log('  Its password is the ADMIN_PASSWORD from your .env file.');
    console.log('  Change it in the dashboard: Profile -> Your account.');
  } else if (result.reason === 'already_has_users') {
    console.log(
      `Owner accounts in place (${before} account${before === 1 ? '' : 's'}).`,
    );
  } else {
    console.log(
      'No owner account, and no ADMIN_EMAIL / ADMIN_PASSWORD in .env to make one from.',
    );
    console.log('  Add both, then run: npm run db:owner');
  }
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => closeDb().catch(() => {}));
