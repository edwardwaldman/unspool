// A stand-in for the Stripe SDK (mocked in as the "stripe" package by helpers/app.mts): prices by lookup key, products
// with tax codes, open Checkout Sessions and subscriptions per customer. Every call is recorded; nothing is charged
// and nothing leaves the process.

export type FakePrice = {
  id: string;
  unit_amount: number;
  currency: string;
  lookup_key: string | null;
  recurring: { interval: string; interval_count: number } | null;
  product: string;
  active: boolean;
  metadata: Record<string, string>;
};
type Listed = { customer: string; mode?: string; status?: string; id: string; payment_intent?: string; metadata?: Record<string, string>; client_reference_id?: string };

export const stripeState = {
  prices: [] as FakePrice[],
  products: new Map<string, { id: string; tax_code: string | null }>(),
  sessions: [] as Listed[],
  subscriptions: [] as Listed[],
  /** Full subscription objects by id, for retrieve and cancel. */
  subs: new Map<string, Record<string, unknown>>(),
  invoices: new Map<string, Record<string, unknown>>(),
  created: { prices: [] as FakePrice[], sessions: [] as Record<string, unknown>[], customers: [] as Record<string, unknown>[] },
  calls: [] as string[],
  reset() {
    this.prices = [];
    this.products = new Map();
    this.sessions = [];
    this.subscriptions = [];
    this.subs = new Map();
    this.invoices = new Map();
    this.created = { prices: [], sessions: [], customers: [] };
    this.calls = [];
  },
};

const s = stripeState;
const missing = (what: string) => Object.assign(new Error(`No such ${what}`), { type: "StripeInvalidRequestError", code: "resource_missing" });

export class FakeStripe {
  constructor(public key: string) {}
  accounts = {
    retrieveCurrent: async () => {
      s.calls.push("accounts.retrieveCurrent");
      // The account the test environment pins (helpers/env.mts STRIPE_ACCOUNT_ID), fixed so a test can change the pin.
      return { id: "acct_unspool_test", settings: { dashboard: { display_name: "Unspool" } } };
    },
  };
  customers = {
    create: async (c: Record<string, unknown>) => {
      s.calls.push("customers.create");
      s.created.customers.push(c);
      return { id: `cus_${s.created.customers.length}` };
    },
    retrieve: async (id: string) => {
      s.calls.push("customers.retrieve");
      return { id };
    },
  };
  products = {
    retrieve: async (id: string) => {
      s.calls.push("products.retrieve");
      const p = s.products.get(id);
      if (!p) throw missing("product");
      return p;
    },
    update: async (id: string, u: { tax_code?: string }) => {
      s.calls.push("products.update");
      const p = s.products.get(id) ?? { id, tax_code: null };
      s.products.set(id, { ...p, ...u, tax_code: u.tax_code ?? p.tax_code });
      return s.products.get(id);
    },
  };
  prices = {
    list: async ({ lookup_keys, active }: { lookup_keys: string[]; active?: boolean }) => {
      s.calls.push("prices.list");
      return { data: s.prices.filter((p) => p.lookup_key && lookup_keys.includes(p.lookup_key) && (active === undefined || p.active === active)) };
    },
    retrieve: async (id: string) => {
      s.calls.push("prices.retrieve");
      const p = s.prices.find((x) => x.id === id);
      if (!p) throw missing("price");
      return p;
    },
    create: async (p: { unit_amount: number; currency: string; lookup_key: string; recurring: { interval: string }; product?: string; product_data?: { tax_code?: string }; metadata: Record<string, string> }) => {
      s.calls.push("prices.create");
      const product = p.product ?? `prod_${s.products.size + 1}`;
      if (!p.product) s.products.set(product, { id: product, tax_code: p.product_data?.tax_code ?? null });
      const price: FakePrice = { id: `price_${s.prices.length + 1}`, unit_amount: p.unit_amount, currency: p.currency, lookup_key: p.lookup_key, recurring: { interval: p.recurring.interval, interval_count: 1 }, product, active: true, metadata: p.metadata };
      s.prices.push(price);
      s.created.prices.push(price);
      return price;
    },
  };
  checkout = {
    sessions: {
      list: async ({ customer, status, payment_intent }: { customer?: string; status?: string; payment_intent?: string }) => {
        s.calls.push("checkout.sessions.list");
        return { data: s.sessions.filter((x) => (!customer || x.customer === customer) && (!status || x.status === status) && (!payment_intent || x.payment_intent === payment_intent)) };
      },
      create: async (session: Record<string, unknown>) => {
        s.calls.push("checkout.sessions.create");
        s.created.sessions.push(session);
        return { id: `cs_${s.created.sessions.length}`, url: `https://checkout.stripe.test/${s.created.sessions.length}` };
      },
      expire: async () => {
        s.calls.push("checkout.sessions.expire");
        return {};
      },
    },
  };
  subscriptions = {
    list: async ({ customer }: { customer?: string }) => {
      s.calls.push("subscriptions.list");
      return { data: s.subscriptions.filter((x) => !customer || x.customer === customer) };
    },
    retrieve: async (id: string) => {
      s.calls.push("subscriptions.retrieve");
      const sub = s.subs.get(id);
      if (!sub) throw missing("subscription");
      return sub;
    },
    cancel: async (id: string) => {
      s.calls.push("subscriptions.cancel");
      const sub = s.subs.get(id);
      if (!sub) throw missing("subscription");
      sub.status = "canceled";
      sub.canceled_at = Math.floor(Date.now() / 1000);
      return sub;
    },
  };
  invoices = {
    retrieve: async (id: string) => {
      s.calls.push("invoices.retrieve");
      const inv = s.invoices.get(id);
      if (!inv) throw missing("invoice");
      return inv;
    },
  };
}
