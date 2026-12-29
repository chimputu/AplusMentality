// app/universities/_components/university-logos.ts
// Maps Zambian university names/abbreviations to optimized crest assets in public/universities/.

export function getUniversityLogoSrc(name: string, shortName?: string | null): string | null {
  const n = `${name} ${shortName ?? ''}`.toLowerCase();
  if (n.includes('zambia') && !n.includes('cavendish')) return '/universities/unza.png';
  if (n.includes('unza')) return '/universities/unza.png';
  if (n.includes('copperbelt') || n.includes('cbu')) return '/universities/cbu.png';
  if (n.includes('mulungushi') || /\bmu\b/.test(n)) return '/universities/mu.png';
  if (n.includes('kwame') || n.includes('nkrumah') || n.includes('knu')) return '/universities/knu.png';
  if (n.includes('chalimbana') || n.includes('chau')) return '/universities/chau.png';
  if (n.includes('cavendish') || n.includes('cuz')) return '/universities/cuz.svg';
  if (n.includes('mukuba') || n.includes('muk')) return '/universities/muk.png';
  if (n.includes('lusaka') || n.includes('unilus')) return '/universities/unilus.png';
  if (n.includes('palabana') || /\bpu\b/.test(n)) return '/universities/palabana.png';
  return null;
}
