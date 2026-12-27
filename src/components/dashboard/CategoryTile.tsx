import { Receipt } from 'lucide-react';
import type { Category } from '@/lib/types';

export default function CategoryTile({ category }: { category?: Category | null }) {
  const color = category?.color;
  const backgroundColor = color && /^#[0-9a-f]{6}$/i.test(color) ? color + '26' : undefined;
  return <span className="sv-tile" aria-hidden style={{ backgroundColor }}>
    {category?.icon || <Receipt size={18}/>}
  </span>;
}
