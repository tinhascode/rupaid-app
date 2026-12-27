import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { API_URL, errorMessage, FinanceApi } from './api';
import { categoryColor, categoryIcon } from './category-icon';
import {
  cents,
  currentMonthRange,
  currentWeekRange,
  formatCpf,
  formatPhone,
  isValidCpf,
  isValidPhone,
  Month,
  monthsInRange,
  reais,
  today,
} from './format';
import { buildMonth, outOfRange } from '../ui/calendar';
import { formatBrDate, parseBrDate } from '../ui/input';
import { Expense } from './models';
import { authInterceptor, Session } from './session';

describe('Dados brasileiros', () => {
  it('converte reais com vírgula sem arredondar decimais inválidos', () => {
    expect(cents('10.000,09')).toBe(1000009);
    expect(cents('0,1')).toBe(10);
    expect(cents(reais(4990))).toBe(4990);
    for (const invalid of ['', '49.90', '-1', '0,001', '12,', 'abc']) {
      expect(cents(invalid)).toBeNaN();
    }
  });
  it('escolhe o ícone da categoria pelo nome e preserva a cor do cadastro', () => {
    expect(categoryIcon('Alimentação')).toBe('utensils');
    expect(categoryIcon('Saude')).toBe('heart-pulse');
    expect(categoryIcon('Casa')).toBe('shapes');
    expect(categoryColor('#EF4444')).toBe('#EF4444');
    expect(categoryColor('vermelho')).toBe('#597067');
  });
  it('mostra e lê datas no formato brasileiro', () => {
    expect(formatBrDate('2026-12-26')).toBe('26/12/2026');
    expect(parseBrDate('26/12/2026')).toBe('2026-12-26');
    expect(parseBrDate('26/12')).toBe('');
  });
  it('monta o mês do calendário e respeita o intervalo permitido', () => {
    const cells = buildMonth('2026-12-01', '2026-12-10', '2026-12-20');
    expect(cells).toHaveLength(42);
    expect(cells.find((cell) => cell.iso === '2026-12-01')?.disabled).toBe(true);
    expect(cells.find((cell) => cell.iso === '2026-12-15')?.disabled).toBe(false);
    expect(outOfRange('2026-12-21', '2026-12-10', '2026-12-20')).toBe(true);
  });
  it('formata CPF e telefone e valida os dígitos', () => {
    expect(formatCpf('52998224725')).toBe('529.982.247-25');
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('111.111.111-11')).toBe(false);
    expect(formatPhone('5511987654321')).toBe('(11) 98765-4321');
    expect(isValidPhone('(11) 98765-4321')).toBe(true);
    expect(isValidPhone('1198765')).toBe(false);
  });
  it('monta a semana de segunda a domingo e os meses do intervalo', () => {
    expect(currentWeekRange('2026-12-26')).toEqual({ start: '2026-12-21', end: '2026-12-27' });
    expect(currentWeekRange('2026-12-27')).toEqual({ start: '2026-12-21', end: '2026-12-27' });
    expect(monthsInRange('2026-12-28', '2027-01-03')).toEqual(['2026-12', '2027-01']);
    expect(currentMonthRange('2026-12-26')).toEqual({
      start: '2026-12-01',
      end: '2026-12-31',
      month: '2026-12',
    });
  });
  it('preserva a data local e navega entre anos', () => {
    expect(today(new Date('2027-01-01T02:59:00Z'))).toBe('2026-12-31');
    const month = new Month();
    month.value.set('2026-12');
    month.shift(1);
    expect(month.value()).toBe('2027-01');
    month.shift(-1);
    expect(month.value()).toBe('2026-12');
  });
});

describe('Contrato da API', () => {
  let api: FinanceApi;
  let http: HttpTestingController;
  let url: string;
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    api = TestBed.inject(FinanceApi);
    http = TestBed.inject(HttpTestingController);
    url = TestBed.inject(API_URL);
  });
  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('trata 404 do salário como ausência de cadastro', () => {
    const result = vi.fn();
    api.salary('2027-01').subscribe(result);
    http.expectOne(`${url}/salaries/2027-01`).flush({}, { status: 404, statusText: 'Not Found' });
    expect(result).toHaveBeenCalledWith(null);
  });

  it('lista o histórico de salários', () => {
    const result = vi.fn();
    api.salaries().subscribe(result);
    http.expectOne(`${url}/salaries`).flush([
      {
        id: 's2',
        month: '2027-03',
        effectiveFrom: '2027-03',
        effectiveUntil: null,
        current: true,
        grossCents: 1200000,
        netCents: 900000,
        discountsCents: 300000,
      },
    ]);
    expect(result).toHaveBeenCalledWith([
      expect.objectContaining({ effectiveFrom: '2027-03', current: true }),
    ]);
  });

  it('consulta os catálogos fixos de categorias e métodos de pagamento', () => {
    const categories = vi.fn();
    const methods = vi.fn();
    api.categories().subscribe(categories);
    api.paymentMethods().subscribe(methods);
    http.expectOne(`${url}/categories`).flush([{ id: 'abc', name: 'Casa', color: '#aabbcc' }]);
    http.expectOne(`${url}/payment-methods`).flush([{ id: 'pix', code: 'PIX', name: 'Pix' }]);
    expect(categories).toHaveBeenCalledWith([{ id: 'abc', name: 'Casa', color: '#aabbcc' }]);
    expect(methods).toHaveBeenCalledWith([{ id: 'pix', code: 'PIX', name: 'Pix' }]);
  });

  it('filtra gastos e envia somente o campo editado, sem objetos aninhados', () => {
    api.expenses('2027-01', 'abc').subscribe();
    const get = http.expectOne((req) => req.url === `${url}/expenses`);
    expect(get.request.params.get('limit')).toBe('100');
    expect(get.request.params.get('categoryId')).toBe('abc');
    expect(get.request.params.get('month')).toBe('2027-01');
    get.flush([]);
    const expense: Expense = {
      id: 'xyz',
      categoryId: 'abc',
      paymentMethodId: 'pix',
      description: 'Mercado',
      date: '2027-01-01',
      type: 'VARIABLE',
      amountCents: 799,
      recurrence: 'NONE',
      cancelledAt: null,
      category: { id: 'abc', name: 'Casa', color: '#aabbcc' },
      paymentMethod: { id: 'pix', code: 'PIX', name: 'Pix' },
    };
    const { id, category, paymentMethod, ...input } = expense;
    api.saveExpense({ ...input, amountCents: 800 }, expense).subscribe();
    const patch = http.expectOne(`${url}/expenses/${id}`);
    expect(patch.request.body).toEqual({ amountCents: 800 });
    patch.flush({ ...expense, amountCents: 800 });
    expect(api.version()).toBe(1);
  });

  it('limita Bearer à API e encerra a sessão em 401 protegido', () => {
    const session = TestBed.inject(Session);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    session.login({ email: 'teste@example.com', password: 'exemplo' }).subscribe();
    http.expectOne(`${url}/auth/login`).flush({ accessToken: 'teste', expiresIn: 600 });
    TestBed.inject(HttpClient).get('https://example.com/info').subscribe();
    const external = http.expectOne('https://example.com/info');
    expect(external.request.headers.has('Authorization')).toBe(false);
    external.flush({});
    api.categories().subscribe({ error: () => {} });
    const request = http.expectOne(`${url}/categories`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer teste');
    request.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(session.token).toBeUndefined();
    expect(session.expired()).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/login', { replaceUrl: true });
  });

  it('informa a espera indicada pelo servidor', () => {
    const error = new HttpErrorResponse({
      status: 429,
      headers: new HttpHeaders({ 'Retry-After': '42' }),
    });
    expect(errorMessage(error)).toContain('42 segundos');
  });

  it('lê e atualiza o perfil e dispara o resumo semanal', () => {
    const profile = vi.fn();
    api.profile().subscribe(profile);
    http.expectOne(`${url}/me`).flush({
      id: 'u1',
      email: 'teste@example.com',
      cpf: '52998224725',
      phone: '5511987654321',
      birthDate: '1995-04-12',
      notifyChannel: 'WHATSAPP',
      summaryFrequency: 'WEEKLY',
    });
    expect(profile).toHaveBeenCalledWith(
      expect.objectContaining({ phone: '5511987654321', birthDate: '1995-04-12' }),
    );
    api.updateProfile({ phone: '11987654321', cpf: null }).subscribe();
    const patch = http.expectOne(`${url}/me`);
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ phone: '11987654321', cpf: null });
    patch.flush({
      id: 'u1',
      email: 'teste@example.com',
      cpf: null,
      phone: '5511987654321',
      birthDate: '1995-04-12',
      notifyChannel: 'EMAIL',
      summaryFrequency: 'MONTHLY',
    });
    api.sendWeeklySummary().subscribe();
    const send = http.expectOne(`${url}/notifications/weekly-summary`);
    expect(send.request.method).toBe('POST');
    send.flush({
      sent: true,
      channel: 'EMAIL',
      frequency: 'MONTHLY',
      phone: null,
      email: 'teste@example.com',
    });
  });

  it('consulta a visão geral e a busca de investimentos', () => {
    const overview = vi.fn();
    api.investmentsOverview().subscribe(overview);
    http
      .expectOne(`${url}/investments/overview`)
      .flush({ macro: {}, indexes: [], crypto: [], stocks: [], fiis: [] });
    api.assets('fii', 'mxrf').subscribe();
    const assets = http.expectOne((req) => req.url === `${url}/investments/assets`);
    expect(assets.request.params.get('type')).toBe('fii');
    expect(assets.request.params.get('search')).toBe('mxrf');
    expect(assets.request.params.get('limit')).toBe('20');
    assets.flush([]);
    api.assetDetail('^BVSP').subscribe();
    http.expectOne(`${url}/investments/assets/%5EBVSP`).flush({});
    api.cryptoDetail('bitcoin').subscribe();
    http.expectOne(`${url}/investments/crypto/bitcoin`).flush({});
    api.cryptoHistory('bitcoin', '1mo').subscribe();
    const cryptoHistory = http.expectOne(`${url}/investments/crypto/bitcoin/history?range=1mo`);
    expect(cryptoHistory.request.params.get('range')).toBe('1mo');
    cryptoHistory.flush({ points: [] });
    api.assetHistory('PETR4', '1y').subscribe();
    const assetHistory = http.expectOne(`${url}/investments/assets/PETR4/history?range=1y`);
    expect(assetHistory.request.params.get('range')).toBe('1y');
    assetHistory.flush({ points: [] });
    api.setExpenseCancellation('xyz', '2027-02-20').subscribe();
    const cancel = http.expectOne(`${url}/expenses/xyz`);
    expect(cancel.request.body).toEqual({ cancelledAt: '2027-02-20' });
    cancel.flush({});
  });
});
