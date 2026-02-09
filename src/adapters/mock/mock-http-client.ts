import type { IHttpClient, HttpOptions, HttpResponse } from '../../ports/http-client.js';

interface MockRoute {
  method: 'GET' | 'POST';
  urlPattern: string | RegExp;
  response: HttpResponse | ((url: string, body?: unknown) => HttpResponse);
}

export class MockHttpClient implements IHttpClient {
  private routes: MockRoute[] = [];
  private requests: Array<{ method: string; url: string; body?: unknown }> = [];

  addRoute(route: MockRoute): void {
    this.routes.push(route);
  }

  onGet(urlPattern: string | RegExp, response: Partial<HttpResponse>): void {
    this.routes.push({
      method: 'GET',
      urlPattern,
      response: {
        status: 200,
        statusText: 'OK',
        headers: {},
        body: '',
        ...response,
      },
    });
  }

  onPost(urlPattern: string | RegExp, response: Partial<HttpResponse>): void {
    this.routes.push({
      method: 'POST',
      urlPattern,
      response: {
        status: 200,
        statusText: 'OK',
        headers: {},
        body: '',
        ...response,
      },
    });
  }

  private matchRoute(method: 'GET' | 'POST', url: string): MockRoute | undefined {
    return this.routes.find(route => {
      if (route.method !== method) return false;
      if (typeof route.urlPattern === 'string') {
        return url.includes(route.urlPattern);
      }
      return route.urlPattern.test(url);
    });
  }

  async get(url: string, _options?: HttpOptions): Promise<HttpResponse> {
    this.requests.push({ method: 'GET', url });

    const route = this.matchRoute('GET', url);
    if (!route) {
      return { status: 404, statusText: 'Not Found', headers: {}, body: 'Not Found' };
    }

    return typeof route.response === 'function' ? route.response(url) : route.response;
  }

  async post(url: string, body: unknown, _options?: HttpOptions): Promise<HttpResponse> {
    this.requests.push({ method: 'POST', url, body });

    const route = this.matchRoute('POST', url);
    if (!route) {
      return { status: 404, statusText: 'Not Found', headers: {}, body: 'Not Found' };
    }

    return typeof route.response === 'function' ? route.response(url, body) : route.response;
  }

  getRequests(): Array<{ method: string; url: string; body?: unknown }> {
    return [...this.requests];
  }

  clearRequests(): void {
    this.requests = [];
  }

  reset(): void {
    this.routes = [];
    this.requests = [];
  }
}
