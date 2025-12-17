export type Unit = 'lbs' | 'kg';

export type BarOption = {
  label: string;
  weight: number;
  maxTotal: number;
  id: 'trainer' | 'women' | 'men';
};

export type PlanResult = {
  perSidePlates: number[];
  achievableTotal: number;
  exact: boolean;
  targetTotal: number;
  perSideTarget: number;
  barUsed: BarOption;
  plateUsage?: Record<number, number>;
};

const EXTRA_SEARCH_LBS = 200; // search window above target per side for closest match
const EXTRA_SEARCH_KG = 90; // ~200 lbs in kg

export function toUnits(value: number, unit: Unit): number {
  if (unit === 'lbs') {
    return Math.round(value * 4); // quarter-pound units
  } else {
    return Math.round(value * 10); // 0.1 kg units
  }
}

export function fromUnits(units: number, unit: Unit): number {
  if (unit === 'lbs') {
    return units / 4;
  } else {
    return units / 10;
  }
}

export function computePlan(
  desiredTotal: number,
  bar: BarOption,
  plateQuantities: Record<number, number>, // plate weight -> available quantity
  unit: Unit
): PlanResult {
  const barWeight = bar.weight;

  if (desiredTotal <= barWeight) {
    return {
      perSidePlates: [],
      achievableTotal: barWeight,
      exact: desiredTotal === barWeight,
      targetTotal: desiredTotal,
      perSideTarget: 0,
      barUsed: bar,
      plateUsage: {}
    };
  }

  const perSideTarget = (desiredTotal - barWeight) / 2;
  const targetUnits = toUnits(perSideTarget, unit);
  const extraSearch = unit === 'lbs' ? EXTRA_SEARCH_LBS : EXTRA_SEARCH_KG;
  const maxUnits = targetUnits + toUnits(extraSearch, unit);

  // Build plate list with quantities
  const plates: Array<{ weight: number; units: number; quantity: number }> = [];
  for (const [weightStr, quantity] of Object.entries(plateQuantities)) {
    const weight = parseFloat(weightStr);
    if (quantity > 0 && weight > 0) {
      plates.push({
        weight,
        units: toUnits(weight, unit),
        quantity: quantity * 2 // Total plates (both sides)
      });
    }
  }
  plates.sort((a, b) => b.units - a.units); // Sort descending

  // Dynamic programming with quantity constraints
  type DPState = {
    count: number;
    prev: number;
    plateAdded?: number; // plate weight added at this step
    usage: Record<number, number>;
  };

  const dp: DPState[] = [];
  dp[0] = { count: 0, prev: -1, usage: {} };

  for (let i = 1; i <= maxUnits; i += 1) {
    dp[i] = { count: Number.POSITIVE_INFINITY, prev: -1, usage: {} };

    for (const plate of plates) {
      if (plate.units <= i) {
        const prevState = dp[i - plate.units];
        if (prevState && Number.isFinite(prevState.count)) {
          const prevUsage = prevState.usage[plate.weight] || 0;
          const newUsage = prevUsage + 1; // One more plate per side

          // Check if we haven't exceeded quantity limit
          const totalPlatesNeeded = newUsage * 2; // Total plates needed (both sides)

          if (totalPlatesNeeded <= plate.quantity) {
            const currentUsage = { ...prevState.usage };
            currentUsage[plate.weight] = newUsage;
            if (prevState.count + 1 < dp[i].count) {
              dp[i] = {
                count: prevState.count + 1,
                prev: i - plate.units,
                plateAdded: plate.weight,
                usage: currentUsage
              };
            }
          }
        }
      }
    }
  }

  let bestUnits = -1;
  let bestDiff = Number.POSITIVE_INFINITY;
  let bestPlateCount = Number.POSITIVE_INFINITY;

  for (let weight = 0; weight <= maxUnits; weight += 1) {
    const state = dp[weight];
    if (!state || !Number.isFinite(state.count)) continue;
    const diff = Math.abs(weight - targetUnits);

    if (
      diff < bestDiff ||
      (diff === bestDiff && state.count < bestPlateCount) ||
      (diff === bestDiff && state.count === bestPlateCount && weight < bestUnits)
    ) {
      bestDiff = diff;
      bestPlateCount = state.count;
      bestUnits = weight;
    }
  }

  if (bestUnits < 0 || !dp[bestUnits] || !Number.isFinite(dp[bestUnits].count)) {
    throw new Error('No combination of plates can be formed with available quantities.');
  }

  // Reconstruct plates used (per side)
  const perSidePlates: number[] = [];
  let cursor = bestUnits;

  while (cursor > 0 && dp[cursor] && dp[cursor].plateAdded !== undefined) {
    const plateWeight = dp[cursor].plateAdded!;
    perSidePlates.push(plateWeight);
    cursor = dp[cursor].prev;
  }

  // Calculate total plate usage (both sides)
  const plateUsage: Record<number, number> = {};
  perSidePlates.forEach((plateWeight) => {
    plateUsage[plateWeight] = (plateUsage[plateWeight] || 0) + 2; // 2 plates total (one per side)
  });

  perSidePlates.sort((a, b) => b - a);

  const achievablePerSide = fromUnits(bestUnits, unit);
  const achievableTotal = barWeight + achievablePerSide * 2;

  return {
    perSidePlates,
    achievableTotal,
    exact: bestUnits === targetUnits,
    targetTotal: desiredTotal,
    perSideTarget,
    barUsed: bar,
    plateUsage
  };
}

export function convertWeight(value: number, from: Unit): number {
  if (from === 'lbs') {
    return value * 0.453592;
  } else {
    return value * 2.20462;
  }
}

