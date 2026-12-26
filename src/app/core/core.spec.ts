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
import { cents, Month, reais, today } from './format';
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
});
