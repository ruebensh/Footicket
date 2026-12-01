export function som(amount: number) {
  return `${new Intl.NumberFormat('uz-UZ').format(amount)} so‘m`;
}

export function when(date: Date | string) {
  return new Intl.DateTimeFormat('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Tashkent',
  }).format(new Date(date));
}

export function tashkentDay(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tashkent',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export const MAX_TICKETS = 5;
export const LOCK_MINUTES = 10;
export const EXTEND_MINUTES = 5;
