export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}) {
  if (/^tel:(\/\/)?/i.test(path) || /^tel\//i.test(path)) {
    const numero = path
      .replace(/^tel:(\/\/)?/i, "")
      .replace(/^tel\//i, "")
      .split("?")[0];

    return `/keypad?number=${encodeURIComponent(numero)}`;
  }

  return path;
}