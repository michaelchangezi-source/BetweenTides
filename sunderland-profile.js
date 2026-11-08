// Shared default for day clothes, sleepwear and saved scenes.
export const SUNDERLAND_FULLNESS=3;
export function normalizeSunderlandFullness(value){
 const n=Number(value);
 // Explicit editor values, including 160%, must survive unchanged.
 return Math.max(1,Math.min(3,!Number.isFinite(n)||value==null?SUNDERLAND_FULLNESS:n));
}
