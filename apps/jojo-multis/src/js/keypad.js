export function appendDigit(buffer, digit, expectedAnswer) {
  const current = String(buffer ?? '');
  const d = String(digit ?? '');
  if (!/^[0-9]$/.test(d)) return current;
  if (current.length === 0 && d === '0') return current;

  const maxLen = String(expectedAnswer).length;
  if (current.length >= maxLen) return current;
  return current + d;
}

export function backspaceDigit(buffer) {
  const current = String(buffer ?? '');
  if (current.length === 0) return '';
  return current.slice(0, -1);
}

export function evaluateKeypadInput(buffer, expectedAnswer) {
  const current = String(buffer ?? '');
  const expectedStr = String(expectedAnswer);
  if (current.length < expectedStr.length) {
    return { status: 'typing', value: current };
  }
  const numeric = Number(current);
  if (numeric === Number(expectedAnswer)) {
    return { status: 'correct', value: numeric };
  }
  return { status: 'wrong', value: numeric };
}

export function submitKeypadInput(buffer, expectedAnswer) {
  const current = String(buffer ?? '');
  if (current.length === 0) {
    return { status: 'empty', value: '' };
  }
  const numeric = Number(current);
  if (numeric === Number(expectedAnswer)) {
    return { status: 'correct', value: numeric };
  }
  return { status: 'wrong', value: numeric };
}
