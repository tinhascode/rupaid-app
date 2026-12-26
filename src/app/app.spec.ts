import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { API_URL } from './core/api';
import { Month } from './core/format';
import { authInterceptor, Session } from './core/session';
import { SalaryEditor } from './dashboard/salary-editor';
import { Categories } from './categories/categories';
import { ExpenseEditor } from './expenses/expense-editor';

function fill(root: HTMLElement, selector: string, value: string) {
  const input = root.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input'));
}

describe('App', () => {
  beforeAll(() => {
    // jsdom exposes <dialog> without the native top-layer API.
    HTMLDialogElement.prototype.showModal ??= function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function () {
      this.open = false;
    };
  });

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.removeItem('rupaid.preferences');
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    sessionStorage.clear();
    localStorage.removeItem('rupaid.preferences');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.classList.remove('reduce-motion');
  });

  it('protege as rotas e mantém o usuário no login após um 401 de credenciais', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const root = fixture.nativeElement as HTMLElement;
    await router.navigateByUrl('/gastos');
    await fixture.whenStable();
    expect(router.url).toBe('/login');
    fill(root, 'input[type=email]', 'teste@example.com');
    fill(root, '#password', 'exemplo');
    root.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    const login = TestBed.inject(HttpTestingController).expectOne(
      `${TestBed.inject(API_URL)}/auth/login`,
    );
    expect(login.request.headers.has('Authorization')).toBe(false);
    login.flush({}, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();
    expect(root.textContent).toContain('E-mail ou senha inválidos');
    expect(router.url).toBe('/login');
  });

  it('exibe saldo negativo e percentuais acima de 100%', async () => {
    sessionStorage.setItem(
      'rupaid.session',
      JSON.stringify({ token: 'teste', expiresAt: Date.now() + 60000 }),
    );
    const fixture = TestBed.createComponent(App);
    const month = TestBed.inject(Month).value();
    await TestBed.inject(Router).navigateByUrl('/resumo');
    fixture.detectChanges();
    const request = TestBed.inject(HttpTestingController).expectOne(
      `${TestBed.inject(API_URL)}/dashboard/${month}`,
    );
    expect(request.request.headers.get('Authorization')).toBe('Bearer teste');
    request.flush({
      month,
      salary: { grossCents: 12000, netCents: 10000, discountsCents: 2000 },
      summary: { totalSpentCents: 13000, balanceCents: -3000, committedPercent: 130 },
      byType: { fixedCents: 13000, variableCents: 0, fixedPercent: 100, variablePercent: 0 },
      byCategory: [
        {
          categoryId: '1',
          name: 'Casa',
          color: '#112233',
          totalSpentCents: 13000,
          monthlyLimitCents: null,
          limitUsagePercent: null,
          exceededCents: null,
        },
      ],
      comparisonWithPreviousMonth: {
        previousMonth: '2025-12',
        previousTotalSpentCents: 0,
        diffCents: 13000,
        diffPercent: null,
      },
    });
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent.replace(/\s+/g, ' ');
    expect(text).toContain('-R$ 30,00');
    expect(text).toContain('130% do líquido');
    expect(text).toContain('Casa');
    expect(text).not.toContain('acima do limite');
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('[aria-label="Ocultar valores"]')!.click();
    fixture.detectChanges();
    expect(root.textContent).not.toContain('30,00');
    expect(root.textContent).not.toContain('130,00');
    expect(root.textContent).toContain('R$ ••••');
    root.querySelector<HTMLButtonElement>('[aria-label="Mostrar valores"]')!.click();
    fixture.detectChanges();
    expect(root.textContent).toContain('30,00');
  });

  it('mostra o e-mail da sessão e sincroniza o tema entre a navegação e o perfil', async () => {
    const fixture = TestBed.createComponent(App);
    const root = fixture.nativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const session = TestBed.inject(Session);
    session.login({ email: 'teste@example.com', password: 'exemplo' }).subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne(`${TestBed.inject(API_URL)}/auth/login`)
      .flush({ accessToken: 'teste', expiresIn: 3600 });
    await router.navigateByUrl('/perfil');
    await fixture.whenStable();
    expect(root.textContent).toContain('teste@example.com');
    expect(root.querySelector('a[href="/perfil"]')?.getAttribute('aria-current')).toBe('page');
    const toggle = root.querySelector<HTMLButtonElement>('[aria-label="Modo escuro"]')!;
    root.querySelector<HTMLButtonElement>('[aria-label="Ativar modo escuro"]')!.click();
    await fixture.whenStable();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    toggle.click();
    root.querySelector<HTMLButtonElement>('[aria-label="Reduzir animações"]')!.click();
    await fixture.whenStable();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(document.documentElement.classList.contains('reduce-motion')).toBe(true);
    expect(JSON.parse(localStorage.getItem('rupaid.preferences')!)).toEqual({
      dark: false,
      hideAmounts: false,
      reduceMotion: true,
    });
    root.querySelector<HTMLButtonElement>('.account button.link')!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/login');
    expect(session.email).toBe('');
  });

  it('restaura o tema e pula a abertura quando a redução de movimento está salva', async () => {
    localStorage.setItem('rupaid.preferences', JSON.stringify({ dark: true, reduceMotion: true }));
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/perfil');
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(fixture.nativeElement.querySelector('.intro')).toBeNull();
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('mantém o mês, filtra o extrato e recarrega a lista após excluir um gasto', async () => {
    sessionStorage.setItem(
      'rupaid.session',
      JSON.stringify({ token: 'teste', expiresAt: Date.now() + 60000 }),
    );
    const fixture = TestBed.createComponent(App);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const url = TestBed.inject(API_URL);
    TestBed.inject(Month).value.set('2027-01');
    await TestBed.inject(Router).navigateByUrl('/gastos');
    fixture.detectChanges();
    const category = { id: 'c', name: 'Casa', color: '#112233' };
    const method = { id: 'p', code: 'PIX', name: 'Pix' };
    const expense = {
      id: 'g',
      categoryId: 'c',
      paymentMethodId: 'p',
      description: 'Luz',
      amountCents: 9000,
      date: '2027-01-05',
      type: 'VARIABLE',
      category,
      paymentMethod: method,
    };
    http.expectOne(`${url}/categories`).flush([category]);
    http.expectOne(`${url}/payment-methods`).flush([method]);
    http.expectOne(`${url}/expenses?month=2027-01&limit=100`).flush([expense]);
    await fixture.whenStable();
    expect(root.querySelector('.list-item')?.textContent).toContain('Casa');
    expect(root.querySelector('.list-item')?.textContent).toContain('Pix');
    fill(root, 'select', 'c');
    fixture.detectChanges();
    const filtered = `${url}/expenses?month=2027-01&limit=100&categoryId=c`;
    http.expectOne(filtered).flush([expense]);
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('.list-item')!.click();
    fixture.detectChanges();
    http.expectOne(`${url}/categories`).flush([category]);
    http.expectOne(`${url}/payment-methods`).flush([method]);
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('[aria-label=Excluir]')!.click();
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('.danger')!.click();
    http.expectOne({ method: 'DELETE', url: `${url}/expenses/g` }).flush(null);
    fixture.detectChanges();
    http.expectOne(filtered).flush([]);
    await fixture.whenStable();
    expect(root.querySelector('dialog')).toBeNull();
    expect(root.textContent).toContain('Nenhum gasto encontrado');
  });

  it('abre salário vazio, impede líquido acima do bruto e salva centavos', async () => {
    const fixture = TestBed.createComponent(SalaryEditor);
    const http = TestBed.inject(HttpTestingController);
    const url = `${TestBed.inject(API_URL)}/salaries/${TestBed.inject(Month).value()}`;
    fixture.detectChanges();
    http.expectOne(url).flush({}, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    fill(root, '[formControlName=gross]', '1.500,00');
    fill(root, '[formControlName=net]', '1600');
    root.querySelector<HTMLButtonElement>('.btn')!.click();
    fixture.detectChanges();
    expect(root.textContent).toContain('não pode ultrapassar');
    http.expectNone(url);
    fill(root, '[formControlName=net]', '1200,28');
    root.querySelector<HTMLButtonElement>('.btn')!.click();
    const request = http.expectOne({ method: 'PUT', url });
    expect(request.request.body).toEqual({ grossCents: 150000, netCents: 120028 });
    request.flush({});
  });

  it('lista o catálogo fixo de categorias sem ações de edição', async () => {
    const fixture = TestBed.createComponent(Categories);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http
      .expectOne(`${TestBed.inject(API_URL)}/categories`)
      .flush([{ id: 'c', name: 'Casa', color: '#aabbcc' }]);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Casa');
    expect(root.textContent).toContain('Catálogo');
    expect(root.querySelector('.mark')?.getAttribute('style')).toContain('#aabbcc');
    expect(root.querySelector('.mark svg')).not.toBeNull();
    expect(root.querySelector('button')).toBeNull();
    expect(root.querySelector('dialog')).toBeNull();
  });

  it('envia um lançamento com o mês escolhido e o identificador do pagamento', async () => {
    TestBed.inject(Month).value.set('2024-01');
    const fixture = TestBed.createComponent(ExpenseEditor);
    const http = TestBed.inject(HttpTestingController);
    const url = TestBed.inject(API_URL);
    fixture.detectChanges();
    http.expectOne(`${url}/categories`).flush([{ id: 'c', name: 'Casa', color: '#aabbcc' }]);
    http.expectOne(`${url}/payment-methods`).flush([{ id: 'p', code: 'PIX', name: 'Pix' }]);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    fill(root, '[formControlName=description]', ' Mercado ');
    fill(root, '[formControlName=amount]', '59,90');
    root.querySelector<HTMLButtonElement>('[aria-label="Casa"]')!.click();
    fill(root, '[formControlName=paymentMethodId]', 'p');
    root.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    const request = http.expectOne({ method: 'POST', url: `${url}/expenses` });
    expect(request.request.body).toEqual({
      description: 'Mercado',
      amountCents: 5990,
      date: '2024-01-01',
      categoryId: 'c',
      paymentMethodId: 'p',
      type: 'VARIABLE',
    });
    request.flush({});
  });
});
