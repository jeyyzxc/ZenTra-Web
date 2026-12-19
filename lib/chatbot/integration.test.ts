import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createServer, LogLevel } from 'pglite-server';

test(
  'public chatbot HTTP handler respects publication, visibility, versioning, settings, and failures',
  { timeout: 180000 },
  async () => {
    const db = new PGlite();
    await db.waitReady;
    const sql = execFileSync(
      process.execPath,
      [
        'node_modules/prisma/build/index.js',
        'migrate',
        'diff',
        '--from-empty',
        '--to-schema',
        'prisma/schema.prisma',
        '--script',
      ],
      { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 },
    );
    await db.exec(sql.slice(sql.indexOf('-- CreateSchema')));
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated;');
    await db.exec(readFileSync('prisma/receptionist.sql', 'utf8'));
    await db.exec("SET TIME ZONE 'Asia/Manila'");
    const server = createServer(db, { logLevel: LogLevel.Error });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    Object.assign(process.env, {
      DATABASE_URL: `postgresql://postgres@127.0.0.1:${address.port}/postgres`,
      DATABASE_POOL_MAX: '1',
      NODE_ENV: 'test',
      AUTH_SECRET: randomBytes(48).toString('hex'),
      RECEPTIONIST_STATE_KEY: randomBytes(32).toString('hex'),
      RECEPTIONIST_BOOKING_ORCHESTRATION_ENABLED: 'false',
      N8N_RECEPTIONIST_WEBHOOK_URL: '',
    });
    const { prisma } = await import('../prisma');
    const { POST, GET, DELETE } = await import('../../app/api/client/chatbot/route');
    const { receptionistPool, findConversation, runConversationTurn } =
      await import('../../services/chatbot/state-store');
    const { publishedVisitorFaqs, visitorSources } = await import('../../services/chatbot/sources');
    const { DEFAULT_PUBLIC_SYSTEM_SETTINGS } = await import('../system-settings-types');
    async function ask(question: string, origin = 'http://localhost:3001') {
      return POST(
        new Request('http://localhost:3001/api/client/chatbot', {
          method: 'POST',
          headers: { Origin: origin, 'Content-Type': 'application/json' },
          body: JSON.stringify({ question }),
        }),
      );
    }
    try {
      assert.equal((await ask('Hi', 'https://evil.test')).status, 403);
      const first = await ask('Where are you located?');
      assert.equal(first.status, 200);
      assert.equal(first.headers.get('Cache-Control'), 'no-store');
      assert.match(JSON.stringify(await first.json()), /San Pedro/);
      assert.equal((await publishedVisitorFaqs()).length, 6);
      await prisma.eventCategory.create({
        data: {
          id: 'category',
          categoryKey: 'wedding',
          name: 'Wedding',
          slug: 'wedding-reception',
          updatedAt: new Date(),
        },
      });
      await prisma.package.create({
        data: {
          id: 'package',
          eventCategoryId: 'category',
          packageName: 'DRAFT NAME',
          slug: 'classic',
          price: 999999,
          internalNotes: 'PRIVATE PACKAGE NOTE',
          currentVersion: 1,
        },
      });
      await prisma.packageVersion.create({
        data: {
          packageId: 'package',
          versionNumber: 1,
          snapshotData: {
            packageName: 'Classic',
            price: 90000,
            currency: 'PHP',
            paxIncluded: 100,
            description: 'Reviewed package',
            inclusions: [{ inclusionName: 'Tables', description: 'Included tables' }],
            internalNotes: 'PRIVATE SNAPSHOT NOTE',
          },
        },
      });
      await prisma.packageVersion.create({
        data: {
          packageId: 'package',
          versionNumber: 2,
          snapshotData: { packageName: 'DRAFT PACKAGE', price: 888888 },
        },
      });
      const packageAnswer = JSON.stringify(await (await ask('Wedding package price')).json());
      assert.match(packageAnswer, /90,000/);
      assert.doesNotMatch(packageAnswer, /999999|888888|DRAFT|PRIVATE/);
      await prisma.adminPolicy.create({
        data: {
          id: 'venue',
          reviewed: false,
          cashInstructions: 'PRIVATE CASH NOTE',
          contractTerms: 'PRIVATE CONTRACT',
          updatedBy: 'PRIVATE STAFF',
        },
      });
      assert.equal(
        (await visitorSources(DEFAULT_PUBLIC_SYSTEM_SETTINGS)).some(
          (source) => source.id === 'reviewed-payment-rule',
        ),
        false,
      );
      await prisma.adminPolicy.update({ where: { id: 'venue' }, data: { reviewed: true } });
      const reviewedSources = await visitorSources(DEFAULT_PUBLIC_SYSTEM_SETTINGS);
      assert.match(
        reviewedSources.find((source) => source.id === 'reviewed-payment-rule')?.text ?? '',
        /requires a deposit/,
      );
      assert.doesNotMatch(
        JSON.stringify(reviewedSources),
        /PRIVATE CASH|PRIVATE CONTRACT|PRIVATE STAFF/,
      );
      const faq = await prisma.supportFaqEntry.create({
        data: {
          question: 'DRAFT QUESTION',
          answer: 'PRIVATE DRAFT ANSWER',
          internalNotes: 'PRIVATE FAQ NOTE',
        },
      });
      const published = await prisma.supportFaqVersion.create({
        data: {
          faqEntryId: faq.id,
          question: 'Is parking included?',
          answer: 'Published parking answer.',
          publicationStatus: 'PUBLISHED',
          publishedAt: new Date(Date.now() - 10000),
          clientVisible: true,
          versionNumber: 1,
        },
      });
      await prisma.supportFaqEntry.update({
        where: { id: faq.id },
        data: { currentPublishedVersionId: published.id },
      });
      assert.deepEqual(
        (await publishedVisitorFaqs()).map((entry) => entry.answer),
        ['Published parking answer.'],
      );
      const answer = JSON.stringify(await (await ask('Parking')).json());
      assert.match(answer, /Published parking answer/);
      assert.doesNotMatch(answer, /PRIVATE|DRAFT/);
      for (const data of [
        { expiresAt: new Date(Date.now() - 1000) },
        { expiresAt: null, publishedAt: new Date(Date.now() + 60000) },
        { publishedAt: new Date(Date.now() - 10000), clientVisible: false },
        { clientVisible: true, publicationStatus: 'DRAFT' as const },
      ]) {
        await prisma.supportFaqVersion.update({ where: { id: published.id }, data });
        assert.equal((await publishedVisitorFaqs()).length, 0, JSON.stringify(data));
      }
      await prisma.supportFaqVersion.update({
        where: { id: published.id },
        data: { publicationStatus: 'PUBLISHED' },
      });
      await prisma.supportFaqEntry.update({ where: { id: faq.id }, data: { status: 'HIDDEN' } });
      assert.equal((await publishedVisitorFaqs()).length, 0);
      await prisma.package.update({ where: { id: 'package' }, data: { clientVisible: false } });
      assert.ok(
        (await visitorSources(DEFAULT_PUBLIC_SYSTEM_SETTINGS)).every(
          (source) => source.kind !== 'package',
        ),
      );
      await prisma.package.update({ where: { id: 'package' }, data: { clientVisible: true } });
      await prisma.eventCategory.update({
        where: { id: 'category' },
        data: { clientVisible: false },
      });
      assert.ok(
        (await visitorSources(DEFAULT_PUBLIC_SYSTEM_SETTINGS)).every(
          (source) => source.kind !== 'package',
        ),
      );
      await prisma.systemSetting.create({
        data: {
          id: 'singleton',
          settings: { client: { packagesVisible: false, faqVisible: false } },
        },
      });
      assert.equal((await (await ask('Wedding package price')).json()).kind, 'handoff');
      await prisma.systemSetting.update({
        where: { id: 'singleton' },
        data: {
          settings: {
            client: { maintenanceMode: true, disabledMessage: 'Please contact the venue.' },
          },
        },
      });
      assert.equal((await ask('Location')).status, 503);
      await prisma.systemSetting.deleteMany();
      // Fresh anonymous sessions share memory only through their own opaque cookie.
      await prisma.eventCategory.update({
        where: { id: 'category' },
        data: { clientVisible: true },
      });
      function visitor() {
        let cookie = '';
        let preview = '';
        let revision: number | undefined;
        return {
          setPreview(value: string) {
            preview = '; ' + value.split(';')[0];
          },
          get cookie() {
            return cookie;
          },
          request(method = 'GET') {
            return new Request('http://localhost:3001/api/client/chatbot', {
              method,
              headers: { Origin: 'http://localhost:3001', Cookie: cookie },
            });
          },
          async say(
            question: string,
            action?: { type: string; value?: string },
            turnId = randomUUID(),
            expectedRevision = revision,
          ) {
            const request = new Request('http://localhost:3001/api/client/chatbot', {
              method: 'POST',
              headers: {
                Origin: 'http://localhost:3001',
                'Content-Type': 'application/json',
                Cookie: cookie + preview,
              },
              body: JSON.stringify({ question, turnId, expectedRevision, action }),
            });
            const response = await POST(request);
            const setCookie = response.headers.get('set-cookie');
            if (setCookie) cookie = setCookie.split(';')[0];
            const payload = await response.json();
            if (payload.context) revision = payload.context.revision;
            return { response, payload, request };
          },
        };
      }
      const alice = visitor();
      const bob = visitor();
      await alice.say('My name is Alice Santos, alice@example.test.');
      await bob.say('My name is Bob Cruz, bob@example.test.');
      const aliceResume = await (await GET(alice.request())).json();
      const bobResume = await (await GET(bob.request())).json();
      assert.equal(aliceResume.reply.context.name, 'Alice Santos');
      assert.equal(bobResume.reply.context.name, 'Bob Cruz');
      assert.doesNotMatch(JSON.stringify(aliceResume), /bob@example|Bob Cruz/);
      const rawStored = await receptionistPool.query<{
        encrypted_state: string;
        token_hash: string;
      }>('SELECT encrypted_state,token_hash FROM zion_receptionist_conversations');
      assert.doesNotMatch(JSON.stringify(rawStored.rows), /alice@example|Alice Santos|Bob Cruz/);
      assert.ok(rawStored.rows.every((row) => /^[a-f0-9]{64}$/.test(row.token_hash)));
      const protectedTables = await db.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM pg_class WHERE relname IN ('zion_receptionist_conversations','zion_receptionist_requests') AND relrowsecurity=true",
      );
      assert.equal(protectedTables.rows[0].count, 2);
      assert.equal(
        (
          await db.query<{ allowed: boolean }>(
            "SELECT has_table_privilege('anon','zion_receptionist_conversations','SELECT') AS allowed",
          )
        ).rows[0].allowed,
        false,
      );

      const oldRevision = aliceResume.reply.context.revision;
      await alice.say('Where are you located?');
      assert.equal(
        (await alice.say('Visiting hours', undefined, randomUUID(), oldRevision)).response.status,
        409,
      );
      const human = visitor();
      await human.say('I would like a human');
      await human.say('Maria Santos');
      await human.say('maria@example.test');
      await human.say('Is your email office@zion.example and your phone 09987654321?');
      await human.say('I want a person', { type: 'request_human' });
      assert.equal(await prisma.inquiry.count(), 0);
      const escalationTurn = randomUUID();
      const submitted = await human.say(
        'Send inquiry to the team',
        { type: 'confirm_escalation' },
        escalationTurn,
      );
      assert.equal(submitted.response.status, 200);
      assert.match(submitted.payload.message, /saved in the Zion staff inbox/);
      const repeated = await human.say(
        'Send inquiry to the team',
        { type: 'confirm_escalation' },
        escalationTurn,
      );
      assert.equal(repeated.response.status, 200);
      assert.equal(await prisma.inquiry.count(), 1);
      assert.equal(await prisma.notification.count({ where: { source: 'zeni_receptionist' } }), 1);
      const inquiry = await prisma.inquiry.findFirst({
        where: { sourcePage: 'zeni_receptionist' },
      });
      assert.equal(inquiry?.status, 'NEW');
      assert.equal(inquiry?.email, 'maria@example.test');
      assert.notEqual(inquiry?.phoneNumber, '09987654321');
      assert.match(inquiry?.message ?? '', /explicitly consented/);
      assert.equal((await DELETE(human.request('DELETE'))).status, 200);
      assert.equal((await (await GET(human.request())).json()).reply, null);
      assert.equal(await prisma.inquiry.count(), 1);

      const booker = visitor();
      const ready = await booker.say(
        'Book a wedding Classic for 100 guests at Selah Hall on 2099-12-24 at 14:00 to 19:00. My name is Juan Cruz, juan@example.test.',
      );
      assert.equal(ready.payload.context.awaiting, 'terms');
      await booker.say('I acknowledge the published terms', { type: 'accept_terms' });
      const bookingTurn = randomUUID();
      const unavailable = await booker.say(
        'Send my request',
        { type: 'confirm_handoff' },
        bookingTurn,
      );
      assert.equal(unavailable.response.status, 200);
      assert.match(unavailable.payload.message, /not connected/);
      assert.equal(unavailable.payload.context.status, 'failed');
      const replay = await booker.say('Send my request', { type: 'confirm_handoff' }, bookingTurn);
      assert.equal(replay.response.status, 200);
      assert.equal(await prisma.adminBooking.count(), 0);
      const requests = await receptionistPool.query(
        'SELECT encrypted_request FROM zion_receptionist_requests',
      );
      assert.equal(requests.rows.length, 1);
      assert.doesNotMatch(JSON.stringify(requests.rows), /juan@example|Juan Cruz/);

      const availability = visitor();
      await availability.say('My name is Private Person, private@example.test.');
      await availability.say('Is Selah Hall available on 2099-12-24 at 14:00 to 19:00?');
      const checked = await availability.say('Check this schedule', { type: 'confirm_handoff' });
      assert.equal(checked.payload.context.status, 'available');
      assert.match(checked.payload.message, /admin calendar has no confirmed conflict/);
      const savedAvailability = await findConversation(availability.request());
      assert.ok(savedAvailability);
      const ledger = await receptionistPool.query<{
        request_id: string;
        encrypted_request: string;
      }>(
        'SELECT request_id,encrypted_request FROM zion_receptionist_requests WHERE conversation_id=$1',
        [savedAvailability.state.id],
      );
      const { openConversation } = await import('./session-security');
      const requestBody = openConversation(
        ledger.rows[0].encrypted_request,
        `request:${ledger.rows[0].request_id}`,
      ) as Record<string, unknown>;
      assert.equal(requestBody.intent, 'availability_check');
      assert.equal('client' in requestBody, false);
      assert.doesNotMatch(JSON.stringify(requestBody), /Private Person|private@example/);

      await prisma.adminBooking.create({
        data: {
          id: 'private-calendar-event',
          reference: 'PRIVATE-BOOKING-REFERENCE',
          clientName: 'PRIVATE CALENDAR CLIENT',
          email: 'private-calendar@example.test',
          phone: '09123456789',
          eventType: 'Wedding',
          packageName: 'PRIVATE PACKAGE',
          venue: 'Zion Events Place',
          startsAt: new Date('2099-12-24T06:00:00Z'),
          endsAt: new Date('2099-12-24T11:00:00Z'),
          guests: 100,
          totalCents: 9000000,
          depositCents: 3000000,
          paymentRule: 'DEPOSIT_REQUIRED',
          policyVersion: 1,
          createdBy: 'PRIVATE STAFF',
          updatedBy: 'PRIVATE STAFF',
          reservation: 'CONFIRMED',
          notes: 'PRIVATE CALENDAR NOTE',
        },
      });
      const blocked = visitor();
      await blocked.say('Is Pavilion Garden available on 2099-12-24 at 14:00 to 19:00?');
      const conflict = await blocked.say('Check this schedule', { type: 'confirm_handoff' });
      assert.equal(conflict.payload.context.status, 'unavailable');
      assert.doesNotMatch(
        JSON.stringify(conflict.payload),
        /PRIVATE|private-calendar|30,000|90,000/,
      );
      const adjacent = visitor();
      await adjacent.say('Is the pool available on 2099-12-24 at 19:00 to 21:00?');
      assert.equal(
        (await adjacent.say('Check this schedule', { type: 'confirm_handoff' })).payload.context
          .status,
        'available',
      );

      // The real encrypted request ledger owns retry/lease decisions, independent of transport mocks.
      const { bookingRequestLedger } = await import('../../services/chatbot/request-ledger');
      const { receptionistBookingRequestSchema } =
        await import('../../services/orchestration/receptionist-booking.contract');
      const canonical = receptionistBookingRequestSchema.parse(requestBody);
      const requestFingerprint = createHash('sha256')
        .update(JSON.stringify(canonical))
        .digest('hex');
      const acquisition = {
        request: canonical,
        requestFingerprint,
        leaseMs: 30000,
        maxAttempts: 2,
      };
      const lease = await bookingRequestLedger.acquire(acquisition);
      assert.equal(lease.kind, 'acquired');
      if (lease.kind !== 'acquired') throw new Error('Expected request lease.');
      assert.equal((await bookingRequestLedger.acquire(acquisition)).kind, 'busy');
      assert.equal(
        (await bookingRequestLedger.acquire({ ...acquisition, requestFingerprint: 'incorrect' }))
          .kind,
        'conflict',
      );
      const result = {
        schemaVersion: canonical.schemaVersion,
        requestId: canonical.requestId,
        conversationId: canonical.conversationId,
        turnId: canonical.turnId,
        stateRevision: canonical.stateRevision,
        respondedAt: new Date().toISOString(),
        provenance: {
          source: 'orchestration_adapter' as const,
          authoritative: false,
          observedAt: new Date().toISOString(),
        },
        status: 'ERROR' as const,
        errorCode: 'NOT_CONFIGURED' as const,
        retryable: false,
      };
      const completion = {
        requestId: canonical.requestId,
        requestFingerprint,
        leaseToken: lease.leaseToken,
        result,
      };
      await assert.rejects(
        bookingRequestLedger.complete({ ...completion, leaseToken: randomUUID() }),
        /no longer owned/,
      );
      await bookingRequestLedger.fail({ ...completion, retryAt: new Date(Date.now() + 30000) });
      assert.equal((await bookingRequestLedger.acquire(acquisition)).kind, 'busy');
      await receptionistPool.query(
        "UPDATE zion_receptionist_requests SET retry_at=now()-interval '1 second' WHERE request_id=$1",
        [canonical.requestId],
      );
      const retryLease = await bookingRequestLedger.acquire(acquisition);
      assert.equal(retryLease.kind, 'acquired');
      if (retryLease.kind !== 'acquired') throw new Error('Expected retry lease.');
      assert.equal(retryLease.attempt, 2);
      await bookingRequestLedger.complete({ ...completion, leaseToken: retryLease.leaseToken });
      assert.equal((await bookingRequestLedger.acquire(acquisition)).kind, 'replay');

      // A failed turn retains its original identity and encrypted recovery command.
      const interrupted = visitor();
      await interrupted.say('Hello');
      const savedInterrupted = await findConversation(interrupted.request());
      assert.ok(savedInterrupted);
      const recoveryId = randomUUID();
      await assert.rejects(
        runConversationTurn(
          savedInterrupted.session,
          {
            turnId: recoveryId,
            fingerprint: 'recovery',
            recovery: { question: 'Original question', turnId: recoveryId },
          },
          async () => {
            throw new Error('Simulated worker interruption');
          },
        ),
      );
      assert.equal((await (await GET(interrupted.request())).json()).retry.turnId, recoveryId);
      await assert.rejects(
        runConversationTurn(
          savedInterrupted.session,
          { turnId: randomUUID(), fingerprint: 'different' },
          async () => ({ kind: 'greeting', message: 'Wrong.', sources: [], suggestions: [] }),
        ),
        /interrupted/,
      );
      await runConversationTurn(
        savedInterrupted.session,
        { turnId: recoveryId, fingerprint: 'recovery' },
        async () => ({
          kind: 'greeting',
          message: 'Recovered once.',
          sources: [],
          suggestions: [],
        }),
      );
      assert.equal((await (await GET(interrupted.request())).json()).retry, undefined);

      const expiryTurn = randomUUID();
      let expiryExecutions = 0;
      const expiredReply = await runConversationTurn(
        savedInterrupted.session,
        { turnId: expiryTurn, fingerprint: 'expired-result' },
        async (state) => {
          expiryExecutions++;
          state.booking.status = 'available';
          state.booking.intent = 'availability_check';
          state.booking.resultObservedAt = new Date(Date.now() - 600000).toISOString();
          state.booking.resultExpiresAt = new Date(Date.now() - 1000).toISOString();
          return {
            kind: 'booking',
            message: 'A previous operational snapshot.',
            sources: [],
            suggestions: [],
          };
        },
      );
      assert.equal(expiredReply.kind, 'booking');
      const expiredReplay = await runConversationTurn(
        savedInterrupted.session,
        { turnId: expiryTurn, fingerprint: 'expired-result' },
        async () => {
          expiryExecutions++;
          throw new Error('A replay must not execute again.');
        },
      );
      assert.match(expiredReplay.message, /result has expired/);
      assert.equal(expiryExecutions, 1);
      assert.equal(expiredReplay.context?.status, 'stale');
      const staleRestore = await (await GET(interrupted.request())).json();
      assert.equal(staleRestore.reply.context.status, 'stale');
      assert.equal(staleRestore.reply.context.previousStatus, 'available');
      assert.match(staleRestore.reply.message, /previous result needs a fresh check/);
      assert.equal(staleRestore.reply.actions[0].type, 'check_availability');

      const sensitive = visitor();
      await sensitive.say('My card number is 4111111111111111');
      const sensitiveState = await findConversation(sensitive.request());
      assert.ok(sensitiveState);
      assert.doesNotMatch(JSON.stringify(sensitiveState), /4111111111111111/);

      // A durable lease blocks a second turn without duplicating a side effect.
      const savedAlice = await findConversation(alice.request());
      assert.ok(savedAlice);
      let unlock: () => void = () => {};
      let started: () => void = () => {};
      const began = new Promise<void>((resolve) => {
        started = resolve;
      });
      const waiting = new Promise<void>((resolve) => {
        unlock = resolve;
      });
      const firstTurn = runConversationTurn(
        savedAlice.session,
        { turnId: randomUUID(), fingerprint: 'first' },
        async () => {
          started();
          await waiting;
          return { kind: 'greeting', message: 'Done.', sources: [], suggestions: [] };
        },
      );
      await began;
      await assert.rejects(
        runConversationTurn(
          savedAlice.session,
          { turnId: randomUUID(), fingerprint: 'second' },
          async () => ({ kind: 'greeting', message: 'Wrong.', sources: [], suggestions: [] }),
        ),
        /still being processed/,
      );
      unlock();
      await firstTurn;
      await receptionistPool.query(
        "UPDATE zion_receptionist_conversations SET expires_at=now()-interval '1 second' WHERE id=$1",
        [savedAlice.state.id],
      );
      const expired = await GET(alice.request());
      assert.equal((await expired.json()).reply, null);
      assert.match(expired.headers.get('set-cookie') ?? '', /Max-Age=0/);

      // Guided inquiry flow over HTTP + deterministic strict completeness gate
      const { executeReceptionistTurn } = await import('../../services/chatbot/receptionist');
      const { createConversation } = await import('./conversation');
      const { isInquiryComplete } = await import('./inquiry-flow');
      const guidedState = createConversation(randomUUID(), new Date('2099-01-01T00:00:00Z'));
      const guidedSources = await visitorSources(DEFAULT_PUBLIC_SYSTEM_SETTINGS);
      let finalizedCalls = 0;
      const runGuided = async (
        question: string,
        action?: {
          type:
            | 'start_inquiry'
            | 'submit_inquiry_profile'
            | 'select_event_type'
            | 'select_inquiry_package'
            | 'select_guests';
          value?: string;
        },
      ) => {
        guidedState.turn += 1;
        guidedState.revision += 1;
        return executeReceptionistTurn(
          guidedState,
          { question, turnId: randomUUID(), ...(action ? { action } : {}) },
          guidedSources,
          DEFAULT_PUBLIC_SYSTEM_SETTINGS,
          {
            now: () => new Date('2099-01-01T00:00:00Z'),
            finalizeInquiry: async () => {
              finalizedCalls += 1;
              return { savedToSheet: true, emailSent: true };
            },
          },
        );
      };
      const g1 = await runGuided('Start inquiry', { type: 'start_inquiry', value: '2099-12-13' });
      assert.equal(g1.widget?.type, 'inquiry_form');
      assert.equal(finalizedCalls, 0);
      const g2 = await runGuided('Submitted contact details', {
        type: 'submit_inquiry_profile',
        value: JSON.stringify({
          name: 'Elena Reyes',
          email: 'elena@example.test',
          phone: '09171234567',
        }),
      });
      assert.equal(g2.widget?.type, 'event_selector');
      assert.match(g2.message, /Elena/);
      assert.equal(finalizedCalls, 0);
      const g3 = await runGuided('Wedding', { type: 'select_event_type', value: 'Wedding' });
      assert.equal(g3.widget?.type, 'package_selector');
      if (g3.widget?.type === 'package_selector') {
        assert.equal(g3.widget.canGoBack, true);
      }

      // Back button returns cleanly from Step 3 -> Step 2 preserving entered contact details
      const gBackToEvent = await executeReceptionistTurn(
        guidedState,
        {
          question: 'Back to previous step',
          turnId: randomUUID(),
          action: { type: 'previous_inquiry_step', value: 'package' },
        },
        guidedSources,
        DEFAULT_PUBLIC_SYSTEM_SETTINGS,
        { now: () => new Date('2099-01-01T00:00:00Z') },
      );
      assert.equal(gBackToEvent.widget?.type, 'event_selector');
      assert.equal(guidedState.client.name, 'Elena Reyes');

      // Re-select Wedding -> Step 3, then test non-redundant interpretive & custom comparisons
      await runGuided('Wedding', { type: 'select_event_type', value: 'Wedding' });
      const gCompare = await runGuided('Can you compare the packages and differentiate them?');
      assert.equal(gCompare.widget, undefined);
      assert.match(gCompare.message, /Zion Classic/);
      assert.match(gCompare.message, /Zion Premium/);
      assert.match(gCompare.message, /Zion Ultimate/);
      assert.equal(
        gCompare.actions?.some((a) => a.type === 'select_inquiry_package'),
        true,
      );
      assert.equal(finalizedCalls, 0);

      const gCustomCompare = await runGuided('Compare Zion Classic vs Zion Premium');
      assert.equal(gCustomCompare.widget, undefined);
      assert.match(gCustomCompare.message, /Zion Classic/);
      assert.match(gCustomCompare.message, /Zion Premium/);
      assert.match(gCustomCompare.message, /100,000/);

      // Unrelated or out-of-scope questions while on Step 3 must NOT re-attach the package form!
      const gOutOfScopeMidStep3 = await runGuided('what are the ingredient for menudo?');
      assert.equal(gOutOfScopeMidStep3.kind, 'scope');
      assert.equal(gOutOfScopeMidStep3.widget, undefined);

      const gVisitingMidStep3 = await runGuided('What are your visiting hours?');
      assert.notEqual(gVisitingMidStep3.widget?.type, 'package_selector');

      // "send me again the inquiry form" returns immediately to Step 1 form
      const gSendFormAgain = await runGuided('send me again the inquiry form');
      assert.equal(gSendFormAgain.widget?.type, 'inquiry_form');

      // Natural-language return to Step 1 without clicking Back
      const gBackToStep1 = await runGuided('Can we go back to the first step real quick?');
      assert.equal(gBackToStep1.widget?.type, 'inquiry_form');
      if (gBackToStep1.widget?.type === 'inquiry_form') {
        assert.equal(gBackToStep1.widget.initialName, 'Elena Reyes');
      }

      // Re-submit Step 1 -> Step 2 -> Step 3 -> Step 4 -> Finalize
      await runGuided('Submitted contact details', {
        type: 'submit_inquiry_profile',
        value: JSON.stringify({
          name: 'Elena Reyes',
          email: 'elena@example.test',
          phone: '09171234567',
        }),
      });
      await runGuided('Wedding', { type: 'select_event_type', value: 'Wedding' });
      const g4 = await runGuided('Zion Premium', {
        type: 'select_inquiry_package',
        value: 'Zion Premium',
      });
      assert.equal(g4.widget?.type, 'guest_selector');
      assert.equal(finalizedCalls, 0);
      const g5 = await runGuided('100 guests', { type: 'select_guests', value: '100' });
      // Because the visitor stepped back to Step 1 (revisitingSteps), Step 5 lets them confirm their date before finalization.
      assert.equal(g5.widget?.type, 'calendar');
      if (g5.widget?.type === 'calendar') {
        assert.equal(g5.widget.selectedDate, '2099-12-13');
        assert.equal(g5.widget.canGoBack, true);
      }
      const g6 = await executeReceptionistTurn(
        guidedState,
        {
          question: 'Select December 13, 2099',
          turnId: randomUUID(),
          action: { type: 'select_event_date', value: '2099-12-13' },
        },
        guidedSources,
        DEFAULT_PUBLIC_SYSTEM_SETTINGS,
        {
          now: () => new Date('2099-01-01T00:00:00Z'),
          finalizeInquiry: async () => {
            finalizedCalls += 1;
            return { savedToSheet: true, emailSent: true };
          },
        },
      );
      assert.equal(isInquiryComplete(guidedState), true);
      assert.equal(finalizedCalls, 1);
      assert.equal(g6.widget?.type, 'inquiry_summary');
      assert.equal(g6.widget?.type === 'inquiry_summary' ? g6.widget.savedToSheet : false, true);
      assert.equal(g6.widget?.type === 'inquiry_summary' ? g6.widget.emailSent : false, true);
      assert.equal(
        g6.actions?.some((a) => a.type === 'site_visit_decision' && a.value === 'yes'),
        true,
      );

      // Post-inquiry Site Visit flow: Yes -> Another Day -> Pick Date -> Confirmed
      const svTiming = await executeReceptionistTurn(
        guidedState,
        {
          question: 'Yes, arrange a site visit',
          turnId: randomUUID(),
          action: { type: 'site_visit_decision', value: 'yes' },
        },
        guidedSources,
        DEFAULT_PUBLIC_SYSTEM_SETTINGS,
        { now: () => new Date('2099-01-01T02:00:00Z') },
      );
      assert.equal(
        svTiming.actions?.some((a) => a.type === 'site_visit_timing' && a.value === 'same_day'),
        true,
      );
      assert.equal(
        svTiming.actions?.some((a) => a.type === 'site_visit_timing' && a.value === 'other_day'),
        true,
      );
      const svCal = await executeReceptionistTurn(
        guidedState,
        {
          question: 'Another Day',
          turnId: randomUUID(),
          action: { type: 'site_visit_timing', value: 'other_day' },
        },
        guidedSources,
        DEFAULT_PUBLIC_SYSTEM_SETTINGS,
        { now: () => new Date('2099-01-01T02:00:00Z') },
      );
      assert.equal(svCal.widget?.type, 'calendar');
      if (svCal.widget?.type === 'calendar') {
        assert.equal(svCal.widget.mode, 'select_site_visit_date');
        assert.equal(svCal.widget.canGoBack, true);
      }
      const svConfirmed = await executeReceptionistTurn(
        guidedState,
        {
          question: 'Arrange site visit on December 13, 2099',
          turnId: randomUUID(),
          action: { type: 'select_site_visit_date', value: '2099-12-13' },
        },
        guidedSources,
        DEFAULT_PUBLIC_SYSTEM_SETTINGS,
        {
          now: () => new Date('2099-01-01T02:00:00Z'),
          finalizeInquiry: async () => ({ savedToSheet: true, emailSent: true }),
        },
      );
      assert.equal(guidedState.flags.siteVisitStatus, 'scheduled');
      assert.equal(guidedState.flags.siteVisitDate, '2099-12-13');
      assert.match(svConfirmed.message, /December 13, 2099/);

      // Fresh clean inquiry form via natural language clears prior fields
      const gFresh = await runGuided('Please send me a new, fresh and clean inquiry form');
      assert.equal(gFresh.widget?.type, 'inquiry_form');
      assert.equal(guidedState.client.name, '');
      assert.equal(guidedState.booking.packageName, '');

      // Degraded automation outage fallback + 7-day DB inquiry backup + auto Google Sheets & email recovery
      const {
        flushPendingInquiryFinalizations,
        enqueuePendingInquiryFinalization,
        CONCIERGE_EMAIL_WORKFLOW_NAME,
        FALLBACK_INQUIRY_SOURCE_PAGE,
        SYNCED_INQUIRY_SOURCE_PAGE,
        PENDING_INQUIRY_RETENTION_MS,
      } = await import('../../services/chatbot/pending-inquiry-queue');
      const { buildInquiryFinalizationPayload } =
        await import('../../services/orchestration/receptionist-turn.adapter');
      const { extractBookingPrefillFromContext } = await import('./booking-prefill');
      const outageState = createConversation(randomUUID(), new Date('2099-01-01T00:00:00Z'));
      const degradedAnswer = await executeReceptionistTurn(
        outageState,
        { question: 'Compare Zion Classic vs Zion Premium for 100 guests', turnId: randomUUID() },
        guidedSources,
        DEFAULT_PUBLIC_SYSTEM_SETTINGS,
        {
          now: () => new Date('2099-01-01T02:00:00Z'),
          executeN8nTurn: async () => ({ status: 'degraded', reason: 'Simulated Gemini outage' }),
        },
      );
      assert.equal(degradedAnswer.fallbackActive, true);
      assert.ok(degradedAnswer.degradedNotice && degradedAnswer.degradedNotice.length > 20);
      assert.match(degradedAnswer.message, /Zion Classic/);
      assert.match(degradedAnswer.message, /Zion Premium/);

      // Finalize inquiry during outage -> stores in BOTH Inquiry DB table & EmailLog 7-day queue,
      // and exposes primary client info for /booking prefill even while n8n is completely offline
      outageState.client.name = 'JEROME SANCHEZ REGOYA';
      outageState.client.email = 'jerome.outage@example.test';
      outageState.client.phone = '09171234567';
      outageState.booking.eventType = 'Wedding';
      outageState.booking.packageName = 'Zion Classic';
      outageState.booking.dates = ['2099-12-18'];
      outageState.flags.inquiryMode = true;
      const outageSummary = await executeReceptionistTurn(
        outageState,
        {
          question: '100 guests',
          turnId: randomUUID(),
          action: { type: 'select_guests', value: '100' },
        },
        guidedSources,
        DEFAULT_PUBLIC_SYSTEM_SETTINGS,
        {
          now: () => new Date('2099-01-01T02:00:00Z'),
          finalizeInquiry: async () => ({
            savedToSheet: false,
            emailSent: false,
            errorMessage: 'n8n offline during test',
          }),
        },
      );
      assert.equal(outageSummary.widget?.type, 'inquiry_summary');
      if (outageSummary.widget?.type === 'inquiry_summary') {
        assert.equal(outageSummary.widget.emailSent, false);
        assert.equal(outageSummary.widget.emailQueued, true);
      }

      // Client primary details are immediately extractable for /booking even with n8n offline
      const bookingPrefillDuringOutage = extractBookingPrefillFromContext(
        outageSummary.context,
        new Date('2099-01-01T02:05:00Z'),
      );
      assert.equal(bookingPrefillDuringOutage?.fullName, 'JEROME SANCHEZ REGOYA');
      assert.equal(bookingPrefillDuringOutage?.email, 'jerome.outage@example.test');
      assert.equal(bookingPrefillDuringOutage?.phone, '09171234567');
      assert.equal(bookingPrefillDuringOutage?.eventType, 'Wedding');
      assert.equal(bookingPrefillDuringOutage?.eventDate, '2099-12-18');

      // Inquiry was stored temporarily in PostgreSQL Inquiry table during outage
      const fallbackDbInquiry = await prisma.inquiry.findFirst({
        where: {
          email: 'jerome.outage@example.test',
          sourcePage: FALLBACK_INQUIRY_SOURCE_PAGE,
        },
      });
      assert.ok(fallbackDbInquiry, 'Expected inquiry stored in PostgreSQL during n8n outage');

      const queuedRow = await prisma.emailLog.findFirst({
        where: {
          workflowName: CONCIERGE_EMAIL_WORKFLOW_NAME,
          recipientEmail: 'jerome.outage@example.test',
        },
      });
      assert.equal(queuedRow?.status, 'QUEUED');

      let recoveredSends = 0;
      const flushed = await flushPendingInquiryFinalizations({
        sender: async () => {
          recoveredSends += 1;
          return { savedToSheet: true, emailSent: true };
        },
      });
      assert.equal(flushed.attempted, 1);
      assert.equal(flushed.sent, 1);
      assert.equal(flushed.remaining, 0);
      assert.equal(recoveredSends, 1);

      const sentRow = await prisma.emailLog.findUnique({ where: { id: queuedRow!.id } });
      assert.equal(sentRow?.status, 'SENT');

      const syncedDbInquiry = await prisma.inquiry.findUnique({
        where: { id: fallbackDbInquiry.id },
        include: { activity: true },
      });
      assert.equal(syncedDbInquiry?.sourcePage, SYNCED_INQUIRY_SOURCE_PAGE);
      assert.ok(
        syncedDbInquiry?.activity.some((entry) => entry.action === 'synced_to_spreadsheet'),
        'Expected synced_to_spreadsheet activity recorded after n8n recovery',
      );

      // Re-flushing must never send duplicates
      const reflushed = await flushPendingInquiryFinalizations({
        sender: async () => {
          recoveredSends += 1;
          return { savedToSheet: true, emailSent: true };
        },
      });
      assert.equal(reflushed.attempted, 0);
      assert.equal(recoveredSends, 1);

      // 7-day temporary DB retention window expires unsynced items older than 1 week cleanly
      const oldOutageState = createConversation(randomUUID(), new Date('2099-01-01T00:00:00Z'));
      oldOutageState.client.name = 'Expired Queue Guest';
      oldOutageState.client.email = 'expired.queue@example.test';
      oldOutageState.client.phone = '09171112222';
      oldOutageState.booking.eventType = 'Debut';
      oldOutageState.booking.packageName = 'Zion Essential';
      oldOutageState.booking.guests = 80;
      oldOutageState.booking.dates = ['2099-12-20'];
      const oldPayload = await buildInquiryFinalizationPayload({
        state: oldOutageState,
        turnId: randomUUID(),
      });
      const oldQueued = await enqueuePendingInquiryFinalization(oldPayload, 'n8n offline > 7d');
      assert.equal(oldQueued.queued, true);
      const afterEightDays = new Date(
        Date.now() + PENDING_INQUIRY_RETENTION_MS + 24 * 60 * 60 * 1000,
      );
      const expiredSweep = await flushPendingInquiryFinalizations({
        now: afterEightDays,
        sender: async () => ({ savedToSheet: true, emailSent: true }),
      });
      assert.equal(expiredSweep.expired, 1);
      assert.equal(expiredSweep.attempted, 0);
      const expiredLog = await prisma.emailLog.findUnique({ where: { id: oldQueued.logId! } });
      assert.equal(expiredLog?.status, 'NOT_SENT');
      assert.equal(expiredLog?.failureReason, 'RETENTION_WINDOW_EXPIRED_7D');

      // 24-hour expired session seamlessly starts a brand-new fresh conversation on POST (no 409)
      const agedVisitor = visitor();
      const day1 = await agedVisitor.say('My name is Carlos Diaz and I want a Wedding');
      assert.equal(day1.response.status, 200);
      assert.equal(day1.payload.context?.name, 'Carlos Diaz');
      const day1Saved = await findConversation(agedVisitor.request());
      assert.ok(day1Saved);
      await receptionistPool.query(
        "UPDATE zion_receptionist_conversations SET expires_at=now()-interval '25 hours' WHERE id=$1",
        [day1Saved.state.id],
      );
      const day2Fresh = await agedVisitor.say('Hello Zeni');
      assert.equal(day2Fresh.response.status, 200);
      assert.equal(day2Fresh.payload.sessionReset, true);
      assert.equal(day2Fresh.payload.context?.name, undefined);
      assert.equal(day2Fresh.payload.context?.revision, 1);

      // Date-first HTTP flow returns actual interactive calendar widget + inquiry prompt
      const calendarVisitor = visitor();
      const calResp = await calendarVisitor.say('Is 2099-12-13 available?');
      assert.equal(calResp.response.status, 200);
      assert.equal(calResp.payload.widget?.type, 'calendar');
      assert.equal(calResp.payload.widget?.highlightedDate, '2099-12-13');
      const formResp = await calendarVisitor.say('Start my inquiry', {
        type: 'start_inquiry',
        value: '2099-12-13',
      });
      assert.equal(formResp.payload.widget?.type, 'inquiry_form');
      assert.equal(formResp.payload.widget?.prefilledDate, '2099-12-13');

      // Standalone Site Visit flow (NO inquiry form required) -> persists to DB + returns pass + Zion Map link
      const siteVisitOnly = visitor();
      const svStart = await siteVisitOnly.say(
        'I just want to arrange a site visit without inquiring yet',
      );
      assert.equal(svStart.response.status, 200);
      assert.equal(svStart.payload.widget?.type, 'site_visit_form');
      assert.equal(svStart.payload.widget?.purpose, 'visit_only');
      const svDone = await siteVisitOnly.say('Schedule site visit', {
        type: 'submit_site_visit',
        value: JSON.stringify({
          name: 'Liza Mendoza',
          email: 'liza@example.test',
          phone: '09178889999',
          date: '2099-12-15', // Tuesday
          timeSlot: '2:00 PM',
          spaces: 'Selah Hall',
          notes: 'Touring with fiancé',
          purpose: 'visit_only',
        }),
      });
      assert.equal(svDone.response.status, 200);
      assert.equal(svDone.payload.widget?.type, 'site_visit_summary');
      assert.equal(svDone.payload.widget?.savedToRegistry, true);
      assert.ok(
        (svDone.payload.links ?? []).some((l: { href: string }) =>
          l.href.includes('google.com/maps'),
        ),
        'Expected Google Maps pinpoint link on site visit confirmation',
      );
      const savedSiteVisitRow = await prisma.inquiry.findFirst({
        where: { sourcePage: 'zeni_site_visit', email: 'liza@example.test' },
      });
      assert.ok(savedSiteVisitRow, 'Expected standalone site visit saved in Inquiry registry');

      // Combined Site Visit First + Event Inquiry flow -> schedules visit AND immediately continues into Step 2 (Event Type)
      const combinedVisitor = visitor();
      const comboStart = await combinedVisitor.say(
        'I want to inquire about an event and also arrange a site visit first',
      );
      assert.equal(comboStart.response.status, 200);
      assert.equal(comboStart.payload.widget?.type, 'site_visit_form');
      assert.equal(comboStart.payload.widget?.purpose, 'visit_and_inquiry');
      const comboAfterVisit = await combinedVisitor.say('Schedule site visit & continue inquiry', {
        type: 'submit_site_visit',
        value: JSON.stringify({
          name: 'Marco Villanueva',
          email: 'marco@example.test',
          phone: '09176667777',
          date: '2099-12-16', // Wednesday
          timeSlot: '10:00 AM',
          spaces: 'All Spaces',
          purpose: 'visit_and_inquiry',
        }),
      });
      assert.equal(comboAfterVisit.response.status, 200);
      assert.equal(comboAfterVisit.payload.widget?.type, 'event_selector');
      assert.match(comboAfterVisit.payload.message, /ocular visit is scheduled/i);
      assert.equal(comboAfterVisit.payload.context?.siteVisitStatus, 'scheduled');
      assert.equal(comboAfterVisit.payload.context?.name, 'Marco Villanueva');

      // Direct Event Booking inside Zeni -> returns /booking-parity booking_journey widget + persists real AdminBooking + Inquiry + Notification in DB
      const directBooker = visitor();
      const db1 = await directBooker.say('I want to book an event directly');
      assert.equal(db1.response.status, 200);
      assert.equal(db1.payload.widget?.type, 'booking_journey');
      assert.ok(db1.payload.widget?.todayIso);
      const sampleProofUrl = [
        '',
        'api',
        'attachments',
        'payment-proofs',
        randomUUID() + '.png',
      ].join('/');
      const { previewCookie } = await import('../attachment-access');
      directBooker.setPreview(previewCookie(sampleProofUrl));
      const dbConfirm = await directBooker.say('Confirm Wedding booking (Zion Premium)', {
        type: 'submit_direct_booking',
        value: JSON.stringify({
          strictBookingParity: true,
          name: 'Sofia Navarro',
          email: 'sofia@example.test',
          phone: '+63 917 555 4444',
          facebookAccount: 'facebook.com/sofia.navarro',
          eventType: 'Wedding',
          eventTheme: 'Enchanted',
          budgetRange: '₱220,000 – ₱320,000',
          packageName: 'Zion Premium',
          guests: 100,
          targetDate: '2099-12-18',
          addOns: ['LED Wall & Ambient Lighting'],
          paymentMethod: 'GCash',
          paymentMode: 'qr',
          paymentModeLabel: 'QR Scan',
          senderName: 'Sofia Navarro',
          referenceNumber: 'GCASH90123456',
          proofFileName: 'gcash-proof.png',
          proofUrl: sampleProofUrl,
          notes: 'Enchanted ivory theme',
          acceptedTerms: true,
        }),
      });
      assert.equal(dbConfirm.response.status, 200);
      assert.equal(dbConfirm.payload.widget?.type, 'booking_confirmation');
      assert.equal(dbConfirm.payload.widget?.savedToBookingSystem, true);
      assert.equal(dbConfirm.payload.widget?.eventTheme, 'Enchanted');
      assert.equal(dbConfirm.payload.widget?.paymentMethod, 'GCash');
      assert.equal(dbConfirm.payload.widget?.paymentReferenceNumber, 'GCASH90123456');
      assert.equal(dbConfirm.payload.widget?.proofUrl, sampleProofUrl);
      assert.match(dbConfirm.payload.widget?.bookingReference ?? '', /^ZION-BK-/);

      const persistedAdminBooking = await prisma.adminBooking.findFirst({
        where: { email: 'sofia@example.test' },
      });
      assert.ok(persistedAdminBooking, 'Expected direct event booking recorded in AdminBooking');
      assert.equal(persistedAdminBooking.guests, 100);
      assert.equal(persistedAdminBooking.totalCents, 29900000);
      assert.equal(persistedAdminBooking.approval, 'PENDING');
      assert.equal(persistedAdminBooking.reservation, 'REQUESTED');

      const persistedBookingInquiry = await prisma.inquiry.findFirst({
        where: { sourcePage: 'zeni_direct_booking', email: 'sofia@example.test' },
      });
      assert.ok(persistedBookingInquiry, 'Expected linked Inquiry record for direct event booking');

      // Venue Only Unique Flow inside Zeni -> Fixed Peak rate (₱115k) + 10 excess (₱1k) + 2 carts (₱3k) = ₱119k, 50% DP = ₱59,500
      const venueOnlyBooker = visitor();
      const voStart = await venueOnlyBooker.say('I want to book Venue Only');
      assert.equal(voStart.response.status, 200);
      assert.equal(voStart.payload.widget?.type, 'booking_journey');
      assert.equal(voStart.payload.widget?.initialEventType, 'Venue Only');
      const reusedProof = await venueOnlyBooker.say('Confirm Venue Only booking', {
        type: 'submit_direct_booking',
        value: JSON.stringify({ proofUrl: sampleProofUrl }),
      });
      assert.equal(reusedProof.response.status, 403);
      const venueProofUrl = [
        '',
        'api',
        'attachments',
        'payment-proofs',
        randomUUID() + '.png',
      ].join('/');
      venueOnlyBooker.setPreview(previewCookie(venueProofUrl));
      const voConfirm = await venueOnlyBooker.say('Confirm Venue Only booking', {
        type: 'submit_direct_booking',
        value: JSON.stringify({
          strictBookingParity: true,
          name: 'Gabriel Cruz',
          email: 'gabriel@example.test',
          phone: '+63 917 444 3333',
          facebookAccount: 'facebook.com/gabriel.cruz',
          eventType: 'Venue Only',
          packageName: 'Venue Only',
          guests: 110,
          targetDate: '2099-12-19',
          venueCartCount: 2,
          paymentMethod: 'BPI',
          paymentMode: 'qr',
          paymentModeLabel: 'QR Scan',
          senderName: 'Gabriel Cruz',
          referenceNumber: 'BPI88776655',
          proofFileName: 'bpi-proof.png',
          proofUrl: venueProofUrl,
          acceptedTerms: true,
        }),
      });
      assert.equal(voConfirm.response.status, 200);
      assert.equal(voConfirm.payload.widget?.type, 'booking_confirmation');
      assert.equal(voConfirm.payload.widget?.isVenueOnly, true);
      assert.equal(voConfirm.payload.widget?.isPeakRate, true);
      assert.equal(voConfirm.payload.widget?.venueCartCount, 2);
      assert.equal(voConfirm.payload.widget?.estimatedTotalLabel, '₱119,000');
      assert.equal(voConfirm.payload.widget?.downpaymentLabel, '₱59,500 (50%)');
      const persistedVenueBooking = await prisma.adminBooking.findFirst({
        where: { email: 'gabriel@example.test' },
      });
      assert.ok(persistedVenueBooking, 'Expected Venue Only booking recorded in AdminBooking');
      assert.equal(persistedVenueBooking.totalCents, 11900000);

      // 5-step /booking-parity complete inquiry submission inside Zeni
      const fullInquiryVisitor = visitor();
      const fullInqDone = await fullInquiryVisitor.say('Submitted Debut inquiry', {
        type: 'submit_complete_inquiry',
        value: JSON.stringify({
          strictBookingParity: true,
          name: 'Camille Soriano',
          email: 'camille@example.test',
          phone: '+63 917 222 1111',
          facebookAccount: 'facebook.com/camille.soriano',
          eventType: 'Debut',
          packageName: 'Zion Essential',
          guests: 100,
          targetDate: '2099-12-22',
          notes: 'Evening celebration',
        }),
      });
      assert.equal(fullInqDone.response.status, 200);
      assert.equal(fullInqDone.payload.widget?.type, 'inquiry_summary');
      assert.equal(fullInqDone.payload.flowCompleted, true);
      assert.equal(fullInqDone.payload.widget?.facebookAccount, 'facebook.com/camille.soriano');
      assert.equal(fullInqDone.payload.widget?.eventType, 'Debut');
      const firstInquiryTicket = fullInqDone.payload.widget?.ticketNumber;

      // Starting fresh entries after a completed flow clears prior fields and issues a new inquiry ticket
      const freshInquiryStart = await fullInquiryVisitor.say('Start a new inquiry', {
        type: 'start_inquiry',
        value: JSON.stringify({ newEntry: true }),
      });
      assert.equal(freshInquiryStart.response.status, 200);
      assert.equal(freshInquiryStart.payload.widget?.type, 'inquiry_form');
      assert.equal(freshInquiryStart.payload.widget?.initialName, undefined);
      assert.equal(freshInquiryStart.payload.widget?.initialEventType, undefined);
      assert.ok(freshInquiryStart.payload.context?.ticketNumber);
      assert.notEqual(freshInquiryStart.payload.context?.ticketNumber, firstInquiryTicket);

      const freshBookingStart = await fullInquiryVisitor.say('Start a new event booking', {
        type: 'start_direct_booking',
        value: JSON.stringify({ newEntry: true }),
      });
      assert.equal(freshBookingStart.response.status, 200);
      assert.equal(freshBookingStart.payload.widget?.type, 'booking_journey');
      assert.equal(freshBookingStart.payload.widget?.initialName, undefined);
      assert.equal(freshBookingStart.payload.widget?.initialEventType, undefined);

      const freshVisitStart = await fullInquiryVisitor.say('Start a new ocular visit', {
        type: 'start_site_visit',
        value: JSON.stringify({ newEntry: true }),
      });
      assert.equal(freshVisitStart.response.status, 200);
      assert.equal(freshVisitStart.payload.widget?.type, 'site_visit_form');
      assert.equal(freshVisitStart.payload.widget?.initialName, undefined);
      assert.equal(freshVisitStart.payload.widget?.initialTimeSlot, undefined);

      await db.exec('DROP TABLE support_faq_entries CASCADE');
      const storageFailure = await ask('Parking');
      assert.equal(storageFailure.status, 503);
      assert.doesNotMatch(
        JSON.stringify(await storageFailure.json()),
        /SELECT|support_faq|postgres|PRIVATE/,
      );
    } finally {
      await prisma.$disconnect();
      await receptionistPool.end();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await db.close();
    }
  },
);
