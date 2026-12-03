import 'server-only';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import type { AdminActor } from '@/lib/admin/access';
import { AdminError } from '@/lib/admin/errors';
import { writeAdminAudit } from './audit';
import { readVenuePolicy } from './venue-policy';
import { lockBooking } from './booking-records';
import { eventDate, money, paidTotal } from '@/lib/admin/domain';

const identifier = z.string().min(1).max(100);

export async function prepareContract(raw: unknown, actor: AdminActor) {
  const input = z
    .object({
      op: z.literal('create-contract'),
      id: identifier,
      revision: z.number().int(),
    })
    .strict()
    .parse(raw);
  return prisma.$transaction(async (tx) => {
    const b = await lockBooking(tx, input.id, input.revision),
      p = await readVenuePolicy(tx);
    if (
      !p.reviewed ||
      b.approval !== 'APPROVED' ||
      b.verification !== 'VERIFIED' ||
      ['CANCELLED', 'COMPLETED'].includes(b.reservation)
    )
      throw new AdminError(
        'Review the venue policy and approve a verified, open booking before preparing a contract.',
      );
    if (b.policyVersion !== p.version)
      throw new AdminError(
        b.reservation === 'REQUESTED'
          ? 'Re-review and approve this request under the current venue policy before preparing its agreement.'
          : 'This confirmed booking uses an older policy. Existing agreements remain unchanged; ask the venue owner to review an amendment.',
        409,
      );
    const version = (b.contracts[0]?.version ?? 0) + 1;
    const body = `ZION EVENTS PLACE\nEVENT SERVICE AGREEMENT — REVIEW COPY\n${b.reference} | Version ${version}\n\nClient: ${b.clientName}\nEmail: ${b.email}\nContact: ${b.phone}\nEvent: ${b.eventType}\nPackage: ${b.packageName}\nVenue: ${b.venue}\nStart: ${eventDate(b.startsAt)}\nEnd: ${eventDate(b.endsAt)}\nGuests: ${b.guests}\nTotal contract price: ${money(b.totalCents)}\nReservation fee: ${money(b.depositCents)}\nPayment policy: ${b.paymentRule}\nCash received at preparation: ${money(paidTotal(b.payments))}\nApproval: ${b.approval}\nReservation: ${b.reservation}\n\n${p.cashInstructions}\n\nTERMS (venue policy version ${p.version})\n${p.contractTerms}\n\nCLIENT AND VENUE SIGNATURES\nClient name/signature: ____________________\nVenue representative: ____________________\nDate: ____________________\n\nThis draft is prepared from the reviewed booking, not an automatic approval, signature, or payment confirmation.`;
    await tx.adminContract.create({
      data: {
        bookingId: b.id,
        version,
        bookingRevision: b.revision,
        body,
        createdBy: actor.id,
      },
    });
    await writeAdminAudit(
      tx,
      actor,
      'Contracts',
      `Prepared contract ${b.reference} v${version} from verified booking revision ${b.revision}.`,
      'CREATE',
    );
    return { id: b.id };
  });
}

export async function actOnContract(raw: unknown, actor: AdminActor) {
  const input = z
    .object({
      op: z.literal('contract-action'),
      id: identifier,
      contractId: identifier,
      revision: z.number().int(),
      action: z.enum(['ISSUE', 'SIGN']),
      signer: z.string().trim().max(180).default(''),
      reference: z.string().trim().max(180).default(''),
    })
    .strict()
    .parse(raw);
  return prisma.$transaction(async (tx) => {
    const b = await lockBooking(tx, input.id, input.revision),
      c = b.contracts.find((c) => c.id === input.contractId);
    if (!c) throw new AdminError('Contract not found.', 404);
    if (['CANCELLED', 'COMPLETED'].includes(b.reservation))
      throw new AdminError('This booking is closed.');
    if (c.bookingRevision !== b.revision)
      throw new AdminError(
        'This contract snapshot is outdated. Prepare a new version before issuing or recording signature.',
        409,
      );
    if (input.action === 'ISSUE' && c.status !== 'DRAFT')
      throw new AdminError('Only a draft may be issued.');
    if (
      input.action === 'SIGN' &&
      (c.status !== 'ISSUED' || input.signer.length < 2 || input.reference.length < 3)
    )
      throw new AdminError(
        'An issued contract, signer name, and signed-document reference are required.',
      );
    await tx.adminContract.update({
      where: { id: c.id },
      data:
        input.action === 'ISSUE'
          ? { status: 'ISSUED', finalizedBy: actor.id }
          : {
              status: 'SIGNED',
              signedBy: input.signer,
              signedAt: new Date(),
              signedReference: input.reference,
            },
    });
    await writeAdminAudit(
      tx,
      actor,
      'Contracts',
      `${input.action === 'ISSUE' ? 'Issued' : 'Recorded physical signature for'} ${b.reference} v${c.version}.`,
    );
    return { id: b.id };
  });
}
