// Runs before Claude uses Bash, Edit or Write. Exit code 2 stops the step and shows the reason.
import { text } from 'node:stream/consumers';

import { whyBlocked } from '../../tools/guards/commands.mjs';

const reason = whyBlocked(JSON.parse(await text(process.stdin)));
if (reason) {
  console.error(reason);
  process.exit(2);
}
