export interface BookingPriceInput {
  rate?: string | number;
  startDate?: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
}

export interface BookingPrice {
  hourly: number;
  days: number;
  hours: number;
  careTotal: number;
  platformFee: number;
  total: number;
}

const PLATFORM_FEE_RATE = 0.1;

export const parseHourlyRate = (rate?: string | number): number => {
  if (typeof rate === 'number' && !Number.isNaN(rate)) return rate;
  if (!rate) return 0;
  const match = String(rate).replace(/,/g, '').match(/\d+(\.\d+)?/);
  return match ? Number(match[0]) : 0;
};

const parseClock = (value?: string): number | null => {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] || 0);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
};

const dayCount = (startDate?: string, endDate?: string): number => {
  if (!startDate) return 1;
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate || startDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
  return Math.max(1, diff + 1);
};

export const calculateBookingPrice = ({
  rate,
  startDate,
  endDate,
  startTime,
  endTime,
}: BookingPriceInput): BookingPrice => {
  const hourly = parseHourlyRate(rate);
  const days = dayCount(startDate, endDate);
  const startMinutes = parseClock(startTime);
  const endMinutes = parseClock(endTime);
  const minutesPerDay =
    startMinutes !== null && endMinutes !== null && endMinutes > startMinutes
      ? endMinutes - startMinutes
      : 8 * 60;
  const hours = days * (minutesPerDay / 60);
  const careTotal = hourly * hours;
  const platformFee = careTotal * PLATFORM_FEE_RATE;
  return {
    hourly,
    days,
    hours,
    careTotal,
    platformFee,
    total: careTotal + platformFee,
  };
};

export const formatLkr = (amount: number): string =>
  `LKR ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatHours = (hours: number): string => {
  const rounded = Math.round(hours * 10) / 10;
  const label = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${label} hrs`;
};
