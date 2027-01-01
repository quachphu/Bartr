import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Button } from '@/components/button';
import { CheckboxRow } from '@/components/checkbox-row';
import { ChipGroup } from '@/components/chip-group';
import { CodeField } from '@/components/code-field';
import { LinkRow, SwitchRow } from '@/components/list-row';
import { OptionCard } from '@/components/option-card';
import { TextField } from '@/components/text-field';

test('a button works, and a loading or disabled button does nothing', async () => {
  const press = jest.fn();
  await render(
    <>
      <Button label="Continue" onPress={press} />
      <Button label="Saving" loading onPress={press} />
      <Button label="Not yet" disabled onPress={press} />
    </>,
  );
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Saving' }));
  await user.press(screen.getByRole('button', { name: 'Not yet' }));
  expect(press).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Saving' })).toBeBusy();
  expect(screen.getByRole('button', { name: 'Not yet' })).toBeDisabled();

  await user.press(screen.getByRole('button', { name: 'Continue' }));
  expect(press).toHaveBeenCalledTimes(1);
});

test('a text field is found by its label, and reads its problem aloud', async () => {
  await render(
    <TextField
      label="School email"
      value="maya@mail.example"
      onChangeText={jest.fn()}
      problem="Please use your school email."
    />,
  );

  expect(screen.getByLabelText('School email')).toHaveDisplayValue('maya@mail.example');
  expect(screen.getByRole('alert')).toHaveTextContent('Please use your school email.');
});

function Code() {
  const [code, setCode] = useState('');
  return <CodeField value={code} onChange={setCode} />;
}

test('a pasted code keeps only its six digits', async () => {
  await render(<Code />);

  await fireEvent.changeText(screen.getByLabelText('6-digit code'), 'Code: 482 913 7');

  expect(screen.getByLabelText('6-digit code')).toHaveDisplayValue('482913');
});

function Sizes({ max }: { max?: number }) {
  const [sizes, setSizes] = useState<string[]>(['S']);
  return (
    <ChipGroup
      label="Sizes"
      options={['S', 'M', 'L']}
      selected={sizes}
      onChange={setSizes}
      max={max}
    />
  );
}

test('chips can be chosen and taken back, and stop at the limit', async () => {
  await render(<Sizes max={2} />);
  const user = userEvent.setup();
  await user.press(screen.getByRole('checkbox', { name: 'M' }));
  expect(screen.getByRole('checkbox', { name: 'M' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'L' })).toBeDisabled();

  await user.press(screen.getByRole('checkbox', { name: 'S' }));
  expect(screen.getByRole('checkbox', { name: 'S' })).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'L' })).toBeEnabled();
});

test('one-answer chips behave like one question', async () => {
  const change = jest.fn();
  await render(
    <ChipGroup
      label="Unit"
      options={['Inches', 'Centimeters']}
      selected={['Inches']}
      onChange={change}
      single
    />,
  );

  await userEvent.press(screen.getByRole('radio', { name: 'Centimeters' }));

  expect(change).toHaveBeenCalledWith(['Centimeters']);
});

test('rows, checkboxes and cards say what they are', async () => {
  const press = jest.fn();
  await render(
    <>
      <LinkRow title="Tops" detail="S, M" icon="hanger" onPress={press} />
      <SwitchRow title="My photo" icon="camera" on onChange={press} />
      <CheckboxRow label="I agree" checked={false} onChange={press} />
      <OptionCard title="I am 18 or older" icon="user" selected single onPress={press} />
    </>,
  );
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: 'Tops, S, M' }));
  await user.press(screen.getByRole('switch', { name: 'My photo' }));
  await user.press(screen.getByRole('checkbox', { name: 'I agree' }));
  expect(press.mock.calls.slice(1)).toEqual([[false], [true]]);
  expect(screen.getByRole('radio', { name: 'I am 18 or older' })).toBeChecked();
});

test('small buttons and chips can be pressed in an area of 48, although they look 44 high', async () => {
  await render(
    <>
      <Button small label="Change" onPress={jest.fn()} />
      <ChipGroup label="Size" options={['S']} selected={[]} onChange={jest.fn()} />
    </>,
  );
  for (const part of [
    screen.getByRole('button', { name: 'Change' }),
    screen.getByRole('checkbox', { name: 'S' }),
  ]) {
    const { minHeight } = StyleSheet.flatten(part.props.style as StyleProp<ViewStyle>) ?? {};
    const { top, bottom } = part.props.hitSlop as { top: number; bottom: number };
    expect(Number(minHeight) + top + bottom).toBeGreaterThanOrEqual(48);
  }
});
