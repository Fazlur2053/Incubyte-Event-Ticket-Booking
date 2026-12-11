const moneyFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

export function money(value: number) {
  return moneyFormat.format(value);
}

export function dateTime(iso: string) {
  return dateFormat.format(new Date(iso));
}

export function availableSeats(seats: number) {
  return `${seats} ${seats === 1 ? "seat" : "seats"} available`;
}
