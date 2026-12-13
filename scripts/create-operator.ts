/**
 * Create (or promote) a platform operator: an account that can sign in to the
 * Regulr console at admin.<domain>.
 *
 *   npm run platform:operator -- you@example.com "Your Name"
 *
 * The password is typed at a hidden prompt, twice, so it never appears on the
 * command line, in shell history or in any log. Afterwards it offers to take
 * console access away from every other operator, one by one.
 *
 * It writes to whatever DATABASE_URL points at. With the usual .env that is the
 * LIVE database, and it says so before changing anything.
 */
import 'dotenv/config';
import { and, eq, ne } from 'drizzle-orm';
import { closeDb, db } from '../db';
import { users } from '../db/schema';
import { hashPassword, MIN_PASSWORD_LENGTH } from '../lib/password';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Read a line without echoing it. Works in Windows Terminal and PowerShell. */
function askHidden(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) {
      reject(new Error('Run this in a terminal: it needs to ask for the password.'));
      return;
    }
    process.stdout.write(prompt);
    let value = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u0003') {
          // Ctrl+C
          stdin.setRawMode(false);
          process.stdout.write('\n');
          process.exit(130);
        }
        if (ch === '\u0008' || ch === '\u007f') {
          if (value.length) {
            value = value.slice(0, -1);
            process.stdout.write('\b \b');
          }
          continue;
        }
        if (ch >= ' ') {
          value += ch;
          process.stdout.write('*');
        }
      }
    };
    stdin.on('data', onData);
  });
}

function ask(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    process.stdin.once('data', (d) => {
      process.stdin.pause();
      resolve(String(d).trim());
    });
  });
}

async function main() {
  const [rawEmail, ...nameParts] = process.argv.slice(2);
  const email = (rawEmail ?? '').trim().toLowerCase();
  const name = nameParts.join(' ').trim() || null;
  if (!EMAIL.test(email)) {
    console.log('Usage: npm run platform:operator -- you@example.com "Your Name"');
    process.exitCode = 1;
    return;
  }

  const host = (() => {
    try {
      return new URL(process.env.DATABASE_URL ?? '').hostname;
    } catch {
      return '(unknown)';
    }
  })();
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host);
  console.log(`\nDatabase: ${local ? 'local (' + host + ')' : 'LIVE (' + host.replace(/^[^.]+/, '***') + ')'}`);

  const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
  console.log(
    existing
      ? `${email} already has an account${existing.isPlatformAdmin ? ' with console access' : ''}. Its password will be replaced and it gets console access.`
      : `A new console account will be created for ${email}.`,
  );

  const password = await askHidden(`Choose a password (at least ${Math.max(12, MIN_PASSWORD_LENGTH)} characters): `);
  if (password.length < Math.max(12, MIN_PASSWORD_LENGTH)) {
    console.log(`Too short. Use at least ${Math.max(12, MIN_PASSWORD_LENGTH)} characters. Nothing was changed.`);
    process.exitCode = 1;
    return;
  }
  const again = await askHidden('Type it again: ');
  if (again !== password) {
    console.log('The two passwords do not match. Nothing was changed.');
    process.exitCode = 1;
    return;
  }

  const passwordHash = await hashPassword(password);
  const now = new Date();
  if (existing) {
    await db
      .update(users)
      .set({
        passwordHash,
        isPlatformAdmin: true,
        isActive: true,
        name: name ?? existing.name,
        passwordChangedAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, existing.id));
  } else {
    await db.insert(users).values({ email, passwordHash, name, isPlatformAdmin: true });
  }
  console.log(`\nDone. ${email} can now sign in to the console.`);

  // Offer to retire the other operators.
  const others = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(and(eq(users.isPlatformAdmin, true), ne(users.email, email)));
  for (const o of others) {
    const answer = await ask(
      `\nRemove console access from ${o.email}? Its restaurant dashboards keep working. (y/N) `,
    );
    if (/^y(es)?$/i.test(answer)) {
      await db
        .update(users)
        .set({ isPlatformAdmin: false, updatedAt: new Date() })
        .where(eq(users.id, o.id));
      console.log(`  ${o.email} no longer has console access.`);
    } else {
      console.log(`  Left ${o.email} as it is.`);
    }
  }
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
    process.exit();
  });
