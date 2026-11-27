import { existsSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { EventCategoryStatus, PackageStatus, PrismaClient } from '@prisma/client';
import {
  flattenOfficialPackageInclusions,
  formatOfficialPackagePriceTextPhp,
  formatPhpCode,
  OFFICIAL_EVENT_CATEGORIES,
  OFFICIAL_PACKAGES,
  type OfficialPackageDefinition,
} from '../config/official-packages';

function loadEnvFile(filename: string) {
  const fullPath = resolve(process.cwd(), filename);
  if (!existsSync(fullPath)) return;
  const content = readFileSync(fullPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile('.env.local');
loadEnvFile('.env');

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL is not configured in .env.local or .env.');
}

const adapter = new PrismaPg({
  connectionString: databaseUrl,
  max: 3,
});
const prisma = new PrismaClient({ adapter });

function buildPackageDescription(pkg: OfficialPackageDefinition): string {
  const parts = [
    pkg.tagline,
    `Official Rates: ${formatOfficialPackagePriceTextPhp(pkg)}.`,
    `Excess guest rate: ${formatPhpCode(pkg.excessPaxFee)} per head.`,
    pkg.scheduleRestriction ? `Schedule restriction: ${pkg.scheduleRestriction}.` : '',
    pkg.effectiveDate ? `Rates effective ${pkg.effectiveDate}.` : '',
    pkg.basePackageName
      ? `Includes everything in ${pkg.basePackageName}, plus all listed upgrades.`
      : '',
    pkg.policyNotes.length ? `Policies: ${pkg.policyNotes.join(' · ')}.` : '',
    pkg.exclusions?.length ? `Exclusions: ${pkg.exclusions.join(' · ')}.` : '',
    pkg.paymentTerms?.length ? `Payment Terms: ${pkg.paymentTerms.join(' · ')}.` : '',
    pkg.idealFor?.length ? `Ideal For: ${pkg.idealFor.join(', ')}.` : '',
  ].filter(Boolean);
  return parts.join('\n\n');
}

function buildContractInclusionSummary(pkg: OfficialPackageDefinition): string {
  return pkg.inclusionGroups
    .map((group) => `${group.category}:\n- ${group.items.join('\n- ')}`)
    .join('\n\n');
}

async function seedOfficialPackages() {
  const actor = 'official-packages-pdf-sync';
  console.log('Syncing official 13-page Zion Packages PDF into PostgreSQL...');

  const categoryIdBySlug = new Map<string, string>();

  for (const cat of OFFICIAL_EVENT_CATEGORIES) {
    // Reconcile existing legacy "weddings" slug cleanly into "wedding-reception" so there are no duplicate categories.
    let existing = await prisma.eventCategory.findUnique({ where: { slug: cat.slug } });
    if (!existing && cat.slug === 'wedding-reception') {
      existing = await prisma.eventCategory.findUnique({ where: { slug: 'weddings' } });
    }

    if (existing) {
      const updated = await prisma.eventCategory.update({
        where: { id: existing.id },
        data: {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          coverImageUrl: cat.coverImageUrl,
          displayOrder: cat.displayOrder,
          status: EventCategoryStatus.ACTIVE,
          clientVisible: true,
          updatedBy: actor,
        },
      });
      categoryIdBySlug.set(cat.slug, updated.id);
      console.log(`  [Category updated] ${updated.name} (${updated.slug})`);
    } else {
      const created = await prisma.eventCategory.create({
        data: {
          name: cat.name,
          slug: cat.slug,
          categoryKey: `${cat.slug.replaceAll('-', '_').toUpperCase()}_${randomUUID().slice(0, 8)}`,
          description: cat.description,
          coverImageUrl: cat.coverImageUrl,
          displayOrder: cat.displayOrder,
          status: EventCategoryStatus.ACTIVE,
          clientVisible: true,
          createdBy: actor,
          updatedBy: actor,
        },
      });
      categoryIdBySlug.set(cat.slug, created.id);
      console.log(`  [Category created] ${created.name} (${created.slug})`);
    }
  }

  // Archive any empty placeholder package named "Weddings" (slug "weddings") so only official PDF packages are public.
  const weddingsCategoryId = categoryIdBySlug.get('wedding-reception');
  if (weddingsCategoryId) {
    const stalePlaceholder = await prisma.package.findFirst({
      where: {
        eventCategoryId: weddingsCategoryId,
        slug: 'weddings',
        status: PackageStatus.ACTIVE,
      },
    });
    if (stalePlaceholder) {
      await prisma.package.update({
        where: { id: stalePlaceholder.id },
        data: {
          status: PackageStatus.ARCHIVED,
          clientVisible: false,
          internalNotes:
            'Archived automatically when official 13-page Zion Packages PDF catalog was imported.',
          updatedBy: actor,
        },
      });
      console.log(
        `  [Archived placeholder] ${stalePlaceholder.packageName} (${stalePlaceholder.id})`,
      );
    }
  }

  let createdCount = 0;
  let updatedCount = 0;

  for (const pkg of OFFICIAL_PACKAGES) {
    const eventCategoryId = categoryIdBySlug.get(pkg.categorySlug);
    if (!eventCategoryId) {
      throw new Error(`Missing category ID for slug: ${pkg.categorySlug}`);
    }

    const description = buildPackageDescription(pkg);
    const contractItemDescription = `${pkg.name} (${pkg.subtitle}) — ${formatOfficialPackagePriceTextPhp(pkg)}; Excess: ${formatPhpCode(pkg.excessPaxFee)}/head.`;
    const contractInclusionDescription = buildContractInclusionSummary(pkg);
    const downPaymentAmount = Math.round((pkg.price * pkg.downpaymentPercent) / 100);
    const fullPaymentAmount = pkg.price;
    const flattenedInclusions = flattenOfficialPackageInclusions(pkg);

    const existing = await prisma.package.findUnique({
      where: {
        eventCategoryId_slug: {
          eventCategoryId,
          slug: pkg.slug,
        },
      },
    });

    const nextVersion = existing ? existing.currentVersion + 1 : 1;
    const fields = {
      eventCategoryId,
      packageName: pkg.name,
      slug: pkg.slug,
      description,
      price: pkg.price,
      currency: 'PHP',
      paxIncluded: pkg.paxIncluded,
      excessPaxFee: pkg.excessPaxFee,
      reservationFee: Math.min(pkg.reservationFee, pkg.price),
      downPaymentAmount: Math.min(downPaymentAmount, pkg.price),
      fullPaymentAmount,
      checkInTime: pkg.checkInTime,
      checkOutTime: pkg.checkOutTime,
      packageImageUrl: pkg.imageSrc,
      contractItemDescription,
      contractInclusionDescription,
      status: PackageStatus.ACTIVE,
      clientVisible: true,
    };

    const saved = existing
      ? await prisma.package.update({
          where: { id: existing.id },
          data: {
            ...fields,
            currentVersion: nextVersion,
            internalNotes: `Synced from official 13-page Zion Packages PDF (Page ${pkg.pdfPage}).`,
            updatedBy: actor,
          },
        })
      : await prisma.package.create({
          data: {
            ...fields,
            currentVersion: nextVersion,
            internalNotes: `Imported from official 13-page Zion Packages PDF (Page ${pkg.pdfPage}).`,
            createdBy: actor,
            updatedBy: actor,
          },
        });

    if (existing) updatedCount += 1;
    else createdCount += 1;

    await prisma.packageInclusion.deleteMany({ where: { packageId: saved.id } });
    for (let i = 0; i < flattenedInclusions.length; i += 1) {
      const inc = flattenedInclusions[i];
      await prisma.packageInclusion.create({
        data: {
          packageId: saved.id,
          inclusionName: inc.inclusionName,
          description: inc.description,
          isFree: inc.isFree,
          isOptional: inc.isOptional,
          displayOrder: i,
        },
      });
    }

    const savedInclusions = await prisma.packageInclusion.findMany({
      where: { packageId: saved.id },
      orderBy: { displayOrder: 'asc' },
    });

    const snapshot = {
      ...fields,
      id: saved.id,
      eventCategoryName: pkg.categoryName,
      eventCategorySlug: pkg.categorySlug,
      currentVersion: nextVersion,
      inclusions: savedInclusions.map(
        ({ id, inclusionName, description: incDesc, isFree, isOptional, displayOrder }) => ({
          id,
          inclusionName,
          description: incDesc,
          isFree,
          isOptional,
          displayOrder,
        }),
      ),
    };

    await prisma.packageVersion.create({
      data: {
        packageId: saved.id,
        versionNumber: nextVersion,
        snapshotData: JSON.parse(JSON.stringify(snapshot)),
        changeSummary: `Official Zion Packages PDF (Page ${pkg.pdfPage}) synchronized.`,
        createdBy: actor,
      },
    });

    console.log(
      `  [${existing ? 'Updated' : 'Created'}] ${pkg.categoryName} -> ${pkg.name} (v${nextVersion}, ${formatPhpCode(pkg.price)}, ${savedInclusions.length} inclusions)`,
    );
  }

  console.log(
    `\nDone! ${OFFICIAL_EVENT_CATEGORIES.length} categories ready, ${createdCount} packages created, ${updatedCount} packages updated.`,
  );
}

seedOfficialPackages()
  .catch((error) => {
    console.error('Failed to seed official packages:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
