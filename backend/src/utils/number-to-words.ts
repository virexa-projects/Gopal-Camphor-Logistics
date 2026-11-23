/**
 * Utility function to convert numeric currency values into official Indian English words format (Rule 1, Rule 9).
 * Follows the Indian numbering system (Crores, Lakhs, Thousands, Hundreds).
 * e.g. 73644 -> "INR Seventy Three Thousand Six Hundred Forty Four Only"
 * e.g. 10289.26 -> "INR Ten Thousand Two Hundred Eighty Nine and Twenty Six Paise Only"
 */
export function numberToIndianWords(amount: number): string {
  if (!amount || isNaN(amount) || amount === 0) {
    return "INR Zero Only";
  }

  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];

  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  function convertTwoDigits(num: number): string {
    if (num < 20) return ones[num] || "";
    const t = Math.floor(num / 10);
    const o = num % 10;
    return `${tens[t]}${o ? ` ${ones[o]}` : ""}`.trim();
  }

  function convertThreeDigits(num: number): string {
    const h = Math.floor(num / 100);
    const rem = num % 100;
    let res = "";
    if (h > 0) res += `${ones[h]} Hundred`;
    if (rem > 0) {
      if (res) res += " ";
      res += convertTwoDigits(rem);
    }
    return res;
  }

  const rounded = Math.round(amount * 100) / 100;
  const intPart = Math.floor(rounded);
  const paise = Math.round((rounded - intPart) * 100);

  let result = "";
  let n = intPart;

  const crores = Math.floor(n / 10000000);
  n %= 10000000;
  const lakhs = Math.floor(n / 100000);
  n %= 100000;
  const thousands = Math.floor(n / 1000);
  n %= 1000;
  const hundreds = n;

  if (crores > 0) {
    result += `${convertThreeDigits(crores)} Crore `;
  }
  if (lakhs > 0) {
    result += `${convertThreeDigits(lakhs)} Lakh `;
  }
  if (thousands > 0) {
    result += `${convertThreeDigits(thousands)} Thousand `;
  }
  if (hundreds > 0) {
    result += `${convertThreeDigits(hundreds)} `;
  }

  result = result.trim();
  if (!result) result = "Zero";

  let finalWords = `INR ${result}`;
  if (paise > 0) {
    finalWords += ` and ${convertTwoDigits(paise)} Paise`;
  }
  finalWords += " Only";

  return finalWords;
}

