import type { ChatReply, ChatReplyLink, ChatReplyWidget, ReceptionistAction } from './types';
import { resolveContextualReplyLinks } from './visual-cards';

export interface ChatExchangeRecord {
  id: string;
  question: string;
  reply: ChatReply;
}

const ACTIVE_FLOW_WIDGET_TYPES = new Set<ChatReplyWidget['type']>([
  'booking_journey',
  'direct_booking_form',
  'site_visit_form',
  'inquiry_form',
  'event_selector',
  'package_selector',
  'guest_selector',
]);

const SUMMARY_FLOW_WIDGET_TYPES = new Set<ChatReplyWidget['type']>([
  'booking_confirmation',
  'site_visit_summary',
  'inquiry_summary',
]);

const SHOWCASE_OR_GUIDE_WIDGET_TYPES = new Set<ChatReplyWidget['type']>([
  'package_showcase',
  'facility_showcase',
  'booking_guide',
]);

const SELF_CONTAINED_ACTION_WIDGET_TYPES = new Set<ChatReplyWidget['type']>([
  ...ACTIVE_FLOW_WIDGET_TYPES,
  ...SHOWCASE_OR_GUIDE_WIDGET_TYPES,
  'calendar',
  'booking_confirmation',
  'site_visit_summary',
]);

const SILENT_FLOW_ACTIONS = new Set<ReceptionistAction['type']>([
  'submit_direct_booking',
  'submit_site_visit',
  'submit_complete_inquiry',
  'submit_inquiry_profile',
  'update_inquiry_inline',
  'select_event_type',
  'select_inquiry_package',
  'select_guests',
  'select_event_date',
  'previous_inquiry_step',
  'restart_inquiry',
  'edit_inquiry_details',
]);

export function isActiveFlowWidget(widget?: ChatReplyWidget): boolean {
  if (!widget) return false;
  if (ACTIVE_FLOW_WIDGET_TYPES.has(widget.type)) return true;
  if (widget.type === 'calendar' && widget.mode !== 'browse') return true;
  return false;
}

export function isSummaryFlowWidget(widget?: ChatReplyWidget): boolean {
  if (!widget) return false;
  return SUMMARY_FLOW_WIDGET_TYPES.has(widget.type);
}

export function isFlowContainerWidget(widget?: ChatReplyWidget): boolean {
  return isActiveFlowWidget(widget) || isSummaryFlowWidget(widget);
}

export function isSilentFlowAction(action?: Pick<ReceptionistAction, 'type'>): boolean {
  return Boolean(action && SILENT_FLOW_ACTIONS.has(action.type));
}

/**
 * Keeps Zeni's conversation clean by ensuring Booking, Ocular Visit, and Inquiry
 * journeys occupy ONE single container:
 * - Advancing or switching between active form steps automatically removes earlier
 *   in-progress form steps so filled-up steps never stay stuck above the conversation.
 * - Completing a flow automatically vanishes the filled-out form container and replaces
 *   it cleanly with the single final summary card (and inline edits replace that summary
 *   in-place rather than stacking duplicates).
 */
export function mergeExchangeIntoHistory(
  previous: readonly ChatExchangeRecord[],
  incoming: ChatExchangeRecord,
  options: {
    startFresh?: boolean;
    selectedAction?: Pick<ReceptionistAction, 'type'>;
  } = {},
): ChatExchangeRecord[] {
  const incomingWidget = incoming.reply.widget;
  const suppressEchoQuestion =
    isSilentFlowAction(options.selectedAction) && isFlowContainerWidget(incomingWidget);
  const normalizedIncoming: ChatExchangeRecord = suppressEchoQuestion
    ? { ...incoming, question: '' }
    : incoming;

  if (options.startFresh) {
    return [normalizedIncoming];
  }

  // Case 1: Incoming reply is an active flow form step -> vanish ALL prior in-progress flow forms
  if (isActiveFlowWidget(incomingWidget)) {
    const cleaned = previous.filter((item) => !isActiveFlowWidget(item.reply.widget));
    return [...cleaned.slice(-19), normalizedIncoming];
  }

  // Case 2: Incoming reply is a completed summary -> vanish ALL prior in-progress flow forms,
  // AND if this is an inline edit / update of an existing summary of the same record, replace that summary in-place!
  if (isSummaryFlowWidget(incomingWidget)) {
    const cleaned = previous.filter((item) => {
      if (isActiveFlowWidget(item.reply.widget)) return false;

      if (
        options.selectedAction?.type === 'update_inquiry_inline' &&
        incomingWidget?.type === 'inquiry_summary' &&
        item.reply.widget?.type === 'inquiry_summary' &&
        item.reply.widget.ticketNumber === incomingWidget.ticketNumber
      ) {
        return false;
      }

      if (
        options.selectedAction?.type === 'submit_site_visit' &&
        incomingWidget?.type === 'site_visit_summary' &&
        item.reply.widget?.type === 'site_visit_summary' &&
        item.reply.widget.visitReference === incomingWidget.visitReference
      ) {
        return false;
      }

      return true;
    });
    return [...cleaned.slice(-19), normalizedIncoming];
  }

  return [...previous.slice(-19), normalizedIncoming];
}

/**
 * Cleans any multi-step flow clutter already stored in browser sessionStorage so
 * reloading the page preserves the exact single-container appearance.
 */
export function compactStoredHistory(entries: readonly ChatExchangeRecord[]): ChatExchangeRecord[] {
  let result: ChatExchangeRecord[] = [];
  for (const entry of entries) {
    result = mergeExchangeIntoHistory(result, entry);
  }
  return result;
}

/**
 * Returns the focused set of interactive inline actions to display inside a single
 * Zeni message bubble, suppressing redundant action bars whenever an interactive
 * widget already owns the turn's calls to action.
 */
export function filterVisibleReplyActions(reply: ChatReply): ReceptionistAction[] {
  if (reply.widget && SELF_CONTAINED_ACTION_WIDGET_TYPES.has(reply.widget.type)) {
    return [];
  }

  const offeredActions = reply.actions ?? [];
  const staffHandoff = offeredActions.find((action) => action.type === 'request_human');
  const orderedActions = staffHandoff
    ? [staffHandoff, ...offeredActions.filter((action) => action.type !== 'request_human')]
    : offeredActions;

  if (orderedActions.length <= 2) {
    return orderedActions;
  }

  // Allow up to 4 buttons only when choosing directly between compared package options.
  const isPackageChoiceGroup = orderedActions.some(
    (action) => action.type === 'select_inquiry_package',
  );
  return orderedActions.slice(0, isPackageChoiceGroup ? 4 : 2);
}

/**
 * Resolves bubble-level page/map links without ever stacking a second button grid
 * beneath inline reply actions or showcase/guide widgets that already embed links.
 */
export function resolveVisibleBubbleLinks(
  reply: ChatReply,
  question = '',
  visibleActions?: readonly ReceptionistAction[],
): ChatReplyLink[] {
  if (reply.widget && SHOWCASE_OR_GUIDE_WIDGET_TYPES.has(reply.widget.type)) {
    return [];
  }

  const activeActions = visibleActions ?? filterVisibleReplyActions(reply);
  if (activeActions.some((action) => action.type === 'request_human')) {
    return [];
  }
  if (activeActions.length > 0) {
    if (reply.kind === 'handoff' || reply.kind === 'escalation') {
      return resolveContextualReplyLinks(reply, question).slice(0, 1);
    }
    return [];
  }

  return resolveContextualReplyLinks(reply, question).slice(0, 2);
}

/**
 * Returns true when a reply represents the finished state of an Event Booking,
 * Inquiry, or Ocular Visit flow so Zeni can present the dedicated "Start a New Entry"
 * trigger right beneath the confirmation without adding clutter during active steps.
 */
export function isCompletedFlowReply(reply?: ChatReply): boolean {
  if (!reply) return false;
  if (reply.flowCompleted === true) return true;
  if (!isSummaryFlowWidget(reply.widget)) return false;
  const awaitingSiteVisitPrompt = Boolean(
    reply.actions?.some((action) => action.type === 'site_visit_decision'),
  );
  return !awaitingSiteVisitPrompt;
}

/**
 * Shows the dedicated "Start a New Entry" button only when the latest turn in the
 * conversation is a completed Booking, Inquiry, or Ocular Visit flow.
 */
export function shouldShowNewEntryLauncher(history: readonly ChatExchangeRecord[]): boolean {
  if (!history.length) return false;
  return isCompletedFlowReply(history[history.length - 1].reply);
}

/**
 * Hides the bottom suggestion pill bar whenever the latest reply already presents
 * an interactive widget, inline action buttons, bubble link chips, or a completed
 * flow entry launcher — enforcing one clean, uncluttered action zone per turn.
 */
export function shouldHideBottomSuggestions(history: readonly ChatExchangeRecord[]): boolean {
  if (!history.length) return false;
  const latest = history[history.length - 1];
  if (isCompletedFlowReply(latest.reply)) return true;
  if (latest.reply.widget) return true;
  const actions = filterVisibleReplyActions(latest.reply);
  if (actions.length > 0) return true;
  const links = resolveVisibleBubbleLinks(latest.reply, latest.question, actions);
  return links.length > 0;
}
