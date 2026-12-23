import https from 'https';
import { config } from '../config';

export interface ISslInitParams {
  total_amount: number;
  currency?: string;
  tran_id: string;
  success_url: string;
  fail_url: string;
  cancel_url: string;
  ipn_url: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
}

export interface ISslInitResponse {
  GatewayURL: string;
  SessionKey?: string;
  Status?: string;
  TranId?: string;
  Token?: string;
  StoreID?: string;
}

export interface ISslValidationResponse {
  status: string;
  tran_id: string;
  val_id: string;
  currency: string;
  amount: number;
  card_type?: string;
  bank_type?: string;
  transaction_id?: string;
  by_id?: string;
  by_url?: string;
  risk?: string;
  card_issuer?: string;
  card_brand?: string;
}

export interface ISslCallbackPayload {
  total_amount: string;
  currency: string;
  tran_id: string;
  val_id: string;
  status: string;
  card_type?: string;
  card_brand?: string;
  bank_type?: string;
  transaction_id?: string;
  by_id?: string;
  by_url?: string;
  risk?: string;
}

function getSslConfig(): {
  isLive: boolean;
  storeId: string;
  storePassword: string;
} {
  const cfg = config as Record<string, unknown>;

  const rawLive =
    cfg.sslcommerz_is_live ??
    cfg.sslcommerzIsLive ??
    process.env.SSLCOMMERZ_IS_LIVE ??
    'false';

  const isLive =
    typeof rawLive === 'boolean' ? rawLive : String(rawLive).toLowerCase() === 'true';

  const storeId = String(
    cfg.sslcommerz_store_id ??
      cfg.sslcommerzStoreId ??
      process.env.SSLCOMMERZ_STORE_ID ??
      '',
  );

  const storePassword = String(
    cfg.sslcommerz_store_passwd ??
      cfg.sslcommerz_store_password ??
      cfg.sslcommerzStorePassword ??
      process.env.SSLCOMMERZ_STORE_PASSWORD ??
      '',
  );

  return { isLive, storeId, storePassword };
}

function postFormUrlEncoded<T>(
  hostname: string,
  path: string,
  formData: URLSearchParams,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const bodyString = formData.toString();

    const options: https.RequestOptions = {
      hostname,
      path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(bodyString),
      },
    };

    const req = https.request(options, (res) => {
      let raw = '';
      res.on('data', (chunk) => {
        raw += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(raw) as T;
          resolve(parsed);
        } catch {
          const params = new URLSearchParams(raw);
          const fallback = Object.fromEntries(params.entries()) as unknown as T;
          resolve(fallback);
        }
      });
    });

    req.on('error', reject);
    req.write(bodyString);
    req.end();
  });
}

// Initialize SSLCommerz payment session
export async function initSslCommerzSession(
  params: ISslInitParams,
): Promise<ISslInitResponse> {
  const { isLive, storeId, storePassword } = getSslConfig();

  const baseUrl = isLive
    ? 'https://securepay.sslcommerz.com'
    : 'https://sandbox.sslcommerz.com';
  const hostname = new URL(baseUrl).hostname;

  const data = new URLSearchParams({
    store_id: storeId,
    store_passwd: storePassword,
    total_amount: params.total_amount.toString(),
    currency: params.currency || 'BDT',
    tran_id: params.tran_id,
    success_url: params.success_url,
    fail_url: params.fail_url,
    cancel_url: params.cancel_url,
    ipn_url: params.ipn_url,
    cus_name: params.customer_name || '',
    cus_email: params.customer_email || '',
    cus_phone: params.customer_phone || '',
    emi: '0',
    product_idx: '0',
    product_name: 'Hotel Booking',
    cus_address: '',
    cus_city: '',
    cus_state: '',
    cus_postcode: '',
    cus_country: 'Bangladesh',
    shipping_address: '',
    shipping_city: '',
    shipping_state: '',
    shipping_postcode: '',
    shipping_country: 'Bangladesh',
    multi_card_name: '',
  });

  const raw = await postFormUrlEncoded<Record<string, unknown>>(
    hostname,
    '/gwprocess/v4/api.php',
    data,
  );

  return {
    GatewayURL: String(raw.GatewayURL ?? raw.gatewayPageURL ?? ''),
    SessionKey: typeof raw.SessionKey === 'string' ? raw.SessionKey : undefined,
    Status: typeof raw.Status === 'string' ? raw.Status : undefined,
    TranId: typeof raw.TranId === 'string' ? raw.TranId : params.tran_id,
    Token: typeof raw.Token === 'string' ? raw.Token : undefined,
    StoreID: typeof raw.StoreID === 'string' ? raw.StoreID : storeId,
  };
}

// Validate SSLCommerz payment
export async function validateSslCommerzPayment(
  valId: string,
): Promise<ISslValidationResponse> {
  const { isLive, storeId, storePassword } = getSslConfig();

  const baseUrl = isLive
    ? 'https://securepay.sslcommerz.com'
    : 'https://sandbox.sslcommerz.com';
  const hostname = new URL(baseUrl).hostname;

  const data = new URLSearchParams({
    val_id: valId,
    store_id: storeId,
    store_passwd: storePassword,
  });

  const raw = await postFormUrlEncoded<Record<string, unknown>>(
    hostname,
    '/validator/api/validationserverAPI.php',
    data,
  );

  return {
    status: String(raw.status ?? ''),
    tran_id: String(raw.tran_id ?? ''),
    val_id: String(raw.val_id ?? valId),
    currency: String(raw.currency ?? 'BDT'),
    amount: Number(raw.amount ?? 0),
    card_type: typeof raw.card_type === 'string' ? raw.card_type : undefined,
    bank_type: typeof raw.bank_type === 'string' ? raw.bank_type : undefined,
    transaction_id:
      typeof raw.transaction_id === 'string' ? raw.transaction_id : undefined,
    by_id: typeof raw.by_id === 'string' ? raw.by_id : undefined,
    by_url: typeof raw.by_url === 'string' ? raw.by_url : undefined,
    risk: typeof raw.risk === 'string' ? raw.risk : undefined,
    card_issuer: typeof raw.card_issuer === 'string' ? raw.card_issuer : undefined,
    card_brand: typeof raw.card_brand === 'string' ? raw.card_brand : undefined,
  };
}
