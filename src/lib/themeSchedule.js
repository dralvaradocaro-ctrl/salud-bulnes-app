// Local device time; a manual choice expires at the next schedule boundary.
const START = 2 * 60 + 30;
const END = 6 * 60 + 30;
const minutesOfDay = now => now.getHours() * 60 + now.getMinutes();

export function isNightWindow(now = new Date()) {
  const minutes = minutesOfDay(now);
  return minutes >= START && minutes < END;
}

export function getWindowKey(now = new Date()) {
  const minutes = minutesOfDay(now);
  const day = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const period = minutes < START ? 'before-night' : minutes < END ? 'night' : 'day';
  return `${day}-${period}`;
}
