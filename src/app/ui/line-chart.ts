import { Component, computed, input } from '@angular/core';

export interface ChartPoint {
  label: string;
  value: number;
}

@Component({
  selector: 'app-line-chart',
  template: `
    @if (chart(); as view) {
      <figure [class.compact]="compact()">
        <svg
          [attr.viewBox]="'0 0 ' + view.width + ' ' + view.height"
          role="img"
          [attr.aria-label]="caption()"
        >
          <path class="area" [attr.d]="view.area" />
          <path class="line" [attr.d]="view.line" />
          @for (dot of view.dots; track dot.label) {
            <circle [attr.cx]="dot.x" [attr.cy]="dot.y" r="3.5" />
          }
        </svg>
        @if (!compact()) {
          <figcaption>
            <span>{{ view.first }}</span>
            <span>{{ view.last }}</span>
          </figcaption>
        }
      </figure>
    } @else {
      <p class="empty">Sem série suficiente para o gráfico.</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    figure {
      margin: 0;
      display: grid;
      gap: 8px;
    }
    svg {
      width: 100%;
      height: 168px;
      overflow: visible;
    }
    .compact svg {
      height: 42px;
    }
    .area {
      fill: color-mix(in srgb, var(--tone, var(--folha)) 18%, transparent);
    }
    .line {
      fill: none;
      stroke: var(--tone, var(--folha));
      stroke-width: 2.4;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    circle {
      fill: var(--papel);
      stroke: var(--tone, var(--folha));
      stroke-width: 2;
    }
    figcaption {
      display: flex;
      justify-content: space-between;
      color: var(--suave);
      font-size: 0.75rem;
    }
    .empty {
      color: var(--suave);
      font-size: 0.82rem;
    }
  `,
  host: {
    '[style.--tone]': 'tone()',
  },
})
export class LineChart {
  readonly points = input<ChartPoint[]>([]);
  readonly caption = input('Gráfico de evolução');
  readonly compact = input(false);
  readonly format = input<(value: number) => string>((value) => String(value));
  protected readonly tone = computed(() => {
    const points = this.points();
    if (points.length < 2) return 'var(--folha)';
    return points.at(-1)!.value >= points[0].value ? 'var(--folha)' : 'var(--alerta)';
  });
  protected readonly chart = computed(() => {
    const points = this.points().filter((point) => Number.isFinite(point.value));
    if (points.length < 2) return null;
    const width = 320;
    const height = this.compact() ? 42 : 168;
    const padX = this.compact() ? 2 : 8;
    const padY = this.compact() ? 4 : 14;
    const values = points.map((point) => point.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const coords = points.map((point, index) => {
      const x = padX + (index * (width - padX * 2)) / (points.length - 1);
      const y = height - padY - ((point.value - min) / span) * (height - padY * 2);
      return { ...point, x, y };
    });
    const line = coords
      .map((point, index) => `${index ? 'L' : 'M'}${point.x} ${point.y}`)
      .join(' ');
    const area = `${line} L${coords.at(-1)!.x} ${height - padY} L${coords[0].x} ${height - padY} Z`;
    const format = this.format();
    return {
      width,
      height,
      line,
      area,
      dots: this.compact() ? [] : [coords[0], coords.at(-1)!],
      first: `${coords[0].label} · ${format(coords[0].value)}`,
      last: `${coords.at(-1)!.label} · ${format(coords.at(-1)!.value)}`,
    };
  });
}
