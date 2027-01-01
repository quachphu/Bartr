// Traces every button of the Figma prototype. The map (figma-map.json) is exported from Figma page 04:
// { "0.01": { name, buttons: { "words on the button": "0.02" | "back" | "close" }, opensBy?: "state" } }
// "opensBy: state" marks screens that open by themselves, such as an error or an alert.

const first = '0.01';

export function problems(map) {
  const found = [];
  const title = (number) => `${number} ${map[number].name}`;

  for (const [number, { buttons }] of Object.entries(map)) {
    if (Object.keys(buttons).length === 0) found.push(`${title(number)}: has no way out`);
    for (const [words, target] of Object.entries(buttons)) {
      if (target !== 'back' && target !== 'close' && !map[target]) {
        found.push(`${title(number)}: "${words}" leads to ${target}, which does not exist`);
      }
    }
  }

  const open = Object.keys(map).filter((number) => number === first || map[number].opensBy);
  const reached = new Set(open);
  while (open.length > 0) {
    for (const target of Object.values(map[open.pop()].buttons)) {
      if (!map[target] || reached.has(target)) continue;
      reached.add(target);
      open.push(target);
    }
  }
  for (const number of Object.keys(map)) {
    if (!reached.has(number)) found.push(`${title(number)}: no button leads here`);
  }
  return found;
}
