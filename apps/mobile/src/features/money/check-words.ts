const minute = 60_000;
const day = 24 * 60 * minute;

const dateOf = (moment: Date) =>
  moment.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const timeOf = (moment: Date) =>
  moment.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** Monday to Friday. Holidays are not counted, so the text says "usually". */
export function afterWorkingDays(start: Date, days: number): Date {
  const end = new Date(start);
  for (let left = days; left > 0;) {
    end.setDate(end.getDate() + 1);
    if (end.getDay() !== 0 && end.getDay() !== 6) left -= 1;
  }
  return end;
}

/** What is true after this waiting time. Stripe promises no exact time, so neither do we. */
export function checkWords(since: string | null, now = Date.now()) {
  const sent = since ? new Date(since) : new Date(now);
  const passed = now - sent.getTime();
  if (passed < 10 * minute) {
    return {
      phase: 'new',
      sent: 'Just now',
      until: 'Often a few minutes, sometimes longer',
    } as const;
  }
  if (passed < day) {
    const end = new Date(sent.getTime() + day);
    const isToday = new Date(now).toDateString() === sent.toDateString();
    return {
      phase: 'day',
      sent: `${isToday ? 'Today' : 'Yesterday'}, ${timeOf(sent)}`,
      until: `Usually finished by ${isToday ? 'tomorrow' : 'today'}, ${timeOf(end)}`,
    } as const;
  }
  return {
    phase: 'days',
    sent: dateOf(sent),
    until: `Usually 3 to 5 business days, until ${dateOf(afterWorkingDays(sent, 5))}`,
  } as const;
}
