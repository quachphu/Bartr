import { AppText } from './app-text';
import { ChipGroup } from './chip-group';
import { Heading } from './heading';
import { MonthCalendar } from './month-calendar';

const lengths = [24, 48, 72];
const words = (hours: number) => `${String(hours)} hours`;

export function LoanLength({ hours, onChange }: { hours: number; onChange: (to: number) => void }) {
  return (
    <ChipGroup
      single
      label="Longest loan"
      options={lengths.map(words)}
      selected={[words(hours)]}
      onChange={([answer]) => onChange(lengths.find((one) => words(one) === answer) ?? hours)}
    />
  );
}

type LendDaysProps = {
  first: string;
  last: string;
  days: readonly string[];
  hours: number;
  onDays: (days: string[]) => void;
  onHours: (hours: number) => void;
};
/** Figma 4.40, 11.01 and 11.17: the days when the lender needs the item. */
export function LendDays({ first, last, days, hours, onDays, onHours }: LendDaysProps) {
  return (
    <>
      <Heading
        title="Block the days when you need it"
        text="Crossed-out days cannot be requested."
      />
      <MonthCalendar
        canOpen
        first={first}
        last={last}
        closed={days}
        onPress={(day) =>
          onDays(days.includes(day) ? days.filter((other) => other !== day) : [...days, day])
        }
      />
      <LoanLength hours={hours} onChange={onHours} />
      <AppText kind="bodySm" color="textSecondary">
        After each loan, two more days stay free for you to look at the item.
      </AppText>
    </>
  );
}
