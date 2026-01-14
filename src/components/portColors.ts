export function portColor(portIndex: number) {
  // Golden angle palette for better separation between adjacent indices.
  const hue = (portIndex * 137.508) % 360;
  return `hsl(${hue} 70% 42%)`;
}

export function portFill(portIndex: number) {
  const hue = (portIndex * 137.508) % 360;
  return `hsl(${hue} 70% 20%)`;
}
