export const FAMILY_ID = "a3e746d1-2cac-4f07-a988-de3678c1fe00";

export const euros = (n: number) =>
  n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true }) + " €";
