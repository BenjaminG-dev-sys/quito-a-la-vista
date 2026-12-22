import cone from 'lucide-static/icons/traffic-cone.svg?raw';
import down from 'lucide-static/icons/arrow-down-to-line.svg?raw';
import drops from 'lucide-static/icons/droplets.svg?raw';
import bulb from 'lucide-static/icons/lightbulb-off.svg?raw';
import bin from 'lucide-static/icons/trash-2.svg?raw';
import type { Kind } from './reports.ts';

const inner = (svg: string) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace('</svg>', '');

export const KIND_PATHS: Record<Kind, string> = {
	bache: inner(cone),
	socavon: inner(down),
	fuga_agua: inner(drops),
	luminaria: inner(bulb),
	contenedor: inner(bin)
};
