// §6.5 rescue vehicle collectibles. Pure data.

export type RescueVehicleId =
  | 'fire-engine' | 'police-car' | 'tow-truck' | 'helicopter' | 'crane-truck' | 'space-rover' | 'helper-bot';

export type RescueJob = 'spray' | 'guard' | 'tow' | 'drop-water' | 'lift' | 'sweep' | 'stack';

export interface RescueVehicleDef {
  id: RescueVehicleId;
  name: string;
  job: RescueJob;
  /** level whose first completion awards it; null = starting crew */
  awardedBy: string | null;
  siren: 'fire' | 'police' | 'horn';
  flies?: boolean;
}

export const RESCUE_VEHICLES: readonly RescueVehicleDef[] = [
  { id: 'fire-engine', name: 'Fire Engine', job: 'spray', awardedBy: null, siren: 'fire' },
  { id: 'police-car', name: 'Police Car', job: 'guard', awardedBy: null, siren: 'police' },
  { id: 'tow-truck', name: 'Tow Truck', job: 'tow', awardedBy: 'train-town', siren: 'horn' },
  { id: 'helicopter', name: 'Rescue Helicopter', job: 'drop-water', awardedBy: 'dino-park', siren: 'horn', flies: true },
  { id: 'crane-truck', name: 'Crane Truck', job: 'lift', awardedBy: 'construction-zone', siren: 'horn' },
  { id: 'space-rover', name: 'Space Rescue Rover', job: 'sweep', awardedBy: 'space-port', siren: 'horn' },
  { id: 'helper-bot', name: 'Helper Bot', job: 'stack', awardedBy: 'robot-city', siren: 'horn' },
];

export const STARTING_FLEET: RescueVehicleId[] = ['fire-engine', 'police-car'];

export function rescueRewardFor(levelId: string): RescueVehicleId | null {
  return RESCUE_VEHICLES.find((v) => v.awardedBy === levelId)?.id ?? null;
}
