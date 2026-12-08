export const money = n => Number((n || 0).toFixed(2));
export const monthKey = date => new Date(date).toISOString().slice(0,7);
export const inr = n => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n || 0);
