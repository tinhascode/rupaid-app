import { Component } from '@angular/core';

@Component({
  selector: 'app-brand',
  template: `
    <svg role="img" aria-label="Rupaid" viewBox="0 0 746 158" fill="currentColor">
      <path
        class="stroke"
        fill="var(--broto)"
        d="M17 55h91q12 0 7 11l-5 10q-4 8-13 8H7q-9 0-5-10l6-13q3-6 9-6"
      />
      <path
        class="stroke second"
        fill="var(--broto)"
        d="M29 97h45q11 0 6 11l-5 10q-4 8-13 8H17q-10 0-6-9l7-14q3-6 11-6"
      />
      <path
        class="mark"
        d="M64 0h102a55 58 0 0 1 14 114l29 32q6 10-5 10H84q-10 0-5-10l35-55q6-11 19-11h25a20 20 0 0 0 0-40H45q-9 0-4-9L53 7q3-7 11-7"
      />
      <g
        class="word"
        stroke="currentColor"
        stroke-width="4"
        stroke-linejoin="round"
        fill-rule="evenodd"
      >
        <path d="M260 124V73q0-29 31-29h18v18h-13q-14 0-14 15v47Z" />
        <path d="M324 45h21v43a19 20 0 0 0 38 0V44h22v45q0 37-41 37t-40-37Z" />
        <path
          d="M421 156V44h21v9a40 42 0 1 1 0 62v41Zm21-72a23.5 24 0 1 0 47 0 23.5 24 0 1 0-47 0"
        />
        <path
          d="M606 45v79h-21v-10a39 42 0 1 1 0-60v-9Zm-66 39a22.5 24 0 1 0 45 0 22.5 24 0 1 0-45 0"
        />
        <path d="M623 44h21v80h-21z" />
        <circle cx="633" cy="21" r="15.5" stroke="none" fill="var(--broto)" />
        <path
          d="M743 15v109h-21v-10a39 42 0 1 1 0-60V15Zm-66 69a22.5 24 0 1 0 45 0 22.5 24 0 1 0-45 0"
        />
      </g>
    </svg>
  `,
  styles: `
    :host,
    svg {
      display: block;
      width: 100%;
    }
    :host(.animated) .stroke {
      animation: slide 0.32s both;
    }
    :host(.animated) .second {
      animation-delay: 0.08s;
    }
    :host(.animated) .mark {
      animation: reveal 0.36s 0.16s both;
    }
    :host(.animated) .word {
      animation: slide 0.35s 0.38s both;
    }
    @keyframes slide {
      from {
        opacity: 0;
        transform: translateX(-60px);
      }
    }
    @keyframes reveal {
      from {
        clip-path: inset(0 100% 0 0);
      }
      to {
        clip-path: inset(0);
      }
    }
  `,
})
export class Brand {}
