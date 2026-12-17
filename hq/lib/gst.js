/* GST facts and arithmetic. Prices already include GST. */
export const STATES = { 'Jammu and Kashmir': '01', 'Himachal Pradesh': '02', Punjab: '03', Chandigarh: '04', Uttarakhand: '05', Haryana: '06', Delhi: '07', Rajasthan: '08', 'Uttar Pradesh': '09', Bihar: '10', Sikkim: '11', 'Arunachal Pradesh': '12', Nagaland: '13', Manipur: '14', Mizoram: '15', Tripura: '16', Meghalaya: '17', Assam: '18', 'West Bengal': '19', Jharkhand: '20', Odisha: '21', Chhattisgarh: '22', 'Madhya Pradesh': '23', Gujarat: '24', 'Dadra and Nagar Haveli and Daman and Diu': '26', Maharashtra: '27', Karnataka: '29', Goa: '30', Lakshadweep: '31', Kerala: '32', 'Tamil Nadu': '33', Puducherry: '34', 'Andaman and Nicobar Islands': '35', Telangana: '36', 'Andhra Pradesh': '37', Ladakh: '38' };
export const RATES = ['0.25', '1.5', '3', '5', '18', '40'];
const UNION_TERRITORIES = ['04', '26', '31', '35', '38']; // without a legislature: UTGST in place of SGST

export const stateName = code => Object.keys(STATES).find(name => STATES[name] === code);
export const validGstin = value => /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(value) && Boolean(stateName(value.slice(0, 2)));

/* Splits an amount that includes GST, so taxable + tax is always exactly what the customer paid. */
export function splitTax(total, percent, sameState) {
  const rate = Math.round(Number(percent) * 100);
  const half = sameState ? Math.round((total * rate) / (2 * (10000 + rate))) : 0;
  const igst = sameState ? 0 : Math.round((total * rate) / (10000 + rate));
  return { taxable: total - 2 * half - igst, cgst: half, sgst: half, igst, total };
}
export const stateTaxName = code => (UNION_TERRITORIES.includes(code) ? 'UTGST' : 'SGST');
export const sum = (lines, key) => lines.reduce((n, l) => n + l[key], 0);
