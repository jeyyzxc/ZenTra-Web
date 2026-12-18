import 'server-only';
import { z } from 'zod';
import type { AdminActor } from '@/lib/admin/access';
import { AdminError } from '@/lib/admin/errors';
import { saveAdminPreferences } from '@/lib/admin/preferences';
import { saveCatalog } from '@/lib/admin/catalog';
import {
  createBookingRequest,
  actOnBooking,
  recordCashReceipt,
  voidCashReceipt,
} from './booking-commands';
import { prepareContract, actOnContract } from './contract-commands';
import { updateVenuePolicy } from './venue-policy';
import { updateAdminProfile } from './profile-commands';
import { moderateTestimony } from './testimony-moderation';

export async function adminMutate(raw: unknown, actor: AdminActor) {
  const { op } = z.object({ op: z.string() }).parse(raw);
  switch (op) {
    case 'preferences':
      return saveAdminPreferences(raw, actor);
    case 'catalog-category':
    case 'catalog-package':
      return saveCatalog(raw, actor);
    case 'create-booking':
      return createBookingRequest(raw, actor);
    case 'booking-action':
      return actOnBooking(raw, actor);
    case 'cash-receipt':
      return recordCashReceipt(raw, actor);
    case 'void-receipt':
      return voidCashReceipt(raw, actor);
    case 'create-contract':
      return prepareContract(raw, actor);
    case 'contract-action':
      return actOnContract(raw, actor);
    case 'settings':
      return updateVenuePolicy(raw, actor);
    case 'profile':
      return updateAdminProfile(raw, actor);
    case 'testimony-action':
      return moderateTestimony(raw, actor);
    default:
      throw new AdminError('Unknown operation.', 400);
  }
}
