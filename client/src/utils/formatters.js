const indiaCurrencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
});

const indiaDateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export const formatPrice = (paise) => {
  return indiaCurrencyFormatter.format((paise || 0) / 100);
};

export const formatDate = (dateStr) => indiaDateFormatter.format(new Date(dateStr));
