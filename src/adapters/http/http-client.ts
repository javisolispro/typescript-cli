export class HttpClient {
  constructor(private readonly baseUrl: string) {}

  async get(path: string): Promise<unknown> {
    const res = await fetch(this.url(path), { method: 'GET' });
    if (!res.ok) {
      const body = await safeText(res);
      throw new Error(`HTTP ${res.status} on GET ${path}: ${body}`);
    }
    return res.json();
  }

  async delete(path: string): Promise<void> {
    const res = await fetch(this.url(path), { method: 'DELETE' });
    if (!res.ok) {
      const body = await safeText(res);
      throw new Error(`HTTP ${res.status} on DELETE ${path}: ${body}`);
    }
  }

  private url(path: string): string {
    const base = this.baseUrl.replace(/\/$/, '');
    const suffix = path.startsWith('/') ? path : `/${path}`;
    return `${base}${suffix}`;
  }
}

async function safeText(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return '';
  }
}
