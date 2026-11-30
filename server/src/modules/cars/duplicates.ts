interface DuplicateCandidate {
  id: string;
  name: string;
  empty: boolean;
  duplicates: string[];
}

export function nameKey(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "");
}

export function findDuplicates<T extends DuplicateCandidate>(cars: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const car of cars) {
    if (car.empty || car.name === car.id) continue;
    const key = nameKey(car.name);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), car]);
  }
  return cars.map((car) => {
    const group = car.empty || car.name === car.id ? [] : (groups.get(nameKey(car.name)) ?? []);
    return { ...car, duplicates: group.filter((c) => c.id !== car.id).map((c) => c.id) };
  });
}
