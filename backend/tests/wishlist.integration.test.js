import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';

import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Category } from '../src/models/Category.js';
import { Course } from '../src/models/Course.js';
import { Enrollment } from '../src/models/Enrollment.js';
import { RefreshSession } from '../src/models/RefreshSession.js';
import { SavedCourse } from '../src/models/SavedCourse.js';
import { User } from '../src/models/User.js';
import { signAccessToken } from '../src/utils/sessionToken.js';

const app = createApp();
const models = [SavedCourse, Enrollment, Course, Category, RefreshSession, User];
const path = '/api/v1/users/me/wishlist';
let ready = false;
const clear = () => Promise.all(models.map(Model => Model.deleteMany({})));

before(async () => {
  await connectDatabase({ maxRetries: 1 });
  assert.match(mongoose.connection.name, /_test$/);
  await Promise.all(models.map(Model => Model.init())); ready = true;
});
beforeEach(clear);
after(async () => {
  try { if (ready) await clear(); } finally { await disconnectDatabase(); }
});

async function actor(roles = ['student']) {
  const user = await User.create({ name: 'Wishlist actor', email: `${randomUUID()}@example.test`,
    roles, emailVerifiedAt: new Date(), passwordHash: 'unused-test-hash' });
  const familyId = randomUUID();
  await RefreshSession.create({ userId: user.id, familyId, tokenHash: randomUUID(), tokenVersion: 0,
    expiresAt: new Date(Date.now() + 86_400_000) });
  return { user, token: await signAccessToken({ userId: user.id, roles, familyId, tokenVersion: 0 }) };
}

async function fixture() {
  const owner = await actor(['instructor']);
  const student = await actor();
  const other = await actor();
  const category = await Category.create({ name: 'Wishlist', slug: 'wishlist' });
  const newCourse = (slug, status) => Course.create({ instructorId: owner.user.id, categoryId: category.id,
    title: `Course ${slug}`, slug, status, description: 'Private long course description for test purposes.', priceMinor: 50000 });
  const course = await newCourse('wishlist-one', 'published');
  const another = await newCourse('wishlist-two', 'published');
  const draft = await newCourse('wishlist-draft', 'draft');
  return { owner, student, other, course, another, draft };
}

const call = (method, who, suffix = '') => request(app)[method](`${path}${suffix}`).auth(who.token, { type: 'bearer' });

test('saved courses are private, idempotent and batched by course ID', async () => {
  const f = await fixture();
  await request(app).get(path).expect(401).expect('Cache-Control', 'no-store');
  await call('get', f.owner).expect(403);
  await call('put', f.student, `/${f.draft.id}`).expect(404);
  await call('put', f.student, `/${f.course.id}`).send({ studentId: f.other.user.id }).expect(400);
  const saved = await Promise.all([call('put', f.student, `/${f.course.id}`), call('put', f.student, `/${f.course.id}`)]);
  assert.deepEqual(saved.map(response => response.body.data), Array(2).fill({ courseId: f.course.id, saved: true }));
  assert.equal(await SavedCourse.countDocuments(), 1);
  assert.equal(await Enrollment.countDocuments(), 0);
  await call('get', f.student, '/status?courseIds=bad').expect(400);
  const status = await call('get', f.student, `/status?courseIds=${f.course.id},${f.another.id}`).expect(200);
  assert.deepEqual(status.body.data.savedCourseIds, [f.course.id]);
  const other = await call('get', f.other, `/status?courseIds=${f.course.id}`).expect(200);
  assert.deepEqual(other.body.data.savedCourseIds, []);
  await call('delete', f.other, `/${f.course.id}`).expect(200);
  assert.equal(await SavedCourse.countDocuments(), 1);
  const removed = await call('delete', f.student, `/${f.course.id}`).expect(200);
  assert.deepEqual(removed.body.data, { courseId: f.course.id, saved: false });
  await call('delete', f.student, `/${f.course.id}`).expect(200);
  assert.equal(await SavedCourse.countDocuments(), 0);
});

test('list pages keep the saved order and hide unpublished course details', async () => {
  const f = await fixture();
  await call('put', f.student, `/${f.course.id}`).expect(200);
  await call('put', f.student, `/${f.another.id}`).expect(200);
  await Course.updateOne({ _id: f.another.id }, { $set: { status: 'draft' } });
  const first = await call('get', f.student, '?limit=1').expect(200);
  assert.deepEqual(first.body.data.pagination, { page: 1, limit: 1, total: 2, totalPages: 2 });
  assert.equal(first.body.data.items[0].courseId, f.another.id);
  assert.equal(first.body.data.items[0].course, null);
  const second = await call('get', f.student, '?page=2&limit=1').expect(200);
  assert.equal(second.body.data.items[0].course.instructor.name, f.owner.user.name);
  assert.equal(second.body.data.items[0].course.priceMinor, 50000);
  assert.equal(second.text.includes(f.owner.user.email), false);
  await call('delete', f.student, `/${f.another.id}`).expect(200);
});
