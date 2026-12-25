// Set the test environment before importing the application
process.env.NODE_ENV = 'test';

// Use Node's built-in UUID generator during tests
jest.mock('uuid', () => ({
  v4: require('node:crypto').randomUUID
}));

const request = require('supertest');
const app = require('../app');
const db = require('../db/database');

// Fail immediately if database isolation is missing
beforeAll(() => {
  if (!db.memory) {
    throw new Error('Tests must use an in-memory database');
  }
});

// Start a transaction before each test
beforeEach(() => {
  db.exec('BEGIN');
});

// Undo database changes after each test
afterEach(() => {
  if (db.inTransaction) {
    db.exec('ROLLBACK');
  }
});

// Close the database after all tests finish
afterAll(() => {
  db.close();
});

describe('Authentication API', () => {

  // 1. Successful registration
  test('should register a new user', async () => {
    const response = await request(app)
      .post('/auth/register')
      .send({
        username: 'testuser',
        password: 'testpass123'
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true });

    const user = db.prepare(
      'SELECT username FROM users WHERE username = ?'
    ).get('testuser');

    expect(user.username).toBe('testuser');
  });

  // 2. Duplicate username
  test('should reject a duplicate username', async () => {
    const response = await request(app)
      .post('/auth/register')
      .send({
        username: 'alice',
        password: 'testpass123'
      });

    expect(response.status).toBe(400);
    expect(response.body.error.trim())
      .toBe('Username already taken!');
  });

  // 3. Successful login
  test('should login with valid credentials', async () => {
    const response = await request(app)
      .post('/auth/login')
      .send({
        username: 'alice',
        password: 'alice123'
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true });
    expect(response.headers['set-cookie']).toBeDefined();
  });

  // 4. Invalid login
  test('should reject invalid credentials', async () => {
    const response = await request(app)
      .post('/auth/login')
      .send({
        username: 'alice',
        password: 'wrongpassword'
      });

    expect(response.status).toBe(401);
    expect(response.body.error)
      .toBe('Invalid Username and password');
  });

  // 5. Unauthenticated profile
  test('should reject unauthenticated profile requests', async () => {
    const response = await request(app)
      .get('/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error).toBe('Not logged in');
  });

  // 6. Authenticated profile
  test('should return the authenticated user profile', async () => {
    const agent = request.agent(app);

    await agent
      .post('/auth/login')
      .send({
        username: 'alice',
        password: 'alice123'
      })
      .expect(200);

    const response = await agent.get('/auth/me');

    expect(response.status).toBe(200);
    expect(response.body.username).toBe('alice');
    expect(response.body.user_id).toEqual(expect.any(Number));
  });

  // 7. Session persistence
  test('should maintain the session across requests', async () => {
    const agent = request.agent(app);

    await agent
      .post('/auth/login')
      .send({
        username: 'bob',
        password: 'bob123'
      })
      .expect(200);

    const first = await agent.get('/auth/me');
    const second = await agent.get('/auth/me');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body.username).toBe('bob');
    expect(second.body).toEqual(first.body);
  });

  // 8. Logout redirect
  test('should redirect to the login page after logout', async () => {
    const agent = request.agent(app);

    await agent
      .post('/auth/login')
      .send({
        username: 'alice',
        password: 'alice123'
      })
      .expect(200);

    const response = await agent.get('/auth/logout');

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/login.html');
  });

  // 9. Session invalidation
  test('should invalidate the session after logout', async () => {
    const agent = request.agent(app);

    await agent
      .post('/auth/login')
      .send({
        username: 'alice',
        password: 'alice123'
      })
      .expect(200);

    await agent.get('/auth/me').expect(200);

    await agent.get('/auth/logout').expect(302);

    const response = await agent.get('/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error).toBe('Not logged in');
  });

});

describe('Page Availability', () => {

  // 10. Homepage redirect
  test('should redirect the homepage to login', async () => {
    const response = await request(app).get('/');

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/login.html');
  });

  // 11. Login page availability
  test('should serve the login page', async () => {
    const response = await request(app).get('/login.html');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/html/);
  });

});
//subjected to change