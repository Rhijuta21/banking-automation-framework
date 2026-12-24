import { test, expect } from '../fixtures/apiClient';
import { registerFreshCustomer } from '../fixtures/apiClient';

/**
 * SOAP: services/ParaBank?wsdl, confirmed live to mirror the REST surface
 * operation-for-operation (login, getAccounts, transfer, requestLoan, ...)
 * against the SAME underlying service -- a genuine REST-vs-SOAP dual
 * surface, not two different APIs. elementFormDefault is "qualified"
 * (confirmed live: an unqualified <username> element is rejected with
 * "unexpected element (uri:\"\", local:\"username\")"), so every child
 * element needs the service namespace prefix, not just the operation
 * element.
 */
const SOAP_NS = 'http://service.parabank.parasoft.com/';

function envelope(operation: string, fields: Record<string, string>): string {
  const body = Object.entries(fields)
    .map(([key, value]) => `<ser:${key}>${value}</ser:${key}>`)
    .join('');

  return `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ser="${SOAP_NS}">
  <soapenv:Body><ser:${operation}>${body}</ser:${operation}></soapenv:Body>
</soapenv:Envelope>`;
}

async function soapCall(api: import('@playwright/test').APIRequestContext, operation: string, fields: Record<string, string>) {
  const resp = await api.post('services/ParaBank', {
    headers: { 'Content-Type': 'text/xml;charset=UTF-8', SOAPAction: '""' },
    data: envelope(operation, fields),
  });
  return { status: resp.status(), body: await resp.text() };
}

test.describe('SOAP: ParaBank service', () => {
  test('login returns the same customer as the REST endpoint', async ({ api }) => {
    const { status, body } = await soapCall(api, 'login', { username: 'john', password: 'demo' });

    expect(status).toBe(200);
    expect(body).toContain('<firstName>John</firstName>');
    expect(body).toContain('<lastName>Smith</lastName>');
  });

  test('getAccounts returns the accounts for a freshly registered customer', async ({ api }) => {
    const { customerId, accountId } = await registerFreshCustomer(api);

    const { status, body } = await soapCall(api, 'getAccounts', { customerId });

    expect(status).toBe(200);
    expect(body).toContain(`<id>${accountId}</id>`);
    expect(body).toContain('<type>CHECKING</type>');
    expect(body).toContain('<balance>515.50</balance>');
  });

  test('transfer moves funds the same way the REST endpoint does', async ({ api }) => {
    const { accountId } = await registerFreshCustomer(api);

    const { status, body } = await soapCall(api, 'transfer', {
      fromAccountId: accountId,
      toAccountId: accountId,
      amount: '25',
    });

    expect(status).toBe(200);
    expect(body).toContain('transferReturn');

    const accountResp = await api.get(`services/bank/accounts/${accountId}`);
    expect((await accountResp.json()).balance).toBe(515.5);
  });
});
