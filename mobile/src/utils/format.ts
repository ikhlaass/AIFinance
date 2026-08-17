// @ts-nocheck
export const formatRp = (num) => {
  const n = Math.round(Number(num) || 0);
  return 'Rp ' + n.toLocaleString('id-ID');
};

// Deterministic font-size step based on text length, instead of RN's
// adjustsFontSizeToFit (which shrinks unpredictably per-device/container
// and makes similar amounts render at visibly different sizes).
export const fitFontSize = (text, base) => {
  const len = String(text ?? '').length;
  if (len <= 10) return base;
  const over = len - 10;
  const scale = Math.max(0.62, 1 - over * 0.045);
  return Math.round(base * scale);
};
