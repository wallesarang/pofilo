import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { v4 as uuidv4 } from 'uuid';
import { createDb, setDb, type DbClient } from '../database/db.js';
import { runMigrations } from '../database/migrate.js';
import { createApp } from '../app.js';

describe('SAADHO Backend API End-to-End Flow', () => {
  let db: DbClient;
  let app: ReturnType<typeof createApp>;
  let sellerAgent: request.Agent;
  let buyerAgent: request.Agent;
  let adminAgent: request.Agent;
  let categoryId = '';
  let listingId = '';
  let offerId = '';
  let orderId = '';
  let submissionId = '';

  beforeAll(async () => {
    db = createDb(':memory:');
    setDb(db);
    await runMigrations(db);
    app = createApp();
    sellerAgent = request.agent(app);
    buyerAgent = request.agent(app);
    adminAgent = request.agent(app);
  });

  afterAll(async () => {
    await db.close();
  });

  it('returns healthy status and seeded agricultural categories with zero fake listings', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.data.status).toBe('ok');

    const cats = await request(app).get('/api/v1/categories');
    expect(cats.status).toBe(200);
    expect(cats.body.data.length).toBeGreaterThanOrEqual(6);
    categoryId = cats.body.data[0].id;

    const listings = await request(app).get('/api/v1/listings');
    expect(listings.status).toBe(200);
    expect(listings.body.data.items).toEqual([]);
  });

  it('registers single-account users without username and authenticates via cookie', async () => {
    const regSeller = await sellerAgent.post('/api/v1/auth/register').send({
      full_name: 'Rajan Nair',
      mobile_number: '9847000001',
      email: 'rajan@example.com',
      password: 'StrongPassword123!',
      confirm_password: 'StrongPassword123!',
      full_address: 'TC 12/45, MG Road',
      pin_code: '682001',
      state: 'Kerala',
      district: 'Ernakulam',
    });
    expect(regSeller.status).toBe(201);

    const regBuyer = await buyerAgent.post('/api/v1/auth/register').send({
      full_name: 'Meera Menon',
      mobile_number: '9847000002',
      email: 'meera@example.com',
      password: 'StrongPassword123!',
      confirm_password: 'StrongPassword123!',
      full_address: 'Flat 4B, Kakkanad',
      pin_code: '682030',
      state: 'Kerala',
      district: 'Ernakulam',
    });
    expect(regBuyer.status).toBe(201);

    // Ordinary user blocked from admin routes
    const denied = await buyerAgent.get('/api/v1/admin/overview');
    expect(denied.status).toBe(403);
  });

  it('creates a listing, negotiates via offer & counteroffer, and atomically creates an order on accept', async () => {
    const createRes = await sellerAgent.post('/api/v1/listings').send({
      title: 'Dry Coconut Branches Bundle',
      description: 'Well-dried coconut branches suitable for fuel and farm use.',
      category_id: categoryId,
      condition: 'good',
      quantity: 50,
      measurement_unit: 'bundle',
      pricing_type: 'negotiable',
      price_rupees: 2000,
      is_negotiable: true,
      location_text: 'Aluva',
      district: 'Ernakulam',
      state: 'Kerala',
      pin_code: '683101',
      pickup_available: true,
      delivery_available: false,
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.price_paise).toBe(200000);
    listingId = createRes.body.data.id;

    // Buyer makes an offer of ₹1,500
    const offerRes = await buyerAgent.post('/api/v1/offers').send({
      listing_id: listingId,
      offered_price_rupees: 1500,
      quantity: 50,
      message: 'Can pick up tomorrow morning',
    });
    expect(offerRes.status).toBe(201);
    offerId = offerRes.body.data.id;

    // Buyer cannot accept their own offer
    const selfAccept = await buyerAgent.post(`/api/v1/offers/${offerId}/accept`);
    expect(selfAccept.status).toBe(400);

    // Seller counteroffers ₹1,800
    const counterRes = await sellerAgent.post(`/api/v1/offers/${offerId}/counter`).send({
      offered_price_rupees: 1800,
      message: 'Best I can do is 1800',
    });
    expect(counterRes.status).toBe(200);
    expect(counterRes.body.data.offered_price_paise).toBe(180000);

    // Buyer accepts ₹1,800 -> Order created
    const acceptRes = await buyerAgent.post(`/api/v1/offers/${offerId}/accept`);
    expect(acceptRes.status).toBe(200);
    orderId = acceptRes.body.data.order.id;
    expect(acceptRes.body.data.order.agreed_price_paise).toBe(180000);
    expect(acceptRes.body.data.order.status).toBe('awaiting_payment');
  });

  it('submits manual UPI payment proof and verifies via admin with payout & audit log', async () => {
    const payRes = await buyerAgent.post(`/api/v1/orders/${orderId}/payment-submissions`).send({
      upi_reference: 'UTR412345678901',
      amount_rupees: 1845,
      payment_date: '2026-11-22',
      notes: 'Paid via GPay',
    });
    expect(payRes.status).toBe(201);
    submissionId = payRes.body.data.id;

    // Register & promote an admin user
    const regAdmin = await adminAgent.post('/api/v1/auth/register').send({
      full_name: 'Admin User',
      mobile_number: '9847000099',
      email: 'admin@saadho.in',
      password: 'AdminPassword123!',
      confirm_password: 'AdminPassword123!',
      full_address: 'SAADHO HQ',
      pin_code: '682001',
      state: 'Kerala',
      district: 'Ernakulam',
    });
    expect(regAdmin.status).toBe(201);
    const adminUserId = regAdmin.body.data.user.id;
    const now = new Date().toISOString();
    await db.run(
      'INSERT INTO admin_users (id, user_id, role, is_active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)',
      [uuidv4(), adminUserId, 'super_admin', now, now]
    );

    const verifyRes = await adminAgent.post(`/api/v1/admin/payments/${submissionId}/verify`).send({
      decision: 'confirmed',
      notes: 'Verified in UPI statement',
    });
    expect(verifyRes.status).toBe(200);

    const orderAfter = await buyerAgent.get(`/api/v1/orders/${orderId}`);
    expect(orderAfter.body.data.status).toBe('payment_confirmed');

    const payouts = await adminAgent.get('/api/v1/admin/payouts');
    expect(payouts.body.data.length).toBe(1);
    expect(payouts.body.data[0].status).toBe('pending');

    const audits = await adminAgent.get('/api/v1/admin/audit-logs');
    expect(audits.body.data.some((a: any) => a.action === 'payment.confirmed')).toBe(true);
  });

  it('supports passwordless mobile auth: new user onboarding and returning user sign-in', async () => {
    const mobileAgent = request.agent(app);
    const req1 = await mobileAgent.post('/api/v1/auth/request-code').send({ mobile_number: '9847123456' });
    expect(req1.status).toBe(200);
    expect(req1.body.data.exists).toBe(false);
    expect(req1.body.data.dev_code).toMatch(/^[0-9]{6}$/);

    const ver1 = await mobileAgent.post('/api/v1/auth/verify-code').send({
      mobile_number: '9847123456',
      code: req1.body.data.dev_code,
    });
    expect(ver1.status).toBe(200);
    expect(ver1.body.data.status).toBe('needs_profile');

    const comp = await mobileAgent.post('/api/v1/auth/complete-profile').send({
      onboarding_token: ver1.body.data.onboarding_token,
      full_name: 'Arun Das',
      email: 'arun@tharoo.shop',
      full_address: 'Near Bus Stand, Aluva',
      pin_code: '683101',
      district: 'Ernakulam',
      state: 'Kerala',
    });
    expect(comp.status).toBe(201);

    // Returning user signs in directly after verifying code
    const returningAgent = request.agent(app);
    const req2 = await returningAgent.post('/api/v1/auth/request-code').send({ mobile_number: '9847123456' });
    expect(req2.body.data.exists).toBe(true);
    const ver2 = await returningAgent.post('/api/v1/auth/verify-code').send({
      mobile_number: '9847123456',
      code: req2.body.data.dev_code,
    });
    expect(ver2.status).toBe(200);
    expect(ver2.body.data.status).toBe('logged_in');
  });
});
