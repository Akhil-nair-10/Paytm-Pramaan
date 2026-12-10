export const isFiniteNumber = (value) => {
  return typeof value === "number" && Number.isFinite(value);
};

export const isValidDate = (dateValue) => {
  if (!dateValue) {
    return false;
  }

  const parsed = new Date(dateValue);
  return !Number.isNaN(parsed.getTime());
};

export const money = (value) => {
  return Number((value || 0).toFixed(2));
};

export const monthKey = (dateValue) => {
  if (!isValidDate(dateValue)) {
    return null;
  }

  return new Date(dateValue).toISOString().slice(0, 7);
};

export const dayKey = (dateValue) => {
  if (!isValidDate(dateValue)) {
    return null;
  }

  return new Date(dateValue).toISOString().slice(0, 10);
};

export const inr = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
};
