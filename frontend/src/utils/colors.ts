export const heatRiskColor = (risk: string): string => {
  switch (risk) {
    case 'very_high': return '#dc2626';
    case 'high':      return '#ea580c';
    case 'moderate':  return '#ca8a04';
    case 'low':       return '#16a34a';
    default:          return '#6b7280';
  }
};

export const heatRiskLabel = (risk: string): string => {
  switch (risk) {
    case 'very_high': return 'Very High';
    case 'high':      return 'High';
    case 'moderate':  return 'Moderate';
    case 'low':       return 'Low';
    default:          return risk;
  }
};

export const ndviColor = (ndvi: number): string => {
  if (ndvi > 0.5)  return '#166534';
  if (ndvi > 0.3)  return '#16a34a';
  if (ndvi > 0.1)  return '#86efac';
  if (ndvi > -0.05) return '#fef08a';
  return '#6b7280';
};

export const tempColor = (temp: number): string => {
  if (temp >= 42) return '#7f1d1d';
  if (temp >= 40) return '#dc2626';
  if (temp >= 38) return '#ea580c';
  if (temp >= 36) return '#f97316';
  if (temp >= 34) return '#fbbf24';
  if (temp >= 32) return '#fde047';
  if (temp >= 30) return '#86efac';
  return '#6ee7b7';
};

export const priorityColor = (priority: string): string => {
  switch (priority) {
    case 'critical': return '#dc2626';
    case 'high':     return '#ea580c';
    case 'moderate': return '#ca8a04';
    case 'low':      return '#16a34a';
    default:         return '#6b7280';
  }
};

export const landCoverColor: Record<string, string> = {
  trees:  '#166534',
  grass:  '#86efac',
  built:  '#6b7280',
  bare:   '#d97706',
  water:  '#1d4ed8',
  shrub:  '#16a34a',
  crops:  '#a3e635',
};
