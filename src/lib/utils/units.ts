import type { UnitSystem } from "@/types/grit";

export function formatWeight(kg: number | null | undefined, unitSystem: UnitSystem): string {
  if (kg === null || kg === undefined) return "—";
  if (unitSystem === "imperial") {
    return `${(kg * 2.20462).toFixed(1)} lb`;
  }
  return `${kg.toFixed(1)} kg`;
}

export function toStorageWeightKg(value: number, inputUnit: "kg" | "lb"): number {
  return inputUnit === "lb" ? Number((value / 2.20462).toFixed(2)) : Number(value.toFixed(2));
}

export function formatDistance(km: number | null | undefined, unitSystem: UnitSystem): string {
  if (km === null || km === undefined) return "—";
  if (unitSystem === "imperial") {
    return `${(km * 0.621371).toFixed(2)} mi`;
  }
  return `${km.toFixed(2)} km`;
}

export function toStorageDistanceKm(value: number, inputUnit: "km" | "mi"): number {
  return inputUnit === "mi" ? Number((value / 0.621371).toFixed(3)) : Number(value.toFixed(3));
}

export function formatFluidVolume(ml: number | null | undefined, unitSystem: UnitSystem): string {
  if (ml === null || ml === undefined) return "—";
  if (unitSystem === "imperial") {
    return `${(ml / 29.5735).toFixed(1)} fl oz`;
  }
  if (ml >= 1000) {
    return `${(ml / 1000).toFixed(2)} L`;
  }
  return `${Math.round(ml)} ml`;
}
