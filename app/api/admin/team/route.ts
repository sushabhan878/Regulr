import { badRequest, handler, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { addTeamMember, teamFor } from '@/lib/data/accounts';
import { invalidateSessions } from '@/lib/data/session-check';
import { passwordProblem } from '@/lib/password';
import { inviteSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  // The roster carries colleagues' email addresses and sign-in times. A shift
  // account is the one most likely to be shared around a kitchen, so it does
  // not get the list.
  const ctx = await adminContext({ ownerOnly: true });
  if (!ctx.ok) return ctx.response;
  return ok({ data: await teamFor(ctx.restaurant.id) });
});

export const POST = handler(async (req: Request) => {
  // Only an owner changes who else can sign in.
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.response;
  if (ctx.session.role !== 'owner') {
    return badRequest('Only an owner can add people to the team.');
  }

  const { data, response } = await parseBody(req, inviteSchema);
  if (response) return response;

  const problem = passwordProblem(data.password);
  if (problem) return badRequest(problem, { password: problem });

  const result = await addTeamMember({
    restaurantId: ctx.restaurant.id,
    email: data.email,
    name: data.name,
    role: data.role ?? 'manager',
    password: data.password,
  });

  invalidateSessions();

  return ok({
    status: result.created ? 'created' : 'granted',
    message: result.created
      ? 'Account created. Share the starting password with them and ask them to change it.'
      : 'They already had an account, and now have access to this restaurant. Their existing password is unchanged.',
  });
});
