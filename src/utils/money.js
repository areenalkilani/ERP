export const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'ILS',
});

export function money(value) {
  return currency.format(Number(value || 0));
}

export function inDateRange(row, from, to) {
  if (!row.date) return true;
  if (from && row.date < from) return false;
  if (to && row.date > to) return false;
  return true;
}

export function textMatch(row, query, fields) {
  if (!query) return true;
  const needle = query.toLowerCase();
  return fields.some((field) => String(field(row) ?? '').toLowerCase().includes(needle));
}

export function sum(rows, field) {
  return rows.reduce((total, row) => total + Number(row[field] || 0), 0);
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}
