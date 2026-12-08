export const money = (value) => {
  return Number((value || 0).toFixed(2));
};

export const monthKey = (dateValue) => {
  return new Date(dateValue).toISOString().slice(0, 7);
};

export const inr = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
};
