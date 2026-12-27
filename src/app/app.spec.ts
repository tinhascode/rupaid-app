import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { API_URL } from './core/api';
import { currentMonthRange, currentWeekRange, Month, monthsInRange, today } from './core/format';
import { authInterceptor, Session } from './core/session';
import { SalaryEditor } from './dashboard/salary-editor';
import { Categories } from './categories/categories';
import { ExpenseEditor } from './expenses/expense-editor';

function fill(root: HTMLElement, selector: string, value: string) {
  const host = root.querySelector<HTMLElement>(selector)!;
  const input = (
    host instanceof HTMLInputElement || host instanceof HTMLSelectElement
      ? host
      : host.querySelector('input')
  ) as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function choose(
  fixture: { detectChanges(): void; nativeElement: HTMLElement },
  selector: string,
  value: string,
) {
  const host = fixture.nativeElement.querySelector<HTMLElement>(selector)!;
  host.querySelector<HTMLButtonElement>('button.trigger')!.click();
  fixture.detectChanges();
  host.querySelector<HTMLButtonElement>(`[data-value="${value}"]`)!.click();
}

function dashboardStub(month: string) {
  return {
    month,
    salary: { grossCents: 500000, netCents: 400000, discountsCents: 100000 },
    summary: { totalSpentCents: 4590, balanceCents: 395410, committedPercent: 1.15 },
    byType: { fixedCents: 0, variableCents: 4590, fixedPercent: 0, variablePercent: 100 },
    byCategory: [],
    comparisonWithPreviousMonth: {
      previousMonth: '2026-11',
      previousTotalSpentCents: 0,
      diffCents: 4590,
      diffPercent: null,
    },
  };
}

function flushProfilePage(
  http: HttpTestingController,
  url: string,
  profile: {
    id: string;
    email: string;
    cpf: string | null;
    phone: string | null;
    birthDate: string | null;
    notifyChannel?: 'WHATSAPP' | 'EMAIL' | 'BOTH';
    summaryFrequency?: 'WEEKLY' | 'MONTHLY';
  } = {
    id: 'u1',
    email: 'teste@example.com',
    cpf: null,
    phone: null,
    birthDate: null,
    notifyChannel: 'WHATSAPP',
    summaryFrequency: 'WEEKLY',
  },
  expenses: unknown[] = [],
) {
  const range =
    (profile.summaryFrequency ?? 'WEEKLY') === 'MONTHLY' ? currentMonthRange() : currentWeekRange();
  const month = today().slice(0, 7);
  http.expectOne(`${url}/me`).flush(profile);
  http.expectOne(`${url}/dashboard/${month}`).flush(dashboardStub(month));
  for (const item of monthsInRange(range.start, range.end)) {
    http.expectOne(`${url}/expenses?month=${item}&limit=100`).flush(expenses);
  }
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
    expect(text).toContain('Vale neste mês e nos seguintes');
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
    fixture.detectChanges();
    flushProfilePage(TestBed.inject(HttpTestingController), TestBed.inject(API_URL));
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
      recurrence: 'NONE',
      cancelledAt: null,
      occurrenceDate: '2027-01-05',
      monthAmountCents: 9000,
      category,
      paymentMethod: method,
    };
    http.expectOne(`${url}/categories`).flush([category]);
    http.expectOne(`${url}/payment-methods`).flush([method]);
    http.expectOne(`${url}/expenses?month=2027-01&limit=100`).flush([expense]);
    await fixture.whenStable();
    expect(root.querySelector('.list-item')?.textContent).toContain('Casa');
    expect(root.querySelector('.list-item')?.textContent).toContain('Pix');
    choose(fixture, 'app-select', 'c');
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
    http.expectOne(`${TestBed.inject(API_URL)}/salaries`).flush([]);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Vale a partir deste mês');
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
    choose(fixture, '[formControlName=paymentMethodId]', 'p');
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    const request = http.expectOne({ method: 'POST', url: `${url}/expenses` });
    expect(request.request.body).toEqual({
      description: 'Mercado',
      amountCents: 5990,
      date: '2024-01-01',
      categoryId: 'c',
      paymentMethodId: 'p',
      type: 'VARIABLE',
      recurrence: 'NONE',
    });
    request.flush({});
  });

  it('mostra o rateio anual no extrato e envia a recorrência no lançamento', async () => {
    sessionStorage.setItem(
      'rupaid.session',
      JSON.stringify({ token: 'teste', expiresAt: Date.now() + 60000 }),
    );
    const fixture = TestBed.createComponent(App);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const url = TestBed.inject(API_URL);
    TestBed.inject(Month).value.set('2027-02');
    await TestBed.inject(Router).navigateByUrl('/gastos');
    fixture.detectChanges();
    http.expectOne(`${url}/categories`).flush([{ id: 'c', name: 'Casa', color: '#112233' }]);
    http.expectOne(`${url}/payment-methods`).flush([{ id: 'p', code: 'PIX', name: 'Pix' }]);
    http.expectOne(`${url}/expenses?month=2027-02&limit=100`).flush([
      {
        id: 'g',
        categoryId: 'c',
        paymentMethodId: 'p',
        description: 'HBO Max',
        amountCents: 12000,
        date: '2027-01-13',
        type: 'FIXED',
        recurrence: 'YEARLY',
        cancelledAt: null,
        occurrenceDate: '2027-02-13',
        monthAmountCents: 1000,
      },
    ]);
    await fixture.whenStable();
    const text = root.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(text).toContain('13/02');
    expect(text).toContain('Anual');
    expect(text).toContain('R$ 10,00');
    expect(text).toContain('R$ 120,00');
  });

  it('abre a aba de investimentos com indicadores e cotação', async () => {
    sessionStorage.setItem(
      'rupaid.session',
      JSON.stringify({ token: 'teste', expiresAt: Date.now() + 60000 }),
    );
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/investimentos');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const url = TestBed.inject(API_URL);
    const point = {
      latest: { date: '2026-12-01', value: 12.25 },
      series: [
        { date: '2026-11-01', value: 12 },
        { date: '2026-12-01', value: 12.25 },
      ],
    };
    http.expectOne(`${url}/investments/overview`).flush({
      macro: {
        selic: point,
        ipcaMonth: point,
        ipca12m: point,
        usdBrl: { latest: { date: '2026-12-01', value: 5.4 }, series: [] },
      },
      indexes: [],
      crypto: [
        {
          kind: 'crypto',
          id: 'bitcoin',
          symbol: 'BTC',
          name: 'Bitcoin',
          priceBrl: 500000,
          changePercent: 1.5,
          currency: 'BRL',
          source: 'coingecko',
          asOf: '2026-12-26T16:00:00.000Z',
        },
      ],
      stocks: [],
      fiis: [],
    });
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Investimentos');
    expect(text).toContain('Selic');
    expect(text).toContain('Bitcoin');
    expect(text).toContain('+1,5%');
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.macro-card')!.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Série recente do Banco Central');
    expect(fixture.nativeElement.querySelector('app-line-chart svg')).not.toBeNull();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[aria-label="Fechar"]')!
      .click();
    fixture.detectChanges();
    const bitcoin = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
    ].find((button) => button.textContent?.includes('Bitcoin'))!;
    bitcoin.click();
    fixture.detectChanges();
    http.expectOne(`${url}/investments/crypto/bitcoin`).flush({
      kind: 'crypto',
      id: 'bitcoin',
      symbol: 'BTC',
      name: 'Bitcoin',
      priceBrl: 500000,
      changePercent: 1.5,
      currency: 'BRL',
      source: 'coingecko',
      asOf: '2026-12-26T16:00:00.000Z',
      history: {
        kind: 'crypto',
        symbol: 'BTC',
        currency: 'BRL',
        source: 'coingecko',
        range: '3mo',
        interval: '1d',
        points: [
          { at: '2026-10-01T00:00:00.000Z', date: '2026-10-01', closeBrl: 480000 },
          { at: '2026-12-26T00:00:00.000Z', date: '2026-12-26', closeBrl: 500000 },
        ],
      },
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('3 meses');
    expect(fixture.nativeElement.textContent).toContain('no período');
    expect(fixture.nativeElement.querySelector('app-line-chart svg')).not.toBeNull();
    const month = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '.ranges button',
      ),
    ].find((button) => button.textContent?.includes('1 mês'))!;
    month.click();
    fixture.detectChanges();
    http.expectOne(`${url}/investments/crypto/bitcoin/history?range=1mo`).flush({
      kind: 'crypto',
      symbol: 'BTC',
      currency: 'BRL',
      source: 'coingecko',
      range: '1mo',
      interval: '1d',
      points: [
        { at: '2026-11-26T00:00:00.000Z', date: '2026-11-26', closeBrl: 490000 },
        { at: '2026-12-26T00:00:00.000Z', date: '2026-12-26', closeBrl: 500000 },
      ],
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('26/11');
  });

  it('salva CPF, telefone e aniversário e envia o resumo semanal', async () => {
    sessionStorage.setItem(
      'rupaid.session',
      JSON.stringify({ token: 'teste', expiresAt: Date.now() + 60000, email: 'teste@example.com' }),
    );
    const fixture = TestBed.createComponent(App);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const url = TestBed.inject(API_URL);
    await TestBed.inject(Router).navigateByUrl('/perfil');
    fixture.detectChanges();
    flushProfilePage(http, url);
    await fixture.whenStable();
    expect(root.textContent).toContain('Resumo');
    expect(root.textContent).toContain('Cadastre e salve um telefone');
    fill(root, '[formControlName=cpf]', '52998224725');
    fill(root, '[formControlName=phone]', '11987654321');
    fill(root, '[formControlName=birthDate]', '12/04/1995');
    root.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    const patch = http.expectOne({ method: 'PATCH', url: `${url}/me` });
    expect(patch.request.body).toEqual({
      cpf: '52998224725',
      phone: '11987654321',
      birthDate: '1995-04-12',
    });
    patch.flush({
      id: 'u1',
      email: 'teste@example.com',
      cpf: '52998224725',
      phone: '5511987654321',
      birthDate: '1995-04-12',
      notifyChannel: 'WHATSAPP',
      summaryFrequency: 'WEEKLY',
    });
    fixture.detectChanges();
    http.expectOne(`${url}/me`).flush({
      id: 'u1',
      email: 'teste@example.com',
      cpf: '52998224725',
      phone: '5511987654321',
      birthDate: '1995-04-12',
      notifyChannel: 'WHATSAPP',
      summaryFrequency: 'WEEKLY',
    });
    await fixture.whenStable();
    expect(root.textContent).toContain('Dados salvos');
    const send = [...root.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Enviar agora'),
    )!;
    send.click();
    http.expectOne({ method: 'POST', url: `${url}/notifications/weekly-summary` }).flush({
      sent: true,
      channel: 'WHATSAPP',
      frequency: 'WEEKLY',
      phone: '5511987654321',
      email: null,
    });
    await fixture.whenStable();
    expect(root.textContent).toContain('Resumo enviado para (11) 98765-4321');
  });

  it('salva canal e frequência e envia o resumo mensal por e-mail', async () => {
    sessionStorage.setItem(
      'rupaid.session',
      JSON.stringify({ token: 'teste', expiresAt: Date.now() + 60000, email: 'teste@example.com' }),
    );
    const fixture = TestBed.createComponent(App);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const url = TestBed.inject(API_URL);
    await TestBed.inject(Router).navigateByUrl('/perfil');
    fixture.detectChanges();
    flushProfilePage(http, url);
    await fixture.whenStable();
    choose(fixture, '[formControlName=notifyChannel]', 'EMAIL');
    choose(fixture, '[formControlName=summaryFrequency]', 'MONTHLY');
    fixture.detectChanges();
    const month = today().slice(0, 7);
    http.expectOne(`${url}/dashboard/${month}`).flush(dashboardStub(month));
    http.expectOne(`${url}/expenses?month=${month}&limit=100`).flush([]);
    await fixture.whenStable();
    expect(root.textContent).toContain('Resumo mensal');
    expect(root.textContent).toContain('Salve o canal, a frequência e o telefone antes de enviar.');
    root.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    const patch = http.expectOne({ method: 'PATCH', url: `${url}/me` });
    expect(patch.request.body).toEqual({
      notifyChannel: 'EMAIL',
      summaryFrequency: 'MONTHLY',
    });
    patch.flush({
      id: 'u1',
      email: 'teste@example.com',
      cpf: null,
      phone: null,
      birthDate: null,
      notifyChannel: 'EMAIL',
      summaryFrequency: 'MONTHLY',
    });
    fixture.detectChanges();
    http.expectOne(`${url}/me`).flush({
      id: 'u1',
      email: 'teste@example.com',
      cpf: null,
      phone: null,
      birthDate: null,
      notifyChannel: 'EMAIL',
      summaryFrequency: 'MONTHLY',
    });
    await fixture.whenStable();
    const send = [...root.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Enviar agora'),
    )!;
    expect(send.disabled).toBe(false);
    send.click();
    http.expectOne({ method: 'POST', url: `${url}/notifications/weekly-summary` }).flush({
      sent: true,
      channel: 'EMAIL',
      frequency: 'MONTHLY',
      phone: null,
      email: 'teste@example.com',
    });
    await fixture.whenStable();
    expect(root.textContent).toContain('Resumo enviado para teste@example.com');
  });
});
