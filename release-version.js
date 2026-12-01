export function formatVersion(release) {
  if (!Number.isSafeInteger(release) || release < 1) {
    throw new RangeError('A release number must be a positive safe integer.');
  }
  const major = Math.floor(release / 100);
  const minor = release % 100;
  return minor === 0 ? String(major) : `${major}.${minor}`;
}
