import { reasonLabel } from '@/lib/deliveryProblems';
import { formatJOD } from '@/lib/money';
import type { Lang } from '@/lib/types';
import { prisma } from '../../db';
import { defineJob } from '../../lib/jobs';
import { announceAfterSaving } from '../negotiation/live';
import { pushSender, type PushMessage } from './push';

// The pushes Madmoon Deals sends (BACKEND_PLAN B9.3; docs/API.md → Live Updates &
// Notifications). Each is a job (lib/jobs.ts): it runs a moment after the request, survives a
// restart, is tried again if sending fails, reads what is true then,
// and is written in the language of each phone. Never the text of a chat
// message: phones show pushes on the lock screen.

type Text = { title: string; body: string };
type Build = (lang: Lang) => Text;

const titleOf = (listing: { titleAr: string; titleEn: string }, lang: Lang) =>
  lang === 'ar' ? listing.titleAr : listing.titleEn;

/** M2: chats and support have their own unread counts, so they aren't copied into the inbox. */
const NOT_IN_INBOX = new Set(['chat', 'support']);

/** The inbox copy, once: a job tried again after a failed send doesn't add it twice. */
async function keepInInbox(userId: string, build: Build, data: PushMessage['data']) {
  if (NOT_IN_INBOX.has(data.type)) return;
  const [ar, en] = [build('ar'), build('en')];
  const row = { userId, type: data.type, refId: data.id || null, titleAr: ar.title, bodyAr: ar.body, titleEn: en.title, bodyEn: en.body };
  if (await prisma.notification.findFirst({ where: { ...row, createdAt: { gt: new Date(Date.now() - 15 * 60_000) } }, select: { id: true } })) return;
  await prisma.notification.create({ data: row });
  await announceAfterSaving([userId], { type: 'notifications' });
}

/**
 * Into the person's inbox (even with pushes off or no phone registered), then to every registered
 * phone of theirs (none for suspended accounts), forgetting uninstalled apps.
 */
async function sendTo(userId: string | null, build: Build, data: PushMessage['data']) {
  if (!userId) return;
  await keepInInbox(userId, build, data);
  const sender = pushSender();
  if (!sender) return;
  const devices = await prisma.device.findMany({
    // Not phones whose sign-in expired (still registered, but nobody is signed in there).
    where: { userId, user: { suspended: false }, OR: [{ sessionId: null }, { session: { expiresAt: { gt: new Date() } } }] },
  });
  for (const device of devices) {
    const lang: Lang = device.language === 'ar' ? 'ar' : 'en';
    const result = await sender.send(device.token, { ...build(lang), data });
    if (result === 'gone') await prisma.device.deleteMany({ where: { token: device.token } });
  }
}

/** A chat message to the other person. A burst of messages → one push. */
export function pushChatMessage(chatId: string, senderId: string) {
  pushChatMessageJob.soon({ chatId, senderId }, `push:chat:${chatId}:${senderId}`);
}
const pushChatMessageJob = defineJob('pushChatMessage', async ({ chatId, senderId }: { chatId: string; senderId: string }) => {
  const chat = await prisma.chat.findUnique({
    where: { id: chatId },
    include: { listing: { select: { titleAr: true, titleEn: true, sellerUserId: true } } },
  });
  if (!chat) return;
  const to = senderId === chat.buyerId ? chat.listing.sellerUserId : chat.buyerId;
  const sender = await prisma.user.findUnique({ where: { id: senderId }, select: { name: true } });
  const name = sender?.name ?? '';
  await sendTo(
    to,
    lang => ({
      title: titleOf(chat.listing, lang),
      body: lang === 'ar' ? `رسالة جديدة من ${name}` : `New message from ${name}`,
    }),
    { type: 'chat', id: chatId },
  );
});

/** A new offer (to the seller) or an answer to one (to the other side). */
export function pushOffer(offerId: string, actorId: string) {
  pushOfferJob.soon({ offerId, actorId }, `push:offer:${offerId}:${actorId}`);
}
const pushOfferJob = defineJob('pushOffer', async ({ offerId, actorId }: { offerId: string; actorId: string }) => {
  const offer = await prisma.offer.findUnique({
    where: { id: offerId },
    include: { listing: { select: { titleAr: true, titleEn: true, sellerUserId: true } } },
  });
  if (!offer) return;
  const to = actorId === offer.buyerId ? offer.listing.sellerUserId : offer.buyerId;
  const body = (lang: Lang) => {
    const price = (fils: number) => formatJOD(fils, lang);
    switch (offer.status) {
      case 'pending':
        return lang === 'ar' ? `عرض جديد: ${price(offer.amountFils)}` : `New offer: ${price(offer.amountFils)}`;
      case 'countered':
        return lang === 'ar'
          ? `عرض مقابل: ${price(offer.counterAmountFils ?? 0)}`
          : `Counter-offer: ${price(offer.counterAmountFils ?? 0)}`;
      case 'accepted':
        return lang === 'ar' ? `تم قبول العرض: ${price(offer.amountFils)}` : `Offer accepted: ${price(offer.amountFils)}`;
      default:
        return lang === 'ar' ? 'تم رفض العرض' : 'Offer declined';
    }
  };
  await sendTo(to, lang => ({ title: titleOf(offer.listing, lang), body: body(lang) }), { type: 'offer', id: offer.chatId });
});

/** Someone bid over this bidder. Several bids over them in a moment → one push with the latest price. */
export function pushOutbid(listingId: string, outbidUserId: string) {
  pushOutbidJob.soon({ listingId, outbidUserId }, `push:outbid:${listingId}:${outbidUserId}`);
}
const pushOutbidJob = defineJob('pushOutbid', async ({ listingId, outbidUserId }: { listingId: string; outbidUserId: string }) => {
  const listing = await prisma.listing.findUnique({ where: { id: listingId } });
  if (!listing || listing.status !== 'active') return;
  const top = await prisma.bid.findFirst({ where: { listingId }, orderBy: [{ amountFils: 'desc' }, { createdAt: 'asc' }] });
  if (top?.bidderId === outbidUserId) return; // they bid again meanwhile
  await sendTo(
    outbidUserId,
    lang => ({
      title: titleOf(listing, lang),
      body:
        lang === 'ar'
          ? `تمت المزايدة على عرضك: السعر الآن ${formatJOD(listing.priceFils, lang)}`
          : `You've been outbid: the bid is now ${formatJOD(listing.priceFils, lang)}`,
    }),
    { type: 'outbid', id: listingId },
  );
});

/** The auction ended with this bidder on top. */
export function pushAuctionWon(listingId: string) {
  pushAuctionWonJob.soon({ listingId }, `push:won:${listingId}`);
}
const pushAuctionWonJob = defineJob('pushAuctionWon', async ({ listingId }: { listingId: string }) => {
  const listing = await prisma.listing.findUnique({ where: { id: listingId } });
  if (!listing?.auctionWinnerId) return;
  await sendTo(
    listing.auctionWinnerId,
    lang => ({
      title: titleOf(listing, lang),
      body:
        lang === 'ar'
          ? `فزت بالمزاد بسعر ${formatJOD(listing.priceFils, lang)}. ادفع ليصلك المنتج.`
          : `You won the auction at ${formatJOD(listing.priceFils, lang)}. Pay to get it delivered.`,
    }),
    { type: 'auction_won', id: listingId },
  );
});

/** The courier delivered: the buyer, and the seller (their money is released). */
export function pushDelivered(orderId: string) {
  pushDeliveredJob.soon({ orderId }, `push:delivered:${orderId}`);
}
const pushDeliveredJob = defineJob('pushDelivered', async ({ orderId }: { orderId: string }) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { listing: { select: { titleAr: true, titleEn: true } } },
  });
  if (!order || order.status !== 'completed') return;
  await sendTo(
    order.buyerId,
    lang => ({
      title: titleOf(order.listing, lang),
      body: lang === 'ar' ? `تم توصيل طلبك ${order.id}.` : `Your order ${order.id} was delivered.`,
    }),
    { type: 'order', id: orderId },
  );
  await sendTo(
    order.sellerUserId,
    lang => ({
      title: titleOf(order.listing, lang),
      body:
        lang === 'ar'
          ? `تم التوصيل للمشتري. سيتم تحويل ${formatJOD(order.itemPriceFils, lang)} إليك.`
          : `Delivered to the buyer. ${formatJOD(order.itemPriceFils, lang)} will be paid out to you.`,
    }),
    { type: 'sale', id: orderId },
  );
});

/**
 * B15.1: the buyer paid. The seller hears at once (the listing left browsing in the
 * same transaction as the payment), so they get the item ready for the driver.
 */
export function pushSold(orderId: string) {
  pushSoldJob.soon({ orderId }, `push:sold:${orderId}`);
}
const pushSoldJob = defineJob('pushSold', async ({ orderId }: { orderId: string }) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { listing: { select: { titleAr: true, titleEn: true } } },
  });
  if (!order || order.status !== 'escrow_held') return;
  await sendTo(
    order.sellerUserId,
    lang => ({
      title: titleOf(order.listing, lang),
      body:
        lang === 'ar'
          ? `تم البيع! دفع المشتري ${formatJOD(order.itemPriceFils, lang)}. جهّز المنتج، سيأتي سائق مضمون ديلز لاستلامه.`
          : `Sold! The buyer paid ${formatJOD(order.itemPriceFils, lang)}. Get the item ready: a Madmoon Deals driver will pick it up.`,
    }),
    { type: 'sale', id: orderId },
  );
});

/** B15.5: an admin gave this order to a driver. */
export function pushAssigned(orderId: string) {
  pushAssignedJob.soon({ orderId }, `push:assigned:${orderId}`);
}
const pushAssignedJob = defineJob('pushAssigned', async ({ orderId }: { orderId: string }) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { listing: { select: { titleAr: true, titleEn: true } } },
  });
  if (!order?.courierId || order.status !== 'escrow_held' || order.courierStatus !== 'to_pickup') return;
  await sendTo(
    order.courierId,
    lang => ({
      title: titleOf(order.listing, lang),
      body: lang === 'ar' ? `توصيلة جديدة: الطلب ${order.id}.` : `New delivery: order ${order.id}.`,
    }),
    { type: 'delivery', id: orderId },
  );
});

/** B15.5: the driver has the item: the buyer should be ready to receive it. */
export function pushPickedUp(orderId: string) {
  pushPickedUpJob.soon({ orderId }, `push:picked:${orderId}`);
}
const pushPickedUpJob = defineJob('pushPickedUp', async ({ orderId }: { orderId: string }) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { listing: { select: { titleAr: true, titleEn: true } } },
  });
  if (!order || order.courierStatus !== 'picked_up') return;
  await sendTo(
    order.buyerId,
    lang => ({
      title: titleOf(order.listing, lang),
      body:
        lang === 'ar'
          ? `طلبك ${order.id} في الطريق إليك. جهّز رمز التسليم.`
          : `Your order ${order.id} is on the way. Have your delivery PIN ready.`,
    }),
    { type: 'order', id: orderId },
  );
});

const orderWithTitle = (orderId: string) =>
  prisma.order.findUnique({ where: { id: orderId }, include: { listing: { select: { titleAr: true, titleEn: true } } } });

/** B15.3: the buyer cancelled before pickup: the seller (item on sale again) and the driver, if one was assigned. */
export function pushCancelled(orderId: string, courierId: string | null) {
  pushCancelledJob.soon({ orderId, courierId }, `push:cancelled:${orderId}`);
}
const pushCancelledJob = defineJob('pushCancelled', async ({ orderId, courierId }: { orderId: string; courierId: string | null }) => {
  const order = await orderWithTitle(orderId);
  if (!order || order.status !== 'cancelled') return;
  await sendTo(
    order.sellerUserId,
    lang => ({
      title: titleOf(order.listing, lang),
      body:
        lang === 'ar'
          ? `ألغى المشتري الطلب ${order.id} قبل الاستلام. إعلانك معروض للبيع من جديد.`
          : `The buyer cancelled order ${order.id} before pickup. Your listing is on sale again.`,
    }),
    { type: 'sale', id: orderId },
  );
  await sendTo(
    courierId,
    lang => ({
      title: titleOf(order.listing, lang),
      body: lang === 'ar' ? `أُلغي الطلب ${order.id}: لا تذهب للاستلام.` : `Order ${order.id} was cancelled: don’t go to pick it up.`,
    }),
    { type: 'delivery', id: orderId },
  );
});

/** B15.4: the buyer reported a problem with the item at the door: the driver sees it at once. */
export function pushItemIssue(orderId: string) {
  pushItemIssueJob.soon({ orderId }, `push:issue:${orderId}`);
}
const pushItemIssueJob = defineJob('pushItemIssue', async ({ orderId }: { orderId: string }) => {
  const order = await orderWithTitle(orderId);
  if (!order?.itemIssueReason) return;
  const reason = reasonLabel(order.itemIssueReason);
  await sendTo(
    order.courierId,
    lang => ({
      title: titleOf(order.listing, lang),
      body: lang === 'ar' ? `أبلغ المشتري عن مشكلة: ${reason.ar}` : `The buyer reported a problem: ${reason.en}`,
    }),
    { type: 'delivery', id: orderId },
  );
});

/** B15.4: the driver couldn't finish: the buyer and the seller, with the reason. */
export function pushDeliveryFailed(orderId: string) {
  pushDeliveryFailedJob.soon({ orderId }, `push:failed:${orderId}`);
}
const pushDeliveryFailedJob = defineJob('pushDeliveryFailed', async ({ orderId }: { orderId: string }) => {
  const order = await orderWithTitle(orderId);
  if (!order?.failedReason || order.courierStatus !== 'failed') return;
  const reason = reasonLabel(order.failedReason);
  const atSeller = order.failedStage === 'pickup';
  const text = (lang: Lang) => ({
    title: titleOf(order.listing, lang),
    body:
      lang === 'ar'
        ? `${atSeller ? 'لم يتم استلام' : 'لم يتم توصيل'} الطلب ${order.id}: ${reason.ar}. سيتواصل معك فريق مضمون ديلز.`
        : `Order ${order.id} wasn’t ${atSeller ? 'picked up' : 'delivered'}: ${reason.en}. Madmoon Deals’ team will follow up.`,
  });
  await sendTo(order.buyerId, text, { type: 'order', id: orderId });
  await sendTo(order.sellerUserId, text, { type: 'sale', id: orderId });
});

/** B15.4: an admin decided: try the delivery again, or refund the buyer. */
export function pushProblemResolved(orderId: string, action: 'retry' | 'refund') {
  pushProblemResolvedJob.soon({ orderId, action }, `push:resolved:${orderId}:${action}`);
}
const pushProblemResolvedJob = defineJob('pushProblemResolved', async ({ orderId, action }: { orderId: string; action: 'retry' | 'refund' }) => {
  const order = await orderWithTitle(orderId);
  if (!order) return;
  if (action === 'refund') {
    await sendTo(
      order.buyerId,
      lang => ({
        title: titleOf(order.listing, lang),
        body:
          lang === 'ar'
            ? `أُعيد إليك مبلغ الطلب ${order.id} (${formatJOD(order.totalFils, lang)}).`
            : `Order ${order.id} was refunded (${formatJOD(order.totalFils, lang)}).`,
      }),
      { type: 'order', id: orderId },
    );
    await sendTo(
      order.sellerUserId,
      lang => ({
        title: titleOf(order.listing, lang),
        body: lang === 'ar' ? `أُلغي الطلب ${order.id} وأُعيد المبلغ للمشتري.` : `Order ${order.id} was cancelled and the buyer refunded.`,
      }),
      { type: 'sale', id: orderId },
    );
    return;
  }
  await sendTo(
    order.buyerId,
    lang => ({
      title: titleOf(order.listing, lang),
      body: lang === 'ar' ? `سنحاول توصيل الطلب ${order.id} مرة أخرى.` : `We’ll try delivering order ${order.id} again.`,
    }),
    { type: 'order', id: orderId },
  );
  await sendTo(
    order.courierId,
    lang => ({
      title: titleOf(order.listing, lang),
      body: lang === 'ar' ? `أعيد إليك الطلب ${order.id} لمحاولة جديدة.` : `Order ${order.id} is back on your list to try again.`,
    }),
    { type: 'delivery', id: orderId },
  );
});

/**
 * The seller's listing was taken off sale: by an admin (B8.3: reports, a rejected test
 * certificate; the reason itself stays in the audit log, the push says what happened and
 * where to ask), or because it was quiet for two months (selling/listingEnd.ts).
 */
export function pushListingRemoved(listingId: string, why: RemovedWhy) {
  pushListingRemovedJob.soon({ listingId, why }, `push:removed:${listingId}`);
}
type RemovedWhy = 'reports' | 'certificate' | 'quiet';
const REMOVED: Record<RemovedWhy, Record<Lang, string>> = {
  certificate: {
    ar: 'أزلنا إعلانك لأن شهادة الفحص لم تجتز المراجعة. يمكنك نشره من جديد بشهادة من محل فحص.',
    en: 'We took your listing down: its test certificate didn’t pass our review. You can list it again with a certificate from a testing shop.',
  },
  reports: {
    ar: 'أزلنا إعلانك بعد بلاغات من المستخدمين لأنه يخالف قواعد مضمون ديلز. تواصل مع الدعم إن كان هناك خطأ.',
    en: 'We took your listing down after reports from other users: it breaks Madmoon Deals’ rules. Contact support if you think this is a mistake.',
  },
  quiet: {
    ar: 'أزلنا إعلانك لأنه بقي شهرين دون أي نشاط. ما زلت تريد البيع؟ يمكنك نشره من جديد.',
    en: 'We took your listing down because it was quiet for 2 months. Still want to sell it? You can list it again.',
  },
};
const pushListingRemovedJob = defineJob('pushListingRemoved', async ({ listingId, why }: { listingId: string; why: RemovedWhy }) => {
  const listing = await prisma.listing.findUnique({ where: { id: listingId } });
  if (!listing || listing.status !== 'withdrawn') return;
  await sendTo(
    listing.sellerUserId,
    lang => ({ title: titleOf(listing, lang), body: REMOVED[why][lang] }),
    { type: 'sale', id: listingId },
  );
});

/** Quiet for almost two months: a week left (selling/listingEnd.ts). Opening it, which a tap does, keeps it up. */
export function pushListingQuiet(listingId: string) {
  pushListingQuietJob.soon({ listingId }, `push:quiet:${listingId}`);
}
const pushListingQuietJob = defineJob('pushListingQuiet', async ({ listingId }: { listingId: string }) => {
  const listing = await prisma.listing.findUnique({ where: { id: listingId } });
  if (!listing || listing.status !== 'active') return;
  const body: Record<Lang, string> =
    listing.saleType === 'auction' // it ended: there is nothing to keep up
      ? {
          ar: 'انتهى مزادك منذ شهرين تقريباً، لذلك سنزيله بعد 7 أيام. ما زلت تريد البيع؟ انشره من جديد.',
          en: 'Your auction ended almost 2 months ago, so we’ll remove it in 7 days. Still want to sell it? List it again.',
        }
      : {
          ar: 'لم يحدث أي نشاط على إعلانك منذ شهرين تقريباً، لذلك سنزيله بعد 7 أيام. ما زلت تريد البيع؟ اضغط هنا ليبقى معروضاً.',
          en: 'Your listing has been quiet for almost 2 months, so we’ll take it down in 7 days. Still selling it? Tap here to keep it up.',
        };
  await sendTo(listing.sellerUserId, lang => ({ title: titleOf(listing, lang), body: body[lang] }), { type: 'listing', id: listingId });
});

/** The server read the proof photo of a listing already up, and it doesn't pass (certificates/serverCheck.ts): hidden, until staff look. */
export function pushProofRefused(listingId: string) {
  pushProofRefusedJob.soon({ listingId }, `push:proof:${listingId}`);
}
/** What is wrong, the most telling first (CertificateProblem); anything else counts as the first. */
const PROOF_REASONS: [problem: string, ar: string, en: string][] = [
  ['device_mismatch', 'صورة الإثبات لا تُظهر هذا الجهاز', 'the proof photo doesn’t show this device'],
  ['already_used', 'صورة الإثبات مستخدمة في إعلان آخر', 'the proof photo is already used on another listing'],
  ['unreadable', 'صورة الإثبات غير واضحة ولا يمكن قراءتها', 'the proof photo is too blurry to read'],
  ['too_old', 'مضى على شهادة المحل أكثر من 30 يوماً', 'the shop’s certificate is more than 30 days old'],
  ['no_stamp', 'لا يظهر ختم المحل على الشهادة', 'the shop’s stamp isn’t on the certificate'],
  ['no_shop', 'اسم المحل أو رقم هاتفه غير موجود على الشهادة', 'the shop’s name or phone number isn’t on the certificate'],
  ['no_specs', 'صورة الإثبات لا تُظهر مواصفات الجهاز', 'the proof photo doesn’t show the device’s details, such as its storage'],
];
const pushProofRefusedJob = defineJob('pushProofRefused', async ({ listingId }: { listingId: string }) => {
  const listing = await prisma.listing.findUnique({ where: { id: listingId }, include: { testCertificate: { select: { serverCheck: true, problems: true } } } });
  const proof = listing?.testCertificate;
  if (!listing?.reportHidden || proof?.serverCheck !== 'disagreed') return; // staff were quicker
  const [, ar, en] = PROOF_REASONS.find(([problem]) => proof.problems.includes(problem)) ?? PROOF_REASONS[0];
  await sendTo(
    listing.sellerUserId,
    lang => ({
      title: titleOf(listing, lang),
      body:
        lang === 'ar'
          ? `تنبيه: أخفينا إعلانك لأن ${ar}. سيراجعه فريقنا. إذا كانت الصورة خاطئة، احذف الإعلان وانشره من جديد بالصورة الصحيحة.`
          : `Warning: we hid your listing because ${en}. Our team will look at it. If it was the wrong photo, remove the listing and post it again with the right one.`,
    }),
    { type: 'listing', id: listingId }, // its own page: Edit and Remove are there
  );
});

/** Staff looked at that photo and it is fine: the listing is back. */
export function pushProofAccepted(listingId: string) {
  pushProofAcceptedJob.soon({ listingId }, `push:proof-ok:${listingId}`);
}
const pushProofAcceptedJob = defineJob('pushProofAccepted', async ({ listingId }: { listingId: string }) => {
  const listing = await prisma.listing.findUnique({ where: { id: listingId } });
  if (!listing || listing.reportHidden || listing.status !== 'active') return;
  await sendTo(
    listing.sellerUserId,
    lang => ({
      title: titleOf(listing, lang),
      body: lang === 'ar' ? 'راجع فريقنا صورة الإثبات وهي صحيحة. إعلانك معروض للبيع من جديد.' : 'Our team checked your proof photo and it is fine. Your listing is on sale again.',
    }),
    { type: 'listing', id: listingId }, // its own page: Edit and Remove are there
  );
});

/** S3.7: the bank account for the person's money was set or changed: if it wasn't them, they must act now. */
export function pushPayoutAccountChanged(userId: string, last4: string) {
  pushPayoutAccountChangedJob.soon({ userId, last4 }, `push:payout-account:${userId}`);
}
const pushPayoutAccountChangedJob = defineJob('pushPayoutAccountChanged', async ({ userId, last4 }: { userId: string; last4: string }) => {
  await sendTo(
    userId,
    lang => ({
      title: lang === 'ar' ? 'الحساب البنكي' : 'Bank account',
      body:
        lang === 'ar'
          ? `تم تحديث حسابك البنكي (ينتهي بـ ${last4}). إذا لم تكن أنت، تواصل مع الدعم فوراً.`
          : `Your bank account was updated (ends in ${last4}). If this wasn’t you, contact support right away.`,
    }),
    { type: 'sale', id: userId },
  );
});

/** B15.6: Madmoon Deals' support team answered (never the text: it shows on the lock screen). */
export function pushSupportReply(userId: string) {
  pushSupportReplyJob.soon({ userId }, 'push:support:' + userId);
}
const pushSupportReplyJob = defineJob('pushSupportReply', async ({ userId }: { userId: string }) => {
  await sendTo(
    userId,
    lang => ({
      title: lang === 'ar' ? 'دعم مضمون ديلز' : 'Madmoon Deals support',
      body: lang === 'ar' ? 'وصلك رد من فريق الدعم.' : 'The support team answered you.',
    }),
    { type: 'support', id: userId },
  );
});
