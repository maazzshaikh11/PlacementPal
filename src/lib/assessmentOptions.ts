type Option = string | { key: string; text: string };

export function answerLabel(answer: string | number, options: Option[] = []): string {
  const option = typeof answer === 'number'
    ? options[answer]
    : options.find((item, index) =>
      (typeof item === 'string' ? String.fromCharCode(65 + index) : item.key) === answer);
  return option ? (typeof option === 'string' ? option : option.text) : String(answer);
}
