import { ask, required } from '../_shared/connect.ts';
import { stripeFor } from '../_shared/stripe.ts';
import { handleWork } from './handler.ts';
import { tasks } from './tasks.ts';

const stripe = stripeFor(required('STRIPE_SECRET_KEY'), required('APP_ENV'));
const secret = required('WORKER_SECRET');

Deno.serve((request) =>
  handleWork(request, {
    secret,
    plan: () => ask('plan_work_v1'),
    claim: (most) => ask('claim_jobs_v1', { p_most: most }),
    finish: (id, attempt, problem) =>
      ask('finish_job_v1', { p_id: id, p_try: attempt, p_problem: problem }),
    work: tasks(stripe, ask),
  }),
);
