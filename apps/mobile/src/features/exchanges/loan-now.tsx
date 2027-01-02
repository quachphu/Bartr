import type { Exchange, Loan } from '@/lib/backend';
import { isMeetupTime } from '@/lib/exchange-words';
import { loanStep } from '@/lib/loan-words';

import { DecidedLoan } from './loan-decided';
import { ReportedLoan } from './loan-damage';
import { CompleteLoan, InspectLoan, ReturnedLoan } from './loan-return';
import { MissingLoan, RunningLoan } from './loan-running';
import { PlannedLoan } from './loan-planned';
import { MeetupDay } from './meetup-day';
import { MissedMeetup } from './missed-meetup';

/** The page of a loan: always the step where the two students are now. */
export function LoanNow({ exchange, loan }: { exchange: Exchange; loan: Loan }) {
  const { plan, idea, me, them, is_owner: isLender } = exchange;
  const props = { exchange, loan };
  const step = loanStep(loan);
  if (loan.decision) return <DecidedLoan {...props} decision={loan.decision} />;
  if (step === 'complete') return <CompleteLoan {...props} />;
  if (step === 'reported' && loan.case) return <ReportedLoan {...props} claim={loan.case} />;
  if (step === 'returned') {
    return isLender ? <InspectLoan {...props} /> : <ReturnedLoan {...props} />;
  }
  // Both the pickup and the return happen at a meetup.
  if (plan && (isMeetupTime(plan.starts_at) || me.arrived_at)) {
    return <MeetupDay exchange={exchange} plan={plan} />;
  }
  if (step === 'missing' && loan.case) return <MissingLoan {...props} claim={loan.case} />;
  if (step === 'running') return <RunningLoan {...props} />;
  if (!plan && !idea && them?.missed) return <MissedMeetup exchange={exchange} />;
  return <PlannedLoan {...props} />;
}
