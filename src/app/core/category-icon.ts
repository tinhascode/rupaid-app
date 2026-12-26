const icons: Record<string, string> = {
  alimentacao: 'utensils',
  moradia: 'house',
  transporte: 'car',
  saude: 'heart-pulse',
  educacao: 'graduation-cap',
  lazer: 'clapperboard',
  assinaturas: 'repeat',
  outros: 'ellipsis',
};

export function categoryKey(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

export function categoryIcon(name: string) {
  return icons[categoryKey(name)] ?? 'shapes';
}

export function categoryColor(color: string | undefined) {
  return color && /^#[\da-fA-F]{6}$/.test(color) ? color : '#597067';
}
