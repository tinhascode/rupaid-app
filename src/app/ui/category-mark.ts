import { Component, computed, input } from '@angular/core';
import {
  LucideCar,
  LucideClapperboard,
  LucideDynamicIcon,
  LucideEllipsis,
  LucideGraduationCap,
  LucideHeartPulse,
  LucideHouse,
  LucideRepeat,
  LucideShapes,
  LucideUtensils,
  provideLucideIcons,
} from '@lucide/angular';
import { categoryColor, categoryIcon } from '../core/category-icon';

@Component({
  selector: 'app-category-mark',
  imports: [LucideDynamicIcon],
  providers: [
    provideLucideIcons(
      LucideUtensils,
      LucideHouse,
      LucideCar,
      LucideHeartPulse,
      LucideGraduationCap,
      LucideClapperboard,
      LucideRepeat,
      LucideEllipsis,
      LucideShapes,
    ),
  ],
  template: `
    <span class="mark" [style.--tone]="tone()" aria-hidden="true">
      <svg [lucideIcon]="icon()" [color]="tone()" />
    </span>
  `,
  styles: `
    :host {
      display: contents;
    }
    .mark {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: 12px;
      background: color-mix(in srgb, var(--tone) 16%, transparent);
      flex: none;
    }
    svg {
      width: 18px;
      height: 18px;
    }
  `,
})
export class CategoryMark {
  readonly name = input('');
  readonly color = input<string>();
  protected readonly icon = computed(() => categoryIcon(this.name()));
  protected readonly tone = computed(() => categoryColor(this.color()));
}
